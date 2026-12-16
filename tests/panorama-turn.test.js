const test=require('node:test')
const assert=require('node:assert/strict')
const {shot,projection}=require('../miniprogram/scene/camera')
const {wall}=require('../miniprogram/scene/stalls')
const {beats,riseClock,EXIT_MS}=require('../miniprogram/exit-beats')
const {createLandscape}=require('../miniprogram/scene/landscape')

// Observe the same crop and transform as the image renderer, including
// the moment the horizon first comes into view over the foreground.
function view(width,height,phase,progress,orbitTime=0){
  const frame={width,height,phase,progress,orbitTime,interactiveStool:true,timingVersion:12,plateApproach:true}
  const cam=projection(shot(frame).cam,width,height)
  let x,y,scale,bounds,result
  const ctx=new Proxy({
    translate(u,v){x=u;y=v},
    scale(s){scale=s},
    rect(u,v,w,h){bounds=[u,u+w,h]}
  },{get:(obj,key)=>obj[key] || (()=>{})})
  wall(ctx,cam,1,0,frame,(_,id,left,right)=>{
    assert.ok(left>=bounds[0] && right<=bounds[1], 'visible region outside panorama')
    result={left,right,boat:x+361*scale,horizon:y+bounds[2]*scale,scale}
  })
  return result
}

const sizes=[[440,956],[390,844],[320,568],[430,932],[768,1024],[844,390]]
test('looking down loses the skyline once, and retraces the same crop on an empty return',()=>{
  for(const [w,h] of sizes)for(const orbit of [0,9.2,35]){
    let leftView=false
    for(let i=0;i<=400;i++){
      const q=i/400
      const a=view(w,h,'enter',q,orbit),b=view(w,h,'rewind',1-q,orbit)
      assert.equal(!!a,!!b)
      if(!a){
        assert.ok(i>0,'no view at start')
        leftView=true
        continue
      }
      assert.ok(!leftView,'skyline flashed back at '+q)
      for(const key of ['left','right','horizon'])assert.ok(Math.abs(a[key]-b[key])<1e-5)
    }
    assert.ok(leftView)
  }
})

test('the skyline eases into the rising shot without a zoom pulse',()=>{
  for(const [w,h] of sizes){
    let y=0,scale=Infinity
    for(let ms=EXIT_MS*beats.swingEnd;ms<EXIT_MS*beats.turnEnd;ms+=1000/60){
      const q=riseClock.poseAtTime(ms),band=view(w,h,'exit',q)
      if(!band){assert.equal(y,0);continue}
      assert.ok(band.horizon-y<h*.023,'abrupt vertical motion at '+q)
      assert.ok(band.scale<=scale+1e-6,'zoom reversal at '+q)
      y=band.horizon
      scale=band.scale
    }
    assert.ok(y>.1*h)
  }
})

test('the horizon and fixed landmarks travel in one direction through the wipe pivot',()=>{
  for(const [w,h] of [[320,568],[390,844],[440,956],[768,1024],[844,390]]){
    let previous
    for(let i=0;i<=210;i++){
      const q=beats.swingEnd+(beats.turnEnd-beats.swingEnd)*i/210
      const current=view(w,h,'exit',q)
      if(!current)continue
      if(previous){
        assert.ok(current.left>=previous.left-1e-6 && current.right>=previous.right-1e-6)
        assert.ok(current.horizon>=previous.horizon-1e-6)
        if(previous.boat>=0 && current.boat<=w)assert.ok(current.boat<=previous.boat+1e-6)
      }else{
        assert.ok(current.left<0,'side view missing')
      }
      previous=current
    }
    assert.ok(previous.boat>0 && previous.boat<w,'front landmark never returned')
    const handoff=view(w,h,'exit',beats.turnEnd+.00001)
    for(const key of Object.keys(previous))assert.ok(Math.abs(previous[key]-handoff[key])<.01,key)
  }
})

test('the ground and the foot of the panorama advance together, including the last 45 degrees',()=>{
  for(const [width,height] of [[390,844],[440,956],[320,568],[768,1024],[844,390]]){
    let last,delta=0,distance=0
    for(let ms=EXIT_MS*beats.swingEnd;ms<EXIT_MS*beats.turnEnd;ms+=1000/60){
      const progress=riseClock.poseAtTime(ms)
      const band=view(width,height,'exit',progress)
      if(!band)continue
      const cam=projection(shot({phase:'exit',width,height,progress,timingVersion:12,interactiveStool:true}).cam,width,height)
      const center=(band.left+band.right)/2
      if(last){
        const floor=cam.p(last.x,0,last.z)[0]-width/2
        const pan=(last.center-center)*band.scale
        delta+=Math.abs(floor-pan)
        distance+=Math.abs(floor)
        assert.ok(Math.abs(floor-pan)<width*.002,'ground slippage at '+progress)
      }
      const [x,z]=cam.floorAt(width/2,band.horizon)
      last={x,z,center}
    }
    assert.ok(distance>width*.5 && delta/distance<.01,'turn drift on '+width+'x'+height)
  }
})

test('the panorama cache reuses one surface with a covered, subpixel-accurate crop',()=>{
  let paints=0
  const g=new Proxy({clearRect(){paints++}},{get:(obj,key)=>obj[key] || (()=>{})})
  const paint=createLandscape((width,height)=>({width,height,getContext:()=>g}),1.7)
  for(const [left,right] of [[-960.2,-415.5],[-361.2,34.9],[-104.1,235.7],[140.3,562.9]]){
    let drawn=false
    paint({drawImage(image,sx,sy,sw,sh,x,y,w,h){
      assert.ok(sx>=0 && sx+sw<=image.width && sy===0 && sh===image.height)
      assert.ok(x<=left && x+w>=right && y===0 && h===360)
      assert.ok(Math.abs(sx*w/sw-x-1024)<1e-6)
      drawn=true
    }},1,left,right)
    assert.ok(drawn)
  }
  assert.equal(paints,1)
})

test('seated scene changes repaint the panorama before the first turning frame',()=>{
  let surfaces=0,paints=0,draws=0
  const g=new Proxy({clearRect(){paints++}},{get:(obj,key)=>obj[key] || (()=>{})})
  const paint=createLandscape((width,height)=>{surfaces++;return {width,height,getContext:()=>g}},1.3)
  const target={drawImage(){draws++}},cam={w:360,h:800}
  for(const id of [1,2,4,6,8,10]){
    const previous=paints
    assert.ok(paint.prime(id,cam.w,cam.h))
    assert.ok(paint.prime(id,cam.w,cam.h))
    assert.equal(paints,previous+1)
    paint(target,id,40,280,cam)
    assert.equal(paints,previous+1,'first visible pivot reuses a warm panorama')
  }
  assert.equal(surfaces,1)
  assert.equal(draws,6)
})
