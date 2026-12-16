const test=require('node:test')
const assert=require('node:assert/strict')
const {shot,projection}=require('../miniprogram/scene/camera')
const {pose,seatedMotion,blendSeatedMotion}=require('../miniprogram/scene/anatomy')
const {jeanWaist}=require('../miniprogram/scene/garment')
const {footAndSlide,wristSection}=require('../miniprogram/scene/actor')

const base={width:390,height:844,phase:'seated',time:18,progress:0}
function joints(f) {
  const r=pose(shot(f).actor,f)
  return r.legs.map(l=>l.knee).concat(r.arms.map(a=>a.wrist))
}
function near(a,b) {
  for(let i=0;i<a.length;i++)assert.ok(Math.hypot(...a[i].map((n,j)=>n-b[i][j]))<1e-6)
}
test('touch, release and the first frame of leaving begin from the preceding pose',()=>{
  near(joints(base),joints({...base,pressed:true,hold:0}))
  for(const ms of [0,28,79,132,1499,1660]) {
    const held={...base,pressed:true,hold:ms/1000}
    const lifted={...base,pressed:false,release:1,releaseHoldMs:ms}
    near(joints(held),joints(lifted))
    assert.ok(Math.abs(seatedMotion(held).tension-seatedMotion(lifted).tension)<1e-9)
    for(const age of [1.4,5.7,6.85]) {
      const late={...lifted,numb:true,numbTime:age,release:.81}
      near(joints(late),joints({...late,phase:'exit',phaseTime:0}))
      const blank={...base,time:27.4}
      near(joints(late),joints({...blank,handMotion:blendSeatedMotion(late,blank,0)}))
      near(joints(blank),joints({...blank,handMotion:blendSeatedMotion(late,blank,1)}))
    }
  }
})
test('the dropped jeans rest on the tile between the slippers while their outer corners sit on the heels',()=>{
  let checked=0
  for(const phase of ['enter','rewind','seated','exit'])for(let i=0;i<=160;i++){
    const f={...base,phase,progress:i/160},state=shot(f)
    if(!state.actor || state.actor.lower<.999)continue
    const waist=jeanWaist(pose(state.actor,f))
    for(const face of [-1,1]){
      for(const u of [-.3,0,.3]) {
        const y=waist.panel(u,face,1)[1]
        assert.ok(y>=0 && y<1.2)
      }
      assert.ok(waist.panel(-1,face,1)[1]>5)
      assert.ok(waist.panel(1,face,1)[1]>5)
    }
    checked++
  }
  assert.ok(checked>250)
})

test('the seated thighs level out and the knees stay bent after the weight settles',()=>{
  function bend(leg) {
    const femur=leg.hip.map((v,i)=>v-leg.knee[i]),shin=leg.ankle.map((v,i)=>v-leg.knee[i])
    const cosine=femur.reduce((s,v,i)=>s+v*shin[i],0)/(Math.hypot(...femur)*Math.hypot(...shin))
    return Math.acos(Math.max(-1,Math.min(1,cosine)))*180/Math.PI
  }
  const rest=pose(shot(base).actor,base).legs
  for(const leg of rest){
    assert.ok(bend(leg)>110 && bend(leg)<133)
    assert.ok(Math.abs(leg.hip[1]-leg.knee[1])<15)
    assert.ok(leg.knee[1]-leg.ankle[1]>45)
  }
  for(let i=830;i<=1000;i++){
    const f={...base,phase:'enter',progress:i/1000},r=pose(shot(f).actor,f)
    for(const [side,leg] of r.legs.entries()){
      assert.ok(bend(rest[side])-bend(leg)<4,'the leg kicked straight after the hips settled')
      near([leg.ankle],[rest[side].ankle])
    }
  }
})

test('the paper hand is banked against the thigh and both sets of toes curl without moving the slides',()=>{
  const idle=pose(shot(base).actor,base),grip=pose(shot(base).actor,{...base,pressed:true,hold:.20})
  assert.ok(idle.arms[1].back[1]>.75 && idle.arms[0].back[1]>.9)
  function foot(leg) {
    let skin,strap
    footAndSlide({atJoint:(_,paint)=>paint(),mark:(points,fill,stroke,width,bias)=>{
      if(bias===.81)skin=points
      if(bias===1.48)strap=points
    }},leg)
    return {skin,strap}
  }
  for(const i of [0,1]){
    const a=foot(idle.localLegs[i]),b=foot(grip.localLegs[i])
    near(a.strap,b.strap)
    const dz=a.skin.map((p,j)=>p[2]-b.skin[j][2])
    assert.ok(Math.max(...dz)>4 && dz.filter(d=>d===0).length>20)
    assert.ok(a.skin.some((p,j)=>b.skin[j][1]-p[1]>4))
  }
})

test('each visible nail keeps its dorsal face toward the seated eye as the toes curl',()=>{
  const state=shot(base)
  const cam=projection(state.cam,base.width,base.height)
  let rest
  for(let ms=0;ms<=150;ms+=5){
    const rig=pose(state.actor,{...base,pressed:true,hold:ms/1000})
    const areas=rig.localLegs.flatMap(leg=>{
      const patches=[]
      footAndSlide({atJoint:(_,draw)=>draw(),mark:(points,fill,stroke,width,depthBias)=>{
        if(depthBias!==.95)return
        const loop=points.map(p=>cam.p(...rig.world(p)))
        // Signed area distinguishes the dorsal surface from its mirror.
        // The two feet have opposite winding in their local coordinates.
        const twiceArea=loop.reduce((sum,a,i)=>{
          const b=loop[(i+1)%loop.length]
          return sum+a[0]*b[1]-a[1]*b[0]
        },0)
        patches.push(-leg.side*twiceArea/2)
      }},leg)
      assert.equal(patches.length,5)
      return patches
    })
    if(ms===0)rest=areas
    areas.forEach((area,i)=>{
      assert.ok(area>rest[i]*.25,`toenail ${i} turned edge-on or reversed after ${ms}ms`)
      if(ms===150)assert.ok(area<rest[i]*.9,'the curled distal phalanx should foreshorten the nail')
    })
  }
})

test('both forearms meet the seated frame at mirrored wrists, with the same wrist width and entry angle',()=>{
  for(const [width,height] of [[320,568],[390,844],[430,932],[844,390]]) {
    const f={...base,width,height},state=shot(f),r=pose(state.actor,f),cam=projection(state.cam,width,height)
    const project=point=>cam.p(...r.world(point))
    const metrics=r.arms.map(arm=>{
      const hand=project(arm.wrist),elbow=project(arm.elbow),ends=wristSection(arm).map(project)
      const slope=(elbow[0]-hand[0])/(elbow[1]-hand[1])
      return {hand,elbow,slope,entryX:hand[0]+slope*(height-hand[1]),
        width:Math.hypot(ends[0][0]-ends[1][0],ends[0][1]-ends[1][1])}
    })
    const [right,left]=metrics
    for(const key of ['hand','elbow']) {
      assert.ok(Math.abs(left[key][0]+right[key][0]-width)<1e-6)
      assert.ok(Math.abs(left[key][1]-right[key][1])<1e-6)
    }
    assert.ok(Math.abs(left.width-right.width)<1e-6)
    assert.ok(Math.abs(left.slope+right.slope)<1e-6)
    assert.ok(Math.abs(left.entryX+right.entryX-width)<1e-6)
    assert.ok(Math.abs(left.slope)>.5)
  }
})

test('a ten-second idle scratch settles, can be interrupted, and keeps the paper in the other hand',()=>{
  const at=seconds=>({...base,idleSeatSeconds:seconds})
  const r=f=>pose(shot(f).actor,f)
  near(joints(at(9.99)),joints(base))
  near(joints(at(10)),joints(base))
  const frame=at(10.94),scratching=r(frame),still=r(base)
  assert.ok(scratching.arms[0].scratch>.99 && scratching.arms[0].wrist[2]-still.arms[0].wrist[2]>4)
  near([scratching.arms[1].wrist],[still.arms[1].wrist])
  const interrupt=age=>({...base,pressed:true,hold:age,idleInterrupted:{seconds:10.94,age}})
  near(joints(frame),joints(interrupt(0)))
  near(joints(interrupt(.28)),joints({...base,pressed:true,hold:.28}))
  near(joints(at(12.2)),joints(base))
})

test('the shortened walk and two-foot pivot land in five alternating steps',()=>{
  const landings=[]
  let previous=[false,false]
  for(let i=0;i<=600;i++){
    const f={...base,phase:'enter',progress:i/1200},state=shot(f)
    if(!state.actor)continue
    const raised=pose(state.actor,f).localLegs.map(l=>l.ankle[1]>9.00001)
    raised.forEach((up,side)=>{if(previous[side] && !up)landings.push(side)})
    previous=raised
  }
  assert.deepEqual(landings,[0,1,0,1,0])
})

test('a fixed-length spine visibly folds toward the knees and stays folded until it leaves view',()=>{
  const sample=q=>{
    const f={...base,phase:'enter',progress:q},state=shot(f),r=pose(state.actor,f)
    const angle=Math.atan2(r.shoulder[2]-r.hip[2],r.shoulder[1]-r.hip[1])*180/Math.PI
    return {r,angle,first:state.actor.first}
  }
  const start=sample(.60),folded=sample(.745)
  assert.ok(start.angle>=10 && start.angle<=15)
  assert.ok(folded.angle>=45 && folded.angle<=52,'make the hip fold clear in the side view')
  assert.ok(folded.r.world(folded.r.shoulder)[2]-start.r.world(start.r.shoulder)[2]>17,
    'the shoulders must move forward in the room, not merely tilt over retreating hips')
  assert.ok(folded.r.headCenter[2]-start.r.headCenter[2]>28,'the head follows the spine toward the feet')
  let previous,rise=0
  for(let i=600;i<=970;i++){
    const {r,angle,first}=sample(i/1000)
    assert.ok(Math.abs(Math.hypot(...r.shoulder.map((v,j)=>v-r.hip[j]))-Math.hypot(49,2))<1e-8)
    if(i<=745 && previous)assert.ok(angle>=previous.angle-1e-8,'do not straighten before sitting')
    if(i>=745 && first<.995)assert.ok(angle>=45,'keep the fold while the torso is still visible')
    if(i<=900 && previous)rise+=Math.max(0,r.shoulder[1]-previous.r.shoulder[1])
    previous={r,angle}
  }
  assert.ok(rise<.02,'the shoulders must not rebound upward during the visible descent')
})

test('the forward fold preserves both arm segment lengths while the hands follow the thighs',()=>{
  const distance=(a,b)=>Math.hypot(...a.map((v,j)=>v-b[j]))
  for(let i=166;i<=1000;i++){
    const f={...base,phase:'enter',progress:i/1000},r=pose(shot(f).actor,f)
    for(const arm of r.arms){
      assert.ok(Math.abs(distance(arm.shoulder,arm.elbow)-34)<1e-8)
      assert.ok(Math.abs(distance(arm.elbow,arm.wrist)-37)<1e-8)
    }
  }
})

test('the free hand stays low and the gripping hand descends without a preparatory lift',()=>{
  let previousWristY,rise=0
  for(let i=625;i<=780;i++){
    const f={...base,phase:'enter',progress:i/1000},r=pose(shot(f).actor,f)
    const [holding,free]=r.arms
    assert.ok(free.wrist[1]<r.hip[1]-16,'the free hand must stay beside the thigh')
    assert.ok(free.forward[1]<-.7 && holding.forward[1]<-.7,'keep the fingers pointing down during the pull')
    const y=r.world(holding.wrist)[1]
    if(previousWristY!==undefined)rise+=Math.max(0,y-previousWristY)
    previousWristY=y
  }
  assert.ok(rise<.1,'the gripping wrist must not lift away while the jeans slide down')
})


test('the weight shift begins before sitting and the first knee bend does not lurch backwards',()=>{
  const sample=q=>{
    const f={...base,phase:'enter',progress:q},state=shot(f),r=pose(state.actor,f)
    return {sit:state.actor.sit,hip:r.world(r.hip),feet:r.legs.map(l=>l.ankle)}
  }
  const stand=sample(.60),ready=sample(.751)
  assert.ok(stand.hip[2]-ready.hip[2]>6 && stand.hip[2]-ready.hip[2]<10,
    'prepare with a small planted shift that leaves room for the shoulders to move forward')
  assert.ok(stand.hip[1]-ready.hip[1]>2 && stand.hip[1]-ready.hip[1]<5)
  near(stand.feet,ready.feet)
  let lo=.751,hi=.82
  for(let i=0;i<30;i++){
    const mid=(lo+hi)/2
    if(sample(mid).sit<.05)lo=mid
    else hi=mid
  }
  const bent=sample((lo+hi)/2)
  assert.ok(ready.hip[2]-bent.hip[2]<12,'the hips must not jump rearward when the knees first soften')
  assert.ok(ready.hip[1]-bent.hip[1]>1.5,'the body lowers during that same beat')
  near(ready.feet,bent.feet)
})
