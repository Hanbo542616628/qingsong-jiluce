const test=require('node:test')
const assert=require('node:assert/strict')
const {forecast,shift,createPeriodStore}=require('../miniprogram/services/period')

const day='2026-12-13'
const row=(start,n=5)=>({start,end:n?shift(start,n-1):null,flow:{}})
const mock=()=>{
  let saved=[{...row(day,0),pain:{[day]:2}}]
  const store=createPeriodStore({getStorageSync:()=>structuredClone(saved),setStorageSync:(k,data)=>{saved=data}},()=>Date.parse(day+'T12:00:00'))
  return store
}

test('color does not replace pain, older partial edits preserve color, and clear is explicit',()=>{
  const store=mock()
  const before=store.read()
  assert.equal(before.records[0].color,undefined)
  const full=store.setSymptoms(day,3,2,1)
  assert.deepEqual(full.records[0].color,{[day]:1})
  assert.deepEqual(full.records[0].pain,{[day]:2})
  store.setFlow(day,2)
  assert.equal(store.setSymptoms(day,0,3).records[0].color[day],1)
  assert.equal(store.setSymptoms(day,0,0,1).records[0].pain,undefined)
  assert.equal(store.setSymptoms(day,0,0,0).records[0].color,undefined)
  assert.equal(store.undo().records[0].color[day],1)
  for(const value of ['1',4,null,true,.5])assert.equal(store.setSymptoms(day,1,3,value).ok,false)
  assert.equal(store.read().records[0].color[day],1)
})

test('color is included in date corrections, boundary trim, and one-step undo',()=>{
  const store=mock()
  const earlier=shift(day,-2)
  const saved=store.saveDay(day,earlier,day,earlier,2,3,1)
  assert.equal(saved.records[0].color[earlier],1)
  assert.equal(store.markDay(day,'start').records[0].color,undefined)
  assert.deepEqual(store.undo(),saved)
})

test('one forecast covers the newest cycle, projects through a year change and writes no facts',()=>{
  const records=[row('2026-10-18',4),row('2026-11-15',5),row(day,0)]
  const before=structuredClone(records)
  assert.deepEqual(forecast([],day).days,{})
  assert.equal(forecast(records.slice(-1),day).next,'')
  const f=forecast(records,day)
  assert.equal(f.next,'2027-01-10')
  assert.equal(f.endDay,'2027-01-14')
  assert.equal(f.days['2026-12-21'],undefined)
  assert.equal(f.days['2026-12-22'],'fertile')
  assert.equal(f.days['2026-12-27'],'ovulation')
  assert.equal(f.days['2026-12-28'],'luteal')
  assert.equal(f.days['2027-01-09'],'luteal')
  assert.equal(f.days['2027-01-10'],'period')
  assert.equal(f.days['2027-01-14'],'period')
  assert.equal(f.days['2027-01-15'],undefined)
  assert.equal(f.days[day],undefined)
  assert.deepEqual(records,before)
})

test('forecasts respect entered days, leap years, late records and inconsistent intervals',()=>{
  const f=forecast([row('2024-01-04'),row('2024-02-01')],'2024-02-10')
  assert.equal(f.next,'2024-02-29')
  assert.equal(f.endDay,'2024-03-04')
  assert.equal(forecast([row('2024-01-04'),row('2024-02-01')],day).next,'')
  const entered=forecast([row('2026-11-15'),row(day,0)],'2026-12-24')
  assert.equal(entered.days['2026-12-24'],undefined)
  const variable=forecast([row(shift(day,-66)),row(shift(day,-28)),row(day,0)],day)
  assert.deepEqual([...new Set(Object.values(variable.days))],['period'])
  assert.equal(forecast([row('2020-06-01'),row(day,0)],day).next,'')
  assert.equal(forecast([row('2026-12-02'),row(day,0)],day).next,'')
})
