// Usage: node scripts/check-room-render-cost.js [previous miniprogram directory] [--pixels]
// Native Canvas at logical resolution. Count the same camera poses separately
// so native call instrumentation does not contaminate the timing sample.
const assert=require('node:assert/strict')
const path=require('node:path')
const os=require('node:os')
const {performance}=require('node:perf_hooks')
const project=path.resolve(__dirname,'../miniprogram')
const bundled=path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
const {createCanvas}=require(require.resolve('@napi-rs/canvas',{paths:[process.cwd(),bundled]}))
const {shot,projection}=require(path.join(project,'scene/camera'))
const {names}=require(path.join(project,'scene/rooms'))
const {entryPoseAtTime,ENTER_MS,emptyReturnClock}=require(path.join(project,'entry-timing'))
const {SCULPT_AT_MS,riseClock}=require(path.join(project,'exit-beats'))
const stages=['floor','wall','shadow','toilet']
const phases=['idle','enter','rewind','exit']
const base=process.argv.slice(2).find(v=>!v.startsWith('--'))
const checkPixels=process.argv.includes('--pixels')
function renderer(dir) {
  const stalls=require(path.join(dir,'scene/stalls'))
  const fixture=require(path.join(dir,'scene/fixtures'))
  const {floorAccent}=require(path.join(dir,'scene/festival-decor'))
  return [
    (c,f,cam)=>{stalls.floor(c,cam,f.roomId,f.time);floorAccent(c,cam,f.festival,f.time)},
    (c,f,cam)=>stalls.wall(c,cam,f.roomId,f.time,f),
    (c,f,cam)=>fixture.shadow(c,cam,f.roomId),
    (c,f,cam,open)=>fixture.toilet(c,cam,open,f.roomId)
  ]
}
function samples(width,height,steps) {
  const all=[]
  for(const phase of phases)for(let i=0;i<steps;i++)for(let roomId=0;roomId<names.length;roomId++) {
    const t=i/(steps-1),orbitTime=phase==='idle'?52*t:roomId*.9
    const progress=phase==='enter' ? entryPoseAtTime(t*ENTER_MS) :
      phase==='rewind' ? 1-entryPoseAtTime(emptyReturnClock.entryTime(t*emptyReturnClock.duration)) :
      phase==='exit' ? riseClock.poseAtTime(t*(SCULPT_AT_MS-1)) : t
    const f={width,height,phase,roomId,orbitTime,progress,time:t*4+1,plateApproach:true,
      interactiveStool:true,festival:roomId%4===1?'spring':''}
    const state=shot(f)
    all.push({f,cam:projection(state.cam,width,height),open:state.open})
  }
  return all
}
function context(w,h) {
  const c=createCanvas(w,h).getContext('2d')
  c.lineJoin=c.lineCap='round'
  return c
}
const actions=new Set(['beginPath','moveTo','lineTo','quadraticCurveTo','bezierCurveTo','arc','fillRect','fill','stroke','clip','transform','drawImage'])
function counter(c) {
  let count=0
  const methods=new Map()
  const proxy=new Proxy(c,{
    get(target,key){
      const value=target[key]
      if(typeof value!=='function')return value
      if(!methods.has(key))methods.set(key,(...args)=>{if(actions.has(key))count++;return value.apply(target,args)})
      return methods.get(key)
    },set(target,key,value){target[key]=value;return true}
  })
  return {proxy,read(){return count}}
}
function percentile(list,p) {
  return list.slice().sort((a,b)=>a-b)[Math.floor((list.length-1)*p)]
}
function measure(dir,frames) {
  const ms={},calls={},r=renderer(dir),c=context(frames[0].f.width,frames[0].f.height)
  for(const phase of phases){ms[phase]=[[],[],[],[],[]];calls[phase]=[]}
  const details={opening:{ms:[],calls:[]},riseAndTurn:{ms:[],calls:[]}}
  const count=counter(c)
  for(let pass=0;pass<3;pass++)for(const {f,cam,open} of frames){
    c.clearRect(0,0,f.width,f.height)
    const start=performance.now(),before=count.read()
    let last=start
    for(let j=0;j<r.length;j++){
      r[j](pass===0?count.proxy:c,f,cam,open)
      const end=performance.now()
      if(pass>0)ms[f.phase][j].push(end-last)
      last=end
    }
    if(pass===0)calls[f.phase].push(count.read()-before)
    else ms[f.phase][4].push(last-start)
    const detail=f.phase==='enter' && f.progress<=.166 ? details.opening :
      f.phase==='exit' && f.progress>=.425 && f.progress<.635 ? details.riseAndTurn : null
    if(detail){
      if(pass===0)detail.calls.push(count.read()-before)
      else detail.ms.push(last-start)
    }
    c.getImageData(0,0,1,1) // complete the frame before measuring the next submission
  }
  const avg=a=>(a.reduce((s,v)=>s+v,0)/a.length).toFixed(2)
  for(const phase of phases)console.log(phase,'commands/frame',Math.round(Number(avg(calls[phase]))),
    'avg ms',stages.map((n,i)=>n+' '+avg(ms[phase][i])).join(', '),
    '| total avg',avg(ms[phase][4]),'p95',percentile(ms[phase][4],.95).toFixed(2))
  for(const [name,d] of Object.entries(details))console.log(name,'samples',d.calls.length,
    'commands/frame',Math.round(Number(avg(d.calls))),'avg ms',avg(d.ms),'p95',percentile(d.ms,.95).toFixed(2))
}
function compare(old,current,frames){
  const a=context(frames[0].f.width,frames[0].f.height), b=context(a.canvas.width,a.canvas.height)
  let changed=0
  for(const {f,cam,open} of frames){
    for(const [c,paint] of [[a,old],[b,current]]) {
      c.clearRect(0,0,f.width,f.height)
      paint.forEach(draw=>draw(c,f,cam,open))
    }
    const first=a.getImageData(0,0,f.width,f.height).data,second=b.getImageData(0,0,f.width,f.height).data
    if(Buffer.compare(Buffer.from(first.buffer),Buffer.from(second.buffer))){
      let max=0,pixels=0
      for(let i=0;i<first.length;i+=4){
        let delta=0
        for(let j=i;j<i+4;j++)delta=Math.max(delta,Math.abs(first[j]-second[j]))
        if(delta){pixels++;max=Math.max(max,delta)}
      }
      if(changed++<12)console.log('pixel diff',f.phase,f.roomId,f.progress,pixels,max)
    }
  }
  assert.equal(changed,0,'frames with different pixel data')
  console.log(frames.length+' native room/fixture frames match RGBA exactly at '+a.canvas.width+'×'+a.canvas.height)
}
const frames=samples(390,844,9)
if(checkPixels){
  assert.ok(base,'Pass the previous miniprogram directory for a pixel comparison')
  for(const [w,h,n] of [[390,844,17],[320,568,6],[844,390,6]])compare(renderer(path.resolve(base)),renderer(project),samples(w,h,n))
}else{
  if(base){console.log('previous');measure(path.resolve(base),frames)}
  console.log('current');measure(project,frames)
}
