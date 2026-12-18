import { grow } from './savings.js'

// Sum of discounted monthly flows at times 0, ..., months-1.
const series = (logRatio, months) => logRatio === 0 ? months
  : Math.expm1(logRatio * months) / Math.expm1(logRatio)

// Find the lowest non-negative rate expressible by the 0.01% input.
function minimumRate(enough) {
  const meets = basisPoints => enough(Math.log1p(basisPoints / 10000) / 12)
  let low = 0
  let high = 10000
  if (!meets(high)) return null
  while (low < high) {
    const middle = Math.floor((low + high) / 2)
    if (meets(middle)) high = middle
    else low = middle + 1
  }
  return low / 100
}

// If income grows no faster than prices, the real deficit can only increase
// on either side of pension commencement. The largest cumulative funding
// gap is therefore at an endpoint: now, the pension date or infinity.
export function longTermFunding({ assets, cost, incomes, priceRate, postRate, delay, pension }) {
  if (incomes.some(item => item.amount && item.rate > priceRate)) {
    return { longTerm: { status: 'custom' }, outlook: { kind: 'custom', reserve: null } }
  }
  const slower = incomes.filter(item => item.amount && item.rate < priceRate)
  const indexed = incomes.filter(item => item.rate === priceRate)
  const difference = (a, b) => Math.abs(a - b) <= 1e-12 * Math.max(a, b) ? 0 : a - b
  const before = difference(cost, indexed.reduce((sum, item) => sum + item.amount, 0))
  const after = difference(before, grow(pension, -priceRate, delay))

  // Present value at retirement of withdrawals before the first pension.
  const bridge = rate => before * series(priceRate - rate, delay) - slower.reduce((sum, item) =>
    sum + item.amount * series(item.rate - rate, delay), 0)

  // Remaining growing perpetuities, valued at month m just before withdrawal.
  const remaining = (rate, m) => grow(after, priceRate, m) / -Math.expm1(priceRate - rate)
    - slower.reduce((sum, item) => sum + grow(item.amount, item.rate, m) / -Math.expm1(item.rate - rate), 0)

  function reserveAt(rate) {
    const interim = bridge(rate)
    if (after <= 0) return Math.max(0, interim)
    if (rate <= priceRate) return Infinity
    const tail = grow(remaining(rate, delay), -rate, delay)
    return Math.max(0, interim, interim + tail)
  }

  const enough = rate => reserveAt(rate) <= assets * (1 + 1e-12)
  const covered = enough(postRate)
  const longTerm = { status: covered ? 'covered' : 'limited', threshold: minimumRate(enough) }
  const reserve = reserveAt(postRate)
  const outlook = {
    kind: !covered ? 'limited' : after <= 0 ? 'income' : 'growth',
    reserve: Number.isFinite(reserve) ? reserve : null,
  }
  // At exact funding, compounding even a tiny rounding error for centuries
  // can create a fictitious windfall or loss. Revalue the remaining payments
  // directly once the pension begins, including separately growing incomes.
  if (covered && after > 0 && postRate > priceRate) {
    const required = bridge(postRate) + grow(remaining(postRate, delay), -postRate, delay)
    if (difference(assets, required) === 0) {
      // Indexed withdrawals preserve purchasing power exactly. With a
      // slower-growing income, real assets approach a finite reserve instead.
      outlook.kind = slower.length ? 'converging' : 'stable'
      return { longTerm, outlook, equilibrium: month => Math.max(0, remaining(postRate, month)) }
    }
  }
  return { longTerm, outlook }
}
