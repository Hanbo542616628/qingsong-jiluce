const test = require('node:test')
const assert = require('node:assert/strict')
const { festivalAt, restoreFestival } = require('../miniprogram/services/festivals')
const { firstYear, dates } = require('../miniprogram/services/festival-dates')
const { createFlow, ENTER_MS, REWIND_MS, SCULPT_AT_MS, CONFIRM_MS } = require('../miniprogram/flow')
const { homeMs } = require('../miniprogram/summit-clock')

const dayMs = 86400000
const midnight = date => Date.parse(date + 'T00:00:00+08:00')

test('holidays start and end at Beijing midnight, even without the Intl API', t => {
  const previous = global.Intl
  global.Intl = undefined
  t.after(() => { global.Intl = previous })
  const windows = [
    ['spring', '2024-02-09', 8], ['dragon', '2024-06-10', 1], ['moon', '2024-09-17', 1],
    ['spring', '2025-01-28', 8], ['dragon', '2025-05-31', 1], ['moon', '2025-10-06', 1],
    ['valentine', '2026-02-14', 1], ['spring', '2026-02-16', 8], ['lantern', '2026-03-03', 1], ['dragon', '2026-06-19', 1],
    ['moon', '2026-09-25', 1], ['christmas', '2026-12-24', 3], ['newyear', '2027-01-01', 1],
    ['spring', '2033-01-30', 8], ['spring', '2034-02-18', 8]
  ]
  for (const [theme, date, days] of windows) {
    const start = midnight(date)
    assert.equal(festivalAt(start - 1), null, date)
    for (let i = 0; i < days; i++) {
      assert.equal(festivalAt(start + i * dayMs), theme, date)
      assert.equal(festivalAt(start + (i + 1) * dayMs - 1), theme, date)
    }
    assert.equal(festivalAt(start + days * dayMs), null, date)
  }
})

test('intercalary months do not repeat Dragon Boat or Mid-Autumn; dates outside the table remain safe', () => {
  assert.equal(festivalAt(midnight('2009-05-28')), 'dragon')
  assert.equal(festivalAt(midnight('2009-06-27')), null)
  assert.equal(festivalAt(midnight('1995-09-09')), 'moon')
  assert.equal(festivalAt(midnight('1995-10-09')), null)
  for (const year of [1900, 2101]) {
    assert.equal(festivalAt(midnight(`${year}-01-01`)), 'newyear')
    assert.equal(festivalAt(midnight(`${year}-12-25`)), 'christmas')
    assert.equal(festivalAt(midnight(`${year}-02-14`)), 'valentine')
    assert.equal(festivalAt(midnight(`${year}-02-10`)), null)
  }
  assert.equal(festivalAt(NaN), null)
})

test('Spring Festival supersedes the rose room on overlapping dates, while drafts retain their own room', () => {
  const inside=midnight('2024-02-14')
  assert.equal(festivalAt(inside),'spring')
  assert.equal(restoreFestival('valentine',inside),'valentine')
  assert.equal(restoreFestival(undefined,midnight('2026-02-14')),'valentine')
})

test('the full published calendar preserves eight spring days and the other non-overlapping holidays', () => {
  assert.equal(firstYear, 1901)
  assert.equal(dates.length, 200 * 3)
  for (let year = firstYear; year <= 2100; year++) {
    const counts = {}
    for (let day = midnight(`${year}-01-01`), end = midnight(`${year + 1}-01-01`); day < end; day += dayMs) {
      const festival = festivalAt(day)
      if (festival) counts[festival] = (counts[festival] || 0) + 1
    }
    const expected={ newyear: 1, spring: 8, lantern: 1, dragon: 1, moon: 1, christmas: 3 }
    const offset=44-dates[3*(year-firstYear)] // Gregorian February 14 relative to lunar New Year
    if(offset < -1 || offset > 6)expected.valentine=1
    if(offset===14)delete expected.lantern
    assert.deepEqual(counts, expected, String(year))
  }
})

test('a visit keeps its opening theme from entry through sky, splash and closing; home immediately follows today', () => {
  const endOfFestival = midnight('2026-12-27')
  const start = endOfFestival - 250
  const flow = createFlow()
  flow.start(start)
  assert.equal(flow.frame(endOfFestival).festival, 'christmas')
  let now = start + ENTER_MS
  flow.press(now)
  flow.lift(now += 300)
  flow.finish(now)
  const route = [[1, 'exit'], [SCULPT_AT_MS, 'sculpt']]
  for (const [delay, phase] of route) {
    const f = flow.frame(now += delay)
    assert.equal(f.phase, phase)
    assert.equal(f.festival, 'christmas')
  }
  flow.confirm(now)
  assert.equal(flow.frame(now + CONFIRM_MS / 2).festival, 'christmas')
  assert.equal(flow.frame(now += CONFIRM_MS).phase, 'summary')
  assert.equal(flow.frame(now).festival, 'christmas')
  flow.dismiss(now)
  assert.equal(flow.frame(now + homeMs).phase, 'idle')
  assert.equal(flow.frame(now + homeMs).festival, null)
})

test('paused visits and both new and legacy drafts keep even an ordinary opening day across a festival boundary', () => {
  for (const [date, opening, current] of [['2026-12-24', null, 'christmas'], ['2026-12-27', 'christmas', null]]) {
    const boundary = midnight(date), now = boundary - 2 * ENTER_MS
    const active = createFlow()
    active.start(now)
    active.pause(now + ENTER_MS)
    const snapshot = active.snapshot(now + ENTER_MS)
    assert.equal(snapshot.festival, opening)
    const legacy = { ...snapshot }
    delete legacy.festival
    for (const flow of [active, createFlow(snapshot), createFlow(legacy), createFlow({ ...snapshot, festival: 'unknown' })]) {
      flow.resume(boundary)
      assert.equal(flow.frame(boundary).festival, opening)
      assert.equal(flow.snapshot(boundary).festival, opening)
      assert.equal(flow.rewind(boundary), true)
      assert.equal(flow.frame(boundary + 1).festival, opening)
      assert.equal(flow.frame(boundary + REWIND_MS + 1).festival, current)
    }
  }
})
