// Isolated local account for the monthly calendar preview. Every example
// visit enters through the same history service as a real confirmed receipt.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const os=require('node:os')
const path=require('node:path')
const {pathToFileURL}=require('node:url')
const bundled=path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
const {chromium}=require(require.resolve('playwright',{paths:[process.cwd(),bundled]}))
const {createCanvas,loadImage}=require(require.resolve('@napi-rs/canvas',{paths:[process.cwd(),bundled]}))
const previews=path.resolve(__dirname,'../previews/v2')

async function makeFlightSheet(stills,reading) {
  const width=178,height=385,pad=8
  const sheet=createCanvas(5*(width+pad)+pad,height+44),c=sheet.getContext('2d')
  c.fillStyle='#faf1dc';c.fillRect(0,0,sheet.width,sheet.height)
  c.fillStyle='#493831';c.font='bold 15px "Microsoft YaHei",sans-serif'
  const labels=['坐便掀缝','纸从缝里飞出','双手接住','向两侧展开','握着纸看日历']
  const images=stills.map(data=>Buffer.from(data.split(',')[1],'base64')).concat(reading)
  for(const [i,buffer] of images.entries()){
    const x=pad+i*(width+pad)
    c.fillText(labels[i],x,22)
    c.drawImage(await loadImage(buffer),x,31,width,height)
  }
  fs.writeFileSync(path.join(previews,'calendar-paper-flight.png'),sheet.toBuffer('image/png'))
}

async function run() {
  const executablePath=[process.env.BROWSER_PATH,'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p=>p && fs.existsSync(p))
  const browser=await chromium.launch({executablePath,headless:true})
  try {
    const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1.5,hasTouch:true,isMobile:true})
    const remoteRequests=[]
    page.on('request',request=>{if(/^https?:/.test(request.url()))remoteRequests.push(request.url())})
    // The 30 days ending on this Monday fill six calendar rows.
    await page.goto(pathToFileURL(path.join(previews,'interactive.html')).href+'?day=2026-12-07&room=0')
    await page.locator('.history-link').waitFor()
    const total=await page.evaluate(()=>{
      const service=load('services/history')
      const {DAY_MS,recentDates}=load('services/rules')
      const now=Date.now(), days=recentDates(now)
      let serial=0
      for(let i=0;i<days.length;i++) {
        if(i%6===3)continue
        const dayStart=Date.parse(days[i]+'T00:00:00+08:00')
        const visits=i===days.length-1?2:(i%4===0?3:1)
        for(let v=0;v<visits;v++) {
          const latest=Math.min(now,dayStart+DAY_MS*.65)
          const spacing=Math.min(420000,(latest-dayStart)/(visits+1))
          const end=latest-((visits-1)-v)*spacing
          const useCommonShape = (visits===1 && i%2===0) || v<visits-1
          const stool=useCommonShape
            ? {height:0,consistency:-1,edition:3}
            : {height:i%3-1,consistency:Math.floor(i/3)%3-1,edition:3}
          service.saveSession({id:service.createId(),startedAt:end-75000,endedAt:end,effortsMs:[1750],stool})
          serial++
        }
      }
      return serial
    })
    await page.evaluate(()=>{
      const page=stack.at(-1),marks=[.14,.273,.48,.78],stills=window.calendarFlight=[]
      function capture(){
        const frame=page.flow.frame()
        if(frame.phase==='calendarLid' && frame.progress>=marks[stills.length]) {
          stills.push(document.getElementById('room').toDataURL())
        }
        if(stills.length<marks.length)requestAnimationFrame(capture)
      }
      requestAnimationFrame(capture)
    })
    await page.locator('.history-link').click()
    await page.locator('.month-summary').waitFor()
    await page.evaluate(()=>Promise.all(Array.from(document.querySelectorAll('img')).map(i=>i.decode())))
    const common=page.locator('.common-shape')
    assert.ok(await common.evaluate(el=>[el,...el.querySelectorAll('img')].some(i=>i.src===IMAGES['/assets/stools-v3/1-0.png'])),
      'the top shape should be the most frequent of the individual visits')
    const avg=Number((await page.locator('.daily-average').innerText()).match(/\d+(?:\.\d+)?/)[0])
    const activeDays=await page.locator('.cell:not(.blank) .stool-icon').count()
    assert.ok(activeDays>0 && Math.abs(avg-total/activeDays)<.0051,'daily average uses dates containing records')
    await page.waitForFunction(()=>Number(getComputedStyle(document.querySelector('.history-body')).opacity)>.998)
    await page.waitForFunction(()=>document.querySelector('.history-page .ticket-on'))
    const badge=page.locator('.frequency-ticket')
    assert.equal(activeDays,25)
    assert.equal(await badge.locator('.ticket-amount').innerText(),'83')
    assert.equal(await badge.locator('.ticket-days').innerText(),'25 / 30 天有记录')
    assert.equal(await badge.getAttribute('aria-label'),'近30天，30个有效日中有25天有记录，如厕频率为83%')
    assert.doesNotMatch(await badge.innerText(),/全国|排名|超过|模拟|参考|样本|700人/)
    assert.equal(await badge.locator('.ticket-scrap').count(),24)
    await page.waitForTimeout(340)
    assert.equal(await badge.evaluate(el=>getComputedStyle(el).opacity),'1')
    await page.screenshot({path:path.join(previews,'calendar-frequency.png')})
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('.frequency-ticket')).opacity==='0',
      null,{timeout:3800})
    const reading=await page.screenshot({path:path.join(previews,'calendar-shapes.png')})
    const stills=await page.evaluate(()=>window.calendarFlight)
    assert.equal(stills.length,4)
    await makeFlightSheet(stills,reading)
    assert.equal(await page.locator('.today .repeat-count').innerText(),'×2')
    assert.equal(await page.locator('.cell:not(.blank)').count(),30)
    assert.equal(await page.locator('.record-settings').count(),0)
    for(const privacyMode of ['local','cloud','undecided']){
      await page.evaluate(mode=>stack.at(-1).setData({privacyMode:mode}),privacyMode)
      assert.equal(await page.locator('.record-settings,.privacy-card').count(),0)
    }
    const results=[]
    for(const [width,height,top] of [[320,480,24],[320,568,29],[360,640,32],[390,844,48],
      [440,956,57],[768,1024,27],[844,390,6]]) {
      await page.setViewportSize({width,height})
      await page.evaluate(top=>stack.at(-1).setData({top}),top)
      await page.waitForFunction(()=>{
        const layout=load('scene/calendar-paper').paperLayout(innerWidth,innerHeight)
        const stock=document.querySelector('.paper-stock')
        return phone.clientWidth===innerWidth && phone.clientHeight===innerHeight &&
          stock.clientWidth===layout.width && stock.clientHeight===layout.height
      })
      const board=await page.locator('.board').boundingBox()
      assert.ok(board.x>=0 && board.x+board.width<=width+.5,'calendar extends outside '+width+'×'+height+': '+JSON.stringify(board))
      const layout=await page.evaluate(()=>{
        const rect=selector=>document.querySelector(selector).getBoundingClientRect()
        const paper=rect('.paper-stock'), legend=rect('.legend')
        const hand=document.querySelector('.grip-left'), box=hand.getBoundingClientRect()
        const surface=document.createElement('canvas')
        surface.width=hand.naturalWidth;surface.height=hand.naturalHeight
        const ctx=surface.getContext('2d');ctx.drawImage(hand,0,0)
        const rgba=ctx.getImageData(0,0,surface.width,surface.height).data
        let first=0
        while(first<surface.width*surface.height && rgba[first*4+3]<12)first++
        const firstRow=Math.floor(first/surface.width)
        const fingersTop=box.top+box.height*firstRow/surface.height
        return {clearance:Math.round(fingersTop-legend.bottom),rowHeight:Math.round(rect('.cell.today').height),
          coverage:[paper.x,paper.y,paper.width,paper.height].map(Math.round),
          pages:Math.round(getComputedStyle(document.querySelector('.grid')).gridTemplateRows.split(' ').length)}
      })
      const [x,y,pw,ph]=layout.coverage
      assert.ok(x>0 && y>0 && pw<width*.755 && ph<height*.755,'room margins at '+width+'×'+height)
      assert.ok(layout.clearance>=7,'hand touched content at '+width+'×'+height+': '+JSON.stringify(layout))
      assert.ok(layout.rowHeight>=24 && layout.pages===6,'calendar height at '+width+'×'+height+': '+JSON.stringify(layout))
      results.push({width,height,clearance:layout.clearance,rowHeight:layout.rowHeight})
      const metrics=await page.locator('.cell:not(.blank)').evaluateAll(cells=>cells.map(cell=>{
        const box=cell.getBoundingClientRect(),date=cell.querySelector('.date-num').getBoundingClientRect()
        const badge=cell.querySelector('.repeat-count')?.getBoundingClientRect()
        return {dx:(date.x+date.width/2)-(box.x+box.width/2),dy:date.y-box.y,
          badgeClear:!badge || (badge.top>=date.bottom-.5 && badge.right<=box.right+.5)}
      }))
      assert.ok(metrics.every(m=>Math.abs(m.dx)<=1 && m.badgeClear),'date shifted or covered by its count at '+width)
      assert.ok(Math.max(...metrics.map(m=>m.dy))-Math.min(...metrics.map(m=>m.dy))<=1,
        'fixed date row differs between repeated and empty days')
      assert.equal(await page.locator('.sync-state,.refresh,.privacy-entry,.stamp-flight,[refresher-enabled]').count(),0)
      assert.doesNotMatch(await page.locator('.history-page').innerText(),/基准|样本|模拟|排名|超过|有效人次|全国|下拉刷新/)
      if(height===568 || width===440 || width===844) {
        const name=width===844 ? 'landscape' : width
        await page.screenshot({path:path.join(previews,'calendar-'+name+'.png')})
      }
    }
    console.table(results)
    assert.deepEqual(remoteRequests,[],'calendar preview requested a network resource')
    const desktop=await browser.newPage({viewport:{width:1280,height:1000}})
    await desktop.goto(pathToFileURL(path.join(previews,'interactive.html')).href)
    await desktop.locator('.history-link').click()
    await desktop.locator('.month-summary').waitFor()
    assert.equal(await desktop.locator('.history-page .ticket-on,.history-page .ticket-amount').count(),0)
    assert.deepEqual(await desktop.locator('.history-page').boundingBox(),await desktop.locator('#phone').boundingBox(),
      'desktop calendar must cover precisely its simulated phone')
    await desktop.close()
    // A saved deep link opens the same page on top of a real, painted room.
    await page.locator('.back').click()
    await page.evaluate(()=>wx.navigateTo({url:'/pages/history/index'}))
    const picture=page.locator('.wx-page:not([hidden]) .paper-room-backdrop')
    await picture.waitFor()
    assert.equal(await page.locator('.wx-page:not([hidden]) .date-num').count(),30)
    assert.equal(await page.locator('.record-settings,.privacy-card').count(),0)
    const painted=await picture.evaluate(async image=>{
      await image.decode()
      const node=document.createElement('canvas')
      node.width=image.naturalWidth;node.height=image.naturalHeight
      const ctx=node.getContext('2d')
      ctx.drawImage(image,0,0)
      const pixels=ctx.getImageData(0,0,node.width,node.height).data
      const colors=new Set()
      for(let i=0;i<pixels.length;i+=4*71){
        if(pixels[i+3]===255)colors.add(pixels[i]*65536+pixels[i+1]*256+pixels[i+2])
      }
      return colors.size
    })
    assert.ok(painted>30,'the independent calendar is missing its room')
    console.log('Monthly calendar example:',total,'separate visits, matching modal shape and daily mean.')
  } finally {await browser.close()}
}
run().catch(error=>{console.error(error);process.exitCode=1})
