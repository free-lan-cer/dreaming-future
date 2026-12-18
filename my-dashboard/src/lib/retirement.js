import { grow, logMonthly, monthSpan, projectSavings, retirementRates } from './savings.js'
import { longTermFunding } from './longTerm.js'

// Round only for presentation. Long projections may exceed the exact integer
// range while still being finite, meaningful estimates in floating point.
const money = value => Math.abs(value) < 0.005 ? 0
  : Math.abs(value) > 1e12 ? value : Math.round(value * 100) / 100

export function retirementPlan(details, target, today) {
  const { spending, pension, pensionStart, rent, dividend, other, years, inflation = 0 } = details
  if (!Number.isInteger(years) || years < 1 || years > 1000 || spending >= Number.MAX_SAFE_INTEGER) return null
  const totalMonths = years * 12
  const start = target > today ? target : today
  const savings = projectSavings(details, start, today)
  if (!savings) return null
  const { months: monthsToRetire, elapsed, total } = savings
  const monthsUntilPension = pensionStart ? Math.ceil(monthSpan(start, pensionStart).elapsed) : 0
  const priceRate = logMonthly(inflation)
  const { postReturn, matchReturn } = retirementRates(details)
  if (postReturn === null) return null
  const postRate = logMonthly(postReturn)
  const incomes = [
    [rent, details.rentGrowth], [dividend, details.dividendGrowth], [other, details.otherGrowth],
  ].map(([value, growth]) => {
    const rate = logMonthly(growth ?? inflation)
    return { amount: grow(value, rate, elapsed), rate }
  })
  if (![priceRate, postRate, ...incomes.map(item => item.rate)].every(Number.isFinite)) return null

  const adjustmentMonths = details.pensionBasis === 'future'
    ? (pensionStart ? monthSpan(pensionStart, start).elapsed : 0)
    : elapsed + monthsUntilPension
  const pensionAtStart = grow(pension, priceRate, adjustmentMonths)
  const initialCost = grow(spending, priceRate, elapsed)
  function cashFlow(month) {
    const cost = grow(initialCost, priceRate, month)
    const nonPension = incomes.reduce((sum, item) => sum + grow(item.amount, item.rate, month), 0)
    const payment = month < monthsUntilPension ? 0 : grow(pensionAtStart, priceRate, month - monthsUntilPension)
    const income = nonPension + payment
    // Cancel floating point noise before it can be compounded for centuries.
    const balance = Math.abs(income - cost) <= 1e-12 * Math.max(cost, income) ? 0 : income - cost
    return { cost, nonPension, income, balance }
  }

  const { longTerm, outlook, equilibrium } = longTermFunding({ assets: total, cost: initialCost, incomes, priceRate, postRate,
    delay: monthsUntilPension, pension: pensionAtStart })
  const points = [{ year: 0, nominal: money(total), real: money(total) }]
  // Carry the entire unrounded balance, including all pre-retirement gains.
  let assets = total
  let postEarnings = 0
  let deficit = 0
  let peakDeficit = 0
  let depletionMonth = null
  let peakAssets = total
  let peakMonth = 0
  let firstDecline = null
  const monthlyChanges = []
  const monthlyReturn = Math.expm1(postRate)
  const realMonthlyReturn = Math.expm1(postRate - priceRate)
  const realAnnualReturn = Math.expm1((postRate - priceRate) * 12) * 100
  const preservationLimit = total * -Math.expm1(priceRate - postRate)
  let firstYearWithdrawals = 0
  let growthFrom = null
  let annualGain = 0
  let annualFlow = 0
  let realGain = 0
  let realFlow = 0
  let unfunded = false
  const tolerance = 1e-12 * Math.max(1, total)
  for (let month = 0; month < totalMonths; month++) {
    const { balance } = cashFlow(month)
    deficit -= grow(balance, -postRate, month)
    peakDeficit = Math.max(peakDeficit, deficit)
    if (depletionMonth === null && peakDeficit > total + tolerance) depletionMonth = month + 1

    // Settle income and spending at the start of the month. Only the
    // remaining funds earn a return; uncovered expenses are not loans.
    const invested = assets + balance <= 1e-12 * assets ? 0 : assets + balance
    const netDeposit = invested === 0 ? -assets : balance
    const gain = invested * monthlyReturn
    const next = equilibrium && month >= monthsUntilPension ? equilibrium(month + 1) : invested + gain
    postEarnings += gain
    // Reconcile real returns and withdrawals in retirement-date purchasing
    // power. Each transfer occurs BEFORE that month's real investment return.
    const realDeposit = grow(netDeposit, -priceRate, month)
    const realIncome = grow(invested, -priceRate, month) * realMonthlyReturn
    const realChange = realIncome + realDeposit
    if (realChange > 1e-12 * Math.max(1, Math.abs(realDeposit), Math.abs(realIncome))) {
      growthFrom ??= month + 1
    } else growthFrom = null
    annualGain += gain
    annualFlow += netDeposit
    realGain += realIncome
    realFlow += realDeposit
    if (month < 12) firstYearWithdrawals += Math.max(0, -balance)
    if (assets + balance < -1e-12 * Math.max(1, assets)) unfunded = true
    if (next > peakAssets + tolerance) {
      peakAssets = next
      peakMonth = month + 1
    }
    if (firstDecline === null && next < assets - tolerance) firstDecline = month + 1
    if (month < 2 || month + 1 === firstDecline) {
      monthlyChanges.push({
        month: month + 1, opening: money(assets), netDeposit: money(netDeposit),
        invested: money(invested), gain: money(gain), closing: money(next), change: money(next - assets),
        realChange: money(realChange),
      })
    }
    assets = next
    if (!Number.isFinite(assets) || !Number.isFinite(deficit)) return null
    if ((month + 1) % 12 === 0) {
      const real = grow(assets, -priceRate, month + 1)
      if (![real, annualGain, annualFlow, realGain, realFlow].every(Number.isFinite)) return null
      points.push({
        year: (month + 1) / 12, nominal: money(assets), real: money(real), unfunded,
        nominalGain: money(annualGain), nominalFlow: money(annualFlow), nominalChange: money(annualGain + annualFlow),
        realGain: money(realGain), realFlow: money(realFlow), realChange: money(realGain + realFlow),
      })
      annualGain = annualFlow = realGain = realFlow = 0
      unfunded = false
    }
  }

  const projectedAssets = money(total)
  const requiredAssets = money(peakDeficit)
  const shortfall = money(Math.max(0, peakDeficit - total))
  const coverage = depletionMonth === null ? 100 : Math.min(99, Math.round(total / peakDeficit * 100))
  const first = cashFlow(0)
  const atPension = cashFlow(monthsUntilPension)
  const last = cashFlow(totalMonths - 1)
  const plan = {
    monthsToRetire, projectedAssets, monthsUntilPension, totalMonths,
    incomeBefore: money(first.nonPension), balanceBefore: money(first.nonPension - first.cost),
    spendingAtRetirement: money(first.cost), incomeAtRetirement: money(first.income),
    balanceAtRetirement: money(first.balance),
    spendingAtPension: money(atPension.cost), pensionAtStart: money(pensionAtStart),
    incomeAfter: money(atPension.income), balanceAfter: money(atPension.balance),
    spendingAtEnd: money(last.cost), incomeAtEnd: money(last.income), balanceAtEnd: money(last.balance),
    requiredAssets, shortfall, coverage, endingAssets: money(assets), depletionMonth,
    postReturn, postMonthlyRate: monthlyReturn * 100, postEarnings: money(postEarnings),
    inflation, peakMonth, peakAssets: money(peakAssets), firstDecline, growthFrom,
    realAnnualReturn, preservationLimit: money(preservationLimit),
    firstWithdrawalRate: total > 0 ? firstYearWithdrawals / total * 100 : null,
    endingReal: points.at(-1).real, realChange: money(grow(assets, -priceRate, totalMonths) - total),
  }
  if (!Object.values(plan).every(value => value === null || Number.isFinite(value))) return null
  return { ...plan, matchReturn, points, longTerm, outlook, savings, monthlyChanges }
}
