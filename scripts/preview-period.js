// Capture the actual mini program pages in a clean, offline browser context.
const fs=require('node:fs'), path=require('node:path'), os=require('node:os')
const {pathToFileURL}=require('node:url')
const paths=[process.cwd(),path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')]
const {chromium}=require(require.resolve('playwright',{paths}))
const {createCanvas,loadImage,GifEncoder}=require(require.resolve('@napi-rs/canvas',{paths}))
const folder=path.resolve(__dirname,'../previews/v2')

function combinations(){
  const {drawBloom}=require('../miniprogram/scene/period-bloom')
  const {paintGarden,gardenBreeze}=require('../miniprogram/scene/period-garden')
  const width=390,height=844,crop=288,gap=6
  const board=createCanvas(3*width+gap*4,3*crop+gap*4),b=board.getContext('2d')
  b.fillStyle='#332437'
  b.fillRect(0,0,board.width,board.height)
  for(let color=1;color<=3;color++)for(let n=1;n<=3;n++){
    const scene=createCanvas(width,height),c=scene.getContext('2d')
    paintGarden(c,width,height)
    gardenBreeze(c,width,height,1.4,1)
    c.translate(width/2,height*.566)
    drawBloom(c,1.4,1,0,n,false,1,0,0,color)
    b.drawImage(scene,0,265,width,crop,gap+(n-1)*(width+gap),gap+(color-1)*(crop+gap),width,crop)
  }
  fs.writeFileSync(path.join(folder,'period-nine.jpg'),board.toBuffer('image/jpeg',94))
}
async function render(){
  combinations()
  const executablePath=[process.env.BROWSER_PATH,'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(f=>f && fs.existsSync(f))
  const browser=await chromium.launch({headless:true,executablePath})
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},timezoneId:'Asia/Shanghai'})
    page.on('pageerror',err=>console.error(err.message))
    const tap=selector=>page.evaluate(s=>document.querySelector(s).click(),selector)
    await page.goto(pathToFileURL(path.join(folder,'interactive.html')).href+'?day=2026-12-13&room=4')
    await page.waitForTimeout(500)
    const shot=async()=>loadImage(await page.screenshot())
    const room=await shot()
    await page.clock.install({time:new Date('2026-12-13T04:00:00Z')})
    await page.clock.pauseAt(new Date('2026-12-13T04:00:01Z'))
    await tap('.period-switch')
    // The demo day adapter captures Date.now when the page loads.
    // Anchor it to the controlled clock for repeatable screenshots.
    await page.evaluate(()=>{Date.now=()=>new Date().getTime()})
    const step=dt=>page.clock.runFor(dt)
    await step(650)
    await page.waitForTimeout(450)
    const intro=await shot()
    const frame=createCanvas(268,580),ctx=frame.getContext('2d')
    const gif=new GifEncoder(frame.width,frame.height,{repeat:0,quality:8})
    // Drive the same touch handlers as an actual swipe.
    const dragFrame=async(i,first,dx,dy)=>{
      if(i<first || i>first+13)return
      if(i===first){await page.mouse.move(195,365);await page.mouse.down()}
      const t=(i-first)/13
      await page.mouse.move(195+dx*t,365+dy*t)
      if(t===1)await page.mouse.up()
    }
    const stills=[]
    for(let i=0;i<245;i++){
      if(i===5 || i===224)await tap('.period-primary')
      if(i===87 || i===102 || i===126)await page.mouse.click(195,390)
      await dragFrame(i,106,0,125)
      await dragFrame(i,138,64,0)
      await dragFrame(i,166,64,0)
      await dragFrame(i,195,-120,0)
      await step(50)
      const source=await shot()
      if([71,162,191].includes(i))stills.push(source)
      ctx.drawImage(source,0,0,frame.width,frame.height)
      const pix=ctx.getImageData(0,0,frame.width,frame.height).data
      gif.addFrame(new Uint8Array(pix.buffer,pix.byteOffset,pix.byteLength),frame.width,frame.height,{delay:i===244?800:50})
    }
    fs.writeFileSync(path.join(folder,'period-bloom.gif'),gif.finish())
    await tap('.period-undo')
    await tap('.p-more-link')
    const pick=async day=>tap('.period-day[data-day="2026-12-'+day+'"]')
    await pick('09')
    await tap('.p-tag[data-kind="start"]')
    await tap('.p-extend')
    for(const [day,level,pain] of [['09',1,1],['10',3,3],['11',3,2],['12',2,1]]){
      await pick(day)
      await tap('.p-history-meter [data-level="'+level+'"]')
      await tap('.p-history-meter [data-pain="'+pain+'"]')
      await tap('.p-history-meter [data-color="'+level+'"]')
    }
    await pick('10')
    await step(2250)
    await page.waitForTimeout(400)
    const sheet=createCanvas(4*267+8,578),s=sheet.getContext('2d')
    s.fillStyle='#32283b'
    s.fillRect(0,0,sheet.width,sheet.height)
    const calendar=await shot()
    stills.push(calendar)
    function save(file,images){
      images.forEach((img,i)=>s.drawImage(img,8+i*267,8,259,562))
      fs.writeFileSync(path.join(folder,file+'.jpg'),sheet.toBuffer('image/jpeg',94))
    }
    save('period-preview',[room,intro,stills[1],calendar])
    save('period-swipe',stills)
    console.log('Period page, bloom animation, active day and calendar rendered.')
  }finally{await browser.close()}
}
render().catch(e=>{console.error(e);process.exitCode=1})
