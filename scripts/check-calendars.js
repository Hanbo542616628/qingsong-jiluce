// Isolated profiles only. Drive the generated pages, including actual hit tests.
const assert=require('node:assert/strict')
const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const {pathToFileURL}=require('node:url')
const paths=[process.cwd(),path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')]
const {chromium}=require(require.resolve('playwright',{paths}))
const {createCanvas,loadImage}=require(require.resolve('@napi-rs/canvas',{paths}))
const folder=process.env.DAILY_PREVIEW_DIR || path.resolve(__dirname,'../previews/v2')

async function run(){
 const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'})
 try{
 const page=await browser.newPage({viewport:{width:390,height:844},timezoneId:'Asia/Shanghai'})
 page.setDefaultTimeout(3800)
 const err=[]
 page.on('pageerror',e=>{console.log('Page error:',e.message);err.push(e.message)})
 const url=pathToFileURL(path.join(folder,'interactive.html')).href+'?day=2026-12-13&room=4'
 const tap=s=>page.locator('.wx-page:not([hidden]) '+s).click()
 const shots={}
 const snap=async name=>{await page.waitForTimeout(370);shots[name]=await page.screenshot()}
 const swipe=async (sel,delta=130,y=.58)=>{
   const r=await page.locator('.wx-page:not([hidden]) '+sel).boundingBox()
   let x=r.x+r.width/2-delta/2; y=r.y+r.height*y
   await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+delta,y,{steps:9});await page.mouse.up()
   await page.waitForTimeout(290)
 }
 await page.goto(url)
 await page.evaluate(()=>{
   const rows=[{start:'2026-11-15',end:'2026-11-19',flow:{}},{start:'2026-12-13',end:null,flow:{'2026-12-13':2},pain:{'2026-12-13':1},color:{'2026-12-13':2}}]
   wx.setStorageSync('dundun.period.v1',rows)
   for(const d of [1,3,5,6,8,10,11,13]){
     const day='2026-12-'+String(d).padStart(2,'0')
     const fitness=load('daily/store').createDailyStore(wx,'fitness')
     const food=load('daily/store').createDailyStore(wx,'food')
     fitness.save({day,time:'07:30',minutes:10+(d*17)%50,intensity:2,kind:'walk'})
     food.save({day,time:'08:15',kind:'breakfast',groups:['protein'],amount:2,note:'鸡蛋、牛奶'})
     if(d%3)food.save({day,time:'12:00',kind:'lunch',groups:['grain'],amount:2,note:'番茄面'})
     const at=Date.parse(day+'T09:00:00+08:00')
     load('services/history').saveSession({id:'calendar_local_'+d,startedAt:at-15000,endedAt:at,effortsMs:[2000],stool:{height:d%3-1,consistency:(d+1)%3-1,edition:3}})
   }
   const endedAt=Date.now()-32*86400000
   load('services/history').saveSession({id:'test_old_session_0307',startedAt:endedAt-8000,endedAt,effortsMs:[1000,900],stool:{height:0,consistency:0,edition:3}})
 })
 await tap('.mode-room')
 await page.locator('.history-page').waitFor({timeout:6500})
 await swipe('.grid')
 await snap('old-toilet')

 assert.equal(await page.locator('.cell.today').count(),0)
 assert.equal(await page.locator('.cell .stool-icon').count(),1)
 await swipe('.grid',-120); await page.waitForTimeout(2700);await snap('current-toilet')
 assert.equal(await page.locator('.cell.today').count(),1)
 await tap('.back'); await page.locator('.room-page[data-phase="idle"]').waitFor()
 await tap('.mode-period')
 await page.waitForTimeout(500)
 await page.mouse.click(195,395);await page.mouse.click(195,395)
 await snap('period-feel')
 await tap('.period-history'); await snap('pm-cal')
 const row=await page.evaluate(()=>wx.getStorageSync('dundun.period.v1').at(-1))
 assert.equal(row.pain['2026-12-13'],3)
 assert.equal(row.color['2026-12-13'],2)
 assert.equal(await page.locator('.period-day[data-day="2026-12-13"] .p-bolt').count(),3)
 assert.equal(await page.locator('.period-day.phase-ovulation').count(),1)
 await swipe('.p-grid',-150);await snap('pm-next')
 assert.equal(await page.locator('.period-day.phase-period').count(),5)
 await swipe('.p-grid',150);await swipe('.p-grid',150);await snap('pm-old')
 assert.match(await page.locator('.p-month').innerText(),/11 月/)
 await tap('.period-close')
 for (const mode of ['fitness','food']){
   await tap('.mode-'+mode)
   if(mode==='food'){
     await swipe('.menu-list',170,.1)
     assert.equal(await page.evaluate(()=>stack.at(-1).data.journal),'2026-12-12')
     assert.equal(await page.locator('.d-editor').count(),0)
     await swipe('.menu-list',-170,.1)
     assert.equal(await page.evaluate(()=>stack.at(-1).data.journal),'2026-12-13')
   }
   await tap('.d-journal')
   await snap(mode+'-cal')
   const date=()=>page.evaluate(()=>stack.at(-1).data.interval)
   const current=await date()
   await swipe('.d-grid',140,.25); const prev=await date()
   assert.equal(await page.locator('.d-day').count(),30)
   assert.notEqual(current,prev)
   await swipe('.d-grid',-140,.25);assert.equal(await date(),current)
   assert.equal(await page.locator('.d-day').count(),31)
   await tap('.d-close')
 }
 assert.deepEqual(err,[])
 for(const [name,items] of [['four-calendars',['current-toilet','pm-cal','fitness-cal','food-cal']],['period-calendar',['period-feel','pm-cal','pm-next']]]){
   const sheet=createCanvas(405*items.length+15,874),ctx=sheet.getContext('2d')
   ctx.fillStyle='#352b41';ctx.fillRect(0,0,sheet.width,sheet.height)
   for(const [i,id] of items.entries())ctx.drawImage(await loadImage(shots[id]),15+i*405,15)
   fs.writeFileSync(path.join(folder,name+'.jpg'),sheet.toBuffer('image/jpeg',94))
 }
 console.log('Four swipe calendars, three pain bolts and cross-year projections passed.')
 }finally{await browser.close()}
}
run().catch(error=>{console.error(error);process.exitCode=1})
