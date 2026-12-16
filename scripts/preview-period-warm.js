// Exercise the same page, subpackage and canvas as the journal. A private
// memory-only day keeps the tour and captures separate from actual entries.
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {pathToFileURL}=require('node:url')
const paths=[process.cwd(),path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')]
const {chromium}=require(require.resolve('playwright',{paths}))
const {createCanvas,loadImage,GifEncoder}=require(require.resolve('@napi-rs/canvas',{paths}))
const dir=path.resolve(__dirname,'../previews/v2')
const {names:themes}=require('../miniprogram/scene/period-themes')
const featured=['08','13','14','15','16']
const viewport={width:390,height:844}

// Use each full screen at its native size. Keep the catalogue number outside
// the screenshot so neither the illustration nor the controls are covered.
function board(screens,names){
  const {width,height}=viewport
  const columns=5,gap=18,caption=54
  const panel=createCanvas(gap+columns*(width+gap),gap+Math.ceil(names.length/columns)*(height+caption))
  const c=panel.getContext('2d')
  c.fillStyle='#fffaf4'
  c.fillRect(0,0,panel.width,panel.height)
  c.fillStyle='#654e44'
  c.font='bold 24px Arial, sans-serif'
  c.textAlign='center'
  c.textBaseline='middle'
  names.forEach((name,i)=>{
    const x=gap+i%columns*(width+gap),y=gap+Math.floor(i/columns)*(height+caption)
    c.drawImage(screens.get(name),x,y)
    c.fillText(name,x+width/2,y+height+caption/2)
  })
  return panel.toBuffer('image/jpeg',95)
}

async function main(){
  const executablePath=[process.env.BROWSER_PATH,'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(file=>file&&fs.existsSync(file))
  const b=await chromium.launch({headless:true,executablePath})
  try{
    const p=await b.newPage({viewport,timezoneId:'Asia/Shanghai'})
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    // The theme index changes on release, even when the next picture is
    // missing and the renderer keeps showing the previous one. Observe the
    // actual image drawn by the page, including art from either subpackage.
    await p.addInitScript(()=>{
      const draw=CanvasRenderingContext2D.prototype.drawImage
      CanvasRenderingContext2D.prototype.drawImage=function(source,...args){
        const result=draw.call(this,source,...args)
        if(this.canvas.id==='pond' && source instanceof HTMLImageElement && /\/\d\d\.jpg$/.test(source.src)){
          this.canvas.lastPortrait=source.src.split('/').pop()
        }
        return result
      }
    })
    await p.clock.install({time:new Date('2026-12-13T04:00:00Z')})
    await p.clock.pauseAt(new Date('2026-12-13T04:00:01Z'))
    await p.goto(pathToFileURL(path.join(dir,'period.html')).href)
    await p.waitForSelector('.period-page[data-state=active]')
    assert.equal(await p.evaluate(()=>warmTour),true)
    const advance=ms=>p.clock.runFor(ms)
    const read=()=>p.evaluate(()=>wx.getStorageSync('dundun.period.v1'))
    const theme=()=>p.evaluate(()=>wx.getStorageSync('dundun.period.theme.v1'))
    const waitPortrait=async name=>{
      const canvas=p.locator('#pond')
      let actual
      for(let i=0;i<24;i++){
        await advance(100)
        actual=await canvas.evaluate(node=>node.lastPortrait)
        if(actual===name+'.jpg')return
        await p.waitForTimeout(50)
      }
      assert.fail('Missing portrait '+name+'.jpg, last painted '+(actual || 'none'))
    }
    const swipe=async(x,y,dx,dy)=>{
      await p.mouse.move(x,y)
      await p.mouse.down()
      await p.mouse.move(x+dx,y+dy,{steps:8})
      await p.mouse.up()
    }
    const before=await read()
    assert.deepEqual(before,[{start:'2026-12-13',end:null,flow:{}}])
    await waitPortrait(themes[0])
    await p.evaluate(()=>Promise.all(document.getAnimations().filter(a=>a.effect.getTiming().iterations!==Infinity)
      .map(a=>a.finished.catch(()=>{}))))
    const shot=async()=>loadImage(await p.screenshot())
    // Capture from the first artwork, including the initial quiet beat.
    let hand
    if(!process.argv.includes('--still')){
      const f=createCanvas(240,520),g=f.getContext('2d')
      const gif=new GifEncoder(f.width,f.height,{repeat:0,quality:8})
      for(let i=0;i<136;i++){
        await advance(50)
        g.drawImage(await shot(),0,0,f.width,f.height)
        const pix=g.getImageData(0,0,f.width,f.height).data
        gif.addFrame(new Uint8Array(pix.buffer,pix.byteOffset,pix.byteLength),f.width,f.height,{delay:50})
      }
      hand=gif.finish()
    }else await advance(6800)
    assert.deepEqual(await read(),before)
    assert.equal(await theme(),null)
    // A long downward drag chooses three drops. Go one shade darker and
    // back to explicitly select bright red, leaving pain unrecorded.
    await swipe(190,396,0,125)
    await swipe(190,396,67,0)
    await swipe(190,396,-67,0)
    await advance(1060)
    const state=await read()
    const day=before[0].start
    assert.deepEqual(state,[{start:day,end:null,flow:{[day]:3},color:{[day]:2}}])
    const screens=new Map()
    for(const [i,name] of themes.entries()){
      if(i){
        await p.locator('.p-theme-handle').click()
        await waitPortrait(name)
        // The first frame can contain both pictures during the slide.
        await advance(450)
      }
      assert.equal(await p.locator('.period-page').getAttribute('data-theme'),String(i))
      assert.equal(await theme(),i || null)
      assert.deepEqual(await read(),state)
      assert.equal(await p.locator('#pond').evaluate(node=>node.lastPortrait),name+'.jpg')
      screens.set(name,await loadImage(await p.screenshot({animations:'disabled'})))
    }
    await swipe(370,230,-140,0)
    await waitPortrait(themes[0])
    await advance(450)
    assert.equal(await theme(),0)
    assert.deepEqual(await read(),state)
    assert.equal(await p.evaluate(()=>localStorage.length),0)
    assert.deepEqual(errors,[])
    fs.writeFileSync(path.join(dir,'period-themes.jpg'),board(screens,themes))
    fs.writeFileSync(path.join(dir,'period-new.jpg'),board(screens,featured))
    if(hand)fs.writeFileSync(path.join(dir,'period-hand.gif'),hand)
    console.log('Rendered '+themes.length+' portraits. Guides and theme swipes left the sample entry unchanged.')
  }finally{await b.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
