const assert = require('node:assert/strict')
const test = require('node:test')
const { createFlow, ENTER_MS, EXIT_MS, REWIND_MS } = require('../miniprogram/flow')
const { entryTimeAtPose,entryPoseAtTime } = require('../miniprogram/entry-timing')
const { beats } = require('../miniprogram/exit-beats')
const { shot, projection } = require('../miniprogram/scene/index')
const { pose, THIGH, SHIN } = require('../miniprogram/scene/anatomy')
const { jeanWaist } = require('../miniprogram/scene/garment')
const { sceneGraph } = require('../miniprogram/scene/figure')
const { styles, rim } = require('../miniprogram/scene/toilet-styles')
const { lidContact } = require('../miniprogram/scene/fixtures')
const { closeHand } = require('../miniprogram/scene/actor')
const { SCULPT_AT_MS, CONFIRM_MS, closing } = require('../miniprogram/exit-beats')

function frame(phase, progress = 0, orbitTime = 0) {
  const phaseTime = (phase==='enter' ? entryTimeAtPose(progress) : progress*(phase==='exit' ? EXIT_MS : ENTER_MS))/1000
  return {
    phase, progress, phaseTime, orbitTime, width: 390, height: 844,
    time: orbitTime + phaseTime, elapsed: 35 + phaseTime,
    pressed: false, hold: 0, release: 0, impact: 0, numb: false
  }
}

const radians = degrees => degrees * Math.PI / 180

test('the hand starts pressing on contact and the real visit reaches the receipt in one brisk stroke',()=>{
  const flow=createFlow()
  flow.start(0);flow.press(ENTER_MS);flow.lift(ENTER_MS+240);flow.finish(ENTER_MS+400)
  const tap=ENTER_MS+400+SCULPT_AT_MS
  assert.ok(flow.confirm(tap))
  const state=ms=>shot({...flow.frame(tap+ms),width:390,height:844})
  const times=require('../miniprogram/summit-clock')
  assert.equal(state(times.contact).hand,0)
  assert.equal(state(times.handStart).open,1)
  assert.ok(Math.abs(state((times.handStart+times.press)/2).hand-.5)<1e-8)
  assert.equal(state(times.press).hand,1)
  assert.equal(state(times.press).open,1)
  assert.ok(Math.abs(state((times.press+times.duration)/2).open-.5)<1e-8)
  assert.equal(flow.frame(tap+times.duration-1).session,null)
  assert.ok(flow.frame(tap+times.duration).session)
  assert.equal(state(times.duration).open,0)
})

test('the actual drawn fingertip stays on each visible lid from first contact to flush', () => {
  for (const [width,height] of [[320,568],[390,844],[430,932],[844,390]]) {
    const base={width,height,interactiveStool:true,visibleClosure:true,orbitTime:22}
    const sample=(phase,progress)=>shot({...base,phase,progress})
    assert.deepEqual(sample('sculpt',1),sample('confirm',0))
    assert.deepEqual(sample('confirm',1),sample('summary',0))
    assert.deepEqual(sample('summary',1),sample('idle',0))
    for(let id=0;id<styles.length;id++) {
      let previous=1
      for(let frame=0;frame<=144;frame++) {
        const q=frame/144, s=sample('confirm',q)
        assert.ok(s.open<=previous && s.open>=0)
        previous=s.open
        if(q<closing.handContact)continue
        assert.equal(s.hand,1)
        const cam=projection(s.cam,width,height),target=cam.p(...lidContact(id,s.open))
        assert.ok(target[0]>12 && target[0]<width-12 && target[1]>12 && target[1]<height-12)
        // Transform the actual middle-finger pad traced by the drawing path.
        let wrist,angle,k,pad
        const ctx={save(){},restore(){},beginPath(){},closePath(){},fill(){},stroke(){},
          moveTo(){},lineTo(){},bezierCurveTo(){},
          translate(x,y){wrist=[x,y]},rotate(v){angle=v},scale(v){k=v},
          quadraticCurveTo(a,b,x,y) {
            if(x===0 && y===-19)pad=[wrist[0]+19*k*Math.sin(angle),wrist[1]-19*k*Math.cos(angle)]
          }}
        closeHand(ctx,cam,s.open,s.hand,id)
        assert.ok(pad && Math.hypot(target[0]-pad[0],target[1]-pad[1])<1e-6,
          'finger slipped off lid '+id+' at '+Math.round(q*CONFIRM_MS)+'ms')
      }
    }
  }
})

test('a thigh face and its silhouette continue to the near plane when the hip passes the camera', () => {
  const view=projection({a:0,tilt:0,roll:0,x:0,y:0,z:0,lens:.01,k:1,center:.5},400,600)
  let path=[]
  const fills=[],strokes=[]
  const context={beginPath(){path=[]},moveTo(x,y){path.push([x,y])},lineTo(x,y){path.push([x,y])},
    closePath(){},fill(){fills.push(path)},stroke(){strokes.push(path)}}
  const graph=sceneGraph(context,view,{world:p=>p,yaw:0})
  const quad=[[-5,-20,70],[5,-20,70],[5,-60,110],[-5,-60,110]]
  graph.mark(quad,'#ffc894')
  graph.mark([quad[0],quad[3]],null,'#30243f')
  graph.flush()
  assert.equal(fills.length,1)
  assert.equal(strokes.length,1)
  assert.equal(fills[0].length,4)
  const end=view.p(-5,-35,85)
  assert.ok(fills[0].some(p=>Math.hypot(p[0]-end[0],p[1]-end[1])<1e-7))
  assert.ok(Math.hypot(strokes[0][1][0]-end[0],strokes[0][1][1]-end[1])<1e-7)
})

test('the waiting camera travels back and forth at a low angle, without crossing behind the cistern', () => {
  const bearings = []
  let reversals = 0
  let direction = 0
  for (let second = 0; second <= 180; second += .1) {
    const cam = shot(frame('idle', 0, second)).cam
    assert.ok(Math.abs(cam.a) < Math.PI / 2, 'camera moved behind the front plane')
    assert.ok(cam.tilt > 0 && cam.tilt < radians(40), 'opening shot should be more level than the previous 52°')
    if (bearings.length) {
      const delta = cam.a - bearings[bearings.length - 1]
      assert.ok(Math.abs(delta) < radians(1.5), 'abrupt change of waiting bearing')
      if (Math.abs(delta) > 1e-7) {
        const nextDirection = Math.sign(delta)
        if (direction && nextDirection !== direction) reversals++
        direction = nextDirection
      }
    }
    bearings.push(cam.a)
  }
  const arc = Math.max(...bearings) - Math.min(...bearings)
  assert.ok(arc > radians(10) && arc <= radians(200))
  assert.ok(reversals >= 2, 'the camera never reversed')
})

test('the seated eye lowers toward the slippers, settles, then makes three progressively smaller swings', () => {
  const rest = shot(frame('seated')).cam
  assert.ok(rest.tilt > radians(30) && rest.tilt < radians(70), 'angle above horizontal')
  const samples = Array.from({ length: Math.round(beats.swingEnd*1000)+1 }, (_, i) => shot(frame('exit', i/1000)).cam)
  assert.ok(Math.abs(samples[0].k - rest.k) < 1e-8)
  assert.ok(samples.at(-1).k > rest.k * 1.025, 'the lens should move in during wiping')
  const eyeHeight = cam => cam.y + Math.sin(cam.tilt)/cam.lens
  const low = samples[Math.round(beats.leanEnd*1000)]
  assert.ok(eyeHeight(rest)-eyeHeight(low)>24, 'the physical eye must descend appreciably')
  assert.ok(low.tilt>radians(70), 'look down to the slippers on the floor')
  let previousHeight = eyeHeight(rest)
  samples.slice(0,Math.round(beats.swingStart*1000)+1).forEach(cam=>{
    assert.ok(eyeHeight(cam)<=previousHeight+1e-8, 'the eye must lower before swaying')
    assert.ok(Math.abs(cam.roll)<1e-8)
    previousHeight=eyeHeight(cam)
  })
  const lobes = []
  for (const cam of samples) {
    const roll = cam.roll || 0
    if (Math.abs(roll) < radians(.15)) continue
    const sign = Math.sign(roll)
    if (lobes.at(-1)?.sign !== sign) lobes.push({sign,peak:0})
    lobes.at(-1).peak=Math.max(lobes.at(-1).peak,Math.abs(roll))
    // A transverse grout line must rotate by the measured roll; the inverse
    // used by the tile renderer must still recover the same world coordinates.
    const view = projection(cam,390,844)
    const a = view.p(0,0,0), b = view.p(view.ca,0,-view.sa)
    assert.ok(Math.abs(Math.atan2(b[1]-a[1],b[0]-a[0]) - roll) < 1e-8)
    const floor = view.floorAt(...view.p(29,0,73))
    assert.ok(Math.hypot(floor[0]-29,floor[1]-73) < 1e-8)
  }
  assert.equal(lobes.length, 6, 'three pendulum cycles each have two alternating sides')
  assert.ok(lobes[0].peak>lobes[2].peak && lobes[2].peak>lobes[4].peak && lobes[4].peak>radians(3))
})

test('the camera holds on the open bowl through the reveal before the hand closes the lid',()=>{
  const reveal=shot(frame('exit',beats.revealStart))
  for(let p=beats.revealStart;p<beats.revealEnd;p+=.001){
    const state=shot(frame('exit',p))
    assert.deepEqual(state.cam,reveal.cam)
    assert.equal(state.open,1)
    assert.equal(state.actor,null)
  }
  const touch=shot(frame('exit',beats.closeStart))
  assert.equal(touch.open,1)
  assert.equal(touch.hand,1)
  const half=shot(frame('exit',(beats.closeStart+beats.lidClosed)/2))
  assert.ok(Math.abs(half.open-.5)<1e-8 && half.hand===1)
  assert.equal(shot(frame('exit',beats.lidClosed)).open,0)
})

function separation(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
}

test('entry plants the feet and turns the camera behind the wearer before the first pull', () => {
  for (const orbit of [0,13,26,39]) {
    const shots = Array.from({ length:1001 }, (_,i)=>shot(frame('enter',i/1000,orbit)))
    const pulling = shots.findIndex(s=>s.actor && s.actor.lower > .002)
    const bending = shots.findIndex(s=>s.actor && s.actor.sit > .005)
    assert.ok(pulling > 0 && pulling < bending, 'the pull must begin while standing')
    const stand = shots[pulling-1]
    assert.ok(Math.abs(stand.actor.yaw) < radians(1), 'waist should remain covered until the wearer faces the sitting direction')
    assert.ok(stand.actor.walk > .999, 'feet are still approaching while lowering the waistband')
    assert.ok(stand.cam.a < -radians(100), 'the camera must already be behind the shoulder before the waist descends')
    for(const {cam,actor} of shots.slice(pulling,721)) {
      assert.ok(Math.cos(cam.a-actor.yaw)<0,'the front of the lowering jeans became visible')
      if(cam.lens>0) {
        const eyeZ=cam.z+Math.cos(cam.a)*Math.cos(cam.tilt)/cam.lens
        assert.ok(eyeZ<actor.bodyZ,'the physical eye passed the rear of the wearer during undressing')
      }
    }
    const cameraTurns = shots.findIndex((s,i)=>i >= pulling && Math.abs(s.cam.a - stand.cam.a) > radians(3))
    assert.ok(cameraTurns > 0 && cameraTurns < bending, 'camera should already turn before the hips start to descend')
    assert.ok(shots[cameraTurns].actor.lower < .30, 'camera waited until the trousers were too far down')
    const sideView = shots.findIndex((s,i)=>i >= pulling && Math.abs(s.cam.a - stand.cam.a) > radians(65))
    assert.ok(sideView>bending && sideView<880,
      'the eye should pass the shoulder after the forward bend has been shown')
  }
})

for(const returning of [false,true]) {
  const label=returning?'an untouched down-swipe lifts':'entry lowers'
  test(label+' the actual denim edge in the closed hand for the whole stroke',()=>{
    const flow=createFlow()
    flow.start(0)
    if(returning) {
      // finish is the action fired by a down-swipe on the untouched seat.
      assert.ok(flow.finish(ENTER_MS))
      assert.equal(flow.frame(ENTER_MS).phase,'rewind')
    }
    const start=returning?ENTER_MS:0, duration=returning?REWIND_MS:ENTER_MS
    let openAtWaist=false,openAtAnkles=false,previousLower,feet,firstRim,lastRim,pooledRim
    const travel=[]
    for(let age=0;age<=duration;age+=4) {
      const f={...flow.frame(start+age),width:390,height:844}
      const state=shot(f)
      if(!state.actor)continue
      const r=pose(state.actor,f),arm=r.arms[0]
      if(previousLower!==undefined) {
        const change=(r.lower-previousLower)*(returning?-1:1)
        assert.ok(change>=-1e-8 && change<.04,'denim reversed or jumped between adjacent 4 ms samples')
      }
      previousLower=r.lower
      // Measure the contact inside the bent fingers against the rendered side
      // seam, independently of the grip target that drives the wrist solver.
      const pinch=arm.wrist.map((v,i)=>v-4.1*arm.across[i]+14*arm.forward[i]-.6*arm.back[i])
      const rim=jeanWaist(r).rim(-1,1)
      const gap=separation(pinch,rim)
      if(r.lower<=0 || r.lower>=1) {
        if(r.lower===1) {
          const onFloor=r.world(rim)
          if(!pooledRim)pooledRim=onFloor
          assert.ok(separation(onFloor,pooledRim)<.01,'pooled denim moved while the hand was still reaching or returning')
        }
        if(arm.hook>.1 && arm.hook<.9 && gap<.12) {
          if(r.lower===0)openAtWaist=true
          if(r.lower===1)openAtAnkles=true
        }
        continue
      }
      travel.push(r.lower)
      assert.ok(arm.hook>.999,'the waistband is moving before the fingers close or after they release')
      assert.ok(gap<.12,'the right-hand pinch left the top of the actual waistband')
      for(const a of r.arms) {
        assert.ok(Math.abs(separation(a.shoulder,a.elbow)-34)<1e-6,'upper arm changed length')
        assert.ok(Math.abs(separation(a.elbow,a.wrist)-37)<1e-6,'forearm stretched to reach the cloth')
      }
      if(!feet)feet=r.legs.map(l=>l.ankle)
      for(let j=0;j<2;j++)assert.ok(separation(feet[j],r.legs[j].ankle)<.01,'a planted slipper slid')
      const worldRim=r.world(rim)
      if(!firstRim)firstRim=worldRim
      lastRim=worldRim
    }
    assert.ok(travel.length>50 && Math.min(...travel)<.01 && Math.max(...travel)>.99,'sample the entire stroke')
    assert.ok(openAtWaist && openAtAnkles,'allow the fingers to reach and release at both resting positions')
    assert.ok((lastRim[1]-firstRim[1])*(returning?1:-1)>35,'the waist must travel down and back up in the room')
  })
}

test('the feet are planted before the pull and remain on their marks while the seated body accepts its weight', () => {
  const standing=frame('enter',.445), first=pose(shot(standing).actor,standing)
  const seated=frame('seated'), rest=pose(shot(seated).actor,seated)
  let lowest=Infinity
  for(let i=445;i<=1000;i++) {
    const f=frame('enter',i/1000),r=pose(shot(f).actor,f)
    for(let foot=0;foot<2;foot++)assert.ok(separation(r.legs[foot].ankle,first.legs[foot].ankle)<.001)
    lowest=Math.min(lowest,r.hip[1])
    if(i===1000)assert.ok(separation(r.hip,rest.hip)<.001)
  }
  assert.ok(rest.hip[1]-lowest>.4 && rest.hip[1]-lowest<2.4)
})

test('each themed lid covers the shared point used by the closing hand', () => {
  const contours=new Set()
  for(const style of styles) {
    const profile=rim(style.shape,63,78,76.3)
    contours.add(JSON.stringify(profile))
    // Closing fingers contact the surface 43 units sideways, 117 ahead of the hinge.
    const x=43,z=117
    let inside=false
    for(let i=0,j=profile.length-1;i<profile.length;j=i++){
      const [ax,az]=profile[i],[bx,bz]=profile[j]
      if((az>z)!==(bz>z) && x<(bx-ax)*(z-az)/(bz-az)+ax)inside=!inside
    }
    assert.ok(inside,'closing fingers miss the '+style.shape+' lid')
  }
  assert.equal(contours.size,styles.length,'two fixtures have identical contours')
})

test('after five seated minutes the knees alternate short tremors with fully still intervals', () => {
  const flow = createFlow()
  flow.start(0)
  flow.frame(ENTER_MS)
  const windows = []
  let shaking
  let reachesThigh = false
  // Compare actual knee positions to the same pose without numbness. Sampling
  // the envelope alone would miss movement left running elsewhere in the rig.
  for (let ms = 298000; ms <= 390000; ms += 25) {
    const f = { ...flow.frame(ENTER_MS + ms), width:390, height:844 }
    const s = shot(f), moving = pose(s.actor,f), rest = pose(s.actor,{ ...f,numb:false,numbTime:0 })
    const motion = moving.legs.some((leg,i)=>separation(leg.knee,rest.legs[i].knee) > 1e-6)
    if (ms <= 300000) assert.equal(motion,false,'legs moved before five full seated minutes')
    moving.legs.forEach((leg,i)=>assert.ok(separation(leg.ankle,rest.legs[i].ankle) < 1e-6,'a tremor displaced the planted slipper'))
    if (moving.rub > .65 && moving.arms.some((arm,i)=>separation(arm.wrist,rest.arms[i].wrist) > 3)) reachesThigh = true
    if (shaking !== motion) {
      windows.push({ moving:motion, start:ms, end:ms })
      shaking = motion
    }
    windows.at(-1).end = ms
  }
  const bursts = windows.filter(w=>w.moving)
  const pauses = windows.slice(1,-1).filter(w=>!w.moving && w.end-w.start >= 3000)
  assert.ok(bursts.length >= 2,'no recurring knee movement')
  assert.ok(pauses.length >= 2,'missing multi-second stationary intervals between bursts')
  assert.ok(bursts.every(w=>w.end-w.start < 4500),'one tremor lasts too long to read as a short burst')
  assert.ok(bursts.reduce((sum,w)=>sum+w.end-w.start,0) < 35000,'the legs spend too much time trembling')
  assert.ok(reachesThigh,'the hand never leaves its resting pose to rub the thigh')
})

test('thigh and shin lengths stay fixed through entry, seated poses and wiping; feet stay planted for all three swings', () => {
  const restFrame = frame('seated')
  const rest = pose(shot(restFrame).actor, restFrame)
  // Widest D-shaped seat section in fixtures.js, centered on z=11.
  const frontLip = 11 + 80
  for (const leg of rest.legs) {
    assert.ok(leg.ankle[2] > frontLip, 'slipper is under the bowl instead of on the floor in front')
    assert.ok(leg.knee[2] > frontLip - 15, 'knees stayed over the middle of the water')
  }
  for (const phase of ['enter', 'seated', 'exit']) {
    for (let step = 0; step <= 200; step++) {
      const f = frame(phase, step / 200)
      const actor = shot(f).actor
      if (!actor) continue
      const body = pose(actor, f)
      body.legs.forEach((leg, i) => {
        assert.ok(Math.abs(separation(leg.hip,leg.knee) - THIGH) < 1e-6, 'thigh length changed')
        assert.ok(Math.abs(separation(leg.knee,leg.ankle) - SHIN) < 1e-6, 'shin length changed')
        if (phase === 'exit' && f.progress <= beats.swingEnd) {
          for (const joint of ['hip','knee','ankle']) {
            assert.ok(separation(leg[joint], rest.legs[i][joint]) < 1e-6, 'wipe moved ' + joint)
          }
        }
        if (phase === 'exit' && f.progress < beats.swingEnd+.082)
          assert.ok(separation(leg.ankle,rest.legs[i].ankle)<1e-6,'a planted foot slid during the rise')
      })
    }
  }
})

test('the head stays centered on the turning shoulders and follows their forward axis', () => {
  for (let step = 0; step <= 120; step++) {
    const f = frame('enter', step / 120)
    const actor = shot(f).actor
    if (!actor) continue
    const body = pose(actor, f)
    const [right, left] = body.shoulders
    const center = right.map((v,i) => (v + left[i]) / 2)
    const dx = body.headCenter[0] - center[0], dz = body.headCenter[2] - center[2]
    const lateral = dx * Math.cos(body.yaw) - dz * Math.sin(body.yaw)
    const forward = dx * Math.sin(body.yaw) + dz * Math.cos(body.yaw)
    assert.ok(Math.abs(lateral) < 1e-6, 'head slid sideways off the shoulders')
    assert.ok(forward >= 0, 'head moved behind the shoulder line')
    assert.ok(body.headCenter[1] > center[1], 'head belongs above the shoulder line')
  }
})

test('the crop never contains the full wearer through entry, sitting, wiping, or leaving', () => {
  const sizes = [[320,568],[390,844],[430,932],[844,390]]
  for (const [width,height] of sizes) {
    for (const orbitTime of [0,13,26,39]) {
      for (const [phase,duration] of [['idle',0],['enter',ENTER_MS],['seated',0],['exit',EXIT_MS],['summary',900]]) {
        const steps = Math.ceil(duration * 60 / 1000)
        for (let step = 0; step <= steps; step++) {
          const clock=steps ? step/steps : 0
          const q=phase==='enter' ? entryPoseAtTime(clock*duration) : clock
          const f = { ...frame(phase,q,orbitTime), width, height }
          const state = shot(f)
          if (!state.actor) continue
          const cam = projection(state.cam,width,height), rig = pose(state.actor,f)
          // The first-person renderer no longer draws the outside head or
          // torso after their verified zero-pixel handoff. Before it, test
          // the rotated crown and head extremities, not only the skull centre:
          // a centre can enter the frame while half the head remains cropped.
          if(rig.first>=.995)continue
          const headPoints=[[-2,23.7,-.8],[-23,0,0],[23,0,0],[0,0,19],[0,0,-19]]
            .map(p=>rig.world(rig.head.map((v,i)=>v+rig.rotateTorso(p)[i])))
          const landmarks = [...headPoints,...rig.shoulders,...rig.legs.map(l=>l.ankle)]
          const complete = landmarks.every(p=>{
            const [x,y] = cam.p(...p)
            return cam.inFront(...p) && x>=0 && x<width && y>=0 && y<height
          })
          assert.ok(!complete, `whole wearer can fit at ${width}×${height} ${phase} frame ${step}/${steps}, idle ${orbitTime}s`)
        }
      }
    }
  }
})
