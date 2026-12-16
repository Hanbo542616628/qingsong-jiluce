const { today, valid, shift } = require('../services/period')

const exercise = ['walk', 'run', 'ride', 'strength', 'yoga', 'swim', 'ball', 'other']
const distanceKinds = ['walk', 'run', 'ride', 'swim']
const meals = ['breakfast', 'lunch', 'dinner', 'snack']
const foods = ['grain', 'veg', 'fruit', 'protein', 'dairy', 'other']
const damaged = '本机记录异常，已保留原数据'
const fail = error => ({ ok: false, error })
const success = records => ({ ok: true, records })
const newer = (a, b) => a > b ? -1 : a < b ? 1 : 0
const byTime = (a, b) => newer(a.day, b.day) || newer(a.time, b.time)
const validMinutes = n => Number.isInteger(n) && n >= 1 && n <= 1440
const filled = value => value !== undefined && value !== null && !(typeof value === 'string' && !value.trim())

function problem(row, fitness, limit) {
  if (!row || !valid(row.day) || row.day > limit) return '请选择不晚于今天的有效日期'
  if (typeof row.time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(row.time)) return '请填写有效的时间'
  if (row.note !== undefined && (typeof row.note !== 'string' || Array.from(row.note).length > 60)) return '备注最多填写60个字'
  if (fitness) {
    if (!exercise.includes(row.kind)) return '请选择运动类型'
    if (!validMinutes(row.minutes)) return '运动时长应为1至1440分钟的整数'
    if (![1, 2, 3].includes(row.intensity)) return '请选择运动强度'
    if (filled(row.sets)) {
      if (row.kind !== 'strength') return '仅力量训练可记录组数'
      if (!Number.isInteger(row.sets) || row.sets < 1 || row.sets > 999) return '训练组数应为1至999的整数'
    }
    if (filled(row.distance)) {
      if (!distanceKinds.includes(row.kind)) return '这项运动无需填写距离'
      const km = row.distance
      // Decimal inputs such as 0.29 need not multiply to an integer in binary.
      if (!Number.isFinite(km) || km < 0.01 || km > 999.99 || Number(km.toFixed(2)) !== km) {
        return '距离应为0.01至999.99公里，最多两位小数'
      }
    }
  } else {
    if (!meals.includes(row.kind)) return '请选择餐次'
    if (![1, 2, 3].includes(row.amount)) return '请选择食量'
    const groups = row.groups
    if (!Array.isArray(groups) || groups.length > foods.length || new Set(groups).size !== groups.length ||
        !Array.from(groups).every(g => foods.includes(g))) return '请检查食物类别'
  }
}

// Keep snapshot order stable across native storage adapters. A blank metric
// on an old workout is not a change and must not displace the undo snapshot.
function copyRow(entry, fitness) {
  const row = { id: entry.id, day: entry.day, time: entry.time, kind: entry.kind }
  if (fitness) {
    Object.assign(row, { minutes: entry.minutes, intensity: entry.intensity })
    if (filled(entry.sets)) row.sets = entry.sets
    if (filled(entry.distance)) row.distance = entry.distance
  } else Object.assign(row, { amount: entry.amount, groups: entry.groups.slice() })
  if (entry.note !== undefined) row.note = entry.note
  return row
}

function createDailyStore(platform, mode, now = Date.now) {
  const fitness = mode === 'fitness'
  const key = fitness ? 'dundun.fitness.v1' : mode === 'food' ? 'dundun.food.v1' : null
  const fields = ['id', 'day', 'time', 'kind', 'note', ...(fitness ? ['minutes', 'intensity', 'sets', 'distance'] : ['amount', 'groups'])]
  let previous, serial = 0

  function load(limit) {
    if (!key) return fail('请选择健身或饮食记录')
    if (!limit) return fail('请检查本机日期')
    try {
      const stored = platform.getStorageSync(key)
      if (stored === '' || stored === undefined || stored === null) {
        if (platform.getStorageInfoSync && platform.getStorageInfoSync().keys.includes(key)) return fail(damaged)
        return success([])
      }
      if (!Array.isArray(stored)) return fail(damaged)
      const ids = new Set()
      const records = []
      for (const row of stored) {
        if (problem(row, fitness, limit) || typeof row.id !== 'string' || !row.id.trim() ||
            ids.has(row.id) || Object.keys(row).some(field => !fields.includes(field))) return fail(damaged)
        ids.add(row.id)
        records.push(copyRow(row, fitness))
      }
      return success(records.sort(byTime))
    } catch (_) {
      return fail('无法读取本机记录')
    }
  }

  // Reload before each edit so another page's changes cannot be undone here.
  function change(edit) {
    const timestamp = now()
    const limit = today(timestamp)
    const state = load(limit)
    if (!state.ok) return state
    let records = state.records
    const before = JSON.stringify(records)
    if (edit) {
      const error = edit(records, limit, timestamp)
      if (error) return fail(error)
      records.sort(byTime)
    } else {
      if (!previous) return fail('没有可撤销的操作')
      if (previous.after !== before) return fail('记录已变更，无法撤销')
      records = JSON.parse(previous.before)
      if (records.some(row => row.day > limit)) return fail('请检查本机日期后再撤销')
    }
    const after = JSON.stringify(records)
    if (after === before) return success(records)
    try {
      if (platform.setStorageSync(key, JSON.parse(after)) === false) return fail('本机记录保存失败')
    } catch (_) {
      return fail('保存失败，请检查本机存储空间')
    }
    previous = edit ? { before, after } : null
    return success(records)
  }

  function save(entry) {
    return change((records, limit, timestamp) => {
      const error = problem(entry, fitness, limit)
      if (error) return error
      const row = copyRow(entry, fitness)
      if (row.note !== undefined) row.note = row.note.trim()
      if (row.id === undefined || row.id === null || row.id === '') {
        const prefix = mode + '-' + Number(timestamp).toString(36) + '-'
        do { row.id = prefix + (++serial).toString(36) } while (records.some(r => r.id === row.id))
        records.unshift(row)
      } else {
        const index = records.findIndex(r => r.id === row.id)
        if (index < 0) return '未找到原记录'
        records[index] = row
      }
    })
  }

  function remove(id) {
    return change(records => {
      const index = records.findIndex(row => row.id === id)
      if (index < 0) return '未找到原记录'
      records.splice(index, 1)
    })
  }

  return { read: () => load(today(now())), save, remove, undo: () => change() }
}

function summarize(records, mode, endDay) {
  const result = { days: 0, count: 0, minutes: 0, meals: 0, snacks: 0 }
  if (!valid(endDay) || !Array.isArray(records) || !['fitness', 'food'].includes(mode)) return result
  const first = shift(endDay, -6)
  const days = new Set()
  for (const row of records) {
    if (!row || row.day < first || row.day > endDay || !valid(row.day)) continue
    if (mode === 'fitness' ? !validMinutes(row.minutes) : !meals.includes(row.kind)) continue
    days.add(row.day)
    result.count++
    if (mode === 'fitness') result.minutes += row.minutes
    else if (row.kind === 'snack') result.snacks++
    else result.meals++
  }
  result.days = days.size
  return result
}

module.exports = { createDailyStore, summarize }
