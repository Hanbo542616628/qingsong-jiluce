const test=require('node:test')
const assert=require('node:assert/strict')
const {shot,projection}=require('../miniprogram/scene/camera')
const {pose}=require('../miniprogram/scene/anatomy')
const {accessClosure}=require('../miniprogram/scene/privacy-stall')
const {createFlow,ENTER_MS,REWIND_MS}=require('../miniprogram/flow')
const {entryTimeAtPose,entryPace,returnTurnPose}=require('../miniprogram/entry-timing')

const base={width:390,height:844,orbitTime:9.6,time:7}
const length=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]))

test('the knees bend through the last part of the pull and rewind through the same poses',()=>{
  const entry=createFlow(),returning=createFlow()
  entry.start(0);returning.start(0)
  assert.ok(returning.rewind(ENTER_MS))
  let jeansDown,kneesMoving,lowerAtKneeBend,weightSettled
  for(let ms=0;ms<ENTER_MS;ms++) {
    const frame=entry.frame(ms),state=shot({...base,...frame})
    if(!state.actor)continue
    const {lower,sit}=state.actor
    if(jeansDown==null && lower>=1)jeansDown=ms
    if(kneesMoving==null && sit>0){kneesMoving=ms;lowerAtKneeBend=lower}
    if(weightSettled==null && sit>=1)weightSettled=ms
  }
  assert.ok(lowerAtKneeBend>.25 && lowerAtKneeBend<.8,'begin bending after the jeans clear the hips')
  assert.ok(kneesMoving<jeansDown && jeansDown<=weightSettled,'finish the reach to the ankles while taking weight on the seat')
  assert.ok(weightSettled-kneesMoving<600,'complete the weight transfer in a single beat')
  assert.ok(weightSettled-jeansDown<250,'sit promptly once the jeans are down')
  assert.ok(ENTER_MS-weightSettled<100)
  for(const elapsed of [0,100,450,1200,2050,2450,ENTER_MS].reverse()) {
    const live=createFlow()
    live.start(0)
    const forward=live.frame(Math.min(elapsed,ENTER_MS-.001))
    const source=Math.min(elapsed,ENTER_MS-.001),pace=entryPace(11)
    const atTurn=entryTimeAtPose(returnTurnPose)
    const age=source>=atTurn ? ENTER_MS-source :
      ENTER_MS-atTurn+(atTurn-source)*pace.rewindMs/ENTER_MS
    const ms=ENTER_MS+age
    const reverse=returning.frame(ms)
    if(reverse.phase==='idle')continue
    assert.ok(Math.abs(forward.progress+reverse.progress-1)<1e-8)
  }
  for(const phase of ['enter','rewind']){
    const old=createFlow({version:7,phase,time:1800,phaseAge:1400,orbitBase:0,
      startedAt:0,seatedAt:0,finishAt:1800,efforts:[]})
    assert.equal(old.frame(9000).progress,1400/(phase==='enter'?3450:2600))
    assert.equal(old.snapshot(9000).version,7)
  }
  assert.equal(entryTimeAtPose(.445),.445*3450,'pivot contacts retain their cadence')
})

test('the pull-up and outward turn advance one authored pose per display refresh',()=>{
  const {sourceMotionTime,indexAt}=require('../miniprogram/scene/motion-player')
  const art=require('../miniprogram/scene/clear-motion-data')
  const pace=entryPace(11),dt=1000/art.fps
  const flow=createFlow()
  flow.start(0)
  flow.finish(ENTER_MS)
  const legacy=createFlow({...flow.snapshot(ENTER_MS),alignedReturn:false})
  function skips(playback,base,start,end){
    let previous,misses=0
    for(let n=0;start+n*dt<=end;n++){
      const f=playback.frame(base+start+n*dt),{name,sourceMs}=sourceMotionTime(f,pace)
      const index=indexAt(art.streams[name],sourceMs,art.fps)
      if(previous && name===previous.name)misses+=Math.max(0,Math.abs(index-previous.index)-1)
      previous={name,index}
    }
    return misses
  }
  legacy.frame(ENTER_MS)
  for(const offset of [0,3,8,12]){
    assert.ok(skips(legacy,ENTER_MS,80+offset,1400)>0,'the old compressed return skips source poses')
    assert.equal(skips(flow,ENTER_MS,80+offset,1400),0,'rise and lift retain every authored pose')
    assert.equal(skips(flow,ENTER_MS,1590+offset,2240),0,'the outward step uses its own 60 Hz clock')
  }
  assert.equal(legacy.frame(ENTER_MS+pace.rewindMs).phase,'idle','existing in-flight drafts keep their duration')
  assert.equal(flow.frame(ENTER_MS+REWIND_MS).phase,'idle')
})

test('the untouched-seat return retraces the camera and dressing before turning toward the door',()=>{
  for(let i=0;i<=150;i++) {
    const rewind={...base,phase:'rewind',progress:i/150}
    const entering={...base,phase:'enter',progress:1-rewind.progress}
    const state=shot(rewind),reference=shot(entering)
    assert.deepEqual(state.cam,reference.cam)
    assert.equal(state.open,reference.open)
    assert.equal(accessClosure(rewind),accessClosure(entering))
    if(!state.actor)continue
    if(entering.progress<.445){
      assert.equal(state.actor.lower,0)
      assert.equal(state.actor.sit,0)
      continue
    }
    assert.deepEqual(state,reference)
    const a=pose(state.actor,rewind),b=pose(reference.actor,entering)
    assert.deepEqual(a.arms,b.arms)
    assert.deepEqual(a.legs,b.legs)
  }
  assert.deepEqual(shot({...base,phase:'rewind',progress:1}),shot({...base,phase:'idle'}))
})

test('reaching for the jeans keeps the knee and forearm in proportion to the planted slipper',()=>{
  for(const [width,height] of [[320,568],[390,844],[430,932],[844,390]]) {
    const visit=createFlow()
    visit.start(0)
    visit.finish(ENTER_MS)
    let reachFrames=0,gripFrames=0
    for(let ms=0;ms<REWIND_MS;ms+=8) {
      const f={...visit.frame(ENTER_MS+ms),width,height},s=shot(f)
      if(s.actor.lower<.85)break
      if(s.actor.waistReach<.2)continue
      const body=pose(s.actor,f),view=projection(s.cam,width,height)
      const project=point=>view.p(...body.world(point))
      const leg=body.localLegs[0],arm=body.arms[0]
      const [x,,z]=leg.ankle
      // A fixed instep-width span on the sole measures local magnification.
      // This catches perspective changes even when 3D bone lengths are exact.
      const shoeWidth=length(project([x-10,3,z+10]),project([x+10,3,z+10]))
      const shin=length(project(leg.knee),project(leg.ankle))
      assert.ok(shin/shoeWidth<4.6,'the near knee rushed away from its planted foot')
      reachFrames++
      if(s.actor.grab<.65)continue
      const forearm=length(project(arm.elbow),project(arm.wrist))
      assert.ok(forearm/shoeWidth<6.5,'the gripping arm enlarged over the waistband')
      gripFrames++
    }
    assert.ok(reachFrames>20 && gripFrames>10)
  }
})

test('the dressed departure faces its travel and each planted slipper stays put',()=>{
  let previous,planted=0,walking=0
  for(let i=0;i<=560;i++){
    const q=.445-i*.0005
    const frame={...base,phase:'rewind',progress:1-q}
    const state=shot(frame)
    if(!state.actor)continue
    const actor=state.actor,body=pose(actor,frame)
    if(previous){
      const dx=actor.bodyX-previous.actor.bodyX,dz=actor.bodyZ-previous.actor.bodyZ
      if(Math.hypot(dx,dz)>.001){
        assert.ok((Math.sin(actor.yaw)*dx+Math.cos(actor.yaw)*dz)/Math.hypot(dx,dz)>.999,
          'the walker must face toward the doorway')
        walking++
      }
      for(let leg=0;leg<2;leg++){
        const a=previous.body.legs[leg].ankle,b=body.legs[leg].ankle
        if(Math.abs(a[1]-9)<1e-8 && Math.abs(b[1]-9)<1e-8){
          assert.ok(length(a,b)<1e-7,'a planted slipper moved across the floor')
          planted++
        }
      }
    }
    previous={actor,body}
  }
  assert.ok(walking>100 && planted>300)
})

test('a late knee tremor or thigh rub starts the empty-seat rewind from the seated pose',()=>{
  let caughtRub=false,caughtTremor=false
  for(let i=0;i<100;i++) {
    const seat={...base,phase:'seated',numb:true,numbTime:i/10}
    const rest=shot(seat),body=pose(rest.actor,seat)
    caughtRub ||= body.rub>.7
    caughtTremor ||= body.legTremor>.7
    const start={...seat,phase:'rewind',progress:0}
    const scene=shot(start),posed=pose(scene.actor,start)
    for(const [j,arm] of posed.arms.entries())assert.ok(length(arm.wrist,body.arms[j].wrist)<1e-9)
    for(const [j,leg] of posed.legs.entries())assert.ok(length(leg.knee,body.legs[j].knee)<1e-9)
    for(const point of body.legs.map(l=>l.knee)) {
      const a=projection(scene.cam,base.width,base.height).p(...point)
      const b=projection(rest.cam,base.width,base.height).p(...point)
      assert.ok(length(a,b)<1e-8)
    }
  }
  assert.ok(caughtRub && caughtTremor)
})
