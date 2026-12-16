// Compare independently rasterized porcelain, furnishings and seasonal
// layers before composition, so the fixture cannot conceal an intersection.
const assert=require('node:assert/strict')
const os=require('node:os')
const path=require('node:path')
const {shot,projection}=require('../miniprogram/scene/camera')
const {toilet}=require('../miniprogram/scene/fixtures')
const {fittings,furniture,fittedBounds}=require('../miniprogram/scene/theme-stage')
const {names}=require('../miniprogram/scene/rooms')
const {renderScene,createPoseCache}=require('../miniprogram/scene')
const {landscape}=require('../miniprogram/scene/landscape')
const {pose}=require('../miniprogram/scene/anatomy')
const {wallAccent,floorAccent}=require('../miniprogram/scene/festival-decor')
const runtime=path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
const {createCanvas}=require(require.resolve('@napi-rs/canvas',{paths:[process.cwd(),runtime]}))

const size=process.argv.find(arg=>arg.startsWith('--screen='))||'--screen=390x844'
const [screenWidth,screenHeight]=size.slice(9).split('x').map(Number)
const w=Math.round(screenWidth/2),h=Math.round(screenHeight/2),scale=screenWidth/w
const surface=createCanvas(w,h),g=surface.getContext('2d')
g.lineJoin=g.lineCap='round'
function image(paint) {
  g.clearRect(0,0,w,h)
  paint(g)
  return g.getImageData(0,0,w,h).data
}
// L-infinity distance is a conservative lower bound on Euclidean distance.
function distanceField(image) {
  const dist=new Uint16Array(w*h)
  for(let y=0,n=0;y<h;y++)for(let x=0;x<w;x++,n++){
    if(image[n*4+3]>24)continue
    let d=999
    if(x)d=Math.min(d,dist[n-1]+1)
    if(y){
      d=Math.min(d,dist[n-w]+1)
      if(x)d=Math.min(d,dist[n-w-1]+1)
      if(x+1<w)d=Math.min(d,dist[n-w+1]+1)
    }
    dist[n]=d
  }
  for(let y=h-1,n=w*h-1;y>=0;y--)for(let x=w-1;x>=0;x--,n--){
    let d=dist[n]
    if(x+1<w)d=Math.min(d,dist[n+1]+1)
    if(y+1<h){
      d=Math.min(d,dist[n+w]+1)
      if(x)d=Math.min(d,dist[n+w-1]+1)
      if(x+1<w)d=Math.min(d,dist[n+w+1]+1)
    }
    dist[n]=d
  }
  return dist
}
const festivals=['spring','lantern','dragon','moon','christmas','newyear']
const worst=[], counts=[]
const cache=createPoseCache(createCanvas,1)
let maxObscured=0,uncoveredBackdrop=0
// A panorama is intentionally visible behind the tank. Check the final
// composite against the isolated opaque fixture instead of treating the
// entire picture as an indoor wall fitting or a solid volume.
function checkComposite(f,cam,fixture) {
  const rendered=image(c=>renderScene(c,f,null,cache))
  let obscured=0,interior=0
  for(let n=0;n<fixture.length;n+=4){
    if(rendered[n+3]!==255)uncoveredBackdrop++
    if(fixture[n+3]!==255)continue
    interior++
    if(Math.max(Math.abs(rendered[n]-fixture[n]),Math.abs(rendered[n+1]-fixture[n+1]),
      Math.abs(rendered[n+2]-fixture[n+2]))>4)obscured++
  }
  assert.ok(interior>0,'empty fixture in '+names[f.roomId])
  assert.equal(obscured,0,names[f.roomId]+' scenery in front of opaque fixture at '+f.orbitTime)
  maxObscured=Math.max(maxObscured,obscured)
  if(f.roomId){
    const sky=image(c=>landscape(c,cam,f.roomId,f.time,cache.panorama))
    let visible=0
    for(let p=3;p<sky.length;p+=4)if(sky[p]>240 && fixture[p]<10)visible++
    assert.ok(visible>w*h*.1,'no visible panorama behind '+names[f.roomId])
  }
}
const samples=53
for(let id=0;id<names.length;id++) {
  const best={},present={}
  const times=[...Array.from({length:samples},(_,i)=>i*52/samples),
    (Math.PI/2-.46)*52/(2*Math.PI),(3*Math.PI/2-.46)*52/(2*Math.PI)]
  for(const orbitTime of times){
    const time=orbitTime
    const f={width:w,height:h,phase:'idle',roomId:id,orbitTime,time}
    const state=shot(f),cam=projection(state.cam,w,h)
    const fixture=image(c=>toilet(c,cam,0,id))
    checkComposite({...f,festival:festivals[Math.floor(time)%festivals.length]},cam,fixture)
    const table=distanceField(fixture)
    const inspect=(label,art,reference=table)=>{
      let gap=999,overlap=0,area=0
      for(let n=0;n<w*h;n++)if(art[n*4+3]>24){
        gap=Math.min(gap,reference[n]);area++
        if(!reference[n])overlap++
      }
      if(area)present[label]=(present[label]||0)+1
      gap*=scale
      if(area && (!best[label] || gap<best[label].gap || gap===best[label].gap&&overlap>best[label].overlap))
        best[label]={gap,overlap,angle:Math.round(state.cam.a*180/Math.PI),t:time.toFixed(2)}
    }
    if(id===0){
      inspect('wall',image(c=>fittings(c,cam,id,time,f)))
      inspect('furniture',image(c=>furniture(c,cam,id,time,f)))
      const seasonal=image(c=>{for(const key of festivals)wallAccent(c,cam,key,time,id)})
      inspect('festival',seasonal)
      const permanent=distanceField(image(c=>{fittings(c,cam,id,time,f);furniture(c,cam,id,time,f)}))
      inspect('festivalFromObjects',seasonal,permanent)
    }
    inspect('mat',image(c=>floorAccent(c,cam,'spring',time)))
  }
  worst.push(best);counts.push(present)
}
for(let id=0;id<names.length;id++){
  if(id===0)assert.ok(counts[0].wall && counts[0].festival && counts[0].furniture,'missing apartment furnishings')
  assert.ok(counts[id].mat,'missing holiday mat in '+names[id])
  for(const [label,sample] of Object.entries(worst[id]))
    assert.ok(sample.gap>=6,names[id]+' '+label+' crossed the fixture margin at '+JSON.stringify(sample))
}
assert.equal(uncoveredBackdrop,0,'transparent pixels in finished scene')
const best=Object.fromEntries(['wall','furniture','festival','mat','festivalFromObjects'].map(
  key=>[key,Math.min(...worst.filter(room=>room[key]).map(room=>room[key].gap))]
))
console.log(screenWidth+' × '+screenHeight,'projected clearances (logical px)',best,
  'max occluded fixture pixels',maxObscured,'across',(samples+2)*names.length,'room/camera samples')

// Only the retained indoor scene has projecting furniture. The ten location
// backdrops sit behind all actors and the loose ground details are on y=0.
const shelf=[0,1,2].map(axis=>{
  const points=fittedBounds[0].map(p=>p[axis]);return [Math.min(...points),Math.max(...points)]
})
function solidDistance(point,box) {
  return Math.hypot(...point.map((v,i)=>Math.max(box[i][0]-v,0,v-box[i][1])))
}
function crossesShelf(a,b){
  let start=0,end=1
  for(let i=0;i<3;i++){
    const [lo,hi]=shelf[i],d=b[i]-a[i]
    if(Math.abs(d)<1e-9){
      if(a[i]<lo || a[i]>hi)return false
      continue
    }
    const u=(lo-a[i])/d,v=(hi-a[i])/d
    start=Math.max(start,Math.min(u,v))
    end=Math.min(end,Math.max(u,v))
    if(end<start)return false
  }
  return true
}
function eye(s){
  return [s.x+Math.sin(s.a)*Math.cos(s.tilt)/s.lens,s.y+Math.sin(s.tilt)/s.lens,
    s.z+Math.cos(s.a)*Math.cos(s.tilt)/s.lens]
}
let eyeSegments=0,jointSamples=0,nearest=Infinity
for(const phase of ['enter','rewind','exit'])for(const orbitTime of [0,9.19,35.19]){
  let prev=null
  for(let i=0;i<=600;i++){
    const frame={phase,progress:i/600,orbitTime,time:i/60,width:screenWidth,height:screenHeight,plateApproach:true,interactiveStool:true}
    const state=shot(frame)
    if(state.actor){
      const b=pose(state.actor,frame),joints=[[b.headCenter,12],[b.world(b.hip),19],...b.shoulders.map(p=>[p,9])]
      for(const a of b.arms)joints.push([b.world(a.elbow),7],[b.world(a.wrist),10])
      for(const l of b.legs)joints.push([l.knee,10],[l.ankle,10])
      for(const [point,r] of joints){
        nearest=Math.min(nearest,solidDistance(point,shelf)-r)
        jointSamples++
      }
    }
    if(!state.cam.lens){prev=null;continue}
    const p=eye(state.cam)
    if(prev){
      assert.ok(!crossesShelf(prev,p),'camera crossed the apartment shelf while '+phase)
      eyeSegments++
    }
    prev=p
  }
}
assert.ok(nearest>5)
console.log('Moving body and eye checks',jointSamples,'joint samples,',eyeSegments,'perspective eye segments;',
  'minimum body clearance from apartment shelf',nearest.toFixed(1),'world units')
