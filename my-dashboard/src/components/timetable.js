import { clockTime } from '../lib/schedule.js'

export { weekdays as dayNames } from '../lib/schedule.js'
export const timeRange = (start, stop) => clockTime(start) + ' – ' + clockTime(stop)
export function formatMinutes(value) {
  const hours = Math.floor(value / 60)
  const minutes = value % 60
  return [hours && hours + '시간', minutes && minutes + '분'].filter(Boolean).join(' ') || '0분'
}

export function freeSlot(segments, minute, stop) {
  // Preserve a dragged range for overlap validation. A tap stays inside its gap.
  if (stop > minute) return { time: clockTime(minute), end: clockTime(stop) }
  let left = 0
  for (const row of [...segments, { start: 1440, stop: 1440 }]) {
    const pick = minute ?? left
    if (pick >= left && pick < row.start) {
      const start = Math.max(left, Math.floor(pick / 15) * 15)
      return { time: clockTime(start), end: clockTime(Math.min(row.start, start + 60)) }
    }
    left = row.stop
  }
  return null
}
