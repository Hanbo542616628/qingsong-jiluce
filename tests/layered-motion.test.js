const test=require('node:test')
const assert=require('node:assert/strict')
const {layeredMotion}=require('../miniprogram/scene/layered-motion')
const {createRenderBudget}=require('../miniprogram/services/render-budget')

function texturePlayer(name){
  const samples=new Map(),calls=[],budgets=[]
  let resident=0,disposed=false
  return {
    calls,budgets,samples,
    get resident(){return resident},
    ready(frame,exact){
      if(disposed)return null
      calls.push({op:'ready',frame,exact})
      return samples.get(Math.round(frame.progress*1000)) || null
    },
    parkLoads(){calls.push({op:'park'})},
    prepare(frame,warmOnly=false,exact=false){
      if(disposed)return null
      calls.push({op:'prepare',frame,warmOnly,exact})
      if(warmOnly)return null
      const index=Math.round(frame.progress*1000)
      const key=samples.has(index)?index:!exact && samples.has(index-1)?index-1:null
      return key===null ? null : samples.get(key)
    },
    setBudget(p){budgets.push(p);resident=p.cacheBytes},
    trim(){calls.push({op:'trim'})},
    pause(){resident=0;calls.push({op:'pause'})},
    dispose(){disposed=true;resident=0;samples.clear();calls.push({op:'dispose'})},
    seed(progress){const sample={source:name,progress};samples.set(Math.round(progress*1000),sample);return sample}
  }
}

test('a gesture only reads previously decoded HD and the compact atlas keeps following its clock',()=>{
  const hd=texturePlayer('hd'),lite=texturePlayer('lite'),player=layeredMotion(hd,lite)
  player.setBudget(createRenderBudget({platform:'android',benchmarkLevel:80}).profile)
  const rest={phase:'idle',progress:0}
  player.prepare(rest,false,true,true)
  const frame={phase:'enter',progress:.43}
  hd.seed(.429);lite.seed(.429)
  assert.equal(player.prepare(frame,false,true),null)
  const compact=lite.seed(.43)
  assert.equal(player.prepare(frame,false,true),compact,'the missing exact HD pose uses the exact standby pose')
  const detailed=hd.seed(.43)
  assert.equal(player.prepare(frame,false,true),detailed)
  assert.deepEqual(hd.calls.map(c=>c.op),['prepare','park','ready','ready','ready'])
  assert.ok(hd.calls.filter(c=>c.op==='ready').every(c=>c.frame===frame && c.exact))
  assert.deepEqual(lite.calls.map(c=>c.warmOnly),[true,false,false,true])
})

test('both players share one high-tier allowance; a warning pauses HD and the sole lightweight player keeps its own clock',()=>{
  const budget=createRenderBudget({platform:'android',benchmarkLevel:80,memorySize:8192})
  const high=budget.profile,low=budget.memoryWarning()
  assert.equal(high.tier,'high')
  assert.equal(low.tier,'low')
  const hd=texturePlayer('hd'),lite=texturePlayer('lite'),player=layeredMotion(hd,lite)
  player.setBudget(high)
  assert.ok(hd.resident>0 && lite.resident>0)
  assert.ok(hd.resident+lite.resident<=high.cacheBytes)
  assert.ok(hd.budgets[0].decodeConcurrency+lite.budgets[0].decodeConcurrency<=high.decodeConcurrency)

  // The page reduces the allowance immediately, ahead of its next safe resize.
  player.setBudget(low)
  player.trim()
  assert.equal(hd.resident,0)
  assert.ok(lite.resident>0 && lite.resident<=low.cacheBytes)
  assert.ok(lite.budgets.at(-1).decodeConcurrency<=low.decodeConcurrency)
  assert.deepEqual(hd.calls.map(c=>c.op),['pause','trim'])
  assert.deepEqual(lite.calls.map(c=>c.op),['trim'])
  const nearby=lite.seed(.199),frame={phase:'rewind',progress:.2}
  assert.equal(player.prepare(frame),nearby,'the stand-alone sampler can return a complete nearby pose with its matching camera')
  assert.equal(hd.calls.filter(c=>c.op==='prepare').length,0)

  player.setBudget(high)
  player.pause()
  assert.equal(hd.resident+lite.resident,0)
  assert.equal(hd.calls.at(-1).op,'pause')
  assert.equal(lite.calls.at(-1).op,'pause')
  player.dispose()
  assert.equal(hd.calls.at(-1).op,'dispose')
  assert.equal(lite.calls.at(-1).op,'dispose')
  assert.equal(player.prepare(frame),null)
})

test('a platform without an offscreen standby keeps its original player',()=>{
  const hd=texturePlayer('hd')
  assert.equal(layeredMotion(hd,null),hd)
  assert.equal(layeredMotion(null,hd),hd)
})
