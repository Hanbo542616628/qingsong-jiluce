const assert = require('node:assert/strict')
const test = require('node:test')
const history = require('../miniprogram/services/history')
const { calendar, interval, effort } = require('../miniprogram/ui')
const { ENTER_MS, EXIT_MS, REWIND_MS, SCULPT_AT_MS, CONFIRM_MS } = require('../miniprogram/flow')
const { beats } = require('../miniprogram/exit-beats')
const { sculptTarget } = require('../miniprogram/scene/reveal')
const {seatedMotion}=require('../miniprogram/scene/anatomy')
const {createFlow}=require('../miniprogram/flow')
const {names,wrap}=require('../miniprogram/scene/rooms')
const {forHeight}=require('../miniprogram/summit-clock')
const {paperBeats}=require('../miniprogram/calendar-paper-clock')

function nativeRoom(t, clock) {
  t.mock.method(Date, 'now', clock)
  const audio = []
  const routes = []
  const store = new Map()
  const platform = {
    getStorageInfoSync: () => ({ keys: [...store.keys()] }),
    getStorageSync: key => store.get(key),
    setStorageSync: (key, value) => store.set(key, structuredClone(value)),
    removeStorageSync: key => store.delete(key),
    getWindowInfo: () => ({ statusBarHeight: 36, pixelRatio: 2 }),
    createInnerAudioContext: () => ({ play() { audio.push(this.src) }, stop() {}, destroy() {} }),
    onNetworkStatusChange() {}, offNetworkStatusChange() {},
    navigateTo(options) {routes.push(options)}
  }
  const records = history.createHistory(platform, '', clock)
  for (const method of ['getDashboard', 'saveSession', 'refresh']) t.mock.method(history, method, records[method])
  let definition
  global.wx = platform
  global.Page = value => { definition = value }
  const modulePath = require.resolve('../miniprogram/pages/room/index')
  delete require.cache[modulePath]
  t.after(() => {
    delete require.cache[modulePath]
    delete global.Page
    delete global.wx
  })
  require(modulePath)
  function mount() {
    const room = Object.create(definition)
    room.data = structuredClone(definition.data)
    room.setData = (patch,after) => {Object.assign(room.data,patch);if(after) after()}
    room.onLoad()
    room.canvas = {}
    room.height = 844
    room.width = 390
    return room
  }
  return { mount,audio,routes,store,records }
}

const finger = (y, x = 180) => ({ identifier: 1, clientX: x, clientY: y })

test('tapping a visitor on the live page reacts without a visit or a saved effort',t=>{
  let now=2500
  const {mount,records,audio}=nativeRoom(t,()=>now)
  const room=mount()
  const {shot,projection}=require('../miniprogram/scene/camera')
  const {visitorStates}=require('../miniprogram/scene/visitors')
  room.theme=2
  room.flow.frame(now)
  now+=4000
  const f=room.flow.frame(now)
  const frame={...f,...room.sceneView(now,f),width:390,height:844}
  room.guestFrame=frame
  const [guest]=visitorStates(frame,2,projection(shot(frame).cam,390,844))
  const point=finger(guest.y,guest.x)
  room.down({touches:[point]})
  now+=80;room.up({changedTouches:[point]})
  assert.deepEqual(room.guestTap,{id:2,number:0,at:frame.decorTime})
  assert.equal(room.flow.phase,'idle')
  const {SOUND_FILES,roomCues}=require('../miniprogram/sound')
  assert.deepEqual(audio,[SOUND_FILES[roomCues[2]]])
  assert.equal(records.getDashboard().weekCount,0)
  room.guestTap=null
  room.down({touches:[point]})
  now+=120;room.up({changedTouches:[finger(guest.y-130,guest.x)]})
  assert.equal(room.flow.phase,'enter')
  assert.equal(room.guestTap,null)
})

test('scrubbing the jump back and forth cannot repeat the same launch or landing',t=>{
  let now=1000
  const {mount,audio}=nativeRoom(t,()=>now)
  const room=mount(), hop=require('../miniprogram/scene/fixture-hop')
  const scrub=sign=>{
    for(const boundary of [hop.takeoff,hop.touchdown]) {
      for(const relative of [-.01,0,.01,-.01,.01])room.setHopValue(sign*(boundary+relative),now+=200)
    }
  }
  const pair=['/assets/fixture-launch.wav','/assets/fixture-land.wav']
  room.hopCursor={value:0,clock:now}
  scrub(1);scrub(1)
  assert.deepEqual(audio,pair)
  scrub(-1);scrub(-1)
  assert.deepEqual(audio,[...pair,...pair])
  room.hopCursor={value:0,clock:now}
  scrub(-1)
  assert.deepEqual(audio,[...pair,...pair,...pair])
})

test('the paper stays on canvas while the native overlay loads and flies back before home is interactive',t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  let now=4000,next
  const {mount,records}=nativeRoom(t,()=>now)
  const room=mount(),frames=[]
  room.canvas={requestAnimationFrame(fn){next=fn;return 1},cancelAnimationFrame(){next=null}}
  room.ctx={}
  room.data.nativeHome=true
  room.drawRoom=f=>frames.push(f)
  room.captureCalendarView=()=>room.setData({calendarBackdrop:'local-picture'})
  room.onShow()
  room.openHistory()
  assert.equal(room.data.paperStaging,true)
  assert.equal(room.data.paperMounted,true)
  now+=paperBeats.duration
  next()
  assert.equal(room.data.paperOpen,false)
  assert.equal(room.data.paperCovered,false)
  const end=frames.at(-1)
  assert.equal(end.progress,1)
  now+=100
  room.paperReady()
  for(const part of ['stock','left','right','leftThumb'])
    room.paperPartLoaded({currentTarget:{dataset:{part}}})
  next()
  assert.equal(room.data.paperCovered,false)
  assert.equal(room.data.paperOpen,false,'the right thumb has not finished decoding')
  room.paperPartLoaded({currentTarget:{dataset:{part:'rightThumb'}}})
  next()
  assert.equal(room.data.paperOpen,true)
  t.mock.timers.tick(120)
  assert.equal(room.data.paperCovered,false,'native image remains throughout the paper fade')
  t.mock.timers.tick(35)
  assert.equal(room.data.paperCovered,true)
  assert.equal(next,null)
  assert.ok(frames.every(f=>!f.hideCalendarPaper))
  now+=7500
  room.back();room.back()
  assert.equal(room.data.paperClosing,true)
  const start=frames.at(-1)
  assert.equal(start.paperReturning,true)
  assert.equal(start.progress,1)
  for(const key of ['orbitTime','decorTime','roomId','fixtureId'])assert.equal(start[key],end[key],key)
  const returnAt=now
  let last=1
  for(let elapsed=15;elapsed<paperBeats.returnMs;elapsed+=15){
    now=returnAt+elapsed;next()
    const f=frames.at(-1)
    assert.ok(f.paperReturning && f.progress<last)
    last=f.progress
    assert.equal(room.data.paperOpen,false)
    assert.equal(room.flow.snapshot(now),null)
    if(elapsed>paperBeats.settleMs)assert.equal(room.data.paperMounted,false)
  }
  now=returnAt+paperBeats.returnMs;next()
  assert.equal(room.data.phase,'idle')
  assert.equal(room.data.paperCovered,false)
  assert.equal(room.data.paperMounted,false)
  assert.equal(records.getDashboard().weekCount,0)
  room.openHistory()
  assert.equal(room.flow.phase,'calendarLid')
  room.onHide()
})

test('the calendar plate shares the live panorama and both rounded pixel dimensions',t=>{
  const draws=[]
  t.mock.method(require('../miniprogram/scene/index'),'renderScene',(...args)=>draws.push(args))
  const {mount}=nativeRoom(t,()=>6000)
  const room=mount()
  room.canvas={width:508,height:1097}
  room.pixelScale=room.canvas.width/room.width
  room.poseCache={panorama:{}}
  room.calendarView={phase:'calendarLid',progress:1,hideCalendarPaper:true}
  let transform,plate
  wx.createOffscreenCanvas=opts=>({...opts,getContext:()=>({setTransform(...values){transform=values}})})
  room.storeCalendarView=off=>{plate=off}
  room.captureCalendarView(room.width,room.height)
  assert.equal(plate.width,room.canvas.width)
  assert.equal(plate.height,room.canvas.height)
  assert.deepEqual(transform,[508/390,0,0,1097/844,0,0])
  assert.equal(draws.length,1)
  assert.equal(draws[0][3],room.poseCache)
  assert.equal(draws[0][1].hideCalendarPaper,true)
})

test('a rapid second calendar visit rejects late backdrop events and acknowledgements from the first',t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  let now=6000, next,acknowledge
  const {mount}=nativeRoom(t,()=>now)
  const room=mount(),requests=[]
  room.canvas={requestAnimationFrame(fn){next=fn;return 1},cancelAnimationFrame(){next=null}}
  room.ctx={}
  room.data.nativeHome=true
  room.drawRoom=()=>{}
  room.captureCalendarView=()=>{
    const id=room.backdropRequest=(room.backdropRequest || 0)+1
    requests.push(id)
    room.setData({calendarBackdrop:'room-'+id,backdropTicket:id})
  }
  const commit=room.setData
  room.setData=(values,done)=>{
    if(values.paperOpen===true && !acknowledge){acknowledge=done;done=undefined}
    commit(values,done)
  }
  const event=ticket=>({currentTarget:{dataset:{ticket}}})
  room.onShow()
  for(let visit=0;visit<2;visit++){
    room.openHistory();room.openHistory()
    assert.equal(requests.length,visit+1)
    for(const part of [...room.paperParts])room.paperPartLoaded({currentTarget:{dataset:{part}}})
    now+=paperBeats.duration
    if(visit){
      room.paperReady(event(requests[0]));room.paperFailed(event(requests[0]))
      assert.equal(room.needFrozen,false)
      next()
      assert.equal(room.data.paperOpen,false)
      assert.equal(room.data.paperCovered,false)
    }
    room.paperReady(event(requests[visit]))
    next()
    assert.equal(room.data.paperOpen,true)
    t.mock.timers.tick(155)
    assert.equal(room.data.paperCovered,!!visit)
    room.back();room.back()
    acknowledge()
    t.mock.timers.tick(155)
    assert.equal(room.data.paperCovered,false)
    now+=paperBeats.returnMs;next()
    assert.equal(room.data.phase,'idle')
    assert.equal(room.data.paperMounted,false)
  }
  room.onHide()
})

test('the last paper fold enters the opening before the lid shuts at either orbit extreme',()=>{
  const {drawPaperFlight}=require('../miniprogram/scene/calendar-paper')
  const {shot,projection}=require('../miniprogram/scene/camera')
  const context={
    globalAlpha:1,save(){},restore(){},translate(){},rotate(){},fillRect(){},
    scale(){},beginPath(){},rect(){},clip(){},moveTo(){},lineTo(){},quadraticCurveTo(){},
    bezierCurveTo(){},closePath(){},fill(){},stroke(){},
    createRadialGradient:()=>({addColorStop(){}}),createLinearGradient:()=>({addColorStop(){}})
  }
  for(const [width,height] of [[320,568],[390,844],[440,956],[844,390]]){
    for(let i=-6;i<=6;i++){
      const f={phase:'calendarLid',paperReturning:true,width,height,progress:paperBeats.emerge+.001,
        orbitTime:(Math.asin(i/6)-.46)*52/(2*Math.PI)}
      const state=shot(f),cam=projection(state.cam,width,height),project=cam.p
      const points=[]
      cam.p=(...world)=>{points.push(world);return project(...world)}
      drawPaperFlight(context,cam,f)
      const [x,y,z]=points[0]
      assert.ok((x/45)**2+((z-14)/59)**2<1 && y<67,'tip must be inside the bowl')
      assert.ok(state.open>.1)
      assert.equal(shot({...f,progress:0}).open,0)
    }
  }
})

test('calendar return resumes its exact folding pose after a background pause',()=>{
  const flow=createFlow()
  flow.openCalendar(0)
  const locked=flow.frame(paperBeats.duration)
  const backAt=86400000
  assert.equal(flow.frame(backAt).time,locked.time)
  assert.equal(flow.finishCalendar(backAt),true)
  assert.equal(flow.finishCalendar(backAt+1),false)
  assert.equal(flow.openCalendar(backAt+1),false)
  assert.equal(flow.start(backAt+1),false)
  const before=flow.frame(backAt+625)
  flow.pause(backAt+625)
  flow.resume(backAt+625+10000)
  const after=flow.frame(backAt+625+10000)
  assert.equal(after.progress,before.progress)
  assert.equal(after.orbitTime,before.orbitTime)
  assert.equal(flow.frame(backAt+paperBeats.returnMs+10000).phase,'idle')
})

test('a resize during paper reading rebinds the room only after the native canvas is visible', t => {
  const {mount}=nativeRoom(t,()=>10000)
  const room=mount()
  let calls=0,reply
  room.createSelectorQuery=()=>({
    select(){return this},fields(){return this},
    exec(done){calls++;reply=done}
  })
  room.startDrawing=()=>{}
  room.bindCanvas()
  room.flow.openCalendar()
  room.setData({paperOpen:true})
  reply([{width:0,height:0}])
  room.onResize()
  assert.equal(calls,1)
  assert.equal(room.data.sceneError,false)
  room.back()
  assert.equal(calls,2)
  assert.equal(room.data.paperOpen,false)
  assert.equal(room.resizeAfterPaper,false)
})

test('real render frames follow Beijing midnight, all room choices and the calendar return', t => {
  const midnight = Date.parse('2026-12-24T00:00:00+08:00')
  let now = midnight - 50, next, drawn
  const { mount } = nativeRoom(t, () => now)
  const room = mount()
  room.canvas = {requestAnimationFrame(draw) {next = draw; return 1}, cancelAnimationFrame() {next = null}}
  room.drawRoom = frame => {drawn = frame}
  room.onShow()
  const first = drawn.roomId
  assert.equal(drawn.festival, null)
  now = midnight
  next()
  assert.equal(drawn.roomId, first)
  assert.equal(drawn.festival, 'christmas')
  for (let step = 1; step <= names.length; step++) {
    room.finishSlide(1, now)
    now += 300
    next()
    assert.equal(drawn.roomId, wrap(first + step))
    assert.equal(drawn.fixtureId, drawn.roomId)
    assert.equal(drawn.festival, 'christmas')
  }
  room.openHistory()
  now += 32
  next()
  assert.equal(drawn.phase, 'calendarLid')
  assert.equal(drawn.festival, 'christmas')
  room.data.paperOpen = true
  room.onHide()
  now = Date.parse('2026-12-27T00:00:01+08:00')
  room.onShow()
  room.back()
  assert.equal(drawn.phase, 'idle')
  assert.equal(drawn.roomId, first)
  assert.equal(drawn.festival, null)
  room.onHide()
})

test('an app launch draws one room, restores an unfinished visit, and leaves warm calendar returns alone',t=>{
  let now=10000
  const {mount,store}=nativeRoom(t,()=>now)
  let app
  global.App=value=>{app=value}
  const appFile=require.resolve('../miniprogram/app')
  delete require.cache[appFile]
  t.after(()=>{delete global.App;delete require.cache[appFile]})
  t.mock.method(history,'initCloud',()=>{})
  require(appFile)
  const key='dundun.room.style.v2'
  store.set(key,3)
  app.onLaunch()
  let room=mount(),initial=room.theme
  assert.notEqual(initial,3)
  assert.equal(room.fixtureId,initial)
  room.startDrawing=()=>{}
  room.onShow();room.onHide();room.onShow()
  room.openHistory();room.data.paperOpen=true;room.back()
  assert.equal(room.theme,initial)
  assert.equal(mount().theme,initial)
  room.verticalAction('idle',-90,now)
  now+=ENTER_MS
  room.flow.frame(now)
  room.finishSlide(1,now)
  const next=wrap(initial+1),snapshot=store.get('dundun.room.draft.v1')
  assert.equal(snapshot.roomId,next)
  assert.equal(snapshot.fixtureId,initial)
  // The draft is self-contained even when the separate theme preference is lost.
  store.delete(key)
  app.onLaunch()
  room=mount()
  assert.equal(room.theme,next)
  assert.equal(room.fixtureId,initial)
  assert.equal(room.flow.phase,'seated')
  room.verticalAction('seated',90,now)
  now+=REWIND_MS+100
  room.reflect(room.flow.frame(now))
  assert.equal(room.flow.phase,'idle')
  assert.equal(room.theme,next)
  assert.equal(room.fixtureId,next)
  app.onLaunch()
  room=mount()
  assert.notEqual(room.theme,next)
  assert.equal(room.fixtureId,room.theme)
})

test('home starts directly and honours the existing local or cloud recording mode', t => {
  const now = 200000
  const { mount } = nativeRoom(t, () => now)
  let mode = 'undecided'
  t.mock.method(history, 'privacyMode', () => mode)
  const room = mount()
  room.startDrawing = () => {}
  room.onShow()
  assert.equal(room.openPrivacy,undefined)
  assert.equal(room.data.paperOpen, false)
  assert.equal(room.verticalAction('idle', -100, now), true)
  assert.equal(room.recordMode, 'local')
  mode = 'cloud'
  const second = mount()
  second.flow = createFlow()
  assert.equal(second.verticalAction('idle', -100, now), true)
  assert.equal(second.recordMode, 'cloud')
})

test('an unseen cancelled press goes straight from rest into a precomposable empty return',t=>{
  let now=200000
  const room=nativeRoom(t,()=>now).mount()
  room.flow.start(now); now+=ENTER_MS
  room.lastPose=room.flow.frame(now)
  room.down({touches:[finger(320)]})
  // No display callback occurred between touchdown and the actual swipe.
  now+=56
  room.move({touches:[finger(450)]});room.up({changedTouches:[finger(450)]})
  const f=room.flow.frame(now+35),view=room.sceneView(now+35,f)
  assert.equal(f.phase,'rewind')
  assert.ok(f.phaseTime>0 && f.progress>0)
  assert.equal(view.phase,undefined)
  assert.equal(Object.values(view.handMotion).some(Boolean),false)
  assert.equal(f.effortCount,0)
  assert.equal(room.flow.frame(now+REWIND_MS).phase,'idle')
})

test('a wipe started during release never clenches the hands or toes a second time',t=>{
  let now=200000
  const room=nativeRoom(t,()=>now).mount()
  room.flow.start(now);now+=ENTER_MS
  room.flow.press(now);now+=530;room.flow.lift(now);now+=180
  const frame=()=>{
    const f=room.flow.frame(now),view=room.sceneView(now,f)
    room.lastPose={...f,...view}
    return seatedMotion(room.lastPose).tension
  }
  let previous=frame()
  assert.ok(previous>.4)
  room.down({touches:[finger(320)]})
  for(let i=1;i<=26;i++){
    now+=16
    if(i===7)room.move({touches:[finger(339)]})
    if(i===8)room.move({touches:[finger(430)]})
    if(i===9)room.up({changedTouches:[finger(430)]})
    const current=frame()
    assert.ok(current<=previous,'unexpected grip at '+i*16+' ms')
    previous=current
  }
  assert.equal(previous,0)
  assert.equal(room.lastPose.phase,'exit')
  assert.ok(room.lastPose.phaseTime>0)
  assert.equal(room.lastPose.effortCount,1)
})

test('a subsequent hold still reaches full grip and counts at 200 ms from touchdown',t=>{
  let now=200000
  const room=nativeRoom(t,()=>now).mount()
  room.flow.start(now);now+=ENTER_MS
  room.flow.press(now);now+=300;room.flow.lift(now);now+=800
  room.down({touches:[finger(320)]})
  const grip=()=>seatedMotion({...room.flow.frame(now),...room.sceneView(now)}).tension
  now+=80;assert.equal(grip(),0)
  now+=70;assert.ok(grip()>0 && grip()<1)
  now+=50;assert.equal(grip(),1)
  room.up({changedTouches:[finger(320)]})
  assert.equal(room.flow.frame(now).effortCount,2)
  assert.equal(room.flow.frame(now).meanMs,250)
})

test('only the visible grip settles, preserving the original rise clock and visit end time across resume',t=>{
  let now=200000
  const room=nativeRoom(t,()=>now).mount()
  room.flow.start(now);now+=ENTER_MS
  room.flow.press(now);now+=350;room.flow.lift(now);now+=800
  room.down({touches:[finger(320)]})
  now+=140
  room.lastPose=room.flow.frame(now)
  const visible=seatedMotion(room.lastPose)
  room.move({touches:[finger(450)]});room.up({changedTouches:[finger(450)]})
  const f=room.flow.frame(now),start=room.sceneView(now,f)
  assert.equal(f.phase,'exit')
  assert.equal(start.phase,'seated')
  assert.equal(start.handMotion.tension,visible.tension)
  assert.equal(start.handMotion.handShake,visible.handShake)
  assert.equal(f.effortCount,1)
  assert.equal(room.flow.lift(now),false)
  const delay=f.departure.duration
  assert.ok(delay>0 && delay<=160)
  const half=room.flow.frame(now+delay/2)
  assert.equal(half.progress,0)
  assert.equal(room.sceneView(now,half).handMotion.tension,visible.tension*.5)
  const restored=createFlow(JSON.parse(JSON.stringify(room.flow.snapshot(now+delay/2))))
  assert.deepEqual(restored.frame(now+delay/2).departure,JSON.parse(JSON.stringify(half.departure)))
  const latest=restored.frame(now+delay+20),view=room.sceneView(now+delay+20,latest)
  assert.equal(view.phase,undefined)
  assert.equal(latest.phaseTime,.02)
  assert.equal(Object.values(view.handMotion).some(Boolean),false)
  assert.equal(restored.frame(now+SCULPT_AT_MS+delay).phase,'sculpt')
  restored.confirm(now+SCULPT_AT_MS+delay)
  const receipt=restored.frame(now+SCULPT_AT_MS+delay+CONFIRM_MS)
  assert.equal(receipt.session.endedAt,now+SCULPT_AT_MS)
  assert.deepEqual(receipt.session.effortsMs,[350])
})

test('a swipe during the thigh scratch starts from the fingers actually touching the leg',t=>{
  let now=500
  const room=nativeRoom(t,()=>now).mount()
  room.flow.start(now);now+=ENTER_MS+10825
  room.lastPose=room.flow.frame(now)
  const before=seatedMotion(room.lastPose)
  assert.ok(before.scratch>.9)
  room.down({touches:[finger(320)]});now+=20
  room.move({touches:[finger(450)]});room.up({changedTouches:[finger(450)]})
  const f=room.flow.frame(now)
  assert.equal(f.phase,'rewind')
  assert.equal(room.sceneView(now,f).handMotion.scratch,before.scratch)
  const finish=now+f.departure.duration
  const late=room.flow.frame(finish)
  assert.equal(room.sceneView(finish,late).handMotion.scratch,0)
  assert.equal(late.phaseTime,0)
  assert.equal(room.flow.frame(finish+REWIND_MS).phase,'idle')
})

test('a restored mountain report finishes once and only the home lid opens history',t=>{
  let now=Date.UTC(2026,11,8,4)
  const {mount,records,routes}=nativeRoom(t,()=>now)
  const timing=require('../miniprogram/summit-clock')
  let room=mount()
  room.sessionId='visit_mountain_page_001'
  room.flow.start(now);now+=ENTER_MS;room.flow.press(now);now+=360;room.flow.lift(now)
  now+=900;room.flow.press(now);now+=600;room.flow.lift(now)
  room.flow.finish(now);now+=SCULPT_AT_MS;room.flow.confirm(now)
  const confirmAt=now
  now+=timing.launchMs+timing.summitBeats.durationMs*.52
  room.reflect(room.flow.frame(now))
  assert.equal(room.data.summitReport,true)
  assert.equal(room.data.effortCount,2)
  const reportLabel='本次蹲报，共'+require('../miniprogram/ui').interval(room.flow.frame(now).elapsed)+'，努力2次，平均每次0.48秒'
  assert.equal(room.data.reportLabel,reportLabel)
  assert.equal(records.getDashboard().weekCount,0)
  assert.equal(room.data.calendarUnread,false,'cancelling an untouched visit does not light the calendar')
  room.suspend()
  room=mount();now+=64000;room.flow.resume(now)
  room.reflect(room.flow.frame(now))
  assert.equal(room.data.summitReport,true)
  assert.equal(room.data.reportLabel,reportLabel)
  now=confirmAt+64000+CONFIRM_MS
  room.visible=true
  room.reflect(room.flow.frame(now))
  assert.equal(records.getDashboard().weekCount,1)
  now+=1000;room.reflect(room.flow.frame(now))
  assert.equal(room.data.phase,'idle')
  assert.equal(routes.length,0)
  room.startDrawing=()=>{}
  room.openHistory();room.openHistory()
  now+=timing.calendarLidMs-1;room.reflect(room.flow.frame(now))
  assert.equal(room.data.phase,'calendarLid')
  assert.equal(routes.length,0)
  now++;room.reflect(room.flow.frame(now))
  assert.equal(room.data.paperOpen,true)
  assert.equal(routes.length,0)
  assert.equal(records.getDashboard().weekCount,1)
})

test('native page swipes sculpt on one axis at a time and only a separate tap saves the shape', t => {
  let now = Date.UTC(2026, 11, 2, 4)
  const { mount,audio,routes,store,records }=nativeRoom(t,()=>now)
  const room=mount()
  const down = (y, x) => room.down({ touches: [finger(y, x)] })
  const move = (y, x) => room.move({ touches: [finger(y, x)] })
  const up = (y, x) => room.up({ changedTouches: [finger(y, x)] })
  const paint = () => room.reflect(room.flow.frame(now))

  down(410)
  up(350, 280) // Mainly horizontal: the room settles first.
  assert.equal(room.flow.frame(now).phase, 'idle')
  down(500)
  move(400)
  up(350)
  assert.equal(room.flow.frame(now).phase,'idle')
  now+=Math.ceil(room.slide.ms)
  room.sceneView(now)
  now += ENTER_MS
  paint()
  assert.equal(room.data.phase, 'seated')
  down(420)
  now += 199
  up(420)
  const count = name => audio.filter(src=>src.endsWith('/'+name+'.wav')).length
  assert.equal(count('plop'),0)
  assert.equal(count('relax'),1)
  down(420)
  now += 1800
  room.cancelTouch()
  assert.equal(count('plop'),0)
  assert.equal(count('relax'),1)
  down(420)
  now += 1650
  up(420)
  assert.equal(count('plop'),1)
  down(420)
  now += 1800
  up(520) // The downswipe also works when only start/end events were delivered.
  paint()
  assert.equal(room.data.phase, 'exit')
  assert.equal(room.data.effortCount, 1)
  const finish = now
  now = finish + Math.ceil(EXIT_MS * beats.revealStart)
  paint()
  paint()
  assert.equal(count('quest'),1)
  assert.equal(count('flush'),0)
  assert.equal(room.data.summitReport,false)
  assert.equal(records.getDashboard().weekCount,0)
  now = finish + SCULPT_AT_MS + 30000
  paint()
  assert.equal(room.data.phase,'sculpt')
  const seatedTheme=room.theme
  assert.deepEqual(room.flow.frame(now).stoolSelection,{height:0,consistency:-1})
  assert.equal(room.flow.frame(now).sculptHint,true)
  assert.equal(records.getDashboard().weekCount,0)
  // The first real touch retires the demonstration; tapping the room is inert.
  down(30,30);up(30,30);paint()
  assert.equal(room.flow.frame(now).sculptHint,false)
  assert.equal(room.data.phase,'sculpt')
  const tapSample=()=>{
    const {x,y}=sculptTarget({...room.flow.frame(now),width:room.width,height:room.height})
    down(y,x);now+=70;up(y,x);paint()
  }
  down(400);move(570,200);paint()
  assert.equal(room.data.stoolHeight,1)
  assert.equal(room.data.stoolConsistency,-1)
  up(570,200)
  down(400);move(625);move(410);up(410);paint()
  assert.equal(room.data.stoolHeight,-1,'reversing away from the saturated end should immediately take effect')
  down(400,370);move(475,140);up(475,140);paint()
  assert.equal(room.data.stoolConsistency,1)
  assert.equal(room.data.stoolHeight,-1)
  assert.equal(room.theme,seatedTheme)
  const draft=store.get('dundun.room.draft.v1')
  assert.deepEqual(draft.flow.stool,{height:-1,consistency:1})
  assert.equal(draft.flow.sculptTouched,true)
  assert.equal(room.data.phase,'sculpt')
  // An interrupted drag loses its preview but preserves the last released value.
  down(405);move(405,30);room.cancelTouch();now+=350;paint()
  assert.equal(room.data.stoolConsistency,1)
  tapSample()
  assert.equal(room.data.phase,'confirm')
  now+=forHeight(-1).duration-1;paint()
  assert.equal(records.getDashboard().weekCount,0)
  now+=1
  paint()
  paint()
  assert.equal(room.data.summitReport,false)
  assert.equal(records.getDashboard().weekCount,1)
  assert.equal(count('lid'),1)
  assert.equal(count('flush'),0)
  now+=100;paint()
  assert.equal(count('flush'),1)
  assert.equal(count('bloom'),1)
  assert.deepEqual(records.getDashboard().days.at(-1).latest.stool,{height:-1,consistency:1,edition:3})
  now+=1100;paint()
  assert.equal(room.data.phase,'idle')
  assert.equal(routes.length,0)
})

test('the same home accepts two complete gesture-driven visits and its calendar between loops', t => {
  let now = Date.UTC(2026, 11, 8, 4)
  const { mount, routes, records } = nativeRoom(t, () => now)
  const { calendarLidMs, homeMs } = require('../miniprogram/summit-clock')
  const room = mount()
  room.startDrawing = () => {}
  room.onShow()
  const paint = () => room.reflect(room.flow.frame(now))
  function swipe(from, to) {
    room.down({ touches: [from] })
    room.move({ touches: [to] })
    room.up({ changedTouches: [to] })
    paint()
  }
  function visitCalendar(expectedCount) {
    room.openHistory()
    assert.equal(room.data.calendarUnread,false)
    assert.equal(room.data.phase, 'calendarLid')
    now += calendarLidMs - 1
    paint()
    assert.equal(room.data.paperOpen,false)
    now++
    paint()
    assert.equal(room.data.paperOpen,true)
    const visit=room.visit
    room.openHistory()
    assert.equal(room.visit,visit)
    assert.equal(room.openPrivacy,undefined)
    room.onHide()
    room.onShow()
    assert.equal(room.data.paperOpen,true)
    assert.equal(room.data.cells.filter(cell => !cell.blank).length,30)
    assert.equal(room.data.cells.find(cell => cell.today).count,expectedCount)
    assert.equal(room.data.total,expectedCount)
    room.back()
    assert.equal(room.flow.frame(now).paperReturning,true)
    assert.equal(room.data.paperOpen,false)
    now+=paperBeats.returnMs-1
    paint()
    assert.equal(room.data.phase,'calendarLid')
    now++;paint()
    assert.equal(room.data.phase, 'idle')
    assert.equal(room.data.paperOpen,false)
    assert.equal(room.data.calendarUnread,false)
  }
  visitCalendar(0)
  const ids = new Set()
  for (let round = 1; round <= 2; round++) {
    swipe(finger(570), finger(360))
    assert.equal(room.data.phase, 'enter')
    ids.add(room.sessionId)
    now += ENTER_MS
    paint()
    assert.equal(room.data.phase, 'seated')
    room.down({ touches: [finger(420)] })
    now += 350
    room.up({ changedTouches: [finger(420)] })
    swipe(finger(370), finger(550))
    assert.equal(room.data.phase, 'exit')
    now += SCULPT_AT_MS + 200
    paint()
    assert.equal(room.data.phase, 'sculpt')
    if (round === 2) swipe(finger(410), finger(580))
    const target = sculptTarget({ ...room.flow.frame(now), width: room.width, height: room.height })
    const tap = finger(target.y, target.x)
    room.down({ touches: [tap] })
    room.up({ changedTouches: [tap] })
    paint()
    assert.equal(room.data.phase, 'confirm')
    now += forHeight(round-1).duration
    paint()
    now += homeMs
    paint()
    assert.equal(room.data.phase, 'idle')
    assert.equal(room.sessionId, null)
    assert.equal(room.data.hasPressed, false)
    assert.equal(records.getDashboard().days.at(-1).latest.stool.height, round - 1)
    assert.equal(routes.length, 0)
    assert.equal(room.data.paperOpen,false,'settlement does not open a calendar')
    assert.equal(room.data.calendarUnread,true,'a completed visit should light the calendar again')
    visitCalendar(round)
  }
  assert.equal(ids.size, 2)
})

test('either untouched seat swipe rewinds to the home screen without saving or navigating', t=>{
  let now=Date.UTC(2026,11,3,5)
  const {mount,routes,store,records,audio}=nativeRoom(t,()=>now)
  const draftKey='dundun.room.draft.v1'
  let room=mount()
  const nextRoom=wrap(room.theme+1)
  room.visible=true
  const paint=()=>room.reflect(room.flow.frame(now))
  const swipe=(from,to)=>{room.down({touches:[from]});room.up({changedTouches:[to]});paint()}
  const sit=()=>{
    swipe(finger(580),finger(395))
    now+=ENTER_MS;paint()
    assert.equal(room.data.phase,'seated')
  }
  sit()
  // A cancelled two-finger hold and a room change are both still eligible for rewind.
  room.down({touches:[finger(420)]})
  now+=1700
  room.down({touches:[finger(420),{...finger(440),identifier:2}]})
  room.up({changedTouches:[finger(420)]})
  swipe(finger(420,320),finger(422,80))
  now+=500;room.sceneView(now)
  assert.equal(room.theme,nextRoom)
  assert.equal(room.data.hasPressed,false)
  swipe(finger(540),finger(370))
  assert.equal(room.data.phase,'rewind')
  assert.equal(store.get(draftKey).flow.phase,'rewind')
  now+=5000;paint()
  assert.equal(room.data.phase,'idle')
  assert.equal(room.theme,nextRoom)
  assert.equal(store.has(draftKey),false)
  assert.equal(routes.length,0)

  sit()
  swipe(finger(370),finger(540))
  assert.equal(room.data.phase,'rewind')
  assert.equal(room.data.summitReport,false)
  assert.equal(store.get(draftKey).flow.phase,'rewind')
  now+=500;paint();room.suspend()
  now+=60000;room=mount();room.visible=true;paint()
  assert.equal(room.data.phase,'rewind')
  now+=REWIND_MS-500;paint()
  assert.equal(room.data.phase,'idle')
  assert.equal(store.has(draftKey),false)
  assert.equal(room.sessionId,null)
  assert.equal(routes.length,0)
  assert.equal(records.getDashboard().weekCount,0)
  for (const cue of ['quest','plop','flush','result','stamp'])
    assert.ok(!audio.some(src=>src.endsWith('/'+cue+'.wav')),cue)

  // A genuine tap survives a reload even when it was shorter than an effort.
  sit()
  room.down({touches:[finger(420)]});now+=55;room.up({changedTouches:[finger(420)]})
  room=mount();room.visible=true;paint()
  assert.equal(room.data.hasPressed,true)
  assert.equal(room.data.effortCount,0)
  swipe(finger(540),finger(370))
  assert.equal(room.data.phase,'seated')
  swipe(finger(370),finger(540))
  assert.equal(room.data.phase,'exit')
})

test('a single tap anywhere on the settled report starts the return without a second save',t=>{
  let now=Date.UTC(2026,11,10,4)
  const {mount,records}=nativeRoom(t,()=>now)
  const room=mount(),clock=require('../miniprogram/summit-clock')
  const paint=()=>room.reflect(room.flow.frame(now))
  const down=()=>room.down({touches:[finger(798,367)]})
  const up=()=>room.up({changedTouches:[finger(798,367)]})
  room.verticalAction('idle',-160,now)
  now+=ENTER_MS;room.flow.press(now);now+=300;room.flow.lift(now)
  room.flow.finish(now);now+=SCULPT_AT_MS
  room.flow.confirm(now)
  now+=clock.forHeight(0).reportAt+clock.reportRollMs-10
  paint();down();now+=50;up();paint()
  assert.equal(room.data.canSkipReport,true,'touch that began during roll must not skip')
  down();room.move({touches:[finger(730,350)]});up()
  assert.equal(room.drag,0)
  down();now+=600;up()
  down();room.cancelTouch();up()
  down();room.move({touches:[finger(799,366),finger(790,350)]});up()
  assert.equal(room.flow.frame(now).canSkipReport,true)
  down();now+=60;up();paint()
  assert.equal(room.data.canSkipReport,false)
  assert.equal(room.data.summitReport,true)
  down();up()
  const savedAt=now+clock.duration-clock.forHeight(0).returnAt
  now=savedAt-1;paint()
  assert.equal(room.data.phase,'confirm')
  assert.equal(records.getDashboard().weekCount,0)
  assert.equal(room.data.calendarUnread,false)
  now++;paint();paint()
  assert.equal(room.data.calendarUnread,true)
  assert.equal(records.getDashboard().weekCount,1)
  now+=clock.homeMs;paint()
  assert.equal(room.data.phase,'idle')
  assert.equal(room.data.calendarUnread,true)
  room.openHistory()
  assert.equal(room.data.calendarUnread,false)
})

test('an upward swipe as the hand leaves the closed lid opens exactly one next visit', t => {
  let now = Date.UTC(2026, 11, 8, 6)
  const { mount, records } = nativeRoom(t, () => now)
  const { homeMs } = require('../miniprogram/summit-clock')
  const room = mount()
  const paint = () => room.reflect(room.flow.frame(now))
  room.verticalAction('idle', -160, now)
  const firstId = room.sessionId
  now += ENTER_MS
  room.flow.press(now)
  now += 360
  room.flow.lift(now)
  room.flow.finish(now)
  now += SCULPT_AT_MS
  room.flow.confirm(now)
  now += CONFIRM_MS
  paint()
  assert.equal(room.data.phase, 'summary')
  assert.equal(records.getDashboard().weekCount, 1)
  room.down({ touches: [finger(550)] })
  room.up({ changedTouches: [finger(355)] })
  now += homeMs - 1
  paint()
  assert.equal(room.data.phase, 'summary', 'complete the original camera movement')
  room.down({ touches: [finger(550)] })
  now++
  paint()
  assert.equal(room.data.phase, 'enter')
  assert.notEqual(room.sessionId, firstId)
  room.up({ changedTouches: [finger(355)] })
  assert.equal(room.reopenSwipe, 0, 'two swipes during closure cannot queue a third visit')
  now += ENTER_MS
  paint()
  assert.equal(room.data.phase, 'seated')
  assert.equal(room.data.effortCount, 0)
  assert.equal(records.getDashboard().weekCount, 1)
})

test('calendar Monday alignment, month rollover, and short/long receipt durations', () => {
  const days = [
    { date: '2026-11-29', count: 0 }, { date: '2026-11-30', count: 1 },
    { date: '2026-12-01', count: 3 }, { date: '2026-12-02', count: 2 }
  ]
  const cells = calendar(days)
  assert.equal(cells.filter(cell => cell.blank).length, 6)
  assert.deepEqual(cells.filter(cell => !cell.blank).map(cell => cell.count), [0, 1, 3, 2])
  assert.equal(cells.at(-2).showMonth, true)
  assert.equal(cells.at(-1).today, true)
  assert.equal(interval(9.8), '9秒')
  assert.equal(interval(3599.9), '59分59秒')
  assert.equal(interval(3601.5), '1时0分1秒')
  assert.equal(effort(2075), '2.08')
})
