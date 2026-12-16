const test = require('node:test')
const assert = require('node:assert/strict')
const { createDailyStore, summarize } = require('../miniprogram/daily/store')

const day = '2024-03-03'
const fitnessKey = 'dundun.fitness.v1'
const foodKey = 'dundun.food.v1'
const run = { day, time: '07:20', kind: 'run', minutes: 30, intensity: 2 }
const meal = { day, time: '12:00', kind: 'lunch', amount: 2, groups: ['grain', 'veg'] }
const empty = { days: 0, count: 0, minutes: 0, meals: 0, snacks: 0 }
const ok = (...records) => ({ ok: true, records })

function fixture() {
  let clock = new Date(day + 'T00:01:00').getTime()
  const now = () => clock
  const files = new Map()
  const writes = []
  const platform = {
    getStorageSync: key => files.has(key) ? files.get(key) : '',
    getStorageInfoSync: () => ({ keys: [...files.keys()] }),
    setStorageSync(key, value) {
      writes.push(key)
      files.set(key, value)
    }
  }
  const open = mode => createDailyStore(platform, mode, now)
  return { files, writes, platform, open, food: open('food'), fitness: open('fitness'),
    moveTo: date => { clock = new Date(date + 'T00:01:00').getTime() } }
}

function rejected(result) {
  assert.deepEqual(Object.keys(result).sort(), ['error', 'ok'])
  assert.equal(result.ok, false)
  assert.match(result.error, /[\u4e00-\u9fff]/)
}

test('food and fitness keep separate histories and undo snapshots; unknown modes never write', () => {
  const { files, writes, platform, open, food, fitness } = fixture()
  files.set('dundun.period.v1', [{ private: true }])
  files.set('loo.history.v1.local.snapshot', { visits: 9 })
  assert.deepEqual(food.read(), ok())
  assert.deepEqual(fitness.read(), ok())
  const first = fitness.save(run)
  const second = food.save(meal)
  assert.equal(first.ok && second.ok, true)
  assert.deepEqual(writes, [fitnessKey, foodKey])
  assert.deepEqual(open('fitness').read(), first)
  assert.deepEqual(open('food').read(), second)
  rejected(open('food').undo())
  rejected(food.remove(first.records[0].id))
  assert.deepEqual(fitness.undo(), ok())
  assert.deepEqual(food.read(), second)
  assert.deepEqual(food.undo(), ok())
  assert.deepEqual(files.get('dundun.period.v1'), [{ private: true }])
  assert.deepEqual(files.get('loo.history.v1.local.snapshot'), { visits: 9 })
  const unknown = open('period')
  let reads = 0
  platform.getStorageSync = () => { reads++ }
  rejected(unknown.read())
  rejected(unknown.save(meal))
  rejected(unknown.remove('x'))
  rejected(unknown.undo())
  assert.equal(reads, 0)
  assert.deepEqual(writes, [fitnessKey, foodKey, fitnessKey, foodKey])
})

test('a missing key may be null, undefined or empty in HTML and native adapters', () => {
  for (const absent of [null, undefined, '']) {
    const { platform, food, files } = fixture()
    platform.getStorageSync = key => files.has(key) ? files.get(key) : absent
    assert.deepEqual(food.read(), ok())
    delete platform.getStorageInfoSync
    assert.deepEqual(food.read(), ok())
    const first = food.save(meal)
    assert.equal(first.ok, true)
    assert.deepEqual(food.read(), first)
  }
})

test('same-minute entries have distinct ids and survive reopen, editing, sorting, removal and undo', () => {
  const { food, open, writes } = fixture()
  const first = food.save({ ...meal, note: '  米饭  ' }).records[0]
  const second = food.save({ ...meal, id: '', note: '水果' }).records[0]
  const reopened = open('food')
  const third = reopened.save({ ...meal, id: null, groups: [] }).records[0]
  assert.equal(new Set([first.id, second.id, third.id]).size, 3)
  assert.equal(first.note, '米饭')
  assert.deepEqual(food.read(), ok(third, second, first))
  const changed = { ...second, time: '23:59', groups: ['fruit'], amount: 1 }
  assert.deepEqual(reopened.save(changed), ok(changed, third, first))
  const earlier = { ...changed, day: '2024-02-29' }
  assert.deepEqual(reopened.save(earlier), ok(third, first, earlier))
  const count = writes.length
  assert.deepEqual(reopened.save(earlier), ok(third, first, earlier))
  rejected(reopened.save({ ...meal, id: 'missing' }))
  rejected(reopened.remove('missing'))
  assert.equal(writes.length, count)
  assert.deepEqual(reopened.undo(), ok(changed, third, first))
  rejected(reopened.undo())
  assert.deepEqual(reopened.remove(first.id), ok(changed, third))
  assert.deepEqual(reopened.undo(), ok(changed, third, first))
  rejected(food.undo())
})

test('input, read results, persisted arrays and undo data are detached', () => {
  const { food, files } = fixture()
  const input = { ...meal, groups: ['grain', 'veg'] }
  const result = food.save(input)
  const row = { ...meal, id: result.records[0].id }
  input.groups.pop()
  result.records[0].groups.push('dairy')
  result.records.pop()
  food.read().records[0].groups[0] = 'fruit'
  assert.deepEqual(files.get(foodKey), [row])
  assert.deepEqual(food.read(), ok(row))
  const changed = food.save({ ...row, groups: ['protein'] })
  changed.records[0].groups.pop()
  assert.deepEqual(food.undo(), ok(row))
})

test('local calendar permits any time today and rejects future dates, malformed times and overlong notes', () => {
  const { fitness, moveTo, writes } = fixture()
  rejected(fitness.save(null))
  rejected(fitness.save({}))
  for (const bad of [{ day: '2024-03-04' }, { day: '2024-02-30' }, { day: '2024-3-3' },
    { time: '24:00' }, { time: '12:60' }, { time: '0:30' }, { time: '08:30:00' }, { time: 720 },
    { note: false }, { note: '长'.repeat(61) }, { note: null }]) {
    rejected(fitness.save({ ...run, ...bad }))
  }
  assert.equal(writes.length, 0)
  assert.equal(fitness.save({ ...run, time: '23:59', note: '🥕'.repeat(60) }).ok, true)
  moveTo('2024-03-04')
  const next = fitness.save({ ...run, day: '2024-03-04', time: '00:00' })
  assert.deepEqual(next.records.map(r => r.day), ['2024-03-04', day])
})

test('exercise types, integer duration and intensity are validated with inclusive limits', () => {
  const { fitness, writes } = fixture()
  rejected(fitness.save(meal))
  rejected(fitness.save({ ...run, kind: 'football' }))
  for (const minutes of [0, -1, 1.5, 1441, '10', null, NaN, Infinity]) rejected(fitness.save({ ...run, minutes }))
  for (const intensity of [0, 4, true, '1', 1.5]) rejected(fitness.save({ ...run, intensity }))
  assert.equal(writes.length, 0)
  const kinds = ['walk', 'run', 'ride', 'strength', 'yoga', 'swim', 'ball', 'other']
  for (const [i, kind] of kinds.entries()) {
    assert.equal(fitness.save({ ...run, kind, minutes: i % 2 ? 1 : 1440, intensity: 1 + i % 3 }).ok, true)
  }
  assert.equal(fitness.read().records.length, kinds.length)
})

test('all four meal kinds allow empty groups but reject duplicates and unknown foods', () => {
  const { food, writes } = fixture()
  rejected(food.save(run))
  rejected(food.save({ ...meal, kind: 'coffee' }))
  for (const amount of [0, 4, true, '2', 2.5]) rejected(food.save({ ...meal, amount }))
  for (const groups of [null, undefined, 'veg', {}, [1], ['bread'], ['veg', 'veg'], new Array(1)]) {
    rejected(food.save({ ...meal, groups }))
  }
  assert.equal(writes.length, 0)
  const all = ['grain', 'veg', 'fruit', 'protein', 'dairy', 'other']
  for (const [i, kind] of ['breakfast', 'lunch', 'dinner', 'snack'].entries()) {
    assert.equal(food.save({ ...meal, kind, groups: i === 0 ? all : [], amount: 1 + i % 3 }).ok, true)
  }
  assert.equal(food.read().records.length, 4)
})

test('unreadable, malformed, duplicate or future data is never replaced by a new record or undo', () => {
  const { food, files, platform, writes } = fixture()
  const row = { ...meal, id: 'original' }
  for (const bad of [null, undefined, '', 0, {}, 'oops', [meal], [row, row], [row, null],
    [{ ...row, groups: ['invalid'] }], [{ ...row, day: '2024-03-04' }], [{ ...row, extra: 'unknown' }]]) {
    const before = structuredClone(bad)
    files.set(foodKey, bad)
    rejected(food.read())
    rejected(food.save(meal))
    rejected(food.remove(row.id))
    rejected(food.undo())
    assert.deepEqual(files.get(foodKey), before)
  }
  platform.getStorageSync = () => { throw new Error('read error') }
  rejected(food.save(meal))
  assert.equal(writes.length, 0)
})

test('failing saves or undo preserve the last successful change and allow retry', () => {
  const { fitness, platform, moveTo } = fixture()
  const before = fitness.save(run)
  const after = fitness.remove(before.records[0].id)
  const save = platform.setStorageSync
  platform.setStorageSync = () => { throw new Error('full') }
  rejected(fitness.save(run))
  rejected(fitness.undo())
  platform.setStorageSync = () => false
  rejected(fitness.undo())
  platform.setStorageSync = save
  moveTo('2024-03-02')
  rejected(fitness.undo())
  assert.deepEqual(fitness.read(), after)
  moveTo(day)
  assert.deepEqual(fitness.undo(), before)
  rejected(fitness.undo())
})

test('seven-day totals count unique local dates, repeat entries and snacks across leap day', () => {
  const fitness = ['2024-02-25', '2024-02-26', '2024-02-29', day, day, '2024-03-04']
    .map((date, i) => ({ ...run, day: date, minutes: (i + 1) * 5 }))
  assert.deepEqual(summarize(fitness, 'fitness', day), { ...empty, days: 3, count: 4, minutes: 70 })
  const food = [
    { ...meal, day: '2024-02-25' }, { ...meal, day: '2024-02-26', kind: 'snack' },
    { ...meal, day: '2024-02-29' }, { ...meal, day: '2024-02-29' },
    { ...meal, kind: 'snack' }, { ...meal, kind: 'dinner' }, { ...meal, day: '2024-03-04' }
  ]
  assert.deepEqual(summarize(food, 'food', day), { ...empty, days: 3, count: 5, meals: 3, snacks: 2 })
  assert.deepEqual(summarize([], 'food', day), empty)
  assert.deepEqual(summarize(food, 'food', 'bad'), empty)
  assert.deepEqual(summarize(food, 'invalid', day), empty)
})
