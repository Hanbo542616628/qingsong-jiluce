// Deployed in both WeChat packages. The backend tests verify the copies match.
const DAY_MS = 86400000
const EFFORT_MS = 200
const UTC8 = 8 * 3600000
const MAX_REFERENCE_DURATION = 3600000
const EXCLUDED_DAILY_COUNT = 5
const SEED_VISITS = 700
const SEED_DAYS = SEED_VISITS * 0.8
const SEED_FORM = 1 // low amount, middle consistency in the 3 × 3 shape grid

function populationReference(totals = {}) {
  const observedVisits = totals.visits || 0
  const observedDays = totals.days || 0
  let form = SEED_FORM
  let most = SEED_VISITS + (totals['form' + form] || 0)
  for (let i = 0; i < 9; i++) {
    const n = totals['form' + i] || 0
    if (n > most) { form = i; most = n }
  }
  return {
    seedVisits: SEED_VISITS, observedVisits, observedDays,
    dailyRate: (SEED_VISITS + observedVisits) / (SEED_DAYS + observedDays),
    typicalStool: {edition: 3, height: Math.floor(form / 3) - 1, consistency: form % 3 - 1}
  }
}

// The raw day count includes long visits when applying the five-visit cutoff.
// Keep these counts separate so an offline fifth visit can disqualify a day.
function personalReferenceCounts(days, shortVisits) {
  let visits = 0, recordedDays = 0
  for (const day of days) {
    if (!day.count || day.count >= EXCLUDED_DAILY_COUNT) continue
    const count = shortVisits[day.date]
    if (!Number.isInteger(count)) return null // an older cloud snapshot
    if (count) { visits += count; recordedDays++ }
  }
  return recordedDays ? {visits, days: recordedDays} : null
}

function referencePercent(personal, comparisonVisits = 0, lowerVisits = 0) {
  if (!personal) return null
  const lowerSeed = personal.visits * SEED_DAYS > personal.days * SEED_VISITS ? SEED_VISITS : 0
  return Math.floor(100 * (lowerSeed + lowerVisits) / (SEED_VISITS + comparisonVisits))
}

function dateKey(timestamp) {
  return new Date(timestamp + UTC8).toISOString().slice(0, 10)
}

function weekKey(timestamp) {
  const weekday = new Date(timestamp + UTC8).getUTCDay()
  return dateKey(timestamp - ((weekday + 6) % 7) * DAY_MS)
}

function recentDates(now) {
  return Array.from({ length: 30 }, (_, i) => dateKey(now - (29 - i) * DAY_MS))
}

function validStool(stool) {
  return stool && [-1, 0, 1].includes(stool.height) && [-1, 0, 1].includes(stool.consistency) &&
    (stool.edition === undefined || stool.edition === 2 || stool.edition === 3)
}

function shapeKey(stool) {
  return [stool.edition || 1,stool.height+1,stool.consistency+1].join('-')
}

// Devices can upload out of order. The stable ID breaks ties between visits
// finished in the same millisecond. Older clients did not record a shape.
function latestSelection(previous, session) {
  if (!validStool(session.stool)) return previous
  if (previous && (previous.endedAt > session.endedAt ||
      (previous.endedAt === session.endedAt && previous.id >= session.id))) return previous
  return { id: session.id, endedAt: session.endedAt, stool: session.stool }
}

function validateSession(input, now) {
  if (!input || typeof input.id !== 'string' || !/^[A-Za-z0-9_-]{12,80}$/.test(input.id)) {
    throw new Error('SESSION_ID_INVALID')
  }
  const { id, startedAt, endedAt, effortsMs } = input
  if (!Number.isSafeInteger(startedAt) || !Number.isSafeInteger(endedAt) ||
      startedAt < 0 || endedAt < startedAt || endedAt > now + 120000) {
    throw new Error('SESSION_TIME_INVALID')
  }
  if (!Array.isArray(effortsMs) || effortsMs.length > 8192) {
    throw new Error('SESSION_EFFORTS_INVALID')
  }
  let total = 0
  for (const duration of effortsMs) {
    if (!Number.isSafeInteger(duration) || duration < EFFORT_MS) throw new Error('SESSION_EFFORTS_INVALID')
    total += duration
    if (total > endedAt - startedAt) throw new Error('SESSION_EFFORTS_INVALID')
  }
  const session = { id, startedAt, endedAt, effortsMs: effortsMs.slice() }
  if (input.stool !== undefined) {
    if (!validStool(input.stool)) throw new Error('SESSION_STOOL_INVALID')
    session.stool = { height: input.stool.height, consistency: input.stool.consistency }
    if (input.stool.edition !== undefined) session.stool.edition = input.stool.edition
  }
  return session
}

module.exports = { DAY_MS, EFFORT_MS, dateKey, weekKey, recentDates, validStool, shapeKey, latestSelection, validateSession,
  MAX_REFERENCE_DURATION, EXCLUDED_DAILY_COUNT, populationReference, personalReferenceCounts, referencePercent }
