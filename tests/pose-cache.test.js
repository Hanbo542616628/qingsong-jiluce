const {test} = require('node:test')
const assert = require('node:assert/strict')
const {renderScene,createPoseCache,usesActorLayer}=require('../miniprogram/scene')
const {seatedMotion,pose,add}=require('../miniprogram/scene/anatomy')
const {character}=require('../miniprogram/scene/actor')
const {projection,shot}=require('../miniprogram/scene/camera')
const {jeanWaist}=require('../miniprogram/scene/garment')

// Capture offscreen copies without depending on a particular canvas library.
function surface(width,height) {
  const image={width,height,draws:[],paints:0}
  const noop=()=>{}
  const state={canvas:image,globalAlpha:1,drawImage:i=>image.draws.push(i),
    fill:()=>image.paints++,createLinearGradient:()=>({addColorStop:noop})}
  const ctx=new Proxy(state,{get:(target,key)=>key in target?target[key]:noop})
  image.getContext=()=>ctx
  return image
}

test('rest layer cannot hide effort, release, renewed motion or a change of fixture',()=>{
  const cache=createPoseCache(surface,2)
  const main=surface(780,1688)
  const frame={width:390,height:844,fixtureId:0,roomId:0,phase:'seated',time:1}
  const paint=(extra={})=>{
    main.draws.length=0
    renderScene(main.getContext(),{...frame,...extra},null,cache)
  }
  paint()
  const original=cache.rest
  assert.ok(original)
  paint({time:2,roomId:3})
  assert.ok(main.draws.includes(original))
  const squeeze={pressed:true,hold:.034}
  for(const motion of [squeeze,{pressed:true,hold:2},{release:.88,releaseHoldMs:100},
    {impact:.5},{idleSeatSeconds:10.5},{numb:true,numbTime:2.3},
    {handMotion:seatedMotion({...frame,...squeeze})},{heldPose:{...frame,...squeeze}}]){
    paint(motion)
    assert.ok(!main.draws.includes(original),JSON.stringify(motion))
  }
  paint()
  assert.ok(main.draws.includes(original))
  paint({fixtureId:2})
  assert.ok(cache.rest && cache.rest!==original)
  paint({height:800})
  assert.equal(cache.rest.height,1600)
  paint({phase:'rewind',progress:.12})
  assert.equal(cache.rest,null)
  assert.equal(cache.seatedBody,null)
})

test('the original live path still works when offscreen drawing fails',()=>{
  const main=surface(780,1688)
  const cache=createPoseCache(()=>{throw Error('unsupported')},2)
  renderScene(main.getContext(),{width:390,height:844,phase:'seated'},null,cache)
  assert.equal(cache.rest,null)
  assert.ok(main.paints>100)
})

test('seated effort reuses each stall while its animated floor keeps moving',()=>{
  const {names,wrap}=require('../miniprogram/scene/rooms')
  const moving=new Set([1,4,5,8,10,11,12,13])
  const device=surface(780,1688),ctx=device.getContext()
  const cache=createPoseCache(surface,2)
  // Measure the floor up to and including the fixed occluder. The new
  // visitors are drawn above this stage and have their own motion tests.
  const stageDraw=cache.stage.draw
  let trace=[],stageTrace
  cache.stage.draw=(...args)=>{
    const painted=stageDraw(...args)
    assert.equal(painted,true)
    stageTrace=trace.slice()
    return painted
  }
  for(const key of ['moveTo','lineTo','quadraticCurveTo','bezierCurveTo','drawImage'])
    ctx[key]=(...args)=>trace.push(key==='drawImage' ? [key,args[0]] : [key,...args])
  for(let roomId=0;roomId<names.length;roomId++){
    const frame={phase:'seated',pressed:true,hold:.7,width:390,height:844,
      roomId,fixtureId:wrap(roomId+1),paintPlate:()=>true}
    const at=time=>{
      trace=[];stageTrace=null
      renderScene(ctx,{...frame,time},null,cache)
      assert.ok(stageTrace)
      return stageTrace
    }
    at(0)
    const a=at(1),b=at(4)
    assert.equal(a[0][0],'drawImage')
    assert.equal(a[0][1],b[0][1])
    if(moving.has(roomId)){
      assert.equal(b[b.length-1][0],'drawImage','occluders go above the moving paint')
      assert.notDeepEqual(a.filter(x=>x[0]!=='drawImage'),b.filter(x=>x[0]!=='drawImage'))
      assert.ok(b.length<60,'only the floor animation needs live paths')
    } else assert.equal(b.length,1)
  }
})

test('the cached folded waistband tracks the ankles through the rise',()=>{
  const ctx=surface(780,1688).getContext()
  ctx.actorGPU=true
  let button
  ctx.gpuMark=mark=>{
    if(mark.fill==='#bd9e75')button=[...mark.points[0]]
  }
  for(const progress of [.02,.44,.46,.48,.50]){
    const frame={width:390,height:844,phase:'exit',progress}
    const state=shot(frame),rig=pose(state.actor,frame)
    // Keep the button in view for the entire rise. The real exit camera
    // eventually looks away from the waistband toward the fixture.
    const cam=projection({...state.cam,a:0,tilt:.4,roll:0,x:0,y:25,z:120,
      k:2,center:.5,lens:0},390,844)
    button=null
    character(ctx,cam,state.actor,frame,rig)
    assert.ok(button,'visible waistband button at '+progress)
    const waist=jeanWaist(rig),rim=waist.rim(.026,1),facing=waist.inside(.026,.94)
    const center=rim.map((v,i)=>v+(facing[i]-v)*.027/.04)
    const expected=cam.p(...rig.world(add(center,[0,.5,-.86])))
    assert.ok(Math.hypot(button[0]-expected[0],button[1]-expected[1])<1e-7)
  }
})

test('the moving actor leaves the foreground layer before the room swipe or splash',()=>{
  const press={phase:'seated',pressed:true,hold:.3}
  for(const frame of [{phase:'enter'},{phase:'rewind'},{phase:'exit',progress:.51},press,
    {phase:'seated',release:.84,releaseHoldMs:360}])assert.ok(usesActorLayer(frame))
  for(const frame of [{phase:'idle'},{phase:'seated'},{...press,roomDrag:.4},
    {...press,heldPose:press},{...press,impact:.8},{phase:'exit',progress:1}])assert.ok(!usesActorLayer(frame))
  assert.ok(usesActorLayer({...press,impact:.8},true),'a composited actor sits behind the splash on the same canvas')
})

test('the last splash crosses the first wipe frame without blinking or falling behind the wearer',()=>{
  const frame={width:390,height:844,phase:'exit',progress:0,impact:.6,phaseTime:0}
  assert.equal(usesActorLayer(frame),false)
  assert.equal(usesActorLayer(frame,true),true)
  assert.equal(usesActorLayer({...frame,phaseTime:.16}),true)
  function sticker(phase,phaseTime){
    const ctx=surface(390,844).getContext()
    let opacity=0
    ctx.fill=()=>{if(ctx.fillStyle==='#ffdd3c')opacity=ctx.globalAlpha}
    renderScene(ctx,{...frame,phase,phaseTime,paintPlate(){ctx.globalAlpha=1;return true}})
    return opacity
  }
  assert.equal(sticker('seated',2),1)
  assert.equal(sticker('exit',0),1)
  assert.equal(sticker('exit',.08),.5)
  assert.equal(sticker('exit',.16),0)
})

test('losing the actor surface during a frame leaves the main canvas ready for replay',()=>{
  const main=surface(780,1688)
  const ctx=main.getContext()
  let depth=0
  ctx.save=()=>{depth++}
  ctx.restore=()=>{depth--}
  const gpu=surface(780,1688).getContext()
  gpu.flush=()=>{throw Error('context lost')}
  const frame={width:390,height:844,phase:'enter',progress:.7}
  assert.throws(()=>renderScene(ctx,frame,null,null,gpu),/context lost/)
  assert.equal(depth,0)
  renderScene(ctx,frame)
  assert.equal(depth,0)
})
