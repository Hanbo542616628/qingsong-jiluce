// Run after build-demo.js. Each height gets a separate ephemeral browser
// context. Exercise real pointer/touch handlers and observe the page clock,
// storage and displayed frames without advancing the app under test.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const os=require('node:os')
const path=require('node:path')
const {pathToFileURL}=require('node:url')
const {tapSculpt,dragSculpt}=require('./sculpt-gesture')
const clock=require('../miniprogram/summit-clock')
const bundled=path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
const {chromium}=require(require.resolve('playwright',{paths:[process.cwd(),bundled]}))
const folder=path.resolve(process.argv[2] || path.join(__dirname,'../previews/v2'))
const t=mark=>clock.launchMs+Math.round(clock.summitBeats[mark]*clock.summitBeats.durationMs)

async function swipe(page,start,end){
  await page.mouse.move(175,start)
  await page.mouse.down()
  await page.mouse.move(175,end,{steps:6})
  await page.mouse.up()
}

async function visit(browser,height,x,y){
  const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,offline:true,reducedMotion:'no-preference'})
  try{
    const page=await context.newPage(),errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.setDefaultTimeout(12000)
    await page.goto(pathToFileURL(path.join(folder,'interactive.html')).href)
    const home=page.locator('.room-page[data-phase="idle"] .history-link')
    await home.waitFor()
    await page.evaluate(()=>{
      if(load('services/config').cloudEnv || load('services/history').getDashboard().weekCount)
        throw Error('An empty offline preview is required')
      const p=stack.at(-1),reflect=p.reflect,save=wx.setStorageSync
      window.qa={frames:[],writes:[],sounds:[]}
      p.reflect=function(f){
        if(f.phase==='confirm' || f.phase==='summary')qa.frames.push([f.phase,f.phaseTime*1000])
        return reflect.call(this,f)
      }
      wx.setStorageSync=function(key,value){
        if(key.includes('.visit.'))qa.writes.push([value.id,p.flow.phase])
        return save.call(this,key,value)
      }
      HTMLMediaElement.prototype.play=function(){
        const cue=Object.keys(SOUNDS).find(file=>SOUNDS[file]===this.src)
        if(cue)qa.sounds.push([cue,qa.frames.length-1])
        return Promise.resolve()
      }
    })
    assert.equal(await page.locator('.calendar-rays').count(),0)
    await swipe(page,605,400)
    await page.locator('.room-page[data-phase="seated"]').waitFor()
    await page.mouse.move(195,440)
    await page.mouse.down()
    await page.waitForFunction(()=>stack.at(-1).flow.frame().hold>=.25)
    await page.mouse.up()
    await swipe(page,385,560)
    await page.locator('.room-page[data-phase="sculpt"]').waitFor()
    if(height)await dragSculpt(page,0,height*147)
    await page.locator('.room-page[data-phase="sculpt"][data-height="'+height+'"]').waitFor()
    await tapSculpt(page)
    await page.locator('.summit-report').waitFor()
    const state=()=>page.evaluate(()=>{
      const p=stack.at(-1),f=p.flow.frame()
      return {phase:f.phase,ms:f.phaseTime*1000,id:p.sessionId,writes:qa.writes.length,
        visible:f.summitReport,canSkip:f.canSkipReport && p.data.canSkipReport}
    })
    // A touch while the reels are spinning must not be queued as a skip.
    const rolling=await state()
    assert.ok(rolling.ms<t('reportFull') && !rolling.canSkip)
    await page.touchscreen.tap(x,y)
    await page.waitForFunction(ms=>qa.frames.some(([phase,at])=>phase==='confirm' && at>=ms),t('reportFull')+80)
    await swipe(page,420,505)
    const before=await state()
    assert.ok(before.canSkip,'a swipe is not a tap')
    assert.equal(before.id,rolling.id)
    assert.ok(before.visible && before.ms<t('reportOut')-2000,'early touch skipped the score')
    assert.equal(before.writes,0)
    const label=await page.locator('.summit-report').getAttribute('aria-label')
    assert.match(label,/努力1次/)
    await page.touchscreen.tap(x,y)
    await page.locator('.summit-report').waitFor({state:'detached',timeout:1300})
    const after=await state()
    assert.equal(after.phase,'confirm','the return camera must play before closure')
    assert.ok(after.ms>=t('reportGone') && after.ms<clock.fallStart)
    assert.equal(after.writes,0)
    // A repeated tap during the retreat must not bypass the fall or save twice.
    await page.touchscreen.tap(x,y)
    await home.waitFor({timeout:5500})
    const result=await page.evaluate(id=>{
      const keys=wx.getStorageInfoSync().keys.filter(k=>k.includes('.visit.'))
      const key=keys.find(k=>k.endsWith('.visit.'+id))
      const rays=document.querySelector('.calendar-rays')
      return {...qa,keys,record:key && wx.getStorageSync(key),
        unread:stack.at(-1).data.calendarUnread,spin:rays && getComputedStyle(rays).animationName}
    },before.id)
    const shown=(from,to)=>result.frames.some(([phase,ms])=>phase==='confirm' && ms>=from && ms<to)
    assert.ok(shown(t('reportGone'),clock.roomStart),'missing retreat')
    assert.ok(shown(clock.fallStart,clock.contact),'missing fall')
    assert.ok(shown(clock.contact,clock.press),'missing splash')
    assert.ok(shown(clock.press,clock.duration),'missing lid closure')
    assert.deepEqual(result.writes,[[before.id,'summary']])
    assert.equal(result.keys.length,1)
    assert.equal(result.record.stool.height,height)
    assert.equal(result.record.effortsMs.length,1)
    // Each cue belongs to the first displayed frame across its contact, even
    // when a skipped hold advances the shot clock by several seconds.
    const sourceMs=result.frames.map(([phase,ms])=>ms+(phase==='summary' ? clock.duration : 0))
    for(const [name,at] of [['impact',t('impact')],['result',t('reportIn')],['fall',clock.fallStart],
      ['splash',clock.contact],['lid',clock.duration],['flush',clock.duration+100]]){
      const hits=result.sounds.filter(([file])=>file==='/assets/'+name+'.wav')
      assert.equal(hits.length,1,name+' should play once')
      const frame=sourceMs.findIndex(ms=>ms>=at)
      assert.ok(frame>=0,name+' never reached its display frame')
      assert.equal(hits[0][1],frame,name+' did not match the visible contact')
    }
    assert.equal(result.sounds.filter(([file])=>file==='/assets/stamp.wav').length,Math.abs(height))
    assert.equal(result.unread,true)
    assert.equal(result.spin,'calendar-spin')
    const firstTransform=await page.locator('.calendar-rays').evaluate(el=>getComputedStyle(el).transform)
    await page.waitForFunction(prev=>{
      const el=document.querySelector('.calendar-rays')
      return el && el.complete && el.naturalWidth>0 && getComputedStyle(el).transform!==prev
    },firstTransform,{timeout:1600})
    await home.click()
    await page.locator('.history-page').waitFor()
    assert.equal(await page.evaluate(()=>stack.at(-1).data.calendarUnread),false)
    assert.equal(await page.locator('.today .repeat-count,.calendar-rays').count(),0)
    await page.locator('.today .stool-icon').waitFor()
    await page.locator('.back').click()
    await home.waitFor()
    assert.equal(await page.locator('.calendar-unread,.calendar-rays').count(),0)
    await page.reload()
    await home.waitFor()
    assert.equal(await page.locator('.calendar-unread,.calendar-rays').count(),0)
    assert.equal(await page.evaluate(()=>load('services/history').getDashboard().weekCount),1)
    assert.deepEqual(errors,[])
    console.log('PASS height',height,'tap',x,y,'remaining hold',Math.round(t('reportOut')-before.ms),'ms, one save, reminder cleared')
  }finally{await context.close()}
}

async function main(){
  const executablePath=[process.env.BROWSER_PATH,'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(file=>file && fs.existsSync(file))
  const browser=await chromium.launch({headless:true,executablePath})
  try{
    for(const [height,x,y] of [[-1,15,39],[0,195,422],[1,373,815]])await visit(browser,height,x,y)
  }finally{await browser.close()}
}
main().catch(error=>{console.error(error);process.exitCode=1})
