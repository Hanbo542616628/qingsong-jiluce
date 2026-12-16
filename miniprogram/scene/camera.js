const { ease, clamp, mix, TAU } = require('./ink')
const { RETURN_MS, EXIT_MS } = require('../flow')
const { beats, closingForVersion } = require('../exit-beats')
const { paperBeats } = require('../calendar-paper-clock')
const RAD = Math.PI / 180
const waterY=43, waterZ=17

function blend(a, b, t) {
  const camera = {}
  for (const key of Object.keys(a)) camera[key] = mix(a[key], b[key], t)
  return camera
}

function eyePosition(cam, distance) {
  const horizontal = distance * Math.cos(cam.tilt)
  return [cam.x + Math.sin(cam.a) * horizontal,
    cam.y + Math.sin(cam.tilt) * distance, cam.z + Math.cos(cam.a) * horizontal]
}

function lookFrom(cam, eye, distance) {
  const horizontal = distance * Math.cos(cam.tilt)
  return { ...cam, lens: 1 / distance,
    x: eye[0] - Math.sin(cam.a) * horizontal, y: eye[1] - Math.sin(cam.tilt) * distance,
    z: eye[2] - Math.cos(cam.a) * horizontal }
}

// Fit the whole fixture, including the offset cistern. A rounded envelope
// gives zero zoom velocity when the camera passes through the front view.
function idleScale(width,height,sine) {
  const spread=Math.hypot(sine,.24)-.24
  return Math.min(width*.78/(146+66*spread),height/292)
}

function idleCamera(width, height, seconds) {
  const beat = seconds * TAU / 52 + 0.46
  const a = 48 * RAD * Math.sin(beat)
  // Dolly along camera-right only. Keep vertical aim and the ground plane
  // fixed as the heavier rear of the fixture comes into profile.
  const sa=Math.sin(a), lateral=19*sa*sa*sa
  return {
    a, tilt: (29 + 1.5 * Math.cos(beat)) * RAD, roll: 0, lens: 0,
    x: lateral*Math.cos(a), y: 60, z: -6-lateral*sa,
    k: idleScale(width,height,sa),
    center: .495
  }
}

// Feed the same entry pose to the camera, hands, shadows and stall door on the
// way out. The seated fidget fades while the person takes their weight off the seat.
function entryFrame(frame) {
  if (frame.phase !== 'rewind') return frame
  const age = clamp(frame.progress || 0)
  return { ...frame, phase:'enter', progress:1-age, departing:true, seatedMotion:1-ease(0,.13,age) }
}

function approach(q) {
  const walk=ease(.14,.31,q),turn=ease(.245,.445,q)
  return {walk,turn,x:mix(167,0,walk),z:mix(164,124,walk),yaw:mix(Math.atan2(-167,-40),0,turn)}
}

// Once dressed, turn toward the doorway before taking the first outward step.
function departure(q) {
  const turn=1-ease(.31,.445,q),walk=1-ease(.14,.31,q)
  return {turn,walk,x:167*walk,z:124+40*walk,yaw:Math.atan2(167,40)*turn}
}

function shot(frame) {
  frame = entryFrame(frame)
  const { phase, width, height } = frame
  const q = clamp(frame.progress || 0)
  let home = idleCamera(width, height, frame.orbitTime || 0)
  if(phase==='enter' && frame.plateApproach){
    // The opening orbit is continuous from the swipe. Bring its variable
    // offset to the authored shoulder shot before the wearer enters view.
    home=blend(home,idleCamera(width,height,0),ease(0,.166,q))
  }
  const seatedCamera = {
    a: Math.PI, tilt: 55 * RAD, roll: 0, x: 0, y: 34, z: 143, lens: 1 / 125,
    k: Math.min(width / 137, height / 211), center: .325
  }
  const actorSeated = { yaw: 0, sit: 1, bodyX: 0, bodyZ: 40, lower: 1, first: 1, walk: 1, wipe: 0 }
  const close = {
    a: .27, tilt: 34 * RAD, roll: 0, x: 2, y: 70, z: -9, lens: 0,
    k: Math.min(width / 171, height / 275), center: .50
  }
  let cam = home, open = 0, hand = 0, actor = null

  if (phase === 'calendarLid') {
    // Just enough lift for a folded sheet to clear the front bevel.
    open=.115*ease(.02,paperBeats.emerge,q)*(1-ease(.365,paperBeats.close,q))
  } else if (phase === 'enter') {
    const placement=approach(q)
    const {walk,turn}=placement
    // Start tracing the outside shoulder during the turn. By the time the
    // hand draws the waistband down, the view is already behind the wearer.
    // Keep the wrist on the waistband for both the standing pull to the
    // knees and the final reach down the shin as the knees take the weight.
    const lower = .55*ease(.492,.795,q) + .45*ease(.765,.889,q)
    const waistReach = ease(.445,.480,q) * (1-ease(.904,.995,q))
    const grab = ease(.471,.492,q) * (1-ease(.889,.917,q))
    const sit = ease(.751, .97, q)
    const aspect=width/height, wide=clamp((aspect-.83)/1.22)
    const align = ease(0, .255, q)
    // Pause on the outside shoulder while the waistband travels. A straight
    // orbit behind the pan lines the distant slippers up with the near rim.
    const shoulder = ease(.315,.513,q)
    const followShoulder = .12*ease(.474,.616,q)
    const middle = {
      a: -.12, tilt: 32 * RAD, roll: 0, x: -12, y: 56, z: 126, lens: 0,
      k: Math.max(width / 112, height / 200), center: .43
    }
    cam = blend(home, middle, align)
    const beforeTug = mix(home.a, middle.a, align) - .72 * turn
    cam.a = mix(mix(beforeTug,-109*RAD,shoulder),-Math.PI,followShoulder)
    cam.y += 23 * turn * (1-shoulder) * (1-followShoulder)
    const seeFloor = ease(.405,.555,q)
    cam.tilt = mix(cam.tilt,55*RAD,seeFloor)
    cam.center -= .11*seeFloor
    // The scalp, sleeves and outer shirt have cleared the frame at this
    // handoff. The subsequent inward move follows the wearer's own gaze.
    const enterEye = ease(.76,.843,q)
    const shoulderSettle=ease(.46,.605,q)
    if(shoulderSettle>0){
      // Let the forward hip hinge read from a steady rear quarter view.
      // The move toward the wearer's eye starts only after that action.
      const side={...middle,a:-104*RAD,tilt:42*RAD,y:91,k:middle.k*1.25,center:.425}
      const settle=shoulderSettle
      const transfer=ease(.72,.86,q)
      // Round the outside of the slippers first. As the hand reaches the
      // denim, bring the eye back over the insteps. Parking it in front of
      // the toes foreshortens the front wall and magnifies the knees and arm.
      const overInstep=ease(.75,.85,q)
      const shoulderY=mix(141,130,overInstep),shoulderZ=mix(205,155,overInstep)
      const shoulderTilt=mix(76,72,overInstep)*RAD
      const settleEye=ease(.873,.98,q)
      const seatedEye=eyePosition(seatedCamera,125)
      const eye=[-80*(1-ease(.829,.925,q)),mix(shoulderY,seatedEye[1],settleEye),
        mix(shoulderZ,seatedEye[2],settleEye)]
      const finish=lookFrom({...seatedCamera,a:-Math.PI,tilt:mix(shoulderTilt,seatedCamera.tilt,settleEye)},eye,125)
      const parked=blend(cam,side,settle)
      cam=blend(parked,finish,transfer)
      // Frame the feet and the floor beyond them as the perspective changes.
      // These anchors keep the ground from appearing to surge toward the seat.
      const footwellZ=168,floorAhead=258
      const sideView=projection(side,width,height),seatedView=projection(seatedCamera,width,height)
      const from=sideView.p(0,0,footwellZ),to=seatedView.p(0,0,footwellZ)
      const fromHeight=sideView.p(0,0,floorAhead)[1],toHeight=seatedView.p(0,0,floorAhead)[1]
      const groundScale=seatedView.scaleAt(0,0,footwellZ)
      // Ease out the wide angle as the wrist passes the knee. Interpolate
      // magnification logarithmically so a change of scale costs the same
      // fraction of the image near the start and at the end of the move.
      // In landscape keep the tighter shoulder crop until the neck clears.
      cam.lens*=1-.103*ease(.828,.868,q)*(1-ease(.868,.971,q))
      const framingScale=side.k*Math.pow(groundScale/side.k,ease(.725+.032*wide,.872,q))
      cam.k*=mix(1,framingScale/projection(cam,width,height).scaleAt(0,0,footwellZ),settle)
      const fitted=projection(cam,width,height)
      cam.shiftX=(mix(from[0],to[0],transfer)-fitted.p(0,0,footwellZ)[0])*settle
      cam.center+=(mix(fromHeight,toHeight,transfer)-fitted.p(0,0,floorAhead)[1])*settle/height
    }
    // Start following the waistband before the wearer leans over. Move the
    // whole view (including the floor and the planted feet), and hand the
    // framing back to the seated eye as the shoulder exits to the left.
    const tall=clamp((.53-aspect)/.30)
    const followWaist=.15*ease(.465,.54,q)
    const followHands=(.178+.06*tall+.06*ease(.46,.39,aspect))*ease(.713,.78,q)
      +.41*wide*ease(.747,.822,q)
    cam.tilt-=.111*ease(.756,.787,q)*(1-ease(.804,.852,q))
    cam.center-=(followWaist+followHands)*(1-ease(.771+.018*wide,.86,q))
    open = ease(0, .15, q) + .025 * Math.sin(Math.PI * ease(.15, .22, q))
    // The home view can still see the approach corridor as the lid lifts.
    // Introduce the walker once that corridor is outside the reframed shot;
    // their existing planted strides then carry them across the screen edge.
    if (q >= .166) {
      const leaving=frame.departing && q<.445
      const body=leaving ? departure(q) : placement
      actor = {
        yaw: body.yaw, sit, bodyX: body.x,
        bodyZ: mix(body.z,40,sit), footwork:q,
        lower, waistReach, grab, first: enterEye, walk, wipe: 0
      }
      if(leaving)actor.departing=true
    }
  } else if (phase === 'seated') {
    cam = seatedCamera
    actor = actorSeated
    open = 1
  } else if (phase==='confirm' && frame.visibleClosure) {
    const closing=closingForVersion(frame.timingVersion)
    const fall=clamp((q-closing.descentStart)/(closing.descentEnd-closing.descentStart))
    const reach=closingCamera(close,home,frame)
    cam=frame.timingVersion>=12 ? fallingCamera(close,width,height,fall*fall,reach) :
      liftCamera(close,width,height,1-ease(0,1,fall),reach)
    hand=ease(closing.handStart,closing.handContact,q)
    open=1-ease(closing.lowerStart,1,q)
  } else if (phase === 'sculpt' || phase === 'confirm') {
    cam = highCamera(close,width,height)
    open = 1
  } else if (phase === 'exit') {
    // The eyes move down and forward before the first stroke. The bones and
    // slippers keep their seated positions while the gaze moves over them.
    const lean = ease(0, beats.leanEnd, q)
    const swingPhase = clamp((q - beats.swingStart) / (beats.swingEnd - beats.swingStart))
    const damping = mix(1,.52,swingPhase)
    const envelope = ease(0,.055,swingPhase) * (1-ease(.945,1,swingPhase))
    const swing = Math.sin(3 * TAU * swingPhase) * damping * envelope
    const seatedEye = eyePosition(seatedCamera,125)
    // Once close to the floor the head banks about the optical axis.
    // The wearer, floor and fixture all share this pivot during the three strokes.
    const wipeEye = [seatedEye[0], seatedEye[1] - 28 * lean,
      seatedEye[2] + 56 * lean]
    const wipe = { ...seatedCamera, tilt: seatedCamera.tilt + 17*RAD*lean, roll: 8.5*RAD*swing,
      k: seatedCamera.k * (1 + .07*lean), center: seatedCamera.center + .07*lean }
    // Rise over the planted feet before pivoting to face the lid. The
    // fixed hip-to-ankle displacement cancels the legs straightening.
    const pivotStart=beats.swingEnd+.082
    const pivotSpan=beats.turnEnd-pivotStart
    const pivotProgress=clamp((q-pivotStart)/pivotSpan)
    // Nearby floor and wall markings cross the eye fastest in the middle
    // of the turn. Ease the pan there. The squared taper rejoins the
    // original clock with matching velocity at both ends.
    const taper=pivotProgress*(1-pivotProgress)
    const turnTime=q + pivotSpan*1.4*taper*taper*(.30-pivotProgress)
    const rise = ease(beats.swingEnd, beats.swingEnd+.095, q)
    const turn = ease(beats.swingEnd+.037, beats.turnEnd, turnTime)
    const pivot = ease(pivotStart, beats.turnEnd-.01, turnTime)
    const reachDistance = 216
    const reach = { ...close, lens: 1/reachDistance, center: .485 }
    const to = eyePosition(reach, reachDistance)
    const bearing = mix(wipe.a,reach.a,turn)
    const yaw = bearing-Math.PI, finalYaw = reach.a-Math.PI
    const bodyX = (to[0]-6*Math.sin(finalYaw))*pivot
    const standingZ = actorSeated.bodyZ + 84
    const bodyZ = actorSeated.bodyZ + 84*rise + (to[2]-6*Math.cos(finalYaw)-standingZ)*pivot
    const eyeOffset = mix(wipeEye[2]-actorSeated.bodyZ,6,rise)
    const eye = [bodyX+Math.sin(yaw)*eyeOffset+wipeEye[0]*(1-rise), mix(wipeEye[1],to[1],rise),
      bodyZ+Math.cos(yaw)*eyeOffset]
    const distance = mix(125,reachDistance,turn)
    const aim = blend(wipe,reach,turn)
    aim.tilt = mix(mix(wipe.tilt,36*RAD,rise),reach.tilt,turn)
    // Follow the knees as the hips rise, then ease back to the lid framing.
    const clearance=ease(.465,.515,q)*(1-ease(.515,beats.turnEnd,q))
    aim.center+=.017*clearance
    aim.k*=1+.04*clearance
    cam = lookFrom(aim,eye,distance)
    cam.lens*=1-.09*clearance
    if(frame.interactiveStool && q>=beats.revealStart) {
      cam=liftCamera(close,width,height,ascent(q))
      return {cam,open:1,actor:null,hand:0}
    }
    const returnLength = (1-beats.lidClosed) + RETURN_MS/EXIT_MS
    cam = blend(cam,home,ease(0,returnLength,q-beats.lidClosed))
    open = 1 - ease(beats.closeStart, beats.lidClosed, q)
    // The palm starts to reach in while the lid is still upright. Give the
    // fingers full contact before they turn the lid around its hinge.
    hand = ease(beats.holdEnd+.005, beats.closeStart, q) * (1-ease(beats.lidClosed,.992,q))
    if (q < beats.turnEnd) {
      // The shoulders follow the gaze before the feet can pivot. Keeping
      // them square to the floor here sweeps a cuff through the near plane.
      const legYaw=yaw*ease(0,.5,pivot)
      // Drafts from the original, unretimed exit keep their old rig.
      const torsoTwist=frame.timingVersion<11 ? 0 : (yaw-legYaw)*ease(pivotStart-.03,pivotStart,q)
      actor = { ...actorSeated, sit: 1-rise, yaw:legYaw, torsoTwist, bodyX, bodyZ, wipe: (1-rise)*lean }
    }
  } else if (phase==='summary' && frame.visibleClosure && q<1) {
    cam=blend(closingCamera(close,home,frame),home,ease(0,1,q))
    hand=1-ease(0,.36,q)
  } else if (phase === 'summary' && q < 1 && !frame.interactiveStool) {
    const tail = (1 - beats.lidClosed) * EXIT_MS
    cam = blend({ ...close, lens: 1/216, center: .485 }, home, ease(0, tail + RETURN_MS, tail + q * RETURN_MS))
  }
  return { cam, open, actor, hand }
}

function ascent(q) {
  return ease(beats.riseStart,beats.holdEnd,q)
}

function skyHeight(width,height) {
  const k=Math.min(width/171,height/275)
  return 218 + height/k*.74
}

function highCamera(close,width,height) {
  // Follow the lift in world space. Even the top of the cistern is below
  // frame by the end of the lift in portrait and landscape.
  return {...close,y:skyHeight(width,height),x:0,z:17,tilt:19*RAD,lens:0,center:.465}
}

function closingCamera(close,home,{width,height,timingVersion}) {
  if(timingVersion>=12) {
    // Keep the home bearing and parallel projection through the splash,
    // closing stroke and recovery. Only raise the gaze for the upright lid
    // and leave a little extra headroom on short, wide screens.
    return {...home,y:88,center:.52,tilt:home.tilt+2*RAD,k:Math.min(home.k,height/340)}
  }
  // Include both ends of the fingertip's arc: the upright lid top and
  // the seated front lip, including on a landscape screen.
  return {...close,lens:1/216,y:90,center:.52,k:Math.min(width/200,height/380)}
}

// Start at the editor's high shot and follow the vertically falling object.
// Its sightline approaches the water continuously as the real stall enters view.
function fallingCamera(close,width,height,travel,reach) {
  const high=highCamera(close,width,height)
  if(travel<=0)return high
  if(travel>=1)return reach
  // Acquire the room's bearing while still in the sky. Once the porcelain
  // enters the frame the camera translates without changing its focal scale.
  const cam=blend(high,reach,ease(0,.16,travel))
  cam.z=mix(high.z,reach.z,ease(0,1,travel))
  cam.y=mix(high.y,reach.y,travel)
  const focus=mix(high.y,waterY,travel)
  const end=projection(reach,width,height).p(0,waterY,waterZ)
  const current=projection(cam,width,height).p(0,focus,waterZ)
  // The projected object and the free-falling object have the same speed
  // at contact, so the camera comes to rest without a final corrective jerk.
  // The linear part also keeps short shapes descending as their size changes.
  const start=height*high.center
  const speed=(high.y-waterY)*reach.k*Math.cos(reach.tilt)
  const lead=.38
  const exponent=(speed/(end[1]-start)-lead)/(1-lead)
  cam.fallTrack=mix(travel,Math.pow(travel,exponent),1-lead)
  const tracked=mix(start,end[1],cam.fallTrack)
  cam.center+=(tracked-current[1])/height
  return cam
}

function liftCamera(close,width,height,flight,reach={...close,lens:1/216,center:.485}) {
  if(flight<=0)return reach
  if(flight>=1)return highCamera(close,width,height)
  const sky=skyHeight(width,height), waterAim=25
  const cam=blend(reach,highCamera(close,width,height),ease(.04,.97,flight))
  // Match the same screen-space sightline on the way up and back down.
  const lowY=projection(reach,width,height).p(0,waterAim,17)[1]
  const projected=projection(cam,width,height).p(0,mix(waterAim,sky,flight),17)[1]
  cam.center+=(mix(lowY,height*.465,ease(0,.98,flight))-projected)/height
  return cam
}

// The establishing shot uses parallel projection. Moving over the shoulder
// introduces the eye's perspective continuously, reaching a finite focal
// distance at the seated pose. Floor, porcelain and joints share the lens.
function projection(s, w, h) {
  const ca = Math.cos(s.a), sa = Math.sin(s.a)
  const st = Math.sin(s.tilt), ct = Math.cos(s.tilt), k = s.k
  const cr = Math.cos(s.roll), sr = Math.sin(s.roll)
  const cx = w / 2 + (s.shiftX || 0), cy = h * s.center, pivotY = h * .36
  const lens = s.lens || 0
  const depth = (x,y,z) => ((x-s.x)*sa+(z-s.z)*ca)*ct + (y-s.y)*st
  const scaleAt = (x,y,z) => k / Math.max(.15, 1 - lens * depth(x,y,z))
  function projectWithScale(point,x,y,z) {
    const dx=x-s.x,dy=y-s.y,dz=z-s.z
    const forward=dx*sa+dz*ca
    const scale=k/Math.max(.15,1-lens*(forward*ct+dy*st))
    const horizontal=(dx*ca-dz*sa)*scale
    const vertical=cy-pivotY+(forward*st-dy*ct)*scale
    point[0]=cx+horizontal*cr-vertical*sr
    point[1]=pivotY+horizontal*sr+vertical*cr
    return scale
  }
  function projectInto(point,x,y,z) {
    projectWithScale(point,x,y,z)
    return point
  }
  return {
    w, h, k, ca, sa, st, ct, roll: s.roll, lens, scaleAt, depth, projectInto, projectWithScale, fallTrack:s.fallTrack,
    // Dot with the sightline from the surface itself. With a perspective
    // lens, parallel faces in different parts of the room can face differently.
    facing(x,y,z,nx,ny,nz) {
      return nx*(sa*ct-lens*(x-s.x))+ny*(st-lens*(y-s.y))+nz*(ca*ct-lens*(z-s.z))
    },
    inFront(x,y,z,radius=0) { return lens * (depth(x,y,z)-radius) < .96 },
    p(x,y,z) { return projectInto([0,0],x,y,z) },
    // A pose rotates about Y and translates on the floor. Emit the screen
    // coordinate, depth and unclamped denominator together. Keep the order
    // of operations used by pose.world, p and depth at occlusion boundaries.
    forActor(origin, yaw, allocatePoint) {
      const co = Math.cos(yaw), si = Math.sin(yaw)
      const ox = origin[0], oz = origin[2], sx = s.x, sy = s.y, sz = s.z
      const offset = cy - pivotY
      return p => {
        const dx = ox + p[0]*co + p[2]*si - sx, dy = p[1] - sy
        const dz = oz - p[0]*si + p[2]*co - sz
        const forward = dx*sa + dz*ca, z = forward*ct + dy*st
        const denominator = 1 - lens*z, scale = k / Math.max(.15, denominator)
        const u = (dx*ca - dz*sa)*scale, v = offset + (forward*st - dy*ct)*scale
        const x=cx + u*cr - v*sr, y=pivotY + u*sr + v*cr
        if(!allocatePoint)return [x,y,z,denominator]
        const point=allocatePoint()
        point[0]=x;point[1]=y;point[2]=z;point[3]=denominator
        return point
      }
    },
    floorAt(x, y) {
      const dx = x - cx, dy = y - pivotY
      const vertical = (-dx * sr + dy * cr + pivotY - cy) / k
      const forward = Math.max(-850, (vertical * (1 + lens*s.y*st) - s.y*ct) / Math.max(.03, st + vertical*lens*ct))
      const right = (dx * cr + dy * sr) / k * (1 - lens*(forward*ct - s.y*st))
      return [s.x + right * ca + forward * sa, s.z - right * sa + forward * ca]
    }
  }
}

module.exports = { shot, projection, ascent, skyHeight, waterY, waterZ, entryFrame, approach, departure, idleScale }
