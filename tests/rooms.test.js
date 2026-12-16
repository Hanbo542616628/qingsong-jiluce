const test=require('node:test')
const assert=require('node:assert/strict')
const {ENTER_MS}=require('../miniprogram/flow')
const {names,wrap,regularCount,festivalRooms}=require('../miniprogram/scene/rooms')
const {shot,roomViews}=require('../miniprogram/scene')

test('each full-size room translates by the finger displacement on a fixed camera',()=>{
  assert.equal(regularCount,11)
  assert.deepEqual(festivalRooms,{christmas:11,spring:12,valentine:13})
  assert.deepEqual(names.slice(regularCount),['雪夜圣诞村','新春灯火院','玫瑰心湖'])
  assert.equal(new Set(names).size,14)
  assert.equal(wrap(-1),13)
  assert.equal(wrap(14),0)
  assert.equal(require('../miniprogram/scene/toilet-styles').styles.length,names.length)
  for(let roomId=0;roomId<names.length;roomId++)for(const sign of [-1,1]){
    const f={phase:'idle',orbitTime:7.6,roomId,width:390,height:844}, to=wrap(roomId+sign)
    for(const t of [.01,.18,.5,.83,.99,1]){
      for(const phase of ['idle','seated']) {
        const {pages,state}=roomViews({...f,phase,roomDrag:sign*t})
        assert.deepEqual(pages.map(p=>p.id),[roomId,to])
        assert.equal(pages[0].offset,-sign*t*f.width)
        assert.ok(Math.abs((pages[1].offset-pages[0].offset)-sign*f.width)<1e-7)
        assert.deepEqual(state.cam,shot({...f,phase}).cam)
        assert.deepEqual(state.cam,shot({...f,phase,roomId:to}).cam)
      }
    }
  }
})

test('idle and seated horizontal gestures stay separate from visits and efforts; cancellation and reload keep the selected room',t=>{
  let now=Date.UTC(2026,11,2,4)
  t.mock.method(Date,'now',()=>now)
  const store=new Map(),sound=[]
  const platform={getStorageInfoSync:()=>({keys:[...store.keys()]}),getStorageSync:k=>store.get(k),
    setStorageSync:(k,v)=>store.set(k,structuredClone(v)),removeStorageSync:k=>store.delete(k),
    getWindowInfo:()=>({statusBarHeight:32,pixelRatio:2}),
    createInnerAudioContext:()=>({play(){sound.push(this.src)},stop(){},destroy(){}}),onNetworkStatusChange(){}}
  const modulePath=require.resolve('../miniprogram/pages/room/index')
  let definition
  global.wx=platform;global.Page=def=>{definition=def}
  delete require.cache[modulePath]
  t.after(()=>{delete global.wx;delete global.Page;delete require.cache[modulePath]})
  require(modulePath)
  function page(){
    const p=Object.create(definition)
    p.data=structuredClone(definition.data);p.setData=patch=>Object.assign(p.data,patch)
    p.onLoad();p.canvas={};p.width=390;p.height=844
    return p
  }
  let p=page()
  const point=(x,y)=>({identifier:1,clientX:x,clientY:y})
  const down=(x,y=400)=>p.down({touches:[point(x,y)]})
  const move=(x,y=400)=>p.move({touches:[point(x,y)]})
  const up=(x,y=400)=>p.up({changedTouches:[point(x,y)]})
  const view=()=>p.sceneView(now)
  function settle(){
    now+=1000
    const result=view()
    assert.equal(Math.abs(result.roomDrag),0)
    return result.roomId
  }
  const initial=view().roomId,previous=wrap(initial-1),next=wrap(initial+1)
  assert.equal(view().fixtureId,initial)
  down(215);move(166)
  assert.ok(view().roomDrag>0 && view().roomDrag<.18)
  up(166);assert.equal(settle(),initial)
  down(135);move(335)
  assert.ok(view().roomDrag<-.45)
  p.cancelTouch();assert.equal(settle(),initial)
  down(135);up(335);assert.equal(settle(),previous)
  assert.equal(p.flow.frame(now).phase,'idle')
  p=page();assert.equal(view().roomId,previous)
  down(300);up(105)
  const lateral=view().roomDrag
  down(180,550);up(180,350)
  assert.equal(view().roomDrag,lateral,'vertical swipe must not advance a partly visible room to its end')
  assert.equal(p.flow.frame(now).phase,'idle')
  p.suspend()
  now+=30000
  p.flow.resume(now)
  assert.equal(view().roomDrag,lateral,'background time must not move either scene')
  now+=90
  assert.ok(view().roomDrag>lateral && view().roomDrag<1)
  assert.equal(settle(),initial)
  assert.equal(p.flow.frame(now).phase,'enter')
  now+=ENTER_MS
  assert.equal(p.flow.frame(now).phase,'seated')
  down(300);now+=1650;move(100)
  assert.ok(view().roomDrag>.4)
  const half=view()
  now+=160
  assert.equal(view().heldPose,half.heldPose,'pose changes while the finger is resting')
  assert.equal(view().decorTime,half.decorTime)
  up(100);assert.equal(settle(),next)
  assert.equal(view().fixtureId,initial)
  p.checkpoint()
  p=page()
  assert.equal(view().fixtureId,initial,'restoring a visit must retain the original seat')
  assert.equal(view().roomId,next)
  assert.equal(p.flow.frame(now).effortCount,0)
  assert.equal(p.flow.frame(now).phase,'seated')
  assert.ok(!sound.some(src=>src.endsWith('/plop.wav')))
  down(160);now+=1600;up(160)
  assert.equal(p.flow.frame(now).effortCount,1)
  assert.equal(sound.filter(src=>src.endsWith('/plop.wav')).length,1)
  assert.equal(p.theme,next)
})
