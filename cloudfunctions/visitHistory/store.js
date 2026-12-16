const crypto = require('crypto')
const { DAY_MS, dateKey, weekKey, recentDates, validStool, shapeKey, latestSelection, validateSession, personalReferenceCounts } = require('./rules')
const { shortVisit, readReference } = require('./reference')

const SESSIONS = 'loo_sessions'
const WEEKS = 'loo_weeks'
const MIN_SAMPLE = 20

function keyOf(...parts) {
  return crypto.createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0, 32)
}

async function commit(db, appId, owner, input, now) {
  let session
  try {
    session = validateSession(input, now)
  } catch (error) {
    // A phone clock can be ahead of server time. Report this before any
    // database writes so other valid offline visits can still be synchronized.
    if (error.message === 'SESSION_TIME_INVALID' && input && typeof input.id === 'string') {
      return { deferredId: input.id, reason: 'SESSION_TIME_INVALID' }
    }
    throw error
  }
  const day = dateKey(session.endedAt)
  const week = weekKey(session.endedAt)
  const signature = keyOf(session.startedAt, session.endedAt, session.effortsMs)
  await db.runTransaction(async tx => {
    const visitRef = tx.collection(SESSIONS).doc(keyOf(owner, session.id))
    const weekRef = tx.collection(WEEKS).doc(keyOf(owner, week))
    const previous = (await visitRef.get()).data
    if (previous) {
      if (previous.signature !== signature) throw new Error('SESSION_ID_CONFLICT')
      if (!session.stool) return
      if (previous.stool) {
        if (previous.stool.height !== session.stool.height ||
            previous.stool.consistency !== session.stool.consistency) throw new Error('SESSION_ID_CONFLICT')
        if (previous.stool.edition === session.stool.edition) return
        // The preceding function version could retain both axes but strip
        // the edition from a new phone. Upgrade that same pending payload.
        if (previous.stool.edition || session.stool.edition !== 2) throw new Error('SESSION_ID_CONFLICT')
      }
    }
    const bucket = (await weekRef.get()).data
    const days = Object.assign({}, bucket && bucket.days)
    const latest = Object.assign({}, bucket && bucket.latest)
    if (session.stool) latest[day] = latestSelection(latest[day] && latest[day].id!==session.id ? latest[day] : null, session)
    if (previous) {
      // A phone can update before its cloud function does. An older handler
      // may already have accepted this very visit without retaining its shape.
      await visitRef.update({ data: { stool: session.stool } })
    } else {
      days[day] = (days[day] || 0) + 1
      const effortTotal = session.effortsMs.reduce((sum, value) => sum + value, 0)
      await visitRef.set({ data: Object.assign({}, session, {
        owner, day, week, signature, receivedAt: now,
        ...(input.referenceConsent === 1 ? {referenceConsent:1} : {}),
        durationMs: session.endedAt - session.startedAt,
        effortCount: session.effortsMs.length, effortTotalMs: effortTotal,
        longestEffortMs: session.effortsMs.reduce((max, value) => Math.max(max, value), 0),
        averageEffortMs: session.effortsMs.length ? effortTotal / session.effortsMs.length : 0
      }) })
    }
    const count = (bucket ? bucket.count : 0) + (previous ? 0 : 1)
    const optedIn = (bucket && bucket.referenceConsent === 1) || (!previous && input.referenceConsent === 1)
    await weekRef.set({ data: { appId, owner, week, days, latest, count, ...(optedIn ? {referenceConsent:1} : {}) } })
  }, 5)
  return session.stool ? { savedId: session.id, stool: session.stool } : { savedId: session.id }
}

function sampleRank(aggregate, count) {
  if (!aggregate || aggregate.ownCount !== count || aggregate.sampleSize < MIN_SAMPLE) return null
  return {
    percent: Math.floor(100 * aggregate.lower / (aggregate.sampleSize - 1)),
    sampleSize: aggregate.sampleSize
  }
}

async function dashboard(db, appId, owner, now, withReference, skipPopulation) {
  const dates = recentDates(now)
  const week = weekKey(now)
  const weeks = new Set()
  for (let i = 0; i < 30; i++) weeks.add(weekKey(now - i * DAY_MS))
  const $ = db.command.aggregate
  // Read the original visits as one aggregation. This includes forms written
  // before a histogram existed, and counts unclassified visits in the average.
  const raw = await db.collection(SESSIONS).aggregate().match({owner,day:db.command.in(dates)})
    .sort({day:1,endedAt:-1,id:-1})
    .group({_id:{day:'$day',edition:'$stool.edition',h:'$stool.height',s:'$stool.consistency'},
      count:$.sum(1), short:$.sum($.cond({if:shortVisit($),then:1,else:0})),
      latest:$.first({id:'$id',endedAt:'$endedAt',stool:'$stool'})})
    .group({_id:'$_id.day',count:$.sum('$count'),short:$.sum('$short'),groups:$.push({count:'$count',latest:'$latest'})})
    .limit(30).end()
  const daily = new Map()
  const shortVisits = {}
  for (const bucket of raw.list) {
    const day = {date:bucket._id,count:bucket.count}
    shortVisits[day.date] = bucket.short
    for (const group of bucket.groups) {
      if (!validStool(group.latest.stool)) continue
      if (!day.shapes) day.shapes={}
      day.shapes[shapeKey(group.latest.stool)]=group.count
      day.latest=latestSelection(day.latest,group.latest)
    }
    daily.set(day.date,day)
  }
  const days=dates.map(date=>daily.get(date) || {date,count:0})
  const weekCount=days.reduce((n,d)=>n+(d.date>=week ? d.count : 0),0)
  const result = {days, weekCount, week, shapeStatsReady:true, updatedAt:now}
  if (withReference) {
    if (skipPopulation) return {...result, shortVisits}
    try {
      const personal = personalReferenceCounts(days, shortVisits)
      const reference = await readReference(db, appId, WEEKS, SESSIONS, owner, dates, personal)
      return {...result, shortVisits, reference}
    } catch (error) {
      // A timeout in the population query must not block confirmation of the
      // user's already committed history. The device can keep its last reference.
      console.warn('Population reference unavailable', error.errCode || error.code || 'QUERY_FAILED')
      return {...result, shortVisits}
    }
  }
  // Installed earlier editions still show the real-user weekly/monthly ranks.
  const monthCount=days.reduce((n,d)=>n+d.count,0)
  const collection=db.collection(WEEKS)
  function comparison(query,count,identity) {
    if (!count) return Promise.resolve(null)
    return query.group({_id:null,sampleSize:$.sum(1),
      lower:$.sum($.cond({if:$.lt(['$count',count]),then:1,else:0})),
      ownCount:$.max($.cond({if:$.eq([identity,owner]),then:'$count',else:0}))})
      .end().then(result=>sampleRank(result.list[0],count))
  }
  const dailyTotals=dates.map(date=>$.ifNull(['$days.'+date,0]))
  // Cut the first and last partial weeks to the same 30 dates as the calendar.
  // Only anonymised counts leave the database. Mismatched concurrent snapshots
  // are detected by comparison's own-count check.
  const monthly=collection.aggregate().match({appId,week:db.command.in([...weeks])})
    .group({_id:'$owner',count:$.sum($.add(dailyTotals))}).match({count:db.command.gt(0)})
  const [rank,monthRank]=await Promise.all([
    comparison(collection.aggregate().match({appId,week}),weekCount,'$owner'),
    comparison(monthly,monthCount,'$_id')
  ])
  return {...result,rank,monthRank}
}

function getIdentity(context) {
  if (!context || !context.OPENID || !context.APPID) throw new Error('WECHAT_IDENTITY_REQUIRED')
  const appId = context.APPID
  return { appId, owner: keyOf(appId, context.OPENID) }
}

// Accept only a locally derived identity or one verified by the Cloud Run entry point.
function createVisitService(db, clock = Date.now) {
  return async (event, { appId, owner }) => {
    const now = clock()
    if (event && event.action === 'commit') return commit(db, appId, owner, event.session, now)
    // A read-only page of this user's journal. Never compare other users or
    // update the current snapshot when browsing older visits.
    if (event && event.action === 'calendar') {
      if (!Number.isInteger(event.page) || event.page<1 || event.page>1200) throw new Error('CALENDAR_PAGE_INVALID')
      const {days,shapeStatsReady} = await dashboard(db,appId,owner,now-event.page*30*DAY_MS,true,true)
      return {days,shapeStatsReady}
    }
    if (event && event.action === 'dashboard') return dashboard(db, appId, owner, now,
      event.referenceVersion === 1, event.skipPopulation === true)
    throw new Error('ACTION_INVALID')
  }
}

function createHandler(db, clock = Date.now) {
  const visit = createVisitService(db, clock)
  return async (event, context) => visit(event, getIdentity(context))
}

module.exports = { createHandler, createVisitService, getIdentity, sampleRank }
