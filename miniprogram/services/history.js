const { cloudEnv } = require('./config')
const { dayFrequency } = require('./day-frequency')
const { DAY_MS, dateKey, weekKey, recentDates, shapeKey, latestSelection, validateSession, MAX_REFERENCE_DURATION,
  populationReference, personalReferenceCounts, referencePercent } = require('./rules')

function createId() {
  const word = () => Math.floor(Math.random() * 0x100000000).toString(36).padStart(7, '0')
  return 'v_' + Date.now().toString(36) + '_' + word() + word() + word()
}

function createHistory(platform, env, clock = Date.now, isCurrent = () => true, referenceConsentSince = Infinity) {
  const prefix = 'loo.history.v1.' + (env || 'local') + '.'
  const cacheKey = prefix + 'snapshot'
  const itemPrefix = prefix + 'visit.'
  let pending
  let cache
  let inFlight = null
  let readingPopulation = false
  let cloudReady = false
  let status = env ? 'pending' : 'local'

  function load() {
    if (pending) return
    const stored = platform.getStorageSync(cacheKey) || { dashboard: null, confirmed: {} }
    const queue = new Map()
    for (const key of platform.getStorageInfoSync().keys) {
      if (key.indexOf(itemPrefix) !== 0) continue
      const id = key.slice(itemPrefix.length)
      if (Object.prototype.hasOwnProperty.call(stored.confirmed, id)) {
        // A crash may leave an already acknowledged payload after the snapshot write.
        try { platform.removeStorageSync(key) } catch (_) {}
        continue
      }
      const visit = platform.getStorageSync(key)
      if (!visit || visit.id !== id) throw new Error('LOCAL_RECORD_UNREADABLE')
      queue.set(id, visit)
    }
    cache = stored
    pending = queue
  }

  function initCloud() {
    if (cloudReady || !env) return cloudReady
    if (platform.cloud) {
      try {
        platform.cloud.init({ env, traceUser: false })
        cloudReady = true
      } catch (_) { status = 'error' }
    } else { status = 'error' }
    return cloudReady
  }

  // Older pages are read-only. They never replace the live dashboard or
  // acknowledge queued visits. Use 30-day windows with no gaps at month ends.
  function getDashboard(page=0, snapshot) {
    load()
    const now = clock() - page * 30 * DAY_MS
    const week = weekKey(now)
    const daily = new Map()
    const remote = snapshot || cache.dashboard
    if (remote) remote.days.forEach(day => daily.set(day.date, day.shapes ? {...day,shapes:{...day.shapes}} : {...day}))
    const shortVisits = {...(remote && remote.shortVisits)}
    let hasPendingThisWeek = false
    let hasPendingThisMonth = false
    const dates=recentDates(now)
    for (const item of pending.values()) {
      const day = dateKey(item.endedAt)
      if(day<dates[0] || day>dates[29])continue
      const row = daily.get(day) || { date:day, count:0 }
      // A nonempty older server snapshot cannot tell us which visits lasted
      // over an hour. Keep that day unknown until the server is upgraded.
      if (!row.count || Number.isInteger(shortVisits[day])) {
        shortVisits[day] = (shortVisits[day] || 0) + Number(item.endedAt - item.startedAt <= MAX_REFERENCE_DURATION)
      }
      row.count++
      if (item.stool) {
        row.latest = latestSelection(row.latest, item)
        if (!row.shapes) row.shapes={}
        const key=shapeKey(item.stool)
        row.shapes[key]=(row.shapes[key] || 0)+1
      }
      daily.set(day, row)
      if (weekKey(item.endedAt) === week) hasPendingThisWeek = true
      if (day>=dates[0] && day<=dates[29]) hasPendingThisMonth=true
    }
    const days = dates.map(date => daily.get(date) || { date, count:0, ...(page && env ? {unavailable:true} : {}) })
    if(page)return {days, shapeStatsReady:!remote || remote.shapeStatsReady===true}
    const globalReference = remote && remote.reference || populationReference()
    const personal = personalReferenceCounts(days, shortVisits)
    const personalDailyRate = personal ? personal.visits / personal.days : null
    const comparisonVisits = globalReference.comparisonVisits || 0
    let percentBelow = null
    if (!comparisonVisits) percentBelow = referencePercent(personal)
    else if (globalReference.comparedOn === dates[29] && globalReference.personalDailyRate === personalDailyRate) {
      percentBelow = globalReference.percentBelow
    }
    return {
      days,
      dayFrequency:dayFrequency(days,shortVisits),
      reference: {...globalReference, updatedAt: remote && remote.referenceUpdatedAt || null,
        comparisonVisits, percentBelow, personalDailyRate},
      weekCount: days.reduce((sum, day) => sum + (day.date >= week ? day.count : 0), 0),
      rank: remote && remote.week === week && !hasPendingThisWeek ? remote.rank : null,
      monthRank: remote && Number.isFinite(remote.updatedAt) && dateKey(remote.updatedAt)===dates[29] && !hasPendingThisMonth ? remote.monthRank || null : null,
      shapeStatsReady: !remote || remote.shapeStatsReady===true,
      pendingCount: pending.size, syncStatus: status, updatedAt: remote ? remote.updatedAt : null
    }
  }

  function saveSession(input) {
    load()
    const session = validateSession(input, clock())
    if (Object.prototype.hasOwnProperty.call(cache.confirmed, session.id)) return getDashboard()
    const existing = pending.get(session.id)
    if (existing) {
      const {referenceConsent, ...savedPayload} = existing
      if (JSON.stringify(savedPayload) !== JSON.stringify(session)) throw new Error('SESSION_ID_CONFLICT')
      return getDashboard()
    }
    // Capture permission when the visit occurs. Restored old drafts, pending
    // visits from earlier releases and local-only visits can never acquire it on retry.
    if (env && session.startedAt >= referenceConsentSince) session.referenceConsent = 1
    // The durable write precedes the UI receipt and any cloud call.
    platform.setStorageSync(itemPrefix + session.id, session)
    pending.set(session.id, session)
    status = env ? 'pending' : 'local'
    return getDashboard()
  }

  async function call(data) {
    const response = await platform.cloud.callFunction({ name: 'visitHistory', data })
    if (!response || !response.result) throw new Error('CLOUD_RESPONSE_INVALID')
    return response.result
  }

  function acceptSnapshot(snapshot, uploaded) {
    if (!Array.isArray(snapshot.days) || snapshot.days.length !== 30 || !snapshot.week) {
      throw new Error('CLOUD_RESPONSE_INVALID')
    }
    const confirmed = Object.create(null)
    const earliest = recentDates(clock())[0]
    for (const id of Object.keys(cache.confirmed)) {
      if (cache.confirmed[id] >= earliest) confirmed[id] = cache.confirmed[id]
    }
    uploaded.forEach(item => { confirmed[item.id] = dateKey(item.endedAt) })
    const nextDashboard = {...snapshot}
    if (snapshot.reference) nextDashboard.referenceUpdatedAt = snapshot.updatedAt
    else if (cache.dashboard && cache.dashboard.reference) {
      nextDashboard.reference = cache.dashboard.reference
      nextDashboard.referenceUpdatedAt = cache.dashboard.referenceUpdatedAt
    }
    const next = { dashboard: nextDashboard, confirmed }
    // Atomically advance the server counts and their receipts. A failed write leaves
    // the old counts and queue intact; the server safely accepts the next retry.
    platform.setStorageSync(cacheKey, next)
    cache = next
    uploaded.forEach(item => {
      pending.delete(item.id)
      try { platform.removeStorageSync(itemPrefix + item.id) } catch (_) {}
    })
  }

  async function sync(includePopulation) {
    load()
    if (!isCurrent() || !initCloud()) return getDashboard()
    try {
      const deferred = new Set()
      // If the user finishes another visit while waiting on a response, merge
      // just the acknowledged batch, then drain the newly arrived visit.
      do {
        const batch = Array.from(pending.values()).filter(item => !deferred.has(item.id))
        const uploaded = []
        for (const item of batch) {
          const receipt = await call({ action: 'commit', session: item })
          // Withdrawal during an RPC stops the batch. Keep the queue for a
          // later opt-in, when even an already received commit is safe to retry.
          if (!isCurrent()) return
          if (receipt.deferredId === item.id && receipt.reason === 'SESSION_TIME_INVALID') {
            deferred.add(item.id)
            continue
          }
          if (receipt.savedId !== item.id) throw new Error('CLOUD_RECEIPT_INVALID')
          if (item.stool && (!receipt.stool || receipt.stool.height !== item.stool.height ||
              receipt.stool.consistency !== item.stool.consistency || receipt.stool.edition!==item.stool.edition)) throw new Error('CLOUD_STOOL_UNCONFIRMED')
          uploaded.push(item)
        }
        const query = {action:'dashboard', referenceVersion:1}
        if (!includePopulation) query.skipPopulation = true
        const snapshot = await call(query)
        if (!isCurrent()) return
        acceptSnapshot(snapshot, uploaded)
      } while (pending.size > deferred.size)
      status = deferred.size ? 'error' : 'synced'
    } catch (error) {
      if (!isCurrent()) return
      const detail = String((error && (error.errMsg || error.message)) || error)
      status = /network|offline|timeout|timed out|网络|断网/i.test(detail) ? 'offline' : 'error'
    }
    return getDashboard()
  }

  function refresh(includePopulation = true) {
    // A calendar opened during the small post-save sync still gets a population
    // reading after the current queue is drained. Other requests share the RPC.
    if (inFlight && includePopulation && !readingPopulation) return inFlight.then(()=>refresh(true))
    if (!inFlight) {
      readingPopulation = includePopulation
      inFlight = sync(includePopulation).then(value => { inFlight = null; return value }, error => {
        inFlight = null
        throw error
      })
    }
    return inFlight
  }

  async function earlier(page) {
    load()
    if (!env || !isCurrent() || !initCloud()) return
    if (inFlight) await inFlight
    const dates=recentDates(clock()-page*30*DAY_MS)
    if(!isCurrent())return
    // Don't count an unacknowledged historical commit twice on a retry.
    if([...pending.values()].some(r=>dates.includes(dateKey(r.endedAt))))return
    const snapshot=await call({action:'calendar',page})
    if(!isCurrent() || !Array.isArray(snapshot.days) || snapshot.days.length!==30 ||
      !snapshot.days.every((d,i)=>d.date===dates[i] && Number.isInteger(d.count) && d.count>=0))return
    return getDashboard(page,snapshot)
  }
  return { initCloud, getDashboard, saveSession, refresh, earlier }
}

const privacyKey = 'loo.privacy.v1.' + cloudEnv
let mode
let instance
let referenceConsentSince = Infinity

function privacyMode() {
  if (!cloudEnv) return 'offline'
  if (!mode) {
    mode = 'undecided'
    try {
      const saved = wx.getStorageSync(privacyKey)
      if (saved === 'local') mode = 'local'
      if (typeof saved === 'string' && /^cloud-v2\.\d+$/.test(saved)) {
        referenceConsentSince = Number(saved.slice('cloud-v2.'.length))
        mode = 'cloud'
      }
    } catch (_) {}
  }
  return mode
}

function setPrivacyMode(next) {
  if (next !== 'local' && next !== 'cloud') throw new Error('PRIVACY_MODE_INVALID')
  if (!cloudEnv) {
    if (next === 'cloud') throw new Error('CLOUD_UNAVAILABLE')
    return 'offline'
  }
  if (privacyMode() === next) return mode
  // Discard this instance even on write failure or rapid re-enablement.
  // An outstanding RPC must never update another instance's storage.
  instance = null
  mode = 'undecided'
  referenceConsentSince = Infinity
  const grantedAt = Date.now()
  const saved = next === 'cloud' ? 'cloud-v2.' + grantedAt : next
  try {
    wx.setStorageSync(privacyKey, saved)
    if (wx.getStorageSync(privacyKey) !== saved) throw new Error('PRIVACY_SAVE_FAILED')
  } catch (error) {
    try { wx.removeStorageSync(privacyKey) } catch (_) {}
    throw error
  }
  mode = next
  if (next === 'cloud') referenceConsentSince = grantedAt
  return mode
}

function service() {
  if (!instance) {
    const env = privacyMode() === 'cloud' ? cloudEnv : ''
    const active = createHistory(wx, env, Date.now, () => instance === active, referenceConsentSince)
    instance = active
  }
  return instance
}

function saveSession(input, recordMode) {
  // A restored draft can replay the save after switching modes. Never
  // reclassify a local-only draft or durable visit as a cloud visit.
  if (privacyMode() === 'cloud') {
    if (recordMode === 'local') return createHistory(wx, '').saveSession(input)
    if (input && wx.getStorageSync('loo.history.v1.local.visit.' + input.id)) throw new Error('LOCAL_ONLY_VISIT')
  }
  return service().saveSession(input)
}

async function refresh(includePopulation = true) {
  const active = service()
  const dashboard = await active.refresh(includePopulation)
  return instance === active ? dashboard : service().getDashboard()
}

module.exports = {
  createId, createHistory, privacyMode, setPrivacyMode, saveSession, refresh,
  initCloud: () => service().initCloud(),
  earlier: page => service().earlier(page),
  getDashboard: page => service().getDashboard(page)
}
