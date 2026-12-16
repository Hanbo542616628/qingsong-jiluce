// Isolate scenery before the character is painted, so a torsion or a vanishing
// prop cannot pass the check merely by being hidden behind a shirt in one room.
const assert=require('node:assert/strict')
const path=require('node:path')
const os=require('node:os')
const {shot,projection}=require('../miniprogram/scene/camera')
const {names}=require('../miniprogram/scene/rooms')
const {entryPoseAtTime,ENTER_MS,emptyReturnClock}=require('../miniprogram/entry-timing')
const {riseClock,SCULPT_AT_MS}=require('../miniprogram/exit-beats')
const {landscape,createLandscape}=require('../miniprogram/scene/landscape')
const {floorTone}=require('../miniprogram/scene/location-ground')
const {tank,cover}=require('../miniprogram/scene/fixtures')
const stalls=require('../miniprogram/scene/stalls')
const bundled=path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
const {createCanvas}=require(require.resolve('@napi-rs/canvas',{paths:[process.cwd(),bundled]}))

function pixels(ctx) {
  return ctx.getImageData(0,0,ctx.canvas.width,ctx.canvas.height).data
}
function ink(rgba) {
  const occupied=[]
  for(let i=3;i<rgba.length;i+=4)if(rgba[i]>205)occupied.push(i)
  return occupied
}

// The opaque base floor can disguise holes in the offscreen artwork. Check
// the source at full width, including the side which is only used mid-turn.
const paintStrip=createLandscape(createCanvas,1)
for(let id=1;id<names.length;id++){
  let image
  paintStrip({drawImage(source){image=source}},id)
  assert.ok(image,'missing panorama in '+names[id])
  const data=pixels(image.getContext('2d'))
  const color=parseInt(floorTone[id].slice(1),16)
  for(let i=3;i<data.length;i+=4){
    if(data[i]!==255)throw Error('gap in '+names[id]+' at pixel '+((i-3)/4))
  }
  for(let i=data.length-4*image.width;i<data.length;i+=4){
    const rgb=(data[i]<<16)|(data[i+1]<<8)|data[i+2]
    if(rgb!==color)throw Error('ground join in '+names[id]+' at column '+((i/4)%image.width))
  }
}

// Side-on silhouettes are a conservative test: two parts separated in this
// view are also separated in space, whatever their lateral offsets are.
const sw=340,sh=270
const side=projection({a:Math.PI/2,tilt:0,roll:0,x:0,y:115,z:0,lens:0,k:1.18,center:.48},sw,sh)
const fixture=createCanvas(sw,sh).getContext('2d'), lid=createCanvas(sw,sh).getContext('2d')
let mechanical=0
for(let id=0;id<names.length;id++) {
  fixture.clearRect(0,0,sw,sh);tank(fixture,side,id)
  const hardware=ink(pixels(fixture))
  assert.ok(hardware.length>40,'missing tank sample for room '+id)
  for(let i=0;i<=180;i++) {
    const opening=1.025*i/180
    lid.clearRect(0,0,sw,sh);cover(lid,side,opening,id)
    const d=pixels(lid)
    assert.ok(!hardware.some(p=>d[p]>205),'cover cuts into the flush assembly: '+id+' at '+opening)
    if(i%30===0)assert.ok(ink(d).length>70,'missing cover sample')
    mechanical++
  }
}

const sizes=[[320,568],[390,844],[430,932],[844,390]]
let pairs=0,largest=0
const durations={enter:ENTER_MS,rewind:emptyReturnClock.duration,exit:SCULPT_AT_MS-1}
for(const [width,height] of sizes) {
  const ctx=createCanvas(width,height).getContext('2d')
  const panorama=createLandscape(createCanvas,1)
  ctx.lineCap='round';ctx.lineJoin='round'
  function frame(phase,clock) {
    const ms=durations[phase]*clock
    const progress=phase==='enter' ? entryPoseAtTime(ms) : phase==='rewind'
      ? 1-entryPoseAtTime(emptyReturnClock.entryTime(ms)) : riseClock.poseAtTime(ms)
    return {width,height,phase,progress,orbitTime:13,time:7,interactiveStool:true,plateApproach:true,timingVersion:12}
  }
  for(const [phase,duration] of Object.entries(durations)) {
    const values=q=>{
      const f=frame(phase,q),s=shot(f), c=s.cam,a=s.open*1.67
      // All ten locations share the same framing. Probe the actual clipping
      // branch rather than hard-coding a second horizon calculation.
      let panoramaVisible=false
      landscape(ctx,projection(c,width,height),1,7,()=>{panoramaVisible=true},undefined,f)
      // Include both sides of the former draw-order/visibility switches.
      return [Math.cos(c.a),Math.cos(c.a)-.025,Math.cos(c.a)-.001,Math.cos(c.a)+.08,
        Math.sin(c.a)-.01,Math.sin(c.a)+.01,Math.cos(a)*Math.sin(c.tilt)-Math.sin(a)*Math.cos(c.tilt)*Math.cos(c.a),
        panoramaVisible?1:-1]
    }
    function paint(q,id,isLid) {
      ctx.clearRect(0,0,width,height)
      const f=frame(phase,q),s=shot(f),c=projection(s.cam,width,height)
      if(isLid)cover(ctx,c,s.open,id)
      else {
        stalls.floor(ctx,c,id,f.time)
        stalls.wall(ctx,c,id,f.time,f,panorama)
      }
      return pixels(ctx)
    }
    let prev=values(0)
    const steps=Math.ceil(duration*.06)
    for(let i=1;i<=steps;i++) {
      const q=i/steps,now=values(q)
      for(let k=0;k<now.length;k++) {
        if((now[k]>0)===(prev[k]>0))continue
        let lo=(i-1)/steps,hi=q
        for(let b=0;b<20;b++) {
          const mid=(lo+hi)/2
          if((values(mid)[k]>0)===(now[k]>0))hi=mid
          else lo=mid
        }
        if(hi<.001 || hi>1-.001)continue
        for(let id=0;id<names.length;id++) {
          const a=paint(hi-.000001,id,k===6),b=paint(hi+.000001,id,k===6)
          let changed=0
          for(let j=0;j<a.length;j+=4){
            if(k!==6 && (a[j+3]!==255 || b[j+3]!==255))assert.fail('transparent scenery in '+names[id]+' at '+phase+' '+hi)
            if(Math.max(Math.abs(a[j]-b[j]),Math.abs(a[j+1]-b[j+1]),Math.abs(a[j+2]-b[j+2]),Math.abs(a[j+3]-b[j+3]))>36)changed++
          }
          const ratio=changed/(width*height)
          largest=Math.max(ratio,largest)
          // At first contact the panorama should cover only a fraction
          // of one scanline. A whole row would pass the general area test.
          if(k===7 && id>0)assert.ok(changed<width*.1,'skyline blink in '+names[id]+' on '+phase)
          assert.ok(ratio<.0025,`room ${id} ${phase} ${width}x${height} at ${hi}: ${(100*ratio).toFixed(3)}% changed abruptly`)
          pairs++
        }
      }
      prev=now
    }
  }
}
console.log(names.length,'locations;',mechanical,'side-on clearance samples;',pairs,'pairs across four sizes; largest abrupt area',
  (largest*100).toFixed(3)+'%')
