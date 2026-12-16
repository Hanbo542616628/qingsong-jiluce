const test=require('node:test')
const assert=require('node:assert/strict')
const {dayFrequency,frequencyTicket}=require('../miniprogram/services/day-frequency')
const {createHistory}=require('../miniprogram/services/history')
const {DAY_MS}=require('../miniprogram/services/rules')
const {simulate}=require('../scripts/build-frequency-simulation')

test('the 700-person simulation is reproducible and uses all five requested monthly totals',()=>{
  const {windowDays,bins,totals}=simulate()
  assert.equal(windowDays,30)
  assert.deepEqual(totals.map(g=>[g.people,g.visits]),[[490,18375],[70,2100],[35,1365],[35,2100],[70,4200]])
  assert.equal(bins.reduce((a,b)=>a+b,0),700)
  assert.deepEqual({windowDays,bins,totals},simulate())
  assert.equal(require('node:fs').existsSync(require('node:path').join(__dirname,'../miniprogram/services/simulated-days.js')),false)
})

test('the calendar uses only personal day shares in the visible badge and screen reader',()=>{
  const ticket=frequencyTicket({recorded:25,valid:30})
  assert.deepEqual(ticket,{recorded:25,valid:30,value:83,label:'近30天，30个有效日中有25天有记录，如厕频率为83%'})
  assert.equal(frequencyTicket({recorded:5,valid:6}).value,ticket.value)
  assert.equal(frequencyTicket({recorded:1,valid:4}).value,25)
  assert.equal(frequencyTicket({recorded:0,valid:30}),null)
  assert.equal(frequencyTicket({recorded:30,valid:30}).value,100)
  assert.equal(frequencyTicket({recorded:0,valid:0}),null)
  assert.equal(frequencyTicket({recorded:2,valid:1}),null)
  assert.equal(frequencyTicket(undefined),null)
})

test('empty days count, long-only, unknown and five-visit dates are excluded',()=>{
  const days=[0,1,4,1,5,1].map((count,i)=>({date:String(i),count}))
  assert.deepEqual(dayFrequency(days,{1:1,2:3,3:0,4:4}),{recorded:2,valid:3})
})

test('the real dashboard keeps unfiltered journal rows apart from simulated rankings',()=>{
  const memory=new Map()
  const platform={getStorageSync:key=>memory.get(key),setStorageSync:(k,v)=>memory.set(k,v),
    getStorageInfoSync:()=>({keys:[...memory.keys()]})}
  const now=Date.UTC(2026,11,9,6)
  const history=createHistory(platform,'',()=>now)
  assert.deepEqual(history.getDashboard().dayFrequency,{recorded:0,valid:30})
  assert.equal(memory.size,0)
  let serial=0
  function visit(ago,duration){
    const endedAt=now-ago*DAY_MS
    const data={id:'coverage_visit_'+serial++,startedAt:endedAt-duration,endedAt,effortsMs:[750]}
    history.saveSession(data)
    history.saveSession(data)
  }
  visit(0,3600000)
  visit(1,3600001)
  visit(2,7000)
  visit(2,3600001)
  for(let i=0;i<5;i++)visit(3,2500)
  visit(30,7500)
  const d=history.getDashboard()
  assert.deepEqual(d.dayFrequency,{recorded:2,valid:28})
  assert.deepEqual(d.days.slice(-4).map(row=>row.count),[5,2,1,1])
  assert.equal(memory.size,10)
})
