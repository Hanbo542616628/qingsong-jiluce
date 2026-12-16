const test=require('node:test')
const assert=require('node:assert/strict')
const {createRenderBudget}=require('../miniprogram/services/render-budget')

function timeline(budget){
  let now=0
  return function advance(phase,interval,frames=1,extra={},interacting=false){
    const frame={phase,progress:.3,...extra}
    let changes=0
    for(let i=0;i<frames;i++){
      now+=interval
      if(budget.observe(frame,now,interacting))changes++
    }
    return changes
  }
}

test('positive Android scores inform the first frame, unknown devices are measured',()=>{
  for(const mark of [-2,0,6,10])assert.equal(createRenderBudget({platform:'android',benchmarkLevel:mark}).profile.tier,'low')
  assert.equal(createRenderBudget({platform:'android',benchmarkLevel:30}).profile.tier,'high')
  for(const device of [{},{platform:'ios',benchmarkLevel:-2},{platform:'ios',benchmarkLevel:50},{platform:'android',benchmarkLevel:-1}]){
    assert.equal(createRenderBudget(device).profile.tier,'balanced')
  }
  assert.equal(createRenderBudget({platform:'android',benchmarkLevel:30,memorySize:'2048'}).profile.tier,'low')
})

test('each tier bounds framebuffer pixels, texture memory and asynchronous decodes',()=>{
  const make=level=>createRenderBudget({platform:'android',benchmarkLevel:level})
  const tiers=[make(5),make(15),make(35)]
  for(const budget of tiers){
    const {profile}=budget
    for(const [w,h,dpr] of [[390,844,3],[440,956,3],[1366,1024,3],[320,640,1]]){
      const scale=budget.scaleFor(w,h,dpr)
      assert.ok(scale>0 && scale<=dpr && scale<=profile.maxScale)
      assert.ok(w*h*scale*scale<=profile.pixelCap+1)
    }
    assert.equal(budget.scaleFor(390,844,undefined),1)
  }
  for(let i=1;i<tiers.length;i++)for(const key of ['cacheBytes','decodeConcurrency','lookAhead']){
    assert.ok(tiers[i-1].profile[key]<tiers[i].profile[key])
  }
})

test('sustained jank lowers the budget at a quiet boundary, never during a move, touch, or release',()=>{
  const budget=createRenderBudget({platform:'android',benchmarkLevel:35}),tick=timeline(budget)
  assert.equal(tick('enter',64,36),0)
  assert.equal(tick('seated',16,10,{pressed:true}),0)
  assert.equal(tick('seated',16,10,{release:.35,impact:.2}),0)
  assert.equal(tick('seated',16,6,{idleSeatSeconds:10.8}),0)
  assert.equal(tick('seated',16,2,{handMotion:{legTremor:.8}}),0)
  assert.equal(tick('seated',16,3,{},true),0)
  assert.equal(budget.profile.tier,'high')
  assert.equal(tick('seated',16),1)
  assert.equal(budget.profile.tier,'balanced')
  tick('rewind',31,65)
  assert.equal(tick('idle',16),1)
  assert.equal(budget.profile.tier,'low')
})

test('one hitch, a long pause and the idle orbit never lower quality',()=>{
  const budget=createRenderBudget(),tick=timeline(budget)
  tick('idle',33,200)
  tick('enter',16,30);tick('enter',145);tick('enter',16,35)
  budget.resetClock()
  tick('enter',30000);tick('enter',16,22)
  assert.equal(tick('seated',16),0)
  assert.equal(budget.profile.tier,'balanced')
})

test('multiple fast compact visits never qualify the independent HD decoder',()=>{
  const budget=createRenderBudget({platform:'ios',benchmarkLevel:-1}),tick=timeline(budget)
  for(let visit=0;visit<12;visit++){
    tick('enter',17,182);tick('seated',17,30)
    tick(visit%2===0?'rewind':'exit',17,167);tick('idle',17,30)
    assert.equal(budget.profile.tier,'balanced')
    assert.equal(budget.motionProfile.tier,'balanced')
  }
})

test('consecutive 90ms HD frames stop HD work immediately and the next visits keep the proven tier',()=>{
  const budget=createRenderBudget({platform:'android',benchmarkLevel:35}),tick=timeline(budget)
  tick('enter',17,12)
  tick('enter',90,2)
  assert.equal(budget.motionProfile.tier,'high')
  tick('enter',90)
  assert.equal(budget.profile.tier,'high','preserve the active camera backing')
  assert.equal(budget.motionProfile.tier,'balanced','stop scheduling expensive decodes')
  tick('enter',17,140)
  assert.equal(tick('seated',17),1)
  assert.equal(budget.profile.tier,'balanced')
  for(let i=0;i<12;i++){
    tick('rewind',17,167);tick('idle',17,10)
    tick('enter',17,182);tick('seated',17,10)
    assert.equal(budget.profile.tier,'balanced')
  }
})

test('smaller and balanced canvases can share a measured recovery, until balanced itself fails',()=>{
  const budget=createRenderBudget({platform:'android',benchmarkLevel:8,memorySize:4096}),tick=timeline(budget)
  tick('seated',16,600,{pressed:true});tick('seated',16)
  assert.equal(budget.profile.tier,'low')
  for(let i=0;i<2;i++){tick('enter',16,185);tick('seated',16)}
  tick('rewind',16,185)
  assert.equal(budget.motionProfile.tier,'low')
  assert.equal(tick('idle',16),1)
  assert.equal(budget.profile.tier,'balanced')
  tick('enter',65,12);tick('seated',16)
  assert.equal(budget.profile.tier,'low')
  for(let i=0;i<6;i++){tick('enter',16,185);tick('seated',16)}
  assert.equal(budget.profile.tier,'low')
})

test('a memory warning can trim textures immediately while waiting for a safe canvas resize',()=>{
  const budget=createRenderBudget({platform:'android',benchmarkLevel:35}),tick=timeline(budget)
  const trimming=budget.memoryWarning()
  assert.equal(trimming.tier,'low');assert.equal(budget.profile.tier,'high')
  tick('enter',80,35)
  assert.equal(tick('seated',16),1)
  assert.equal(budget.profile,trimming)
  tick('enter',16,600);tick('idle',16)
  assert.equal(budget.profile.tier,'low')
})
