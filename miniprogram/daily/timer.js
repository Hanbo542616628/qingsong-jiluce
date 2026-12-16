const { today, valid } = require('../services/period')

const key = 'dundun.fitness.timer.v1'
const kinds = ['walk', 'run', 'ride', 'strength', 'yoga', 'swim', 'ball', 'other']
const maxSeconds = 1440 * 60
const damaged = '本机计时数据异常，已保留原数据'
const fail = error => ({ ok: false, error })
const pad = n => String(n).padStart(2, '0')
const timestamp = n => Number.isSafeInteger(n) && Number.isFinite(new Date(n).getTime())
const validCount = n => Number.isInteger(n) && n >= 0 && n <= 999

function intact(row) {
  const counted = row && Object.prototype.hasOwnProperty.call(row, 'sets')
  return row && Object.keys(row).length === (counted ? 8 : 7) && kinds.includes(row.kind) && valid(row.day) &&
    (!counted || (row.kind === 'strength' && validCount(row.sets))) &&
    typeof row.time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(row.time) &&
    typeof row.running === 'boolean' && timestamp(row.startedAt) && timestamp(row.at) &&
    Number.isSafeInteger(row.elapsedMs) && row.elapsedMs >= 0 && row.elapsedMs <= row.at - row.startedAt
}

// Retain the original local start date and all partial seconds across pauses.
// The editable duration is capped at the maximum accepted by the workout log.
function snapshot(row, elapsedMs) {
  if (!row) return { ok: true, timer: null }
  const actualSeconds = Math.floor(elapsedMs / 1000)
  const expired = actualSeconds >= maxSeconds
  return { ok: true, timer: {
    kind: row.kind, day: row.day, time: row.time, startedAt: row.startedAt, sets: row.sets || 0,
    running: row.running && !expired, seconds: Math.min(maxSeconds, actualSeconds),
    actualSeconds, expired, warning: expired ? '已达24小时上限，请核对时长后保存' : ''
  } }
}

function createTimer(platform, now = Date.now) {
  function update(action, value) {
    const at = now()
    if (!timestamp(at) || !today(at)) return fail('请检查本机日期和时间')
    let row
    try {
      row = platform.getStorageSync(key)
      if (row === '' || row === undefined || row === null) {
        if (platform.getStorageInfoSync && platform.getStorageInfoSync().keys.includes(key)) return fail(damaged)
        row = null
      } else if (!intact(row)) return fail(damaged)
    } catch (_) {
      return fail('无法读取本机运动计时')
    }
    if (row && at < row.at) return fail('本机时间早于上次计时，请检查时间')
    const elapsedMs = row ? row.elapsedMs + (row.running ? at - row.at : 0) : 0
    if (action === 'read' || (action === 'clear' && !row)) return snapshot(row, elapsedMs)
    if (action === 'start') {
      const kind = value
      if (!kinds.includes(kind)) return fail('请选择运动类型')
      if (row) return fail('请先保存或清除上次计时')
      const date = new Date(at)
      const time = pad(date.getHours()) + ':' + pad(date.getMinutes())
      row = { kind, day: today(at), time, startedAt: at, at, elapsedMs: 0, running: true }
    } else if (action === 'count') {
      if (!row || row.kind !== 'strength') return fail('请先开始力量训练')
      if (!validCount(value)) return fail('训练组数应为0至999的整数')
      if (value === (row.sets || 0)) return snapshot(row, elapsedMs)
      row = { ...row, at, elapsedMs, sets: value }
    } else if (action !== 'clear') {
      if (!row) return fail('还没有开始计时')
      const running = action === 'resume'
      if (running && elapsedMs >= maxSeconds * 1000) return fail('计时已达24小时，请先保存或清除')
      if (row.running === running) return snapshot(row, elapsedMs)
      row = { ...row, at, elapsedMs, running }
    }
    try {
      if (action === 'clear') {
        if (platform.removeStorageSync(key) === false) return fail('未能清除本机计时，请重试')
        return snapshot(null)
      }
      if (platform.setStorageSync(key, row) === false) return fail('本机计时保存失败')
      return snapshot(row, elapsedMs)
    } catch (_) {
      return fail(action === 'clear' ? '未能清除本机计时，请重试' : '计时保存失败，请检查本机存储空间')
    }
  }
  return {
    read: () => update('read'),
    start: kind => update('start', kind),
    setCount: n => update('count', n),
    pause: () => update('pause'),
    resume: () => update('resume'),
    clear: () => update('clear')
  }
}

module.exports = { createTimer }
