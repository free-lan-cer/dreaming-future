import { legacyDayId, segmentsForDay, toMinutes, weekday } from './schedule.js'

const isLegacy = routines => routines.length > 0 && routines[0].day === undefined

export function routineAt(routines, day, minute) {
  const entries = segmentsForDay(routines, day)
  const current = entries.find(item => item.start <= minute && minute < item.stop)
  const next = entries.find(item => item.start > minute)
    ?? segmentsForDay(routines, (day + 1) % 7).find(item => !item.carry)
  if (!current) return { entries, current, next, elapsed: 0, remaining: 0 }
  // Use the original interval so sleep continues on the same time scale past midnight.
  const start = toMinutes(current.time)
  const elapsed = minute + (current.carry ? 1440 : 0) - start
  const duration = (toMinutes(current.end) - start + 1440) % 1440 || 1440
  return { entries, current, next, elapsed, remaining: duration - elapsed }
}

export function saveRoutines(data, routines) {
  const sorted = [...routines].sort((a, b) => a.day - b.day || a.time.localeCompare(b.time))
  if (!isLegacy(data.routines) || isLegacy(sorted)) return { ...data, routines: sorted }
  const oldIds = new Set(data.routines.map(item => item.id))
  const completed = Object.fromEntries(Object.entries(data.completed).map(([date, ids]) => {
    const day = weekday(date)
    return [date, ids.map(id => oldIds.has(id) ? legacyDayId(id, day) : id)]
  }))
  return { ...data, routines: sorted, completed }
}
