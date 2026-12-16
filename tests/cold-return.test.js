const test=require('node:test')
const assert=require('node:assert/strict')
const {createFlow,ENTER_MS,REWIND_MS}=require('../miniprogram/flow')
const {makeMotionPlayer,sourceMotionTime,indexAt}=require('../miniprogram/scene/motion-player')
const manifest=require('../miniprogram/scene/lite-motion-data')
const {shot}=require('../miniprogram/scene/camera')
const {entryPace,returnTurnPose}=require('../miniprogram/entry-timing')

test('streamed and resident images use one clock for entry, reverse and departure',()=>{
  const pace=entryPace(manifest.version)
  assert.deepEqual(sourceMotionTime({phase:'enter',phaseTime:.8},pace),
    {name:'enter',sourceMs:800,reverse:false})
  const q=.67
  const rewind=sourceMotionTime({phase:'rewind',progress:1-q,phaseTime:.9},pace)
  assert.deepEqual(rewind,{name:'enter',sourceMs:pace.timeAtPose(q),reverse:true})
  assert.equal(sourceMotionTime({phase:'rewind',progress:1-q,reverseSourceMs:1910},pace).sourceMs,1910)
  assert.deepEqual(sourceMotionTime({phase:'rewind',progress:.57,phaseTime:1.621},pace),
    {name:'rewind',sourceMs:1621,reverse:false})
  assert.deepEqual(sourceMotionTime({phase:'exit',phaseTime:2},pace),
    {name:'exit',sourceMs:2000,reverse:false})
})

test('the short final source interval uses its own true midpoint and clamps both ends',()=>{
  const stream={start:50,end:72,frames:[1,2,3,4]}
  assert.deepEqual([0,55,69,70.99,71,72,200].map(t=>indexAt(stream,t,100)),
    [0,1,2,2,3,3,3])
})

// Native completion callbacks cannot run while the old procedural character
// is painting. Let them run just before the next refresh and advance the
// animation clock by the actual length of that preceding frame.
async function coldReturn(route){
  const flow=createFlow(),origin=Date.now(),timers=[]
  let now=0,visible=0,ready=0,slow=0
  function delay(ms){return new Promise(resolve=>timers.push({at:now+ms,resolve}))}
  const player=makeMotionPlayer({createImage(){}},{...manifest,loadPack:()=>delay(280)},
    async()=>{await delay(8);return {}})
  async function advance(duration){
    const end=now+duration
    while(now<end){
      for(let i=timers.length-1;i>=0;i--)if(timers[i].at<=now)timers.splice(i,1)[0].resolve()
      await new Promise(resolve=>setImmediate(resolve))
      const frame={...flow.frame(origin+now),width:440,height:956,orbitTime:0,plateApproach:true}
      const plate=player.prepare(frame),wearer=!!shot(frame).actor
      const live=wearer && !plate && frame.phase!=='seated'
      if(wearer && frame.phase===route){visible++;if(plate)ready++;if(live)slow++}
      now+=live ? 110 : 17
    }
  }
  try{
    await advance(1500)
    flow.start(origin+now)
    await advance(ENTER_MS+17)
    await advance(100)
    flow.press(origin+now)
    if(route==='exit'){
      await advance(310);flow.lift(origin+now);await advance(200);flow.finish(origin+now)
    }else{
      // A down-swipe first touches the scene and briefly tensions the hand.
      await advance(80);flow.cancelPress(origin+now);flow.rewind(origin+now)
    }
    await advance(route==='exit' ? manifest.streams.exit.end : REWIND_MS)
    assert.ok(ready/visible>.80,route+' streamed '+ready+' of '+visible+' visible callbacks')
    assert.ok(slow<12,route+' kept rendering missed poses for '+slow+' slow callbacks')
  }finally{player.dispose()}
}

for(const phase of ['rewind','exit'])test('cold '+phase+' catches up after a blocked native image callback',()=>coldReturn(phase))

test('rewind preloads through the outward turn, without unused entry pages or bursts of native decodes',async()=>{
  const clear=require('../miniprogram/scene/clear-motion-data')
  const reserve=require('../miniprogram/scene/resident-motion')
  const data=require('../miniprogram/scene/resident-motion-data')
  const {createRenderBudget}=require('../miniprogram/services/render-budget')
  const r=reserve.makeResidentMotion({createOffscreenCanvas(){},getFileSystemManager:()=>({readCompressedFile(){}})},data)
  const budget=r.budget(createRenderBudget({platform:'ios'}).profile)
  const loaded=[],flow=createFlow()
  const player=makeMotionPlayer({createImage(){}},{...clear,loadPack:async()=>{}},async path=>{
    loaded.push(path.split('/').pop())
    return {}
  },budget)
  const pace=entryPace(clear.version),enter=clear.streams.enter
  const join=indexAt(enter,pace.timeAtPose(returnTurnPose),clear.fps)
  const displayed=new Set([...enter.frames.slice(join),...clear.streams.rewind.frames].filter(Boolean).map(t=>t[1]))
  let now=100000,preloadedTurn=false
  async function advance(ms){
    const end=now+ms
    while(now<end){
      const frame={...flow.frame(now),width:440,height:956,plateApproach:true}
      const before=loaded.length
      player.prepare(frame,false,true)
      await new Promise(resolve=>setImmediate(resolve))
      if(frame.phase==='rewind'){
        const requests=loaded.slice(before)
        assert.ok(requests.length<=1,'native decodes initiated in one display interval: '+requests)
        assert.ok(requests.every(file=>displayed.has(file)),'non-return PNGs: '+requests)
        if(1-frame.progress>=returnTurnPose && requests.includes(clear.streams.rewind.frames[0][1]))preloadedTurn=true
      }
      now=Math.min(end,now+1000/60)
    }
  }
  try{
    await advance(300);flow.start(now);await advance(ENTER_MS+400)
    assert.ok(flow.rewind(now))
    await advance(pace.rewindMs+400)
    assert.ok(preloadedTurn,'the first outward step must already have a native decode in progress before the join')
  }finally{player.dispose();r.dispose()}
})

test('seated prefetch spends its existing budget on the route the next swipe can take',async()=>{
  const clear=require('../miniprogram/scene/clear-motion-data')
  const heads=name=>new Set(clear.streams[name].frames.filter(Boolean).map(row=>row[1]))
  const exitPages=heads('exit'),entryPages=heads('enter'),requested=[]
  const player=makeMotionPlayer({createImage(){}},{...clear,loadPack:async()=>{}},async path=>{
    requested.push(path.split('/').pop())
    return {}
  })
  const seated={phase:'seated',phaseTime:.4,timingVersion:clear.version,progress:0}
  try{
    player.prepare({...seated,hasPressed:false})
    await new Promise(resolve=>setImmediate(resolve))
    assert.ok(requested.length && requested.every(file=>entryPages.has(file)))
    requested.length=0
    player.prepare({...seated,hasPressed:true})
    await new Promise(resolve=>setImmediate(resolve))
    assert.ok(requested.length && requested.every(file=>exitPages.has(file)))
  }finally{player.dispose()}
})

test('a settled confirmed press mounts the rest of the exit packages before the first turn',async()=>{
  const clear=require('../miniprogram/scene/clear-motion-data')
  const stream=clear.streams.exit,packets=[],decoded=[]
  const allExit=new Set(stream.frames.filter(Boolean).map(row=>row[0]))
  const early=new Set(stream.frames.slice(0,clear.fps*1.6).filter(Boolean).map(row=>row[0]))
  const late=[...allExit].filter(id=>!early.has(id))
  assert.ok(late.length>=2,'exercise both later package boundaries')
  const player=makeMotionPlayer({createImage(){}},{...clear,loadPack:async id=>{packets.push(id)}},async path=>{
    decoded.push(path);return {}
  })
  const flow=createFlow()
  let now=10000
  async function render(){
    player.prepare({...flow.frame(now),width:440,height:956,plateApproach:true})
    await new Promise(resolve=>setImmediate(resolve))
  }
  try{
    flow.frame(now);flow.start(now);now+=ENTER_MS+17;await render()
    flow.press(now);now+=300;await render()
    assert.ok(late.every(id=>!packets.includes(id)))
    flow.lift(now);await render()
    assert.ok(late.every(id=>!packets.includes(id)),'keep the distant turn off the release and splash')
    now+=710;await render()
    assert.ok([...allExit].every(id=>packets.includes(id)))
    assert.equal(decoded.some(path=>late.some(id=>path.includes('/pack'+String(id).padStart(2,'0')+'/'))),false)
    const preloaded=packets.length
    assert.ok(flow.finish(now))
    for(let i=0;i<stream.frames.length;i++){await render();now+=1000/clear.fps}
    assert.equal(packets.length,preloaded,'no new package mount on the first complete exit')
  }finally{player.dispose()}
})

test('an immediate exit can display its first pose while a distant package is still downloading',async()=>{
  const clear=require('../miniprogram/scene/clear-motion-data')
  const lastPack=clear.streams.exit.frames.filter(Boolean).at(-1)[0],loaded=[]
  let release
  const pending=new Promise(resolve=>{release=resolve})
  const player=makeMotionPlayer({createImage(){}},{...clear,async loadPack(id){
    loaded.push(id)
    if(id===lastPack)await pending
  }},async()=>({}))
  const base={width:440,height:956,timingVersion:clear.version,plateApproach:true,hasPressed:true}
  try{
    player.prepare({...base,phase:'seated'})
    await new Promise(resolve=>setImmediate(resolve))
    assert.ok(loaded.includes(lastPack))
    const take=player.prepare({...base,phase:'exit',phaseTime:0,progress:0},false,true)
    assert.ok(take && take.paintPlate({drawImage(){}}))
  }finally{player.dispose();release()}
})

test('the unique departure package is requested while the wearer is still sitting down',async()=>{
  const packages=[],player=makeMotionPlayer({createImage(){}},{...manifest,loadPack:async id=>{packages.push(id)}},async()=>({}))
  try{
    const pace=entryPace(manifest.version)
    player.prepare({width:440,height:956,phase:'enter',progress:.8,phaseTime:pace.timeAtPose(.8)/1000,
      timingVersion:manifest.version,plateApproach:true,orbitTime:0})
    await new Promise(resolve=>setImmediate(resolve))
    const departure=manifest.streams.rewind.frames.find(Boolean)[0]
    assert.ok(packages.includes(departure))
  }finally{player.dispose()}
})
