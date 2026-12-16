const test = require('node:test')
const assert = require('node:assert/strict')
const { createDailyStore, summarize } = require('../miniprogram/daily/store')
const { createTimer } = require('../miniprogram/daily/timer')

const logKey = 'dundun.fitness.v1'
const timerKey = 'dundun.fitness.timer.v1'
const day = '2024-02-29'
const workout = { day, time: '20:10', kind: 'strength', intensity: 2, minutes: 30 }

function device() {
  let time = new Date(day + 'T23:59:59').getTime()
  const now = () => time
  const files = new Map(), writes = []
  const platform = {
    getStorageSync: key => files.get(key),
    getStorageInfoSync: () => ({ keys: [...files.keys()] }),
    setStorageSync(key, row) {
      writes.push(key)
      files.set(key, row)
    },
    removeStorageSync(key) { files.delete(key) }
  }
  const log = () => createDailyStore(platform, 'fitness', now)
  const clock = () => createTimer(platform, now)
  return { files, writes, platform, log, clock, advance: ms => { time += ms } }
}

function rejected(result) {
  assert.equal(result.ok, false)
  assert.match(result.error, /[\u4e00-\u9fff]/)
}

test('old workouts have no invented distance or sets, including after blank edits and undo', () => {
  const { files, log, writes } = device()
  const original = { id: 'old', ...workout }
  files.set(logKey, [original])
  const store = log()
  assert.deepEqual(store.read(), { ok: true, records: [original] })
  for (const blank of [undefined, null, '', '   ']) {
    assert.deepEqual(store.save({ ...original, sets: blank, distance: blank }).records, [original])
  }
  assert.deepEqual(writes, [])
  assert.deepEqual(store.save({ ...original, sets: 7 }).records, [{ ...original, sets: 7 }])
  assert.deepEqual(store.save({ ...original, sets: '' }).records, [original])
  assert.deepEqual(store.undo().records, [{ ...original, sets: 7 }])
  assert.deepEqual(log().read().records, [{ ...original, sets: 7 }])
  const run = { ...original, kind: 'run', distance: 3.75 }
  assert.deepEqual(store.save(run).records, [run])
  assert.deepEqual(store.save({ ...run, distance: null }).records, [{ ...original, kind: 'run' }])
  assert.deepEqual(store.undo().records, [run])
})

test('strength log validates nonzero integer sets and rejects unsupported activity metrics', () => {
  const { log, writes } = device()
  const store = log()
  for (const sets of [0, -1, 1.5, 1000, true, '5', NaN, Infinity]) rejected(store.save({ ...workout, sets }))
  for (const kind of ['walk', 'run', 'ride', 'swim', 'other', 'ball', 'yoga']) {
    rejected(store.save({ ...workout, kind, sets: 3 }))
  }
  for (const kind of ['strength', 'other', 'ball', 'yoga']) {
    rejected(store.save({ ...workout, kind, distance: 1 }))
  }
  assert.deepEqual(writes, [])
  for (const sets of [1, 999]) {
    const result = store.save({ ...workout, sets })
    assert.equal(result.records[0].sets, sets)
  }
  assert.deepEqual(log().read().records.map(r => r.sets), [999, 1])
})

test('distance accepts kilometres with at most two decimal places including binary rounding cases', () => {
  const { log, writes } = device()
  const store = log()
  for (const distance of [-1, 0, 0.001, 0.009, 0.015, 1.005, 999.991, 1000, '1.5', true, NaN, Infinity]) {
    rejected(store.save({ ...workout, kind: 'run', distance }))
  }
  assert.deepEqual(writes, [])
  for (const [kind, distance] of [['walk', 0.01], ['run', 0.29], ['ride', 999.99], ['swim', 1.5]]) {
    const row = store.save({ ...workout, kind, distance }).records[0]
    assert.equal(row.distance, distance)
    assert.equal('sets' in row, false)
  }
  const rows = log().read().records
  assert.deepEqual(rows.map(r => r.distance), [1.5, 999.99, 0.29, 0.01])
  assert.deepEqual(summarize(rows, 'fitness', day), { days: 1, count: 4, minutes: 120, meals: 0, snacks: 0 })
})

test('malformed stored metrics block all changes without overwriting prior workouts', () => {
  const { files, log, writes } = device()
  const store = log()
  for (const invalid of [{ sets: 0 }, { sets: 1000 }, { distance: 2 }, { kind: 'run', distance: 0.005 },
    { kind: 'ride', sets: 1 }, { kind: 'swim', distance: '5' }]) {
    const records = [{ id: 'saved', ...workout, ...invalid }]
    files.set(logKey, structuredClone(records))
    rejected(store.read())
    rejected(store.save(workout))
    rejected(store.remove('saved'))
    assert.deepEqual(files.get(logKey), records)
  }
  assert.deepEqual(writes, [])
})

test('an old running strength timer gains a counter on demand and keeps exact elapsed time over midnight', () => {
  const { clock, files, writes, advance } = device()
  const startedAt = new Date(day + 'T23:59:59').getTime()
  const old = { kind: 'strength', day, time: '23:59', startedAt, at: startedAt, elapsedMs: 0, running: true }
  files.set(timerKey, old)
  const timer = clock()
  assert.equal(timer.read().timer.sets, 0)
  assert.equal(timer.setCount(0).timer.sets, 0)
  assert.deepEqual(writes, [])
  advance(635)
  const one = timer.setCount(1).timer
  assert.equal(one.running, true)
  assert.equal(one.seconds, 0)
  one.sets = 6
  assert.equal(clock().read().timer.sets, 1)
  advance(365)
  const two = timer.setCount(2).timer
  assert.equal(two.seconds, 1)
  assert.equal(two.day, day)
  assert.equal(two.time, '23:59')
  advance(230)
  assert.equal(timer.pause().timer.sets, 2)
  advance(300000)
  const paused = clock().setCount(1).timer
  assert.equal(paused.running, false)
  assert.equal(paused.seconds, 1)
  assert.equal(paused.sets, 1)
  assert.equal(timer.resume().timer.sets, 1)
  advance(770)
  const result = timer.pause().timer
  assert.equal(result.seconds, 2)
  assert.equal(result.sets, 1)
  assert.equal(files.has(logKey), false)
  assert.equal(timer.clear().ok, true)
  assert.equal(timer.start('strength').timer.sets, 0)
})

test('timer permits zero to 999 sets only for a strength workout and unchanged counts do not write', () => {
  const { clock, writes } = device()
  const timer = clock()
  rejected(timer.setCount(2))
  assert.equal(timer.start('run').timer.sets, 0)
  rejected(timer.setCount(0))
  rejected(timer.setCount(1))
  timer.clear()
  timer.start('strength')
  const count = writes.length
  for (const invalid of [-1, 1.5, 1000, true, null, undefined, '3', NaN, Infinity]) rejected(timer.setCount(invalid))
  assert.equal(writes.length, count)
  assert.equal(timer.setCount(999).timer.sets, 999)
  assert.equal(timer.setCount(999).timer.sets, 999)
  assert.equal(writes.length, count + 1)
  assert.equal(clock().read().timer.sets, 999)
  assert.equal(timer.setCount(0).timer.sets, 0)
  assert.equal(clock().read().timer.sets, 0)
})

test('counter write failures leave the persisted count and running or paused clock unchanged', () => {
  const { clock, platform, advance, files } = device()
  const timer = clock()
  timer.start('strength')
  timer.setCount(3)
  const save = platform.setStorageSync
  const raw = structuredClone(files.get(timerKey))
  platform.setStorageSync = () => { throw new Error('storage full') }
  advance(1250)
  rejected(timer.setCount(4))
  assert.deepEqual(files.get(timerKey), raw)
  assert.equal(clock().read().timer.sets, 3)
  advance(1750)
  platform.setStorageSync = save
  const paused = timer.pause()
  assert.equal(paused.timer.seconds, 3)
  platform.setStorageSync = () => false
  rejected(timer.setCount(2))
  advance(60000)
  assert.deepEqual(clock().read(), paused)
  platform.setStorageSync = save
  assert.equal(timer.setCount(2).timer.sets, 2)
  assert.equal(timer.resume().timer.seconds, 3)
})

test('invalid stored counts cannot be hidden by updating or clearing a timer', () => {
  const { clock, files, writes } = device()
  const timer = clock()
  timer.start('strength')
  const original = files.get(timerKey)
  for (const invalid of [{ sets: -1 }, { sets: null }, { sets: 2.5 }, { sets: 1000 },
    { sets: '1' }, { kind: 'run', sets: 2 }, { sets: 1, extra: true }]) {
    const row = { ...original, ...invalid }
    files.set(timerKey, structuredClone(row))
    rejected(timer.read())
    rejected(timer.setCount(2))
    rejected(timer.clear())
    assert.deepEqual(files.get(timerKey), row)
  }
  assert.deepEqual(writes, [timerKey])
})
