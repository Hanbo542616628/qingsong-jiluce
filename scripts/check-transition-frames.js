// Render the production flow at display cadence. Inspect neighbouring full
// compositions, then subdivide unusually large changes: motion converges as
// the interval shrinks, whereas a hard cut still changes the same pixels.
const assert = require('node:assert/strict')
const path = require('node:path')
const os = require('node:os')
const { execFile } = require('node:child_process')
const { promisify } = require('node:util')
const { createFlow, ENTER_MS, REWIND_MS, SCULPT_AT_MS } = require('../miniprogram/flow')
const CONFIRM_MS = require('../miniprogram/summit-clock').forHeight(-1).duration
const { renderScene,createPoseCache } = require('../miniprogram/scene')
const { names } = require('../miniprogram/scene/rooms')
const bundled = path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
const sizes = [[320,568],[390,844],[430,932],[844,390]]
const cadence = 1000/60
const effortOnly=process.argv.includes('--effort')
const entryOnly=process.argv.includes('--entry')
const wipeOnly=process.argv.includes('--wipe')

function trip(route) {
  const start=320, seated=start+ENTER_MS, late=seated+306200
  const events=[[start,'start']]
  const segments=[]
  if(entryOnly){
    if(route==='normal')segments.push([start-50,seated+100])
    else {
      events.push([late,'finish'])
      segments.push([late-50,late+REWIND_MS+100])
    }
    return {events,segments}
  }
  if(route==='normal') {
    const finish=seated+2270, hover=finish+SCULPT_AT_MS, tap=hover+1940
    events.push([seated+100,'press'],[seated+1780,'lift'],[finish,'finish'],
      [hover+320,'setStool',{height:1,consistency:-1}],[hover+850,'setStool',{height:1,consistency:1}],
      [hover+1340,'setStool',{height:-1,consistency:1}],[tap,'confirm'],[tap+CONFIRM_MS+1050,'dismiss'])
    segments.push(wipeOnly ? [finish-50,hover+50] :
      effortOnly ? [seated+80,seated+2510] : [0,tap+CONFIRM_MS+1300])
  } else {
    // Watch a complete idle scratch and the hand returning mid-scratch
    // when a touch is cancelled without creating a visit.
    if(route==='downRewind')events.push([seated+10860,'press'],[seated+11040,'cancelPress'])
    segments.push(effortOnly ? [seated+10830,seated+11770] : [seated+9880,seated+(route==='downRewind'?11400:12250)])
    events.push([late,route==='rewind'?'rewind':'finish'])
    if(!effortOnly)segments.push([late-270,late+REWIND_MS+180])
  }
  return {events,segments}
}

function difference(a,b) {
  let sum=0
  for(let i=0;i<a.length;i+=4)sum+=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])
  return sum/(a.length/4*765)
}

function rasterJobs(jobs) {
  const {createCanvas,clearAllCache}=require(require.resolve('@napi-rs/canvas',{paths:[process.cwd(),bundled]}))
  let frames=0,subframes=0,largest=0
  const suspects=[]
  for (const {room,size} of jobs) {
    const [width,height]=sizes[size], ratio=104/Math.max(width,height)
    const canvas=createCanvas(Math.round(width*ratio),Math.round(height*ratio))
    const W=canvas.width,H=canvas.height,ctx=canvas.getContext('2d')
    const native=createCanvas(width,height),nativeCtx=native.getContext('2d')
    const seatedCache=createPoseCache(createCanvas,1)
    let renders=0
    const orbit=(room*5100+size*13000)%52000
    for(const route of (wipeOnly ? ['normal'] : effortOnly || entryOnly ? ['normal','downRewind'] : ['normal','rewind','downRewind'])) {
      const {events,segments}=trip(route)
      function render(ms) {
        const flow=createFlow()
        flow.frame(-orbit)
        for(const [at,method,value] of events) {
          if(at>ms)break
          if(value)flow[method](value,at)
          else flow[method](at)
        }
        const f=flow.frame(ms)
        // Half of the normal visits keep the original room; the rest swipe
        // to its neighbour after release, keeping the original physical seat.
        const slide=route==='normal' && size%2===1
          ? Math.max(0,Math.min(1,(ms-ENTER_MS-320-1900)/300)) : 0
        const roomId=slide===1 ? (room+1)%names.length : room
        const fixtureId=route==='normal' ? room : (room+1)%names.length
        if (++renders%45===0) {
          // Skia retains native drawing resources outside the JS heap. Release
          // completed batches and isolate each viewport in its own process.
          clearAllCache()
          if(global.gc)global.gc()
        }
        const frame={...f,width,height,roomId,fixtureId,roomDrag:slide===1?0:slide}
        // Always paint the full phone frame. Downsample only after both
        // opaque plates are composited at native pixel boundaries.
        nativeCtx.reset()
        renderScene(nativeCtx,frame,null,seatedCache)
        ctx.reset()
        ctx.imageSmoothingQuality='high'
        ctx.drawImage(native,0,0,W,H)
        const pixels=ctx.getImageData(0,0,W,H).data
        for(let y=2;y<H-2;y++)for(let x=2;x<W-2;x++) {
          if(pixels[4*(y*W+x)+3]<250)throw Error('Unpainted scene at '+[room,width,height,route,ms,x,y])
        }
        return {pixels,phase:f.phase}
      }
      function refine(before,after,left,right) {
        // A few tenths of a pixel of continuous motion can move a dark
        // outline across a sample in the magnified landscape view. Subdivide
        // high-difference pairs further to distinguish motion from a layer cut.
        for(let i=0;i<8 || (i<12 && difference(before,after)>.009);i++) {
          const middle=(left+right)/2, between=render(middle).pixels
          subframes++
          if(difference(before,between)>difference(between,after)){right=middle;after=between}
          else {left=middle;before=between}
        }
        return {at:(left+right)/2,delta:difference(before,after)}
      }
      for(const [start,end] of segments) {
        let prev=render(start),time=start
        const peaks=new Map()
        frames++
        for(let n=1;time<end;n++) {
          const nextTime=Math.min(end,start+n*cadence),next=render(nextTime)
          const delta=difference(prev.pixels,next.pixels)
          largest=Math.max(largest,delta)
          // Local time windows keep different parts of a fast turn represented.
          const key=Math.floor((time-start)/250)
          if(delta>.012 && delta>(peaks.get(key)?.delta || 0))peaks.set(key,{time,nextTime,delta,phase:next.phase})
          prev=next;time=nextTime;frames++
        }
        for(const peak of peaks.values()) {
          const jump=refine(render(peak.time).pixels,render(peak.nextTime).pixels,peak.time,peak.nextTime)
          if(jump.delta>.009)suspects.push({room,size,route,phase:peak.phase,ms:Math.round(jump.at),change:+(100*jump.delta).toFixed(2)})
        }
      }
    }
  }
  return {frames,subframes,largest,suspects}
}

async function main() {
  const args=process.argv.slice(2).filter(arg=>arg!=='--effort' && arg!=='--entry' && arg!=='--wipe').map(Number)
  const jobs=[]
  for(let room=0;room<names.length;room++)for(let size=0;size<sizes.length;size++) {
    if((args[0]==null || args[0]===room) && (args[1]==null || args[1]===size))jobs.push({room,size})
  }
  assert(jobs.length,'Use optional room index 0–'+(names.length-1)+' and size index 0–3')
  const results=[],remaining=jobs.slice(),run=promisify(execFile)
  const parallel=Math.min(8,Math.max(1,os.cpus().length-2),jobs.length)
  await Promise.all(Array.from({length:parallel},async()=>{
    while(remaining.length) {
      const {room,size}=remaining.shift()
      const workerArgs=['--expose-gc',__filename,'--case',String(room),String(size)]
      if(effortOnly)workerArgs.push('--effort')
      if(entryOnly)workerArgs.push('--entry')
      if(wipeOnly)workerArgs.push('--wipe')
      const {stdout}=await run(process.execPath,workerArgs,{windowsHide:true})
      const result=JSON.parse(stdout)
      results.push(result)
      if(result.suspects.length)console.log('Review',JSON.stringify(result.suspects))
      if(results.length%8===0)console.log('Checked '+results.length+' of '+jobs.length+' room/viewport combinations')
    }
  }))
  const sum=k=>results.reduce((n,r)=>n+r[k],0)
  console.log(jobs.length+' room/viewport combinations, '+sum('frames')+' frames @60 Hz, '+sum('subframes')+' intermediate renders')
  const suspects=results.flatMap(r=>r.suspects).sort((a,b)=>b.change-a.change)
  if(suspects.length) {
    console.table(suspects.slice(0,20))
    throw Error(suspects.length+' abrupt changes exceed 0.9% mean RGB after twelve subdivisions')
  }
}
if(process.argv[2]==='--case') {
  console.log(JSON.stringify(rasterJobs([{room:Number(process.argv[3]),size:Number(process.argv[4])}])))
} else main().catch(error=>{console.error(error);process.exitCode=1})
