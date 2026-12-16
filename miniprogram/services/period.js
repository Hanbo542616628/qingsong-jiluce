const key = 'dundun.period.v1'
const dayMs = 86400000
const damaged = '本机经期记录异常，已保留原数据'
const failure = error => ({ ok: false, error })
const success = records => ({ ok: true, records })

function format(year, month, day) {
  if (!(year >= 1 && year <= 9999)) return ''
  return String(year).padStart(4, '0') + '-' + String(month).padStart(2, '0') + '-' + String(day).padStart(2, '0')
}

function today(timestamp = Date.now()) {
  const d = new Date(timestamp)
  return format(d.getFullYear(), d.getMonth() + 1, d.getDate())
}

// Only the clock uses local time. Arithmetic uses civil dates, so a 23- or
// 25-hour day at a daylight saving boundary is still one calendar day.
function civilTime(day) {
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return NaN
  const d = new Date(0)
  d.setUTCFullYear(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8))
  return format(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()) === day ? d.getTime() : NaN
}

function valid(day) {
  return Number.isFinite(civilTime(day))
}

function shift(day, n) {
  if (!Number.isInteger(n)) return ''
  const d = new Date(civilTime(day) + n * dayMs)
  return format(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate())
}

function distance(from, to) {
  return (civilTime(to) - civilTime(from)) / dayMs
}

function rangeError(start, end, limit) {
  if (!valid(start) || (end !== null && !valid(end))) return '请填写有效的经期日期'
  if (start > limit || (end !== null && end > limit)) return '日期不能晚于今天'
  if (end !== null && end < start) return '结束日期不能早于开始日期'
}

function contains(record, day, limit) {
  return record.start <= day && day <= (record.end || limit)
}

const fields = ['flow', 'pain', 'color']
function copyRecord(record, limit) {
  if (!record || Object.keys(record).some(k => !['start', 'end', ...fields].includes(k))) return
  const { start, end } = record
  if (rangeError(start, end, limit)) return
  const copy = { start, end, flow: {} }
  for (const field of fields) {
    if (field !== 'flow' && !Object.prototype.hasOwnProperty.call(record, field)) continue
    const values = record[field]
    if (Object.prototype.toString.call(values) !== '[object Object]') return
    for (const day of Object.keys(values)) {
      if (!valid(day) || !contains(copy, day, limit) || ![1, 2, 3].includes(values[day])) return
      if (!copy[field]) copy[field] = {}
      copy[field][day] = values[day]
    }
  }
  return copy
}

// Omitted color preserves an earlier value on legacy two-field edits.
// Zero explicitly clears one field. Never derive the color from pain.
function symptoms(records, limit, day, level, pain, color, flowOnly = false) {
  if (!valid(day) || day > limit) return '请选择不晚于今天的日期'
  const record = records.find(r => contains(r, day, limit))
  if (!record) return '当天没有经期记录'
  const values = flowOnly ? [level] : color === undefined ? [level, pain] : [level, pain, color]
  for (let i = 0; i < values.length; i++) {
    const field = fields[i], n = values[i]
    if (![0, 1, 2, 3].includes(n)) return '请选择有效的' + ['经量', '疼痛程度', '经血颜色'][i]
    if (n) {
      if (!record[field]) record[field] = {}
      record[field][day] = n
    } else if (record[field]) {
      delete record[field][day]
      if (field !== 'flow' && !Object.keys(record[field]).length) delete record[field]
    }
  }
}

function put(records, limit, originalStart, start, end, details) {
  const error = rangeError(start, end, limit)
  if (error) return error
  let record
  if (originalStart === null) {
    record = { start, end, flow: {} }
    records.push(record)
  } else {
    record = records.find(r => r.start === originalStart)
    if (!record) return '未找到原经期记录'
    record.start = start
    record.end = end
    for (const field of fields) {
      for (const day of Object.keys(record[field] || {})) {
        if (!contains(record, day, limit)) delete record[field][day]
      }
      if (field !== 'flow' && record[field] && !Object.keys(record[field]).length) delete record[field]
    }
  }
  if (details) return symptoms([record], limit, ...details)
}

function orderAndCheck(records) {
  records.sort((a, b) => a.start === b.start ? 0 : a.start < b.start ? -1 : 1)
  for (let i = 1; i < records.length; i++) {
    const prev = records[i - 1], next = records[i]
    if (prev.start === next.start) return '这天已有经期记录'
    if (prev.end === null) return '请先结束正在记录的经期'
    if (prev.end >= next.start) return '与已有经期日期重叠'
  }
}

function createPeriodStore(platform, now = Date.now) {
  let previous

  function load(limit) {
    if (!limit) return failure('请检查本机日期')
    try {
      const data = platform.getStorageSync(key)
      if (data === '' || data === undefined || data === null) {
        if (platform.getStorageInfoSync && platform.getStorageInfoSync().keys.includes(key)) return failure(damaged)
        return success([])
      }
      if (!Array.isArray(data)) return failure(damaged)
      const records = []
      for (const record of data) {
        const copy = copyRecord(record, limit)
        if (!copy) return failure(damaged)
        records.push(copy)
      }
      return orderAndCheck(records) ? failure(damaged) : success(records)
    } catch (_) {
      return failure('无法读取本机经期记录')
    }
  }

  // One synchronous write commits the entire change. Snapshots are strings
  // so neither callers nor a storage adapter can mutate the undo state.
  function change(edit) {
    const limit = today(now())
    const state = load(limit)
    if (!state.ok) return state
    const before = JSON.stringify(state.records)
    let records = state.records
    if (edit) {
      const error = edit(records, limit) || orderAndCheck(records)
      if (error) return failure(error)
    } else {
      if (!previous) return failure('没有可撤销的操作')
      if (before !== previous.after) return failure('记录已变更，无法撤销')
      records = JSON.parse(previous.before)
      if (records.some(r => !copyRecord(r, limit))) {
        return failure('请检查本机日期后再撤销')
      }
    }
    const after = JSON.stringify(records)
    if (before === after) return success(records)
    try {
      if (platform.setStorageSync(key, JSON.parse(after)) === false) return failure('本机经期记录保存失败')
    } catch (_) {
      return failure('保存失败，请检查本机存储空间')
    }
    previous = edit ? { before, after } : null
    return success(records)
  }

  function save(originalStart, start, end) {
    return change((records, limit) => put(records, limit, originalStart, start, end))
  }

  function saveDay(originalStart, start, end, day, level, pain, color) {
    return change((records, limit) => put(records, limit, originalStart, start, end, [day, level, pain, color]))
  }

  // Without a target, only change the period that already covers this day.
  // Backfilling before a later period needs both dates in a single save.
  function markDay(day, kind, originalStart) {
    return change((records, limit) => {
      if (!valid(day) || day > limit) return '请选择不晚于今天的日期'
      if (kind !== 'start' && kind !== 'end') return '请选择开始日或结束日'
      const record = originalStart === undefined
        ? records.find(r => contains(r, day, limit))
        : records.find(r => r.start === originalStart)
      if (record) return kind === 'start'
        ? put(records, limit, record.start, day, record.end)
        : put(records, limit, record.start, record.start, day)
      if (originalStart !== null && originalStart !== undefined) return '未找到原经期记录'
      if (kind === 'end') return '请先选择开始日'
      if (records.some(r => r.start > day)) return '请同时填写这段经期的结束日'
      return put(records, limit, null, day, null)
    })
  }

  function setFlow(day, level) {
    return change((rows, limit) => symptoms(rows, limit, day, level, 0, undefined, true))
  }

  function setSymptoms(day, level, pain, color) {
    return change((rows, limit) => symptoms(rows, limit, day, level, pain, color))
  }

  function remove(start) {
    return change(records => {
      const index = records.findIndex(r => r.start === start)
      if (index < 0) return '未找到原经期记录'
      records.splice(index, 1)
    })
  }

  return { read: () => load(today(now())), save, saveDay, markDay, setFlow, setSymptoms, remove, undo: () => change() }
}

function median(numbers) {
  const sorted = numbers.sort((a,b) => a-b)
  return Math.round((sorted[(sorted.length-1)>>1] + sorted[sorted.length>>1]) / 2)
}

// Calendar estimates are derived on demand, never appended to the journal.
// Use observed start-to-start intervals and completed lengths separately.
function forecast(records, now = today()) {
  const days = {}
  const empty = note => ({days, next:'', endDay:'', note})
  if (records.length < 2) return empty('记录至少两次经期开始日后可估算')
  const rows = records.slice(-7)
  const intervals = rows.slice(1).map((r,i) => distance(rows[i].start,r.start))
  const length = median(intervals)
  const spans = rows.filter(r=>r.end).slice(-6).map(r=>distance(r.start,r.end)+1)
  const last = rows[rows.length-1]
  const next = shift(last.start,length)
  const duration = spans.length ? median(spans) : 1
  // Do not project through incomplete or contradictory ranges.
  if (!next || length <= 14 || length > 90 || duration > 31 || duration >= length || (last.end || now) >= next)
    return empty('请先核对经期起止日，暂不估算')
  const endDay = shift(next,duration-1)
  if (!endDay || endDay < now) return empty('上次预测已过，请更新经期记录')
  const through = last.end || now
  const regular = Math.max(...intervals) - Math.min(...intervals) <= 7
  if (regular && shift(next,-14)>through) {
    for (let i=19; i>=1; i--) {
      const d=shift(next,-i)
      if (d>through) days[d]=i>14?'fertile':i===14?'ovulation':'luteal'
    }
  }
  for (let i=0; i<duration; i++) days[shift(next,i)]='period'
  return {days, next, endDay, note:regular?'按个人周期估算，不可用于避孕':'周期间隔差异较大，仅估算下次经期'}
}

module.exports = { today, shift, distance, valid, createPeriodStore, forecast }
