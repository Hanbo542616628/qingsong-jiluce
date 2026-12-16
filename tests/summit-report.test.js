const test = require('node:test')
const assert = require('node:assert/strict')
const {reportRows,reelPosition} = require('../miniprogram/scene/summit-report')
const {summitBeats,reportRollMs,readMs} = require('../miniprogram/summit-clock')
const {interval,effort} = require('../miniprogram/ui')

test('later reels cycle nearby lower values until their turn, without resetting position or speed',()=>{
  const rows=reportRows({elapsed:17,effortCount:5,meanMs:840})
  const at=rows.map(r=>r.at)
  assert.deepEqual(at,[760,1180,reportRollMs])
  assert.deepEqual(rows.map(row=>row.begin),[0,at[0],at[1]])
  assert.deepEqual(rows.map(row=>row.stops[0]),[['14'],['3'],['0.78']])
  for(const row of rows) {
    const pos=age=>{const {index,t}=reelPosition(row,age);return index+t}
    const span=row.at-row.begin
    assert.equal(pos(0),0)
    assert.ok(pos(1)>0)
    if(row.begin) {
      const values=row.stops.slice(0,row.waitTicks+1).map(parts=>Number(parts[0]))
      const actual=Number(row.stops.at(-1)[0])
      for(let j=0;j<values.length;j++) {
        assert.equal(values[j],values[j%2])
        assert.ok(values[j]<actual)
      }
      assert.ok(values[0]<values[1])
      assert.ok(pos(row.begin-1)<row.waitTicks)
      assert.equal(pos(row.begin),row.waitTicks)
      assert.ok(pos(row.begin+1)>row.waitTicks)
      const before=pos(row.begin)-pos(row.begin-.1)
      const after=pos(row.begin+.1)-pos(row.begin)
      assert.ok(Math.abs(1-after/before)<.002,'velocity jumped at the hand-off')
    } else {
      assert.ok(pos(span*.6)-pos(span*.5)>pos(span*.1)-pos(0))
    }
    assert.ok(pos(row.begin+span*.5)-pos(row.begin+span*.4)>pos(row.at)-pos(row.at-span*.1))
    assert.ok(pos(row.at-1)<row.ticks)
    assert.equal(pos(row.at),row.ticks)
    assert.equal(pos(row.at+4500),row.ticks)
  }
  assert.equal(Math.round((summitBeats.reportFull-summitBeats.reportIn)*summitBeats.durationMs),reportRollMs)
  assert.equal(Math.round((summitBeats.reportOut-summitBeats.reportFull)*summitBeats.durationMs),readMs)
  assert.equal(readMs,4500)
})

test('cloud reels preserve the exact recorded duration, count and average across formatting boundaries',()=>{
  for(const [elapsed,count,meanMs] of [[0,0,0],[1,1,10],[59.9,2,680],[60,3,990],[3600,11,1000],[6599,17,3540]]) {
    const rows=reportRows({elapsed,effortCount:count,meanMs})
    for(const row of rows) {
      const values=row.stops.map(parts=>parts.reduce((n,part)=>n*60+Number(part),0))
      assert.ok(values[0]>=0)
      if(values.at(-1)>0)assert.ok(values[0]<values.at(-1))
      const qualifying=values.slice(row.waitTicks)
      assert.deepEqual(qualifying,[...qualifying].sort((a,b)=>a-b))
      assert.ok(values.slice(0,row.waitTicks).every(v=>values.at(-1)===0 || v<values.at(-1)))
    }
    const formatted=rows.map(row=>row.stops.at(-1).map((part,i)=>part+row.units[i]).join(''))
    assert.deepEqual(formatted,[interval(elapsed),count+'次',effort(meanMs)+'秒'])
  }
})
