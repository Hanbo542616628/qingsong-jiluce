const test = require('node:test')
const assert = require('node:assert/strict')
const { createTimer } = require('../miniprogram/daily/timer')

const key = 'dundun.fitness.timer.v1'
const start = new Date(2024, 1, 29, 23, 59, 58, 500).getTime()
const empty = { ok: true, timer: null }

function fixture(initial = start) {
  const files = new Map()
  const updates = []
  let time = initial
  const platform = {
    getStorageInfoSync: () => ({ keys: [...files.keys()] }),
    getStorageSync: name => files.has(name) ? files.get(name) : '',
    setStorageSync(name, row) {
      updates.push(['set', name])
      files.set(name, row)
    },
    removeStorageSync(name) {
      updates.push(['remove', name])
      files.delete(name)
    }
  }
  const open = () => createTimer(platform, () => time)
  return { timer: open(), open, files, updates, platform, advance: ms => { time += ms } }
}

function rejected(result) {
  assert.deepEqual(Object.keys(result).sort(), ['error', 'ok'])
  assert.equal(result.ok, false)
  assert.match(result.error, /[\u4e00-\u9fff]/)
}

test('a run crosses local midnight, survives remount and never writes on a one-second tick', () => {
  const { timer, open, advance, updates, files } = fixture()
  files.set('dundun.fitness.v1', [{ id: 'previous' }])
  files.set('dundun.food.v1', [{ id: 'food' }])
  assert.deepEqual(timer.read(), empty)
  const first = timer.start('run')
  assert.equal(first.ok, true)
  assert.equal(first.timer.running, true)
  assert.equal(first.timer.seconds, 0)
  assert.equal(first.timer.kind, 'run')
  assert.equal(first.timer.day, '2024-02-29')
  assert.equal(first.timer.time, '23:59')
  first.timer.kind = 'swim'
  for (let i = 1; i <= 60; i++) {
    advance(1000)
    assert.equal(timer.read().timer.seconds, i)
  }
  advance(3 * 3600000)
  const restored = open()
  const { timer: current } = restored.read()
  assert.equal(current.day, '2024-02-29')
  assert.equal(current.time, '23:59')
  assert.equal(current.kind, 'run')
  assert.equal(current.seconds, 10860)
  assert.equal(current.running, true)
  assert.deepEqual(updates, [['set', key]])
  assert.deepEqual(restored.clear(), empty)
  assert.deepEqual(timer.read(), empty)
  assert.equal(files.has(key), false)
  assert.deepEqual(updates, [['set', key], ['remove', key]])
  assert.deepEqual(files.get('dundun.fitness.v1'), [{ id: 'previous' }])
  assert.deepEqual(files.get('dundun.food.v1'), [{ id: 'food' }])
})

test('pause preserves subsecond time and stays paused while editing or viewing another mode', () => {
  const { timer, open, advance, updates } = fixture()
  timer.start('ride')
  advance(895)
  const paused = timer.pause()
  assert.equal(paused.timer.running, false)
  assert.equal(paused.timer.seconds, 0)
  advance(4 * 86400000)
  const reopened = open()
  assert.deepEqual(reopened.read(), paused)
  assert.deepEqual(reopened.pause(), paused)
  rejected(reopened.start('yoga'))
  assert.equal(updates.length, 2)
  assert.equal(reopened.resume().timer.running, true)
  advance(105)
  assert.equal(reopened.resume().timer.seconds, 1)
  advance(725)
  assert.equal(timer.pause().timer.seconds, 1)
  advance(5000)
  assert.equal(reopened.read().timer.running, false)
  reopened.resume()
  advance(275)
  const result = timer.pause()
  assert.equal(result.timer.seconds, 2)
  assert.equal(result.timer.day, '2024-02-29')
  assert.equal(result.timer.expired, false)
  assert.equal(updates.length, 6)
})

test('invalid or duplicate starts cannot erase an existing timer, and all activity kinds work', () => {
  const { timer, advance, updates } = fixture(new Date(2024, 0, 1, 6, 3).getTime())
  rejected(timer.pause())
  rejected(timer.resume())
  for (const kind of ['', null, 'breakfast', 'other2', 3]) rejected(timer.start(kind))
  assert.deepEqual(timer.clear(), empty)
  assert.equal(updates.length, 0)
  for (const kind of ['walk', 'run', 'ride', 'strength', 'yoga', 'swim', 'ball', 'other']) {
    const result = timer.start(kind)
    assert.equal(result.timer.kind, kind)
    assert.equal(result.timer.time, '06:03')
    advance(1000)
    rejected(timer.start('walk'))
    assert.equal(timer.read().timer.seconds, 1)
    assert.deepEqual(timer.clear(), empty)
  }
})

test('at the workout limit the timer warns without deleting or silently shortening elapsed time', () => {
  const { timer, open, advance, updates } = fixture()
  timer.start('walk')
  advance(86400000 - 1)
  assert.equal(timer.read().timer.running, true)
  advance(1)
  const limit = timer.read().timer
  assert.equal(limit.seconds, 86400)
  assert.equal(limit.expired, true)
  assert.equal(limit.running, false)
  assert.match(limit.warning, /24/)
  advance(3725000)
  const overdue = open().read()
  assert.equal(overdue.timer.actualSeconds, 90125)
  assert.equal(overdue.timer.seconds, 86400)
  rejected(timer.resume())
  rejected(timer.start('run'))
  assert.equal(updates.length, 1)
  assert.deepEqual(timer.pause(), overdue)
  advance(10000)
  assert.deepEqual(open().read(), overdue)
  rejected(timer.resume())
  assert.deepEqual(timer.clear(), empty)
  assert.equal(timer.start('run').timer.seconds, 0)
})

test('clock rollback or an invalid timestamp reports an error without modifying the saved interval', () => {
  const { timer, advance, files, updates } = fixture()
  timer.start('strength')
  advance(5000)
  const paused = timer.pause()
  const saved = structuredClone(files.get(key))
  advance(-1000)
  rejected(timer.read())
  rejected(timer.resume())
  rejected(timer.clear())
  assert.deepEqual(files.get(key), saved)
  assert.equal(updates.length, 2)
  advance(2000)
  assert.deepEqual(timer.read(), paused)
  assert.equal(timer.resume().timer.seconds, 5)
  rejected(fixture(NaN).timer.start('run'))
})

test('missing native and browser keys are empty; damaged state is not overwritten or deleted', () => {
  const { timer, files, platform, updates } = fixture()
  const read = platform.getStorageSync
  for (const absent of [null, undefined, '']) {
    platform.getStorageSync = () => absent
    assert.deepEqual(timer.read(), empty)
  }
  platform.getStorageSync = read
  timer.start('ball')
  const row = files.get(key)
  for (const bad of [null, undefined, '', false, [], 'bad', {}, { ...row, kind: 'lunch' },
    { ...row, day: '2024-02-30' }, { ...row, time: '29:04' }, { ...row, running: 1 },
    { ...row, at: NaN }, { ...row, startedAt: row.at + 1 }, { ...row, elapsedMs: -1 },
    { ...row, elapsedMs: 200 }, { ...row, extra: 1 }]) {
    files.set(key, bad)
    const before = structuredClone(bad)
    rejected(timer.read())
    rejected(timer.start('other'))
    rejected(timer.pause())
    rejected(timer.resume())
    rejected(timer.clear())
    assert.deepEqual(files.get(key), before)
  }
  platform.getStorageSync = () => { throw new Error('read failure') }
  rejected(timer.read())
  rejected(timer.start('run'))
  assert.equal(updates.length, 1)
})

test('failed start, pause, resume or clear can be retried without losing the last saved state', () => {
  const { timer, platform, advance, open } = fixture()
  const save = platform.setStorageSync
  const remove = platform.removeStorageSync
  const unavailable = () => { throw new Error('full') }
  platform.setStorageSync = unavailable
  rejected(timer.start('yoga'))
  assert.deepEqual(timer.read(), empty)
  platform.setStorageSync = save
  timer.start('yoga')
  advance(3500)
  platform.setStorageSync = () => false
  rejected(timer.pause())
  advance(1500)
  assert.equal(open().read().timer.seconds, 5)
  platform.setStorageSync = save
  const paused = timer.pause()
  platform.setStorageSync = unavailable
  rejected(timer.resume())
  advance(45000)
  assert.deepEqual(open().read(), paused)
  platform.removeStorageSync = unavailable
  rejected(timer.clear())
  platform.removeStorageSync = () => false
  rejected(timer.clear())
  assert.deepEqual(timer.read(), paused)
  platform.removeStorageSync = remove
  assert.deepEqual(timer.clear(), empty)
  assert.deepEqual(open().read(), empty)
})
