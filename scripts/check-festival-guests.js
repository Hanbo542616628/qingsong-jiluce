// Drive the same dated HTML and canvas hit targets used by the gallery.
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {pathToFileURL}=require('node:url')
const {festivalAt}=require('../miniprogram/services/festivals')
const {festivalRooms}=require('../miniprogram/scene/rooms')
const bundled=path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
const {chromium}=require(require.resolve('playwright',{paths:[process.cwd(),bundled]}))

async function main(){
  const executablePath=[process.env.BROWSER_PATH,'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(file=>file && fs.existsSync(file))
  const browser=await chromium.launch({headless:true,executablePath})
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    const home=pathToFileURL(path.join(__dirname,'../previews/v2/interactive.html'))
    for(const day of ['2026-12-25','2027-02-06','2027-02-14']){
      const room=festivalRooms[festivalAt(Date.parse(day+'T12:00:00+08:00'))]
      await page.goto(home.href+'?day='+day)
      await page.locator('.room-page[data-room="'+room+'"][data-phase="idle"]').waitFor({timeout:5000})
      await page.waitForFunction(()=>stack[0].guestFrame?.decorTime>3.3,null,{timeout:8000})
      const [x,y]=await page.evaluate(()=>{
        const f=stack[0].guestFrame
        const {shot,projection}=load('scene/camera')
        const [g]=load('scene/visitors').visitorStates(f,f.roomId,projection(shot(f).cam,f.width,f.height))
        return [g.x,g.y-g.scale*g.lift]
      })
      await page.mouse.click(x,y)
      await page.waitForFunction(id=>stack[0].guestTap?.id===id,room,{timeout:1500})
      assert.equal(await page.evaluate(()=>load('services/history').getDashboard().weekCount),0)
      console.log('PASS',day,room,[x,y].map(Math.round))
    }
    assert.deepEqual(errors,[])
  }finally{
    await browser.close()
  }
}
main().catch(error=>{console.error(error);process.exitCode=1})

