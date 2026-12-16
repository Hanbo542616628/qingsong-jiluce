// Drive the actual page handlers through the offline browser adapter.
const path = require('node:path')
const fs = require('node:fs')
const os = require('node:os')
const assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
const { sculptPoint, tapSculpt, dragSculpt } = require('./sculpt-gesture')
const { SCULPT_AT_MS } = require('../miniprogram/exit-beats')
const {names,wrap}=require('../miniprogram/scene/rooms')
const bundled = path.join(os.homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
const { chromium } = require(require.resolve('playwright', { paths: [process.cwd(),bundled] }))
const folder = path.resolve(process.argv[2] || path.join(__dirname,'../previews/v2'))

async function makeOverview(browser) {
  const shots = [['seated','第一人称坐姿'],['sculpt','悬空塑形'],['summit-report','屎山蹲报'],['calendar','首页日历']]
  const sheet = await browser.newPage({ viewport:{ width:1060,height:580 }, deviceScaleFactor:1 })
  const images = shots.map(([file,caption])=>{
    const src = fs.readFileSync(path.join(folder,file+'.png')).toString('base64')
    return `<figure><img src="data:image/png;base64,${src}"><figcaption>${caption}</figcaption></figure>`
  }).join('')
  await sheet.setContent(`<meta charset="UTF-8"><style>*{box-sizing:border-box}body{margin:0;padding:13px;display:flex;gap:12px;background:#faf5e5;color:#213842;font:700 17px 'Microsoft YaHei',sans-serif}figure{margin:0;flex:1;min-width:0}img{display:block;width:100%;border-radius:8px;border:1px solid #29474b}figcaption{padding:6px 2px 0}</style>${images}`)
  await sheet.screenshot({path:path.join(folder,'overview.png')})
  await sheet.close()
}

async function swipe(page, from, to) {
  await page.mouse.move(160,from)
  await page.mouse.down()
  await page.mouse.move(163,to,{ steps:8 })
  await page.mouse.up()
}

async function horizontal(page,from,to) {
  await page.mouse.move(from,395)
  await page.mouse.down()
  await page.mouse.move(to,398,{steps:9})
  await page.mouse.up()
}

async function expectTheme(page,selector,id) {
  await page.locator(selector+'[data-room="'+id+'"]').waitFor()
}

async function checkHome(page) {
  const home=page.locator('.room-page[data-phase="idle"]')
  await home.locator('.history-link').waitFor()
  await home.locator('.sound-switch').waitFor()
  assert.equal(await home.locator('.idle-card,[aria-label="向上滑动开盖"]').count(),0)
}

async function checkPaperReturn(page) {
  // A closed overlay is only the start of the return. The same canvas must
  // take over the folding sheet, carry it to the gap and settle at home.
  await page.waitForFunction(()=>{
    const p=stack.at(-1),f=p.flow.frame()
    return f.paperReturning && f.progress<.88 && f.progress>.22 &&
      !p.data.paperMounted && getComputedStyle(p.canvas).visibility==='visible'
  },null,{timeout:2200,polling:'raf'})
  assert.equal(await page.locator('.history-link').count(),0)
  await checkHome(page)
  assert.equal(await page.locator('.paper-overlay').count(),0)
}

async function coldHome(page,previous) {
  await checkHome(page)
  const room=Number(await page.locator('.room-page').getAttribute('data-room'))
  assert.ok(Number.isInteger(room) && room>=0 && room<names.length)
  if(previous!==undefined)assert.notEqual(room,previous,'a cold home launch must change rooms')
  return room
}

async function expectStool(page,height,consistency) {
  await page.locator(`.room-page[data-phase="sculpt"][data-height="${height}"][data-consistency="${consistency}"]`).waitFor({timeout:SCULPT_AT_MS+2000})
}

async function checkToday(page,height,consistency,count) {
  const icon=page.locator('.today .stool-icon')
  await icon.waitFor()
  const matches=await icon.evaluate((el,id)=>el.complete && el.naturalWidth>0 && el.src===IMAGES[id],
    '/assets/stools-v3/'+(height+1)+'-'+(consistency+1)+'.png')
  assert.ok(matches,'the calendar must show the last selected shape')
  const repeat=page.locator('.today .repeat-count')
  if(count>1) assert.equal((await repeat.textContent()).replace(/\s/g,''),'×'+count)
  else assert.equal(await repeat.count(),0)
}

async function readSettledReport(page) {
  const {launchMs,summitBeats}=require('../miniprogram/summit-clock')
  const settledAt=launchMs+summitBeats.reportFull*summitBeats.durationMs
  await page.waitForFunction(ms=>{
    const f=stack.at(-1).flow.frame(Date.now())
    return f.summitReport && f.phaseTime*1000>=ms
  },settledAt)
  return page.evaluate(()=>({id:stack.at(-1).sessionId,
    label:document.querySelector('.summit-report').getAttribute('aria-label')}))
}

// The lid closes after the summit. Compare its saved visit with the settled
// report we saw earlier, for both an effort and a zero-count short tap.
async function checkSavedReport(page,{id,label}) {
  const visit=await page.evaluate(id=>{
    const key=wx.getStorageInfoSync().keys.find(k=>k.endsWith('.visit.'+id))
    return key && wx.getStorageSync(key)
  },id)
  assert.ok(visit,'the closed visit is missing')
  const ui=require('../miniprogram/ui')
  const count=visit.effortsMs.length
  const mean=count ? visit.effortsMs.reduce((sum,ms)=>sum+ms,0)/count : 0
  assert.equal(label,['本次蹲报','共'+ui.interval((visit.endedAt-visit.startedAt)/1000),
    '努力'+count+'次','平均每次'+ui.effort(mean)+'秒'].join('，'))
}

async function check() {
  const executablePath = [process.env.BROWSER_PATH,'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Google/Chrome/Application/chrome.exe'].find(file=>file && fs.existsSync(file))
  const browser = await chromium.launch({ headless:true, executablePath })
  try {
    const page = await browser.newPage({ viewport:{ width:390,height:844 }, deviceScaleFactor:1.5 })
    const finaleClock=require('../miniprogram/summit-clock')
    page.setDefaultTimeout(finaleClock.duration+finaleClock.homeMs+3500)
    await page.addInitScript(()=>{
      window.testSoundEvents=[]
      const play=HTMLMediaElement.prototype.play
      HTMLMediaElement.prototype.play=function() {
        const cue=Object.keys(SOUNDS).find(file=>SOUNDS[file]===this.src)
        if(cue) window.testSoundEvents.push(cue)
        return play.call(this)
      }
    })
    const errors = []
    page.on('pageerror',e=>errors.push(e.message))
    await page.goto(pathToFileURL(path.join(folder,'interactive.html')).href)
    const first=await coldHome(page)
    await page.screenshot({ path:path.join(folder,'room.png') })
    await page.getByRole('button',{name:'关闭音效'}).click()
    await horizontal(page,298,250)
    await expectTheme(page,'.room-page[data-phase="idle"]',first)
    await page.waitForTimeout(400)
    await horizontal(page,55,320)
    const prior=wrap(first-1)
    await expectTheme(page,'.room-page[data-phase="idle"]',prior)
    assert.deepEqual(await page.evaluate(()=>window.testSoundEvents),[])
    await page.reload()
    const reopened=await coldHome(page,prior),seat=wrap(reopened+1),backdrop=wrap(seat+1)
    await page.getByRole('button',{name:'开启音效'}).click()
    await horizontal(page,315,50)
    await expectTheme(page,'.room-page[data-phase="idle"]',seat)
    await swipe(page,580,410)
    await page.locator('.room-page[data-phase="seated"]').waitFor({timeout:6000})
    assert.equal(await page.locator('.room-picker,.seat-controls,.grip-readout,.finish-hint').count(),0)
    await page.screenshot({ path:path.join(folder,'seated.png') })
    await page.mouse.move(315,420)
    await page.mouse.down()
    await page.waitForFunction(()=>stack.at(-1).flow.frame(Date.now()).hold>=.2)
    await page.mouse.move(60,422,{steps:8})
    await page.mouse.up()
    await expectTheme(page,'.room-page[data-phase="seated"]',backdrop)
    assert.equal((await page.locator('.tally').textContent()).trim(),'0')
    await page.mouse.move(160,440)
    await page.mouse.down()
    // The model clock can reach 200 ms one RAF before the sound frame.
    // Hold until the active press actually crosses that frame.
    await page.waitForFunction(()=>stack.at(-1).flow.frame(Date.now()).hold>=.2 &&
      window.testSoundEvents.includes('/assets/strain.wav'),null,{timeout:2000})
    await page.mouse.up()
    await page.waitForFunction(()=>document.querySelector('.tally')?.textContent.trim()==='1')
    await swipe(page,400,545)
    await page.waitForFunction(()=>window.testSoundEvents.includes('/assets/quest.wav'))
    await page.waitForTimeout(400)
    assert.equal(await page.locator('.receipt').count(),0,'the receipt covers the rising mosaic')
    await page.screenshot({path:path.join(folder,'reveal.png')})
    await expectStool(page,0,-1)
    assert.equal(await page.locator('.shape-axis,.height-bars,.sculpt-controls').count(),0)
    await page.waitForTimeout(3500)
    const [sx,sy]=await sculptPoint(page)
    await page.mouse.move(sx,sy);await page.mouse.down()
    await page.mouse.move(sx-28,sy,{steps:5})
    await page.waitForTimeout(55)
    const live=await page.evaluate(()=>stack.at(-1).flow.frame(Date.now()).stool.consistency)
    assert.ok(live>-1 && live<0,'the very first drag should already morph the formed stool')
    await page.mouse.move(sx-154,sy,{steps:6});await page.mouse.up()
    await dragSculpt(page,-135,0);await expectStool(page,0,1)
    await dragSculpt(page,145,0);await dragSculpt(page,145,0)
    await expectStool(page,0,-1)
    await dragSculpt(page,0,-145);await expectStool(page,-1,-1)
    await dragSculpt(page,0,235);await dragSculpt(page,0,135)
    await expectStool(page,1,-1)
    await page.screenshot({path:path.join(folder,'sculpt.png')})
    assert.equal(await page.evaluate(()=>load('services/history').getDashboard().weekCount),0)
    await tapSculpt(page)
    await page.locator('.summit-report').waitFor()
    assert.match(await page.locator('.summit-report').getAttribute('aria-label'),/^本次蹲报，共.+，努力1次，平均每次[\d.]+秒$/)
    assert.equal(await page.locator('.history-page').count(),0)
    const firstReport=await readSettledReport(page)
    await page.screenshot({path:path.join(folder,'summit-report.png')})
    await checkHome(page)
    await checkSavedReport(page,firstReport)
    assert.equal(await page.locator('.history-page').count(),0)
    assert.equal(await page.locator('.history-link.calendar-unread').evaluate(el=>
      getComputedStyle(el,'::after').animationName),'calendar-breathe')
    await page.locator('.history-link').click()
    await page.locator('.room-page[data-phase="calendarLid"]').waitFor()
    assert.equal(await page.locator('.history-page').count(),0)
    await page.locator('.history-page').waitFor()
    assert.equal(await page.evaluate(()=>stack.at(-1).data.calendarUnread),false)
    assert.equal(await page.locator('page-container .history-page').count(),0,
      'the native back-gesture surface must not own the visible calendar ink')
    assert.equal(await page.locator('.cell:not(.blank)').count(),30)
    await checkToday(page,1,-1,1)
    assert.equal(await page.locator('.cell .cross').count(),29)
    const heard=await page.evaluate(()=>window.testSoundEvents)
    const {roomCues}=require('../miniprogram/sound')
    for(const name of ['fixture-launch','fixture-land',roomCues[seat],roomCues[backdrop],
      'hinge','steps','pivot','fabric','sit','strain','plop','wipe','quest','stamp','bloom'])
      assert.ok(heard.includes('/assets/'+name+'.wav'),'missing playback '+name)
    const files=names=>names.map(name=>'/assets/'+name+'.wav')
    assert.equal(heard.filter(p=>p==='/assets/plop.wav').length,1,'only the completed effort uses plop')
    assert.ok(heard.indexOf('/assets/quest.wav')<heard.indexOf('/assets/stamp.wav'))
    assert.deepEqual(heard.slice(heard.indexOf('/assets/bloom.wav')),files([
      'bloom','impact','result','fall','splash','lid','flush','hinge','paper-flight','paper-unfold','lid'
    ]))
    const decoded=await page.evaluate(async()=>{
      const audio=new OfflineAudioContext(1,1,22050)
      return Promise.all(Object.entries(SOUNDS).map(async([name,url])=>{
        const wav=await (await fetch(url)).arrayBuffer(), decoded=await audio.decodeAudioData(wav)
        return {name,seconds:decoded.duration,signal:decoded.getChannelData(0).some(n=>Math.abs(n)>.015)}
      }))
    })
    assert.equal(decoded.length,Object.keys(require('../miniprogram/sound').SOUND_FILES).length)
    assert.ok(decoded.every(d=>d.seconds>0 && d.signal),'embedded audio did not decode')
    await page.screenshot({ path:path.join(folder,'calendar.png') })
    assert.equal((await page.locator('.back').innerText()).replace(/[←‹❮]/g,'').trim(),'')
    const summary=await page.locator('.month-summary').boundingBox()
    const board=await page.locator('.board').boundingBox()
    const sheet=await page.locator('.held-paper').boundingBox()
    const viewport=page.viewportSize()
    assert.ok(sheet.width<=viewport.width*.755 && sheet.height<=viewport.height*.755,
      'room should remain visible around the held sheet')
    assert.ok(summary.y+summary.height<=board.y+1 && board.height>sheet.height*.5 &&
      board.y+board.height<sheet.y+sheet.height,'the calendar should fit below its overview on the sheet')
    await page.locator('.back').click()
    await checkPaperReturn(page)
    assert.deepEqual(await page.evaluate(n=>window.testSoundEvents.slice(n),heard.length),
      files(['paper-unfold','hinge','paper-flight','lid']))
    await expectTheme(page,'.room-page[data-phase="idle"]',backdrop)
    await page.reload()
    const nextVisit=await coldHome(page,backdrop)
    await page.locator('.history-link').click()
    await checkToday(page,1,-1,1)
    assert.equal(await page.evaluate(()=>window.testSoundEvents.includes('/assets/stamp.wav')),false)
    for (const [width,height] of [[320,568],[430,932]]) {
      await page.setViewportSize({width,height})
      // Let the browser deliver resize and the page lay out the held sheet
      // before measuring it, even while the backdrop canvas is being copied.
      await page.waitForFunction(w=>Math.abs(parseFloat(phone.style.getPropertyValue('--rpx'))*750-w)<.1,width)
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
      const rect = await page.locator('.board').boundingBox()
      assert.ok(rect.x>=0 && rect.x+rect.width<=width)
    }
    await page.locator('.back').click()
    await page.setViewportSize({width:820,height:844})
    await checkHome(page)
    await page.waitForFunction(()=>stack.at(-1).width===phone.clientWidth)
    const scene=await page.locator('#room').boundingBox()
    const center=scene.x+scene.width/2
    await page.mouse.move(center,580);await page.mouse.down()
    await page.mouse.move(center,400,{steps:8});await page.mouse.up()
    await page.locator('.room-page[data-phase="seated"]').waitFor()
    // A released short tap counts as touching the screen, even with zero
    // recorded efforts. That visit should still get the regular editor.
    await page.mouse.click(center,442)
    assert.equal((await page.locator('.tally').textContent()).trim(),'0')
    await page.mouse.move(center,390);await page.mouse.down()
    await page.mouse.move(center,570,{steps:8});await page.mouse.up()
    await expectStool(page,0,-1)
    await dragSculpt(page,0,-145);await dragSculpt(page,-146,0);await dragSculpt(page,-145,0)
    await expectStool(page,-1,1)
    await page.reload()
    await expectStool(page,-1,1)
    await tapSculpt(page)
    const secondReport=await readSettledReport(page)
    await checkHome(page)
    await checkSavedReport(page,secondReport)
    await page.locator('.history-link').click()
    await checkToday(page,-1,1,2)
    await page.setViewportSize({width:390,height:844})
    await page.screenshot({path:path.join(folder,'calendar-repeat.png')})
    await page.keyboard.press('Escape')
    await checkPaperReturn(page)
    await swipe(page,580,402)
    await page.locator('.room-page[data-phase="seated"]').waitFor()
    await horizontal(page,312,45)
    // Swipe up immediately, while the neighbouring room is still moving.
    // The final part of the horizontal slide must finish before the rewind.
    await page.mouse.move(160,581);await page.mouse.down()
    await page.mouse.move(160,401);await page.mouse.up()
    await page.waitForFunction(()=>stack.at(-1).data.phase==='rewind')
    const lastRoom=wrap(nextVisit+1)
    assert.equal(await page.evaluate(()=>stack.at(-1).theme),lastRoom)
    await page.reload()
    await expectTheme(page,'.room-page[data-phase="idle"]',lastRoom)
    await checkHome(page)
    assert.equal(await page.evaluate(()=>wx.getStorageSync('dundun.room.draft.v1')),null)
    await swipe(page,580,402)
    await page.locator('.room-page[data-phase="seated"]').waitFor()
    await swipe(page,401,582)
    await page.locator('.room-page[data-phase="rewind"]').waitFor()
    assert.equal(await page.locator('.receipt,.history-page').count(),0)
    await expectTheme(page,'.room-page[data-phase="idle"]',lastRoom)
    await checkHome(page)
    assert.equal(await page.evaluate(()=>wx.getStorageSync('dundun.room.draft.v1')),null)
    await page.locator('.history-link').click()
    await checkToday(page,-1,1,2)
    await page.locator('.back').click()
    await page.reload()
    await coldHome(page,lastRoom)
    assert.equal(await page.evaluate(()=>load('services/history').getDashboard().weekCount),2)
    assert.deepEqual(errors,[])
    await makeOverview(browser)
    console.log('Browser pass: rewind across reload, both untouched swipes rewind without counting or stamping, short tap, sculpting, mountain report and home-only calendar, two daily visits and monthly calendar.')
  } finally { await browser.close() }
}
check().catch(error=>{ console.error(error); process.exitCode=1 })
