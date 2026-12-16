const assert=require('node:assert/strict')
const os=require('node:os')
const path=require('node:path')
const bundled=path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
const {createCanvas}=require(require.resolve('@napi-rs/canvas',{paths:[process.cwd(),bundled]}))
const {renderScene}=require('../miniprogram/scene')
const {names}=require('../miniprogram/scene/rooms')
const {drawSummit,summitShot}=require('../miniprogram/scene/summit')
const {drawSummitSky}=require('../miniprogram/scene/summit-sky')
const {drawLaunch,drawLanding,airborneLayout}=require('../miniprogram/scene/reveal')
const {shot,projection}=require('../miniprogram/scene/camera')
const {summitBeats,launchMs,roomStart,fallStart,contact,duration,forHeight}=require('../miniprogram/summit-clock')
const {createFlow,ENTER_MS,SCULPT_AT_MS}=require('../miniprogram/flow')

function confirmSelection(height,consistency) {
  const flow=createFlow(),exit=ENTER_MS+600,tap=exit+SCULPT_AT_MS+300
  flow.start(0);flow.press(ENTER_MS);flow.lift(ENTER_MS+260);flow.finish(exit)
  assert.ok(flow.setStool({height,consistency},tap-300))
  assert.ok(flow.confirm(tap))
  return elapsed=>flow.frame(tap+elapsed)
}

// A shape must survive both sides of the tap and the camera pitch over the
// mountain. Compare actual adjacent raster frames, including the backdrop.
let worstLaunchSeam=0
for(const [width,height] of [[195,422],[422,195]]) {
  const first=createCanvas(width,height).getContext('2d'),next=createCanvas(width,height).getContext('2d')
  for(const size of [-1,0,1])for(const consistency of [-1,0,1]) {
    const stool={height:size,consistency}
    const f={width,height,stool,stoolSelection:stool,time:12,phaseTime:0,progress:0,
      visibleClosure:true,interactiveStool:true,timingVersion:12,roomId:0,fixtureId:0,orbitTime:0}
    for(const apex of [false,true]) {
      if(apex) {
        drawLaunch(first,f,1)
        drawSummit(next,f,.001/summitBeats.durationMs,createCanvas)
      } else {
        renderScene(first,{...f,phase:'sculpt'})
        renderScene(next,{...f,phase:'confirm'})
      }
      const a=first.getImageData(0,0,width,height).data,b=next.getImageData(0,0,width,height).data
      let changed=0,bright=0
      for(let i=0;i<a.length;i+=4) {
        if(Math.abs(a[i]-b[i])>12 || Math.abs(a[i+1]-b[i+1])>12 || Math.abs(a[i+2]-b[i+2])>12)changed++
        if(b[i]>239 && b[i+1]>239 && b[i+2]>219)bright++
      }
      worstLaunchSeam=Math.max(worstLaunchSeam,changed/(width*height))
      assert.ok(bright<width*height*.08,'full-frame confirmation flare')
    }
    const fConfirm={...f,phase:'confirm'}
    for(const ms of [launchMs*.35,launchMs*.75,launchMs+summitBeats.impact*summitBeats.durationMs*.20]) {
      renderScene(next,{...fConfirm,phaseTime:ms/1000,progress:ms/duration})
      const corner=next.getImageData(1,1,1,1).data
      assert.ok(corner[0]<160 && corner[1]<185,'sky washed out during ascent')
    }
  }
}
console.log('36 tap and flight seams, max differing pixels '+(worstLaunchSeam*100).toFixed(3)+'%')
assert.ok(worstLaunchSeam<.005)

// Inspect the actual transforms at the silhouette stroke, including
// the smaller deposit during the quarter second after touchdown.
{
  const width=240,height=520,c=createCanvas(width,height).getContext('2d')
  const stroke=c.stroke.bind(c)
  let marks=[]
  c.stroke=function(){
    if(Math.abs(c.lineWidth-.114)<1e-6){
      const m=c.getTransform()
      const x=Math.hypot(m.a,m.b),y=Math.hypot(m.c,m.d)
      assert.ok(Math.abs(x-y)<1e-5*Math.max(x,y),'a deposit was compressed at touchdown')
      marks.push(x)
    }
    return stroke()
  }
  for(const size of [-1,0,1])for(const consistency of [-1,0,1]){
    const f={width,height,stool:{height:size,consistency},time:0}
    for(const age of [-50,0,55,115,164,205,252]){
      marks=[]
      drawSummit(c,f,summitBeats.impact+age/summitBeats.durationMs,createCanvas)
      const deposits=marks.filter(x=>x<30)
      assert.equal(deposits.length,age<245?2+size:0,'the impact decal did not blend into the slope')
    }
  }
}
console.log('63 landing poses, equal axes and no lingering impact decal')

// Project the actual landing point and a vertical line above it at every
// refresh. The line must stay upright and centred even as the lens pitches,
// accelerates up the face and slows at the tip of an asymmetric selection.
let climbViews=0
for(const [width,height] of [[320,568],[390,844],[440,956],[844,390]]) {
  for(const size of [-1,0,1])for(const consistency of [-1,0,1]) {
    const f={width,height,stool:{height:size,consistency}}
    const {terrain}=summitShot(f,summitBeats.impact)
    const {landing,top,base,form,unit}=terrain
    const rows=form.groups.flatMap(g=>g.blocks)
    const start=Math.min(width/48,height/75)
    const crown=form.groups.at(-1).blocks[0]
    const shoulder=summitShot(f,summitBeats.pullStart+.75*(summitBeats.reportIn-summitBeats.pullStart))
    const [left,tip]=shoulder.project(crown.x*unit,top)
    const [right]=shoulder.project((crown.x+crown.w)*unit,top)
    assert.ok(left>0 && right<width && tip>0 && tip<height,'the selected cap should be visible against the sky')
    const timing=forHeight(size),frameAt=confirmSelection(size,consistency)
    const impactAt=launchMs+Math.round(summitBeats.impact*summitBeats.durationMs)
    const count=(timing.reportAt-impactAt)*60/1000
    let previousZoom=start
    for(let i=0;i<=count;i++) {
      const t=i/count,frame=frameAt(impactAt+i*1000/60)
      assert.equal(frame.summitReport,i===count,'the report missed its height-specific arrival')
      const p=(frame.phaseTime*1000-launchMs)/summitBeats.durationMs
      const cam=summitShot(f,p)
      if(cam.climb<=.05)assert.equal(cam.zoom,start,'keep the landing close through the first upward tilt')
      // Ease out sooner so even the broadest selection can finish the
      // dolly without a large change in apparent size in a single frame.
      if(cam.climb>.12 && cam.climb<.25)assert.ok(cam.zoom<start,'the early dolly was delayed')
      assert.ok(cam.zoom/previousZoom>.98,'climbing zoom exceeded 2% per 60 Hz frame')
      assert.ok(cam.zoom<=previousZoom+1e-9,'the camera moved back towards the mountain during the climb')
      if(cam.climb>.45)assert.ok(cam.project(landing.x,base)[1]>height,'the mountain floated above the clouds')
      previousZoom=cam.zoom
      for(const y of [landing.y,top,(base+top)/2])assert.equal(cam.project(landing.x,y)[0],width/2)
      const y=(top+(base-top)*(.00001+.99998*t))/unit,x=landing.x/unit
      assert.ok(rows.some(r=>r.y<=y && y<=r.y+r.h && r.x<=x && x<=r.x+r.w),'vertical rail left the selected silhouette')
      climbViews++
    }
  }
}
console.log(climbViews+' projected climb poses, landing-to-peak horizontal drift 0 CSS px')

// Compare against the very same sky exposure. The first non-sky pixel
// must travel through the lower edge before any lettering can appear.
// Checking only the camera cannot catch a stale sprite or a clipped halo.
let exits=0
for(const [width,height] of [[195,422],[422,195]]) {
  const view=createCanvas(width,height).getContext('2d'),sky=createCanvas(width,height).getContext('2d')
  sky.lineCap=sky.lineJoin='round'
  for(const size of [-1,0,1])for(const consistency of [-1,0,1]){
    let last=0
    for(const t of [.81,.84,.87,.90,.925,.95,.97,1]){
      const p=summitBeats.pullStart+t*(summitBeats.reportIn-summitBeats.pullStart)
      const f={width,height,stool:{height:size,consistency},time:p*summitBeats.durationMs/1000}
      const cam=summitShot(f,p)
      drawSummit(view,f,p,createCanvas)
      drawSummitSky(sky,f,cam.altitude,createCanvas)
      const a=pixels(view),b=pixels(sky)
      let first=height
      for(let i=0;i<a.length;i+=4){
        if(Math.abs(a[i]-b[i])>8 || Math.abs(a[i+1]-b[i+1])>8 || Math.abs(a[i+2]-b[i+2])>8){
          first=Math.floor(i/4/width);break
        }
      }
      if(t<=.87)assert.ok(first<height,'the defocused summit vanished above the lower edge')
      assert.ok(first>=last,'a blurred mountain frame moved back up')
      if(t>=.97)assert.equal(first,height,'the cloud report still contains the summit')
      last=first
      exits++
    }
  }
}
console.log(exits+' raster comparisons against the moving sky, peak clears the bottom before the report')

// At 30 Hz on the shortest climb the report must still be ready before
// its first visible frame, with the same captions and numbers as a cold load.
const {drawSkyReport}=require('../miniprogram/scene/summit-report')
{
  const f={width:390,height:844,elapsed:93,effortCount:4,meanMs:760}
  const warm=createCanvas(f.width,f.height).getContext('2d')
  const cold=createCanvas(f.width,f.height).getContext('2d')
  const pace=forHeight(-1)
  const progress=ms=>(pace.sourceTime(ms)-launchMs)/summitBeats.durationMs
  let count=0
  const allocate=(w,h)=>{count++;return createCanvas(w,h)}
  for(let delta=650;delta>0;delta-=33)drawSkyReport(warm,f,progress(pace.reportAt-delta),allocate)
  assert.equal(count,1)
  assert.ok(!pixels(warm).some(Boolean),'preparation exposed the report too early')
  for(const offset of [16,250,960,1590,1700]){
    const p=progress(pace.reportAt+offset)
    warm.clearRect(0,0,f.width,f.height);cold.clearRect(0,0,f.width,f.height)
    drawSkyReport(warm,f,p,allocate)
    drawSkyReport(cold,f,p,createCanvas)
    assert.equal(energy(pixels(warm),pixels(cold)),0,'digits changed after prewarming')
  }
  assert.equal(count,1,'allocated an atlas on the visible report')
}

// A fast tap can end an editor drag while the display interpolation still
// trails the selected detent. Every shot on the mountain belongs to the selection.
const witness=createCanvas(156,338).getContext('2d'),selected=createCanvas(156,338).getContext('2d')
for(const size of [-1,0,1])for(const consistency of [-1,0,1]) {
  const stool={height:size,consistency}
  const f={width:156,height:338,stool,stoolSelection:stool,phase:'confirm',time:3}
  for(const p of [summitBeats.impact,.155,.265,.951,1]){
    drawSummit(selected,f,p,createCanvas)
    drawSummit(witness,{...f,stool:{height:size===0?1:0,consistency:consistency===1?-1:1}},p,createCanvas)
    assert.equal(energy(pixels(selected),pixels(witness),1),0,'the mountain followed an intermediate editor shape')
  }
}

// Render both sides of the actual handoff over the same stall. Independently
// compare each selected silhouette with the held prop on a transparent canvas.
const {stoolForm,drawForm}=require('../miniprogram/scene/stool-form')
function pixels(c){return c.getImageData(0,0,c.canvas.width,c.canvas.height).data}
function energy(a,b,tolerance=0) {
  let changed=0
  for(let i=0;i<a.length;i+=4){
    if(Math.abs(a[i]-b[i])>tolerance || Math.abs(a[i+1]-b[i+1])>tolerance ||
      Math.abs(a[i+2]-b[i+2])>tolerance || Math.abs(a[i+3]-b[i+3])>tolerance)changed++
  }
  return changed/(a.length/4)
}
let maxChange=0,total=0
for(const [width,height] of [[320,568],[390,844],[440,956],[844,390]]) {
  const make=()=>createCanvas(width,height).getContext('2d')
  const before=make(),after=make(),expected=make(),layer=make()
  for(const size of [-1,0,1])for(const consistency of [-1,0,1]) {
    const anchor={time:16.89,hint:{at:3.38,age:.035}}
    const timing=forHeight(size),frameAt=confirmSelection(size,consistency)
    const frame=ms=>({...frameAt(timing.timeAtSource(ms)),width,height,sculptAnchor:anchor,
      roomId:total%names.length,fixtureId:total%names.length,orbitTime:0})
    const f=frame(roomStart),cam=projection(shot(f).cam,width,height)
    const editor={...f,phase:'sculpt',phaseTime:3.38,time:anchor.time,hintRelease:anchor.hint}
    const layout=airborneLayout(editor)
    assert.deepEqual(shot(f).cam,shot(editor).cam,'sculpt and return camera differ')
    const target=cam.p(0,43,17)
    assert.ok(target[1]>layout.y,'the water must be below the hovering form')
    renderScene(before,frame(roomStart-.001))
    renderScene(after,f)
    maxChange=Math.max(maxChange,energy(pixels(before),pixels(after),12))
    renderScene(expected,editor)
    assert.ok(energy(pixels(expected),pixels(after),3)<.0001,'the high shot did not restore the full sculpt frame')
    expected.reset();expected.save();expected.translate(layout.x,layout.y)
    expected.scale(layout.unit,layout.unit);drawForm(expected,stoolForm(f.stoolSelection));expected.restore()
    const ref=pixels(expected)
    for(const ms of [roomStart,roomStart+83,fallStart]) {
      layer.reset();drawLanding(layer,cam,frame(ms))
      const delta=energy(ref,pixels(layer),2)
      assert.ok(delta<.00008,'selected silhouette drifted or was occluded during the hold '+[width,height,size,consistency,ms,delta])
    }
    // The upper silhouette stays visible as it sinks behind the near rim.
    let lastTop=-1
    for(const part of [0,.18,.40,.63,.85,.96,1]) {
      const falling=frame(fallStart+(contact-fallStart)*part)
      layer.reset();drawLanding(layer,projection(shot(falling).cam,width,height),falling)
      const a=pixels(layer)
      let top
      for(let i=3;i<a.length;i+=4)if(a[i]>128){top=Math.floor(i/4/width);break}
      if(top!==undefined){assert.ok(top>=lastTop-1,'the object reversed its descent');lastTop=top}
    }
    total++
  }
}
assert.ok(maxChange<.002,'mountain-to-room discontinuity')
console.log(total+' selected-form handoffs, max differing frame pixels '+(maxChange*100).toFixed(3)+
  '%, 200 ms hold and downward trajectory verified')

// The moving clouds and light reuse their surfaces throughout the reading.
const width=390,height=844,ctx=createCanvas(width,height).getContext('2d')
let surfaces=0,readingSurfaces=null
function makeCanvas(w,h){surfaces++;return createCanvas(w,h)}
const costs=[]
for(let i=0;i<180;i++) {
  const p=i/179,f={width,height,phase:'confirm',time:p*summitBeats.durationMs/1000,
    elapsed:17,effortCount:2,meanMs:680,stool:{height:0,consistency:0}}
  const start=performance.now()
  drawSummit(ctx,f,p,makeCanvas)
  costs.push(performance.now()-start)
  if(p>=summitBeats.reportFull && p<summitBeats.reportOut){
    if(readingSurfaces===null)readingSurfaces=surfaces
    assert.equal(surfaces,readingSurfaces,'reading allocated another surface')
  }
}
assert.ok(surfaces>0 && surfaces<=6,'unexpected number of cached surfaces: '+surfaces)
const ordered=costs.slice(1).sort((a,b)=>a-b)
console.log('180 desktop native Canvas2D samples, P95 draw submission '+ordered[Math.floor(ordered.length*.95)].toFixed(2)+' ms')
