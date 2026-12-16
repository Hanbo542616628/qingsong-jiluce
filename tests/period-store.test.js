const assert = require('node:assert/strict')
const test = require('node:test')
const { today, shift, distance, valid, createPeriodStore } = require('../miniprogram/services/period')

const key = 'dundun.period.v1'
const start = '2026-04-01'
const end = '2026-04-05'
const entry = (start, end, flow = {}) => ({ start, end, flow })
const ok = (...records) => ({ ok: true, records })

function fixture() {
  const files = new Map()
  const clock = { time: new Date(2026, 3, 12, 23, 59).getTime() }
  const now = () => clock.time
  let writes = 0
  const platform = {
    getStorageSync: name => files.has(name) ? files.get(name) : '',
    getStorageInfoSync: () => ({ keys: [...files.keys()] }),
    setStorageSync(name, value) {
      writes++
      files.set(name, value)
    }
  }
  return { store: createPeriodStore(platform, now), platform, now, clock, files, writes: () => writes }
}

function rejected(result) {
  assert.deepEqual(Object.keys(result).sort(), ['error', 'ok'])
  assert.equal(result.ok, false)
  assert.match(result.error, /[\u4e00-\u9fff]/)
}

test('today follows local midnight, while shift and distance use whole calendar days', () => {
  const midnight = new Date(2026, 0, 1, 0, 0).getTime()
  assert.equal(today(midnight - 1), '2025-12-31')
  assert.equal(today(midnight), '2026-01-01')
  assert.equal(shift('2026-01-01', -1), '2025-12-31')
  assert.equal(shift('2024-02-28', 1), '2024-02-29')
  assert.equal(shift('1900-02-28', 1), '1900-03-01')
  assert.equal(shift('0099-12-31', 1), '0100-01-01')
  assert.equal(distance('2026-03-07', '2026-03-09'), 2)
  assert.equal(distance('2026-11-02', '2026-10-31'), -2)
  assert.equal(distance('2024-02-28', '2024-03-01'), 2)
  assert.equal(distance(start, start), 0)
  assert.equal(valid('2000-02-29'), true)
  for (const day of [null, {}, 0, '', '0000-01-01', '2026-04-00', '2026-4-3', '2026-02-29',
    '2026-13-01', '2026-04-31', '2026-04-01 ', '2026-04-01T00:00:00Z']) {
    assert.equal(valid(day), false)
    assert.equal(shift(day, 1), '')
    assert.equal(Number.isNaN(distance(day, start)), true)
  }
  assert.equal(shift(start, .5), '')
  assert.equal(shift('9999-12-31', 1), '')
})

test('records are local, independent, sorted, and detached from results and storage', () => {
  const { store, platform, now, files } = fixture()
  files.set('unrelated', { existing: true })
  assert.deepEqual(store.read(), ok())
  assert.deepEqual(store.save(null, end, end), ok(entry(end, end)))
  const before = store.save(null, start, '2026-04-04')
  assert.deepEqual(before, ok(entry(start, '2026-04-04'), entry(end, end)))
  before.records[0].flow[start] = 3
  before.records.pop()
  const result = store.read()
  result.records[0].end = null
  assert.deepEqual([...files.keys()], ['unrelated', key])
  assert.deepEqual(files.get('unrelated'), { existing: true })
  const reopened = createPeriodStore(platform, now)
  assert.deepEqual(reopened.read(), ok(entry(start, '2026-04-04'), entry(end, end)))
  rejected(reopened.undo())
})

test('an absent HTML or WeChat key accepts null, undefined or an empty string', () => {
  for (const blank of [null, undefined, '']) {
    const { store, files, platform } = fixture()
    platform.getStorageSync = name => files.has(name) ? files.get(name) : blank
    assert.deepEqual(store.read(), ok())
    delete platform.getStorageInfoSync
    assert.deepEqual(store.read(), ok())
    assert.deepEqual(store.save(null, start, end), ok(entry(start, end)))
    assert.deepEqual(store.read(), ok(entry(start, end)))
  }
})

test('inclusive boundaries, duplicates, conflicts, and invalid edits leave existing records intact', () => {
  const { store, writes } = fixture()
  const state = store.save(null, start, end)
  for (const args of [
    [null, start, end], [null, end, end], [null, '2026-03-31', start],
    [null, '2026-04-02', '2026-04-03'], [null, '2026-03-31', '2026-04-06'],
    [null, '2026-04-13', null], [null, end, '2026-04-13'], [null, '2026-02-29', null],
    [null, end, start], [start, start, ''], [start, start, undefined],
    ['2026-04-02', start, end], [null, '2026-03-30', null]
  ]) rejected(store.save(...args))
  rejected(store.remove(end))
  assert.deepEqual(store.read(), state)
  assert.equal(writes(), 1)
  const second = store.save(null, '2026-04-07', null)
  rejected(store.save(null, '2026-04-08', null))
  rejected(store.save(null, '2026-04-09', '2026-04-10'))
  rejected(store.save(start, start, '2026-04-07'))
  rejected(store.save('2026-04-07', end, null))
  assert.deepEqual(store.read(), second)
  assert.deepEqual(store.undo(), state)
  rejected(store.undo())
})

test('flow includes both ends and follows only the intersection of an edited period', () => {
  const { store } = fixture()
  const mid = '2026-04-03'
  store.save(null, start, end)
  for (const level of [-1, 1.2, 4, '1', null, false, NaN]) rejected(store.setFlow(mid, level))
  for (const day of ['2026-04-06', '2026-03-31', '2026-04-31', 'bad']) rejected(store.setFlow(day, 1))
  store.setFlow(start, 1)
  store.setFlow(mid, 2)
  const full = store.setFlow(end, 3)
  assert.deepEqual(full, ok(entry(start, end, { [start]: 1, [mid]: 2, [end]: 3 })))
  const cropped = store.save(start, mid, mid)
  assert.deepEqual(cropped, ok(entry(mid, mid, { [mid]: 2 })))
  assert.deepEqual(store.undo(), full)
  assert.deepEqual(store.setFlow(mid, 0), ok(entry(start, end, { [start]: 1, [end]: 3 })))
  assert.deepEqual(store.undo(), full)
  assert.deepEqual(store.remove(start), ok())
  assert.deepEqual(store.undo(), full)
  rejected(store.undo())
})

test('open period advances on local midnight without persisting a synthetic end date', () => {
  const { store, clock, writes } = fixture()
  const current = '2026-04-12', next = '2026-04-13'
  assert.deepEqual(store.save(null, current, null), ok(entry(current, null)))
  rejected(store.setFlow(next, 2))
  assert.deepEqual(store.setFlow(current, 3), ok(entry(current, null, { [current]: 3 })))
  clock.time += 120000
  const open = store.setFlow(next, 2)
  assert.deepEqual(open, ok(entry(current, null, { [current]: 3, [next]: 2 })))
  assert.deepEqual(store.setFlow(next, 2), open)
  assert.deepEqual(store.save(current, current, null), open)
  assert.equal(writes(), 3)
  assert.deepEqual(store.save(current, current, current), ok(entry(current, current, { [current]: 3 })))
  assert.deepEqual(store.undo(), open)
})

test('damaged or unreadable data cannot be silently overwritten or erased', () => {
  const { store, platform, files, writes } = fixture()
  const malformed = [
    '', 'bad', null, 1, {}, [null], [{}], [{ start, end }], [entry(start, end, [])],
    [entry(start, null, { '2026-04-13': 1 })], [entry(start, end, { [end]: 0 })],
    [entry(start, end, { '2026-03-31': 1 })], [entry(start, end), entry(end, null)],
    [entry(start, null), entry(end, null)], [entry('2026-02-29', null)], [entry(end, start)]
  ]
  for (const value of malformed) {
    files.set(key, value)
    const snapshot = JSON.stringify(value)
    rejected(store.read())
    rejected(store.save(null, start, end))
    rejected(store.setFlow(start, 1))
    rejected(store.remove(start))
    rejected(store.undo())
    assert.equal(JSON.stringify(files.get(key)), snapshot)
  }
  platform.getStorageSync = () => { throw new Error('read error') }
  rejected(store.read())
  rejected(store.save(null, start, end))
  assert.equal(writes(), 0)
})

test('failed writes and failed undo can be retried without losing the last successful snapshot', () => {
  const { store, platform } = fixture()
  const write = platform.setStorageSync
  const before = store.save(null, start, end)
  const after = store.setFlow(start, 1)
  platform.setStorageSync = () => { throw new Error('full') }
  rejected(store.remove(start))
  rejected(store.save(start, end, null))
  rejected(store.undo())
  assert.deepEqual(store.read(), after)
  platform.setStorageSync = () => false
  rejected(store.setFlow(start, 3))
  assert.deepEqual(store.read(), after)
  platform.setStorageSync = write
  assert.deepEqual(store.undo(), before)
  rejected(store.undo())
})

test('undo will not clobber an update made by another store instance', () => {
  const { store, platform, now } = fixture()
  store.save(null, start, end)
  const other = createPeriodStore(platform, now)
  const changed = other.setFlow(start, 2)
  rejected(store.undo())
  assert.deepEqual(store.read(), changed)
})

test('old entries load without invented pain and setFlow preserves independently recorded pain', () => {
  const { store, files, writes, platform, now } = fixture()
  const legacy = entry(start, end, { [start]: 2 })
  files.set(key, [legacy])
  assert.deepEqual(store.read(), ok(legacy))
  assert.equal(writes(), 0)
  const result = store.setSymptoms(end, 0, 1)
  assert.deepEqual(result, ok({ ...legacy, pain: { [end]: 1 } }))
  result.records[0].pain[end] = 3
  assert.deepEqual(store.setFlow(start, 0), ok({ ...entry(start, end), pain: { [end]: 1 } }))
  assert.deepEqual(store.undo(), ok({ ...legacy, pain: { [end]: 1 } }))
  const reopened = createPeriodStore(platform, now)
  assert.deepEqual(reopened.setSymptoms(end, 0, 0), ok(legacy))
  assert.deepEqual(files.get(key), [legacy])
})

test('flow and pain save or clear independently with a single undo', () => {
  const { store, writes } = fixture()
  const before = store.save(null, start, end)
  const both = store.setSymptoms(start, 3, 2)
  assert.deepEqual(both, ok({ ...entry(start, end, { [start]: 3 }), pain: { [start]: 2 } }))
  assert.equal(writes(), 2)
  assert.deepEqual(store.setSymptoms(start, 3, 2), both)
  assert.equal(writes(), 2)
  assert.deepEqual(store.undo(), before)
  rejected(store.undo())
  store.setSymptoms(start, 0, 1)
  store.setSymptoms(end, 1, 3)
  assert.deepEqual(store.setSymptoms(start, 2, 0),
    ok({ ...entry(start, end, { [start]: 2, [end]: 1 }), pain: { [end]: 3 } }))
  assert.deepEqual(store.setSymptoms(end, 0, 0), ok(entry(start, end, { [start]: 2 })))
})

test('invalid symptoms, damaged pain maps and unknown fields cannot overwrite a record', () => {
  const { store, files, writes } = fixture()
  const old = entry(start, end, { [start]: 1 })
  files.set(key, [old])
  for (const value of [undefined, null, -1, 4, '2', true, .5]) {
    rejected(store.setSymptoms(start, 2, value))
    rejected(store.setSymptoms(start, value, 3))
  }
  for (const day of ['', '2026-04-06', '2026-04-13', '2026-02-29']) rejected(store.setSymptoms(day, 1, 1))
  assert.deepEqual(files.get(key), [old])
  for (const pain of [null, false, 2, [], { [end]: 0 }, { [start]: '3' }, { [start]: 4 },
    { '2026-04-06': 3 }, { invalid: 2 }]) {
    const raw = [{ ...old, pain }]
    files.set(key, raw)
    rejected(store.read())
    rejected(store.saveDay(start, start, end, start, 1, 1))
    rejected(store.markDay(start, 'end'))
    assert.deepEqual(files.get(key), raw)
  }
  files.set(key, [{ ...old, unknown: {} }])
  rejected(store.read())
  assert.equal(writes(), 0)
})

test('markDay pairs an open period, permits a one-day period, and rejects ambiguous empty end dates', () => {
  const { store, writes } = fixture()
  rejected(store.markDay(start, 'end'))
  rejected(store.markDay('2026-04-13', 'start'))
  rejected(store.markDay('2026-02-29', 'start'))
  rejected(store.markDay(start, 'unknown'))
  assert.equal(writes(), 0)
  assert.deepEqual(store.markDay(start, 'start'), ok(entry(start, null)))
  const closed = store.markDay(start, 'end')
  assert.deepEqual(closed, ok(entry(start, start)))
  rejected(store.markDay(end, 'end'))
  assert.deepEqual(store.read(), closed)
  assert.deepEqual(store.markDay(end, 'start'), ok(entry(start, start), entry(end, null)))
  assert.deepEqual(store.markDay('2026-04-08', 'end'), ok(entry(start, start), entry(end, '2026-04-08')))
})

test('correcting a boundary crops flow and pain together and can explicitly extend a completed range', () => {
  const { store } = fixture()
  const middle = '2026-04-03'
  store.markDay(start, 'start')
  store.setSymptoms(start, 1, 1)
  store.setSymptoms(middle, 2, 2)
  store.setSymptoms(end, 3, 3)
  const before = store.markDay(end, 'end')
  const cropped = store.markDay(middle, 'start')
  assert.deepEqual(cropped, ok({
    ...entry(middle, end, { [middle]: 2, [end]: 3 }), pain: { [middle]: 2, [end]: 3 }
  }))
  assert.deepEqual(store.undo(), before)
  assert.deepEqual(store.markDay(middle, 'end'), ok({
    ...entry(start, middle, { [start]: 1, [middle]: 2 }), pain: { [start]: 1, [middle]: 2 }
  }))
  assert.deepEqual(store.markDay(end, 'end', start), ok({
    ...entry(start, end, { [start]: 1, [middle]: 2 }), pain: { [start]: 1, [middle]: 2 }
  }))
  assert.deepEqual(store.markDay('2026-03-31', 'start', start), ok({
    ...entry('2026-03-31', end, { [start]: 1, [middle]: 2 }), pain: { [start]: 1, [middle]: 2 }
  }))
})

test('backfilling before later records needs a complete range and cannot borrow another record', () => {
  const { store, writes } = fixture()
  const later = '2026-04-09'
  const initial = store.markDay(later, 'start')
  rejected(store.markDay(start, 'start'))
  rejected(store.markDay(start, 'end', later))
  rejected(store.markDay('2026-04-10', 'start', null))
  rejected(store.markDay('2026-04-10', 'end', start))
  rejected(store.saveDay(null, start, later, start, 2, 3))
  rejected(store.saveDay(null, start, end, later, 1, 1))
  assert.deepEqual(store.read(), initial)
  assert.equal(writes(), 1)
  const full = store.saveDay(null, start, end, start, 3, 1)
  assert.deepEqual(full, ok({ ...entry(start, end, { [start]: 3 }), pain: { [start]: 1 } }, entry(later, null)))
  rejected(store.markDay(later, 'end', start))
  rejected(store.markDay(end, 'start', later))
  assert.deepEqual(store.read(), full)
  assert.deepEqual(store.undo(), initial)
})

test('saveDay combines a date correction and both daily levels in one recoverable write', () => {
  const { store, platform, writes } = fixture()
  const initial = store.saveDay(null, start, null, start, 1, 3)
  assert.equal(writes(), 1)
  const write = platform.setStorageSync
  platform.setStorageSync = () => { throw new Error('storage full') }
  rejected(store.saveDay(start, end, end, end, 2, 2))
  assert.deepEqual(store.read(), initial)
  platform.setStorageSync = write
  rejected(store.saveDay(start, end, end, end, 2, 4))
  assert.deepEqual(store.read(), initial)
  assert.deepEqual(store.saveDay(start, end, end, end, 2, 2),
    ok({ ...entry(end, end, { [end]: 2 }), pain: { [end]: 2 } }))
  assert.equal(writes(), 2)
  assert.deepEqual(store.undo(), initial)
  rejected(store.undo())
})
