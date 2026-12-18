const DAY_MS = 86_400_000

export function localDateKey(date = new Date()) {
  const year = String(date.getFullYear()).padStart(4, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function isDateKey(value) {
  if (typeof value !== 'string' || !/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(value)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

// Date-only ISO strings parse at UTC midnight, so daylight saving cannot change a day's length.
export function addDays(key, days) {
  return new Date(Date.parse(key) + days * DAY_MS).toISOString().slice(0, 10)
}

export function daysUntil(target, today) {
  return (Date.parse(target) - Date.parse(today)) / DAY_MS
}

export function dDay(target, today) {
  const days = daysUntil(target, today)
  if (days === 0) return 'D-DAY'
  return days > 0 ? `D-${days}` : `D+${-days}`
}

export function formatDate(key, withWeekday = false) {
  return new Date(key).toLocaleDateString('ko-KR', {
    timeZone: 'UTC',
    dateStyle: withWeekday ? 'full' : 'long',
  })
}
