const { firstYear, dates } = require('./festival-dates')

const dayMs = 86400000
const beijingOffset = 8 * 3600000
const themes = ['spring', 'lantern', 'dragon', 'moon', 'christmas', 'newyear', 'valentine']
let previousDay
let previousFestival

function festivalOnDay(day) {
  const date = new Date(day * dayMs)
  const month = date.getUTCMonth() + 1
  const dateOfMonth = date.getUTCDate()
  if (month === 1 && dateOfMonth === 1) return 'newyear'
  if (month === 12 && dateOfMonth >= 24 && dateOfMonth <= 26) return 'christmas'

  const year = date.getUTCFullYear()
  const index = (year - firstYear) * 3
  const valentine = month === 2 && dateOfMonth === 14
  if (index < 0 || index >= dates.length) return valentine ? 'valentine' : null
  const dayOfYear = day - Date.UTC(year, 0, 1) / dayMs
  const sinceNewYear = dayOfYear - dates[index]
  if (sinceNewYear >= -1 && sinceNewYear <= 6) return 'spring'
  if (valentine) return 'valentine'
  if (sinceNewYear === 14) return 'lantern'
  if (dayOfYear === dates[index + 1]) return 'dragon'
  if (dayOfYear === dates[index + 2]) return 'moon'
  return null
}

function festivalAt(timestamp = Date.now()) {
  if (!Number.isFinite(timestamp)) return null
  const day = Math.floor((timestamp + beijingOffset) / dayMs)
  if (previousDay !== day) {
    previousDay = day
    previousFestival = festivalOnDay(day)
  }
  return previousFestival
}

function restoreFestival(stored, startedAt) {
  if (stored === null || themes.includes(stored)) return stored
  return Number.isFinite(startedAt) ? festivalAt(startedAt) : null
}

module.exports = { festivalAt, restoreFestival }
