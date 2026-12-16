const { clamp, ease, mix } = require('./ink')
const { waistbandGrip } = require('./garment')
const { entryFrame, approach, departure } = require('./camera')

const THIGH = 62, SHIN = 55
// Hot mesh operations use triples. Keep the fourth component of projected
// points when interpolating the near plane and bands of colour.
const add = (a,b) => a.length===3 ? [a[0]+b[0],a[1]+b[1],a[2]+b[2]] : a.map((v,i)=>v+b[i])
const sub = (a,b) => a.length===3 ? [a[0]-b[0],a[1]-b[1],a[2]-b[2]] : a.map((v,i)=>v-b[i])
const scale = (a,s) => a.length===3 ? [a[0]*s,a[1]*s,a[2]*s] : a.map(v=>v*s)
const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const unit = a => scale(a,1/((a.length===3 ? Math.hypot(a[0],a[1],a[2]) : Math.hypot(...a))||1))
function lerp(a,b,t) {
  if(a.length===3)return [mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)]
  if(a.length===4)return [mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t),mix(a[3],b[3],t)]
  return a.map((v,i)=>mix(v,b[i],t))
}
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]

// Intersect two bone-length spheres; the pole chooses the anterior knee
// or the outside elbow. The planted endpoint remains in the same world position.
function jointBetween(start, end, lengthA, lengthB, pole) {
  const diagonal = sub(end,start), axis = unit(diagonal)
  const distance = clamp(Math.hypot(...diagonal), .001, lengthA+lengthB-.001)
  const along = (lengthA*lengthA-lengthB*lengthB+distance*distance)/(2*distance)
  const height = Math.sqrt(Math.max(0,lengthA*lengthA-along*along))
  const bend = unit(sub(pole,scale(axis,dot(pole,axis))))
  return add(start,add(scale(axis,along),scale(bend,height)))
}

// Each time window contains a short spasm, then several seconds of stillness.
// The clock is seated wall time, so resuming a visit restores the current gesture.
function numbGestures(seconds) {
  const slot = Math.floor(seconds / 18), local = seconds - slot * 18
  const seed = Math.imul(slot + 17, 2654435761) >>> 0
  const start = (seed % 470) / 100
  const span = 1.25 + ((seed >>> 12) % 80) / 100
  const pulse = (at, length) => ease(at, at + .28, local) * (1 - ease(at + length - .4, at + length, local))
  return {
    legTremor: pulse(start, span),
    rub: slot % 3 === 0 || (slot % 3 === 2 && seed % 2 === 0) ? pulse(start + 3.2, 2.7) : 0
  }
}

function idleScratch(seconds) {
  if (!(seconds>=10)) return {reach:0,stroke:0}
  const age=(seconds-10)%21
  const reach=ease(0,.40,age)*(1-ease(1.64,2.14,age))
  // Three short rakes, with the fingertips planted before the first one.
  const stroke=ease(.36,.51,age)*(1-ease(1.49,1.67,age))*Math.sin((age-.42)*Math.PI*5)
  return {reach,stroke}
}

function seatedMotion(f) {
  if (f.handMotion) return f.handMotion
  const weight = f.phase==='seated' ? 1
    : f.phase==='exit' ? 1-ease(0,.28,f.phaseTime ?? (f.progress || 0)*6.4) : f.seatedMotion || 0
  const age = Math.max(0,f.numbTime ?? (f.elapsed || 0)-300)
  const {legTremor,rub}=weight && f.numb ? numbGestures(age) : {legTremor:0,rub:0}
  const held = ease(0,.13,f.hold || 0)
  const release = f.release || 0
  const releaseStrength = ease(0,.13,(f.releaseHoldMs ?? 130)/1000)
  const tension = weight*Math.max(f.pressed ? held : 0, releaseStrength*ease(.5,1,release))
  // The dip begins after release, at the position the hand last held.
  const relax=weight*releaseStrength*release*release*ease(0,.2,1-release)
  const knees=legTremor*weight, rubWeight=rub*weight
  const interrupted=f.idleInterrupted
  const scratch=idleScratch(interrupted ? interrupted.seconds+interrupted.age : f.idleSeatSeconds)
  const contact=weight*(1-rubWeight)*(interrupted ? 1-ease(0,.28,interrupted.age) : 1)
  return { tension, relax, rub:rubWeight, legTremor:knees,
    scratch:contact*scratch.reach,scratchStroke:contact*scratch.stroke,
    tremorLeft:knees*Math.sin(age*24-.8),tremorRight:knees*Math.sin(age*24+.8),
    kneadOffset:rubWeight*(1-tension)*(Math.sin(age*6)*2-7),
    handShake:tension*Math.sin((f.time || 0)*42) }
}

function blendSeatedMotion(held,live,t) {
  const start=seatedMotion(held),end=seatedMotion(live),blended={}
  for (const key of Object.keys(end)) blended[key]=mix(start[key],end[key],t)
  return blended
}

// Alternating weight transfers cover the walk and the final pivot.
// At each landing the whole slipper keeps its world-space position and
// heading until its next lift. The same marks work on the return journey.
function stepClock(q) {
  const {walk,turn}=approach(q)
  return walk*3+turn*2
}
const footprints=[-1,1].map(side=>{
  const marks=[]
  function landedAt(target) {
    let lo=.065,hi=.445
    for(let i=0;i<24;i++) {
      const mid=(lo+hi)*.5
      if(stepClock(mid)<target)lo=mid
      else hi=mid
    }
    return mark(hi)
  }
  function mark(q) {
    const a=approach(q),width=mix(16,29,ease(.26,.439,q))
    return {x:a.x+side*width*Math.cos(a.yaw),z:a.z-side*width*Math.sin(a.yaw),yaw:a.yaw}
  }
  for (let step=0;step<5;step++) marks.push(landedAt(step>=3 ? 5 : step+1.5))
  // The camera joins a walk already in progress: the first support foot
  // is ahead of the pelvis, so it can carry the weight until the next step.
  return {start:side>0 ? landedAt(.5) : mark(.065),marks}
})
function steppingFoot(q,state,side) {
  const phase=stepClock(q),i=Math.min(4,Math.floor(phase)),u=phase-i
  const moving=(i%2===0)===(side<0)
  const footprint=footprints[side<0?0:1]
  const last=i-(moving?2:1)
  const start=last>=0?footprint.marks[last]:footprint.start
  const end=moving?footprint.marks[i]:start
  const blend=ease(0,1,u),dx=mix(start.x,end.x,blend)-state.bodyX,dz=mix(start.z,end.z,blend)-state.bodyZ
  const co=Math.cos(state.yaw),si=Math.sin(state.yaw)
  const swing=moving ? Math.sin(Math.PI*u)**2 : 0
  return {ankle:[dx*co-dz*si,9+swing*Math.min(8,Math.hypot(end.x-start.x,end.z-start.z)*.18),dx*si+dz*co],
    footYaw:mix(start.yaw,end.yaw,blend)-state.yaw}
}

const departingFeet=[-1,1].map(side=>{
  const start={x:side*29,z:124,yaw:0}
  const marks=[]
  for(let i=0;i<6;i++){
    const clock=i<2 ? 2 : Math.min(6,i+1.5)
    let lo=.14,hi=.445
    for(let n=0;n<24;n++){
      const mid=(lo+hi)/2,a=departure(mid)
      if(a.turn*2+a.walk*4>clock)lo=mid
      else hi=mid
    }
    const a=departure((lo+hi)/2),width=mix(29,16,a.walk)
    marks.push({x:a.x+side*width*Math.cos(a.yaw),z:a.z-side*width*Math.sin(a.yaw),yaw:a.yaw})
  }
  return {start,marks}
})

function departingFoot(q,state,side) {
  const a=departure(q),clock=a.turn*2+a.walk*4
  const step=Math.min(5,Math.floor(clock)),age=clock-step
  const moving=(step%2===0)===(side>0),foot=departingFeet[side<0?0:1]
  const previous=step-(moving?2:1)
  const from=previous>=0?foot.marks[previous]:foot.start
  const to=moving?foot.marks[step]:from
  const travel=ease(0,1,age),dx=mix(from.x,to.x,travel)-state.bodyX,dz=mix(from.z,to.z,travel)-state.bodyZ
  const sn=Math.sin(state.yaw),cs=Math.cos(state.yaw)
  return {ankle:[dx*cs-dz*sn,9+(moving?Math.sin(Math.PI*age)**2*7:0),dx*sn+dz*cs],
    footYaw:mix(from.yaw,to.yaw,travel)-state.yaw}
}

// The opaque character image already contains the moving knees, spine and
// fingers. Only the planted soles cast an extra shadow behind the fixture.
function footPlacement(state,f) {
  const sit = clamp(state.sit), yaw = state.yaw
  const sn = Math.sin(yaw), cs = Math.cos(yaw)
  const world = p => [state.bodyX+p[0]*cs+p[2]*sn,p[1],state.bodyZ-p[0]*sn+p[2]*cs]
  const gait=state.walk||0,step=Math.sin(gait*Math.PI*3)*Math.sin(gait*Math.PI)*(1-sit)
  const entering=f.phase==='enter',q=f.progress||0
  const stance=entering?ease(.26,.439,q):sit
  const footWidth=f.phase==='exit' ? mix(29,16,state.strideOut||0) : mix(16,29,stance)
  const localLegs=[-1,1].map(side=>{
    const foot=entering && state.footwork!=null && state.footwork<.445
      ? (state.departing ? departingFoot(state.footwork,state,side) : steppingFoot(state.footwork,state,side)) : null
    const ankle=foot ? foot.ankle : [side*footWidth,9+Math.max(0,step*side*4),mix(0,84,sit)+side*step*9]
    return {side,ankle,footYaw:foot ? foot.footYaw : 0}
  })
  return {world,yaw,sit,first:state.first||0,step,localLegs}
}

function pose(state, f) {
  f = entryFrame(f)
  const {world,yaw,sit,step,localLegs}=footPlacement(state,f)
  const time = f.time || 0
  const motion=seatedMotion(f)
  const {tension,relax,rub,legTremor}=motion
  const lower = clamp(state.lower || 0), grab = state.grab || 0
  const waistReach=state.waistReach ?? grab
  const tug = grab * ease(0,.4,lower)
  const entering=f.phase==='enter',q=f.progress||0
  const balance=entering?Math.sin(Math.PI*sit):0
  const load=entering?ease(.72,.96,sit)*(1-ease(.96,1,sit)):0
  // The released hands remain beside the thighs as the body folds forward.
  const hinge=entering ? (tug+(1-tug)*ease(.55,.61,q))*(1-sit) : tug
  const walkingBend=state.departing ? 3*ease(0,.2,departure(q).walk) : 0
  // Shift a little weight back while the torso hinges forward. Starting
  // the descent from an already soft knee removes the horizontal lurch
  // of a straight-down radius at the first instant of sitting.
  const prepare=entering ? ease(.61,.75,q) : 0
  const standingHeight=109-3.2*prepare
  const hipTravel=entering ? sit-.316*sit*(1-sit) : sit
  const pelvisY = mix(standingHeight+9,69,hipTravel)-1.5*Math.abs(step)-2.8*load-walkingBend
  // Settle the hips over the front half of the seat while the feet stay
  // planted. This brings the knees over the insteps as the thighs level out.
  // Follow the arc around the planted ankles. A diagonal hip path first
  // collapses the knees and then pushes them straight again at the bottom.
  const hipHeight=mix(standingHeight,60,hipTravel)
  const hipRadius=mix(Math.hypot(8*prepare,standingHeight),Math.hypot(85,60),hipTravel)
  const backReach=Math.sqrt(Math.max(0,hipRadius*hipRadius-hipHeight*hipHeight))
  // Ease out of the hip arc over the whole rise. A late change of path made
  // the knee reverse on screen while its planted ankle kept moving down.
  const rising=f.phase==='exit' && (f.timingVersion==null || f.timingVersion>=11)
  const unfold=rising ? Math.pow(sit,.125) : ease(0,.035,sit)
  const pelvisZ=84*sit-(entering ? backReach : mix(85*sit,backReach,unfold))
  const hip = [0,pelvisY,pelvisZ]
  // A real fixed-length spine turns around the hips. Keep the full bend
  // through the visible descent; recover only after crossing the shoulder.
  const spineLength=Math.hypot(49,2),restAngle=Math.atan2(-2,49)
  const fold=(13*ease(.52,.60,q)+37*ease(.61,.745,q)+28*ease(.795,.872,q))*Math.PI/180
  const settle=entering ? ease(.892,.985,q)*ease(.995,1,state.first||0) : 1
  const spineAngle=entering ? mix(fold,restAngle,settle) : restAngle
  const spineUp=[0,Math.cos(spineAngle),Math.sin(spineAngle)]
  const spineFront=[0,-Math.sin(spineAngle),Math.cos(spineAngle)]
  let rotateTorso=p=>[p[0],p[1]*spineUp[1]+p[2]*spineFront[1],p[1]*spineUp[2]+p[2]*spineFront[2]]
  let shoulder=add(hip,scale(spineUp,spineLength))
  let head=add(shoulder,rotateTorso([-tug*.45,24,2]))
  const arms = []
  for (const leg of localLegs) { // right, left, as seen by the wearer
    const {side,ankle}=leg
    const h = [side*16.5,pelvisY,pelvisZ]
    const pole = [side*(.12+.17*sit + (side<0?motion.tremorLeft:motion.tremorRight)*.082),0,1]
    const knee = jointBetween(h,ankle,THIGH,SHIN,pole)
    leg.hip=h;leg.knee=knee;leg.toeCurl=tension
    const reach=side<0?tug:0
    const s=add(shoulder,rotateTorso([side*(23+reach*.9),-reach*3.5,reach*2.3]))
    const knead = side < 0 ? rub * (1-tension) : 0
    const scratch=side<0 ? motion.scratch : 0, stroke=side<0 ? motion.scratchStroke : 0
    const plant=entering?ease(side<0?.06:.13,side<0?.83:.94,sit):sit
    // Let the released hand stay beside the thigh instead of springing back
    // to the waistband and lifting through a preparatory palm-up arc.
    const handDrop=entering ? hinge*22 : tug*12
    const relaxed = [
      side*mix(28,19.1,plant)+motion.handShake*.75-side*knead*6+side*scratch*2,
      mix(pelvisY+2-handDrop,knee[1]+12.5,plant)+tension*2-3*relax+knead*1.5
        +3.4*Math.sin(scratch*Math.PI)-3*scratch,
      mix(pelvisZ+4-step*side*5+hinge*10,knee[2]-38,plant)+(side<0 ? motion.kneadOffset : 0)
        +scratch*8+stroke*3.7
    ]
    // Reach onto the side seam with the index knuckle, then bring the thumb
    // over the elastic. The contact point and the cloth use one world-space rig.
    const hook = side < 0 ? grab : 0
    const reaching = side < 0 ? waistReach : 0
    // Follow the band around the knee. Down at the shoe, the wrist rolls
    // over the seam so the thumb can keep it against the curled index.
    const lowGrip=ease(.44,.92,lower)
    const wristPitch=.61*lowGrip, gripForward=[0,-Math.cos(wristPitch),Math.sin(wristPitch)]
    const radial=mix(.28,.82,lowGrip)
    const gripBack=unit([side*mix(.95,.54,lowGrip),radial*gripForward[2],-radial*gripForward[1]])
    const gripAcross = scale(unit(cross(gripBack,gripForward)), side)
    const gripTarget = reaching ? waistbandGrip(leg, lower) : null
    const hookOffset = add(scale(gripAcross,-4.1),add(scale(gripForward,14),scale(gripBack,-.6)))
    const wrist = gripTarget ? lerp(relaxed,sub(gripTarget,hookOffset),reaching) : relaxed
    const elbow = jointBetween(s,wrist,34,37,[side*.8,-.25,-1])
    const tangent = unit(sub(wrist,elbow))
    const aim = unit(lerp(tangent,unit([side*.06,-(1-sit),.10+.9*sit]),.83))
    const tiltHand=entering?plant:sit
    let forward = unit(lerp(aim,gripForward,reaching))
    const usualBack = unit([side*(1-tiltHand),.08+tiltHand,-(1-tiltHand)*.24])
    const hint = lerp(usualBack,gripBack,reaching)
    let back=unit(sub(hint,scale(forward,dot(hint,forward))))
    const wristBasis={forward,back,across:scale(unit(cross(back,forward)),side)}
    const placement=ease(.20,.97,tiltHand)
    if(side<0) {
      // At rest the dorsal hand continues the forearm over the support of
      // the knee. Keep a little flexion for the fist and the scratching fingers.
      const follow=placement*(1-reaching)*(.46-.10*tension)
      forward=unit(lerp(forward,tangent,follow))
      back=unit(sub(back,scale(forward,dot(back,forward))))
    }else{
      const thigh=unit(sub(knee,h))
      const lateral=unit(cross([0,1,0],thigh)),surface=unit(cross(thigh,lateral))
      const angle=44*Math.PI/180
      const diagonal=add(scale(thigh,Math.cos(angle)),scale(lateral,Math.sin(angle)))
      forward=unit(lerp(forward,diagonal,placement))
      const bank=unit(sub(surface,cross(diagonal,surface)))
      const orientation=lerp(back,bank,placement)
      back=unit(sub(orientation,scale(forward,dot(orientation,forward))))
    }
    const across=scale(unit(cross(back,forward)),side)
    arms.push({side,shoulder:s,elbow,wrist,forward,back,across,wristBasis,placement,hook,rub:knead,scratch,stroke})
  }
  if(state.torsoTwist) {
    // Turn the complete upper body as one rigid assembly about the hip.
    // The two wrist frames and sleeve seams turn with the bones, while
    // ankle positions and the lower body's contact with the floor stay put.
    const co=Math.cos(state.torsoTwist),si=Math.sin(state.torsoTwist)
    const turn=v=>[v[0]*co+v[2]*si,v[1],v[2]*co-v[0]*si]
    const swivel=p=>add(hip,turn(sub(p,hip)))
    const bend=rotateTorso
    rotateTorso=v=>turn(bend(v))
    shoulder=swivel(shoulder)
    head=swivel(head)
    for(const arm of arms) {
      for(const key of ['shoulder','elbow','wrist'])arm[key]=swivel(arm[key])
      for(const key of ['forward','back','across']) {
        arm[key]=turn(arm[key])
        arm.wristBasis[key]=turn(arm.wristBasis[key])
      }
    }
  }
  return {
    world, yaw, sit, lower, first:state.first||0, time, tension, rub, legTremor, tug, balance, load,
    localLegs, arms, hip, shoulder, head, spineAngle, rotateTorso,
    legs:localLegs.map(l=>({side:l.side,hip:world(l.hip),knee:world(l.knee),ankle:world(l.ankle)})),
    headCenter:world(head), shoulders:arms.map(a=>world(a.shoulder))
  }
}

module.exports = { pose, footPlacement, seatedMotion, blendSeatedMotion, THIGH, SHIN, add, sub, scale, dot, unit, lerp }
