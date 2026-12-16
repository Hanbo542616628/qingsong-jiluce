// Isolated profiles only. Drive the generated pages, including actual hit tests.
const assert=require('node:assert/strict')
const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const {pathToFileURL}=require('node:url')
const paths=[process.cwd(),path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')]
const {chromium}=require(require.resolve('playwright',{paths}))
const {createCanvas,loadImage}=require(require.resolve('@napi-rs/canvas',{paths}))
const folder=process.env.DAILY_PREVIEW_DIR || path.resolve(__dirname,'../previews/v2')

async function check(){
  const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'})
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,timezoneId:'Asia/Shanghai'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    const frame=createCanvas(1210,864),c=frame.getContext('2d')
    c.fillStyle='#292638'
    c.fillRect(0,0,1210,864)
    async function take(index){
      const snap=await loadImage(await page.screenshot())
      c.drawImage(snap,10+400*index,10,390,844)
    }
    await page.goto(pathToFileURL(path.join(folder,'interactive.html')).href+'?day=2026-12-13&room=4')
    await page.waitForFunction(()=>stack[0].guestFrame)
    await page.mouse.move(193,610)
    await page.mouse.down()
    await page.mouse.move(194,349,{steps:10})
    await page.mouse.up()
    await page.locator('.room-page[data-phase="seated"]').waitFor({timeout:7500})
    await page.waitForTimeout(540)
    await take(0)
    await page.mouse.move(315,420)
    await page.mouse.down()
    await page.waitForFunction(()=>stack[0].flow.frame(Date.now()).hold>.45)
    await take(1)
    await page.mouse.up()
    await page.waitForTimeout(400)
    await take(2)
    assert.deepEqual(errors,[])
    fs.writeFileSync(path.join(folder,'seated-hands.jpg'),frame.toBuffer('image/jpeg',96))
    console.log('Seated, grip and release captured in isolated browser profile')
  }finally{await browser.close()}
}
check().catch(e=>{console.error(e);process.exitCode=1})
