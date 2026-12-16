// Check the rendered walls as well as the world-space opening used to walk in.
const assert=require('node:assert/strict')
const path=require('node:path')
const os=require('node:os')
const {shot,projection}=require('../miniprogram/scene/camera')
const {pose}=require('../miniprogram/scene/anatomy')
const {finishes}=require('../miniprogram/scene/wall-materials')
const {enclosure,accessClosure,FRONT,HALF_WIDTH,HEIGHT,OPEN_EDGE,POCKET,RETURN_START,shell}=require('../miniprogram/scene/privacy-stall')
const bundled=path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
const {createCanvas}=require(require.resolve('@napi-rs/canvas',{paths:[process.cwd(),bundled]}))

function intersection(from,to,a,b) {
  const dx=to[0]-from[0],dz=to[2]-from[2],sx=b[0]-a[0],sz=b[1]-a[1]
  const det=dx*sz-dz*sx
  if(Math.abs(det)<.00001)return null
  const x=a[0]-from[0],z=a[1]-from[2]
  const t=(x*sz-z*sx)/det,u=(x*dz-z*dx)/det
  if(t<0 || t>1 || u<0 || u>1)return null
  return {height:from[1]+t*(to[1]-from[1]),u}
}
function wallSegments(closure) {
  const inner=POCKET-(POCKET-OPEN_EDGE)*closure
  return [
    [[HALF_WIDTH,RETURN_START],[HALF_WIDTH,OPEN_EDGE]],
    [[HALF_WIDTH,inner],shell[0].b],
    ...shell.slice(1).map(s=>[s.a,s.b])
  ]
}

// The only surfaces close to the seated eye are parts of the outside shell.
// In particular there must be no freestanding wings beside the fixture.
for(const {a,b} of shell)for(const [x,z] of [a,b]){
  assert.ok(Math.abs(x)>=HALF_WIDTH-.01 || z>POCKET)
}
const closed=wallSegments(1)
const straightFront=shell.find(s=>s.a[1]===FRONT && s.b[1]===FRONT)
let rays=0
for(const [width,height] of [[320,568],[390,844],[430,932],[844,390]]) {
  const frame={phase:'seated',width,height},s=shot(frame).cam,cam=projection(s,width,height)
  const distance=Math.cos(s.tilt)/s.lens
  const eye=[s.x+Math.sin(s.a)*distance,s.y+Math.sin(s.tilt)/s.lens,s.z+Math.cos(s.a)*distance]
  const wallFoot=cam.p(0,0,FRONT)[1]
  const span=Math.abs(cam.p(straightFront.a[0],0,FRONT)[0]-cam.p(straightFront.b[0],0,FRONT)[0])
  // The skirting stays in view while there is a clear floor strip ahead.
  // A landscape crop has a narrower front wall and shows more of both sides.
  assert.ok(wallFoot>height*.075 && wallFoot<height*.18,'seated front wall must frame the far end of the footwell')
  const grid=9, expectedFrontSamples=span*wallFoot/(grid*grid)
  // The enclosure library and the selectable panoramas have independent
  // indices. The outdoor volcano has no indoor wall material.
  for(let id=0;id<finishes.length;id++) {
    const c=createCanvas(width,height).getContext('2d')
    enclosure(c,cam,id,frame)
    const alpha=c.getImageData(0,0,width,height).data
    let frontSamples=0,cornerSamples=0,sideSamples=0
    for(let y=4;y<height;y+=grid)for(let x=4;x<width;x+=grid) {
      const [fx,fz]=cam.floorAt(x+.5,y+.5),floor=[fx,0,fz]
      for(const [a,b] of closed){
        const hit=intersection(eye,floor,a,b)
        if(!hit || hit.height<1.4 || hit.height>HEIGHT-1)continue
        assert.ok(alpha[(y*width+x)*4+3]>=253,`outside visible through wall ${id}, ${width}×${height}, ${x},${y}`)
        if(Math.abs(a[1]-b[1])<.001)frontSamples++
        else if(Math.abs(a[0]-b[0])<.001)sideSamples++
        else cornerSamples++
        break
      }
    }
    assert.ok(frontSamples>expectedFrontSamples*.90 && cornerSamples>20,
      'the seated view should be filled across the projected front wall and its curved corners')
    if(width>height)assert.ok(sideSamples>65,'landscape should be enclosed all the way around the sides')
    rays+=frontSamples+cornerSamples+sideSamples
  }
}

let crossings=0
for(let step=0;step<=1200;step++) {
  const q=step/1200,frame={phase:'enter',progress:q,width:390,height:844,time:0}
  const state=shot(frame).actor
  if(!state)continue
  const body=pose(state,frame)
  const points=[[body.headCenter,11],[body.world(body.hip),19],...body.shoulders.map(v=>[v,9])]
  for(const arm of body.arms)points.push([body.world(arm.elbow),6],[body.world(arm.wrist),10])
  for(const leg of body.localLegs) {
    points.push([body.world(leg.knee),7],[body.world(leg.ankle),10])
    const [x,y,z]=leg.ankle
    points.push([body.world([x,y-5,z+31]),10],[body.world([x,y-5,z-8]),8])
  }
  const clearUntil=POCKET-(POCKET-OPEN_EDGE)*accessClosure(frame)
  for(const [[x,,z],radius] of points) {
    if(Math.abs(x-HALF_WIDTH)>radius)continue
    crossings++
    assert.ok(z-radius>OPEN_EDGE && z+radius<clearUntil,
      `entry intersects the sliding door at ${q}: ${x},${z}`)
  }
}
assert.ok(crossings>90)

// Check the moving eye as a segment, not just two endpoints. It crosses
// outside the set above the partition before settling inside the footwell.
let cameraSegments=0
for(const phase of ['enter','exit'])for(const orbitTime of [0,13,26,39]) {
  let previous
  for(let i=0;i<=1000;i++) {
    const frame={phase,progress:i/1000,width:390,height:844,orbitTime}
    const s=shot(frame).cam
    if(!s.lens || s.lens<.00001){previous=null;continue}
    const distance=Math.cos(s.tilt)/s.lens
    const eye=[s.x+Math.sin(s.a)*distance,s.y+Math.sin(s.tilt)/s.lens,s.z+Math.cos(s.a)*distance]
    if(previous){
      for(const [a,b] of wallSegments(accessClosure(frame))){
        const hit=intersection(previous,eye,a,b)
        assert.ok(!hit || hit.height<0 || hit.height>HEIGHT,`eye went through the room shell during ${phase} at ${i/1000}`)
      }
      cameraSegments++
    }
    previous=eye
  }
}
console.log('Opaque enclosure samples',rays,'across',finishes.length,'wall finishes and four sizes; clear entry samples',crossings,
  'and collision-free camera segments',cameraSegments)
