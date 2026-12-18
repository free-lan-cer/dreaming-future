import { daysUntil } from './calendar.js'

export const logMonthly = percent => Math.log1p(percent / 100) / 12
export const grow = (amount, rate, months) => amount === 0 ? 0 : amount * Math.exp(rate * months)

// Old records with an explicit post-retirement rate (including zero) keep it.
// A linked rate always follows the live accumulation rate, never a cached copy.
export function retirementRates({ annualReturn, postReturn, matchReturn }) {
  const missing = postReturn == null || postReturn === ''
  const linked = matchReturn === true || (matchReturn == null && missing)
  return {
    matchReturn: linked,
    postReturn: linked ? Number(annualReturn ?? 0) : missing ? null : Number(postReturn),
  }
}

function anniversary(start, offset) {
  const date = new Date(start)
  const day = date.getUTCDate()
  date.setUTCMonth(date.getUTCMonth() + offset + 1, 0)
  date.setUTCDate(Math.min(day, date.getUTCDate()))
  return date.toISOString()
}

// Deposits occur on monthly anniversaries. Prorate the stub using the actual
// length of the next deposit interval, without inventing a partial deposit.
export function monthSpan(start, end) {
  if (end <= start) return { months: 0, extraDays: 0, elapsed: 0 }
  const from = new Date(start)
  const to = new Date(end)
  let months = (to.getUTCFullYear() - from.getUTCFullYear()) * 12
    + to.getUTCMonth() - from.getUTCMonth()
  if (Date.parse(anniversary(start, months)) > to.getTime()) months--
  const last = anniversary(start, months)
  const extraDays = daysUntil(end, last)
  const interval = extraDays ? daysUntil(anniversary(start, months + 1), last) : 1
  return { months, extraDays, elapsed: months + extraDays / interval }
}

export function projectSavings(details, target, today) {
  const { assets: initial = 0, saving = 0, annualReturn = 0, inflation = 0 } = details
  if (!target || initial < 0 || saving < 0 || annualReturn <= -100 || inflation <= -100) return null
  const span = monthSpan(today, target)
  const rate = logMonthly(annualReturn)
  const monthly = Math.expm1(rate)
  const contributions = saving * span.months
  const deposits = monthly === 0 || !saving ? contributions
    : saving * Math.expm1(rate * span.months) / monthly
  const total = grow(grow(initial, rate, span.months) + deposits, rate, span.elapsed - span.months)
  const realTotal = grow(total, -logMonthly(inflation), span.elapsed)
  const earnings = total - initial - contributions
  const result = { ...span, initial, saving, contributions, earnings, total, realTotal,
    annualReturn, monthlyRate: monthly * 100 }
  return Object.values(result).every(Number.isFinite) && total <= Number.MAX_SAFE_INTEGER ? result : null
}
