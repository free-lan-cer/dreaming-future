import assert from 'node:assert/strict'
import test from 'node:test'
import { goalProgress } from '../src/lib/goalProgress.js'
import { detailError, parseDetails } from '../src/lib/goals.js'
import { retirementPlan } from '../src/lib/retirement.js'
import { projectSavings } from '../src/lib/savings.js'

const today = '2030-01-01'
const base = {
  assets: 100000, saving: 0, annualReturn: 0, spending: 140, inflation: 2,
  pensionStart: '', pension: 0, rent: 0, dividend: 0, other: 0, years: 1000, postReturn: 4,
}
const simulate = (changes, target = today) => retirementPlan({ ...base, ...changes }, target, today)
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9 * Math.max(1, Math.abs(expected)),
  actual + ' ≠ ' + expected)

test('원금과 매월 납입액을 분리하고 마지막 납입 후 남은 일수도 복리로 운용한다', () => {
  const input = { assets: 5000, saving: 20, annualReturn: 8, inflation: 2 }
  const target = '2032-02-15'
  const savings = projectSavings(input, target, today)
  assert.equal(savings.months, 25)
  assert.equal(savings.extraDays, 14)
  assert.equal(savings.contributions, 500)
  let balance = 5000
  for (let month = 0; month < 25; month++) balance = balance * 1.08 ** (1 / 12) + 20
  balance *= 1.08 ** (14 / 29 / 12)
  close(savings.total, balance)
  close(savings.earnings, balance - 5500)
  close(savings.realTotal, balance / 1.02 ** ((25 + 14 / 29) / 12))
  const plan = simulate(input, target)
  assert.deepEqual(plan.savings, savings)
  assert.equal(plan.points[0].nominal, plan.projectedAssets)
  assert.equal(plan.spendingAtRetirement, Math.round(140 * 1.02 ** ((25 + 14 / 29) / 12) * 100) / 100)
})

test('납입 전인 첫 달에는 일할 수익만 발생하고 0% 수익률에서는 원금만 합산한다', () => {
  const loss = projectSavings({ assets: 100, annualReturn: -5, saving: 20 }, '2030-02-14', '2030-01-31')
  close(loss.total, 100 * 0.95 ** (0.5 / 12))
  assert.ok(loss.earnings < 0)
  assert.equal(loss.contributions, 0)
  const zero = projectSavings({ assets: 100, saving: 20 }, '2031-02-20', today)
  assert.equal(zero.total, 360)
  assert.equal(zero.earnings, 0)
})

test('별도 입력한 은퇴 후 수익률은 0%도 유지하고 연동 시에는 은퇴 전 수익률을 따른다', () => {
  const fields = { ...base, annualReturn: '6.75', postReturn: '0' }
  const parse = matchReturn => parseDetails('retirement', { ...fields, matchReturn })
  assert.equal(parse().postReturn, 0)
  assert.equal(parse(false).postReturn, 0)
  assert.equal(parse(true).postReturn, 6.75)
  assert.equal(parse(true).matchReturn, true)
  assert.equal(parseDetails('retirement', { ...parse(true), annualReturn: 5 }).postReturn, 5)
  const blank = parseDetails('retirement', { ...fields, matchReturn: false, postReturn: '' })
  assert.match(detailError('retirement', blank), /은퇴 후 연 수익률/)
  assert.equal(retirementPlan(blank, today, today), null)
})

test('은퇴 전 1년과 은퇴 후 2년의 손익이 전액 이월되어 연속 3년 복리와 같다', () => {
  const fields = { ...base, assets: 10000, annualReturn: 10, pension: base.spending, years: 2,
    inflation: 0, postReturn: undefined }
  const target = '2031-01-01'
  const parsed = parseDetails('retirement', fields)
  assert.equal(parsed.matchReturn, true)
  const plan = retirementPlan(parsed, target, today)
  assert.deepEqual(plan.points.map(row => row.nominal), [11000, 12100, 13310])
  assert.equal(plan.postEarnings, 2310)
  assert.equal(plan.endingAssets, plan.projectedAssets + plan.postEarnings)
  for (const input of [fields, { ...fields, matchReturn: true, postReturn: 0 }]) {
    const raw = retirementPlan(input, target, today)
    assert.deepEqual(raw, plan)
    assert.deepEqual(goalProgress({ category: 'retirement', target, details: input }, today).plan, plan)
  }
  assert.equal(retirementPlan({ ...fields, postReturn: 0 }, target, today).endingAssets, 11000)
  assert.equal(retirementPlan({ ...fields, postReturn: 5 }, target, today).endingAssets, 12127.5)
})

test('저축과 복리 수익 전체에서 월초 순지출만 정산하고 월말 손익을 다음 달 원금에 합산한다', () => {
  const monthly = 1.01
  const details = { ...base, assets: 1000, saving: 50, annualReturn: (monthly ** 12 - 1) * 100,
    postReturn: 0, matchReturn: true, spending: 30, pension: 20, inflation: 0, years: 2 }
  const plan = simulate(details, '2031-01-01')
  const [first, second] = plan.monthlyChanges
  const accumulated = 1000 * monthly ** 12 + 50 * (monthly ** 12 - 1) / (monthly - 1)
  const round = n => Math.round(n * 100) / 100
  assert.equal(first.opening, round(accumulated))
  assert.equal(first.invested, round(accumulated - 10))
  assert.equal(first.gain, round((accumulated - 10) * 0.01))
  assert.equal(first.closing, second.opening)
  assert.equal(second.gain, round(((accumulated - 10) * monthly - 10) * 0.01))
  const ending = accumulated * monthly ** 24 - 10 * monthly * (monthly ** 24 - 1) / (monthly - 1)
  assert.equal(plan.endingAssets, round(ending))
  assert.equal(plan.postEarnings, round(ending - accumulated + 240))
})

test('물가에 따른 인출 증가로 명목 잔액이 정점을 지나 감소하고, 실질 잔액은 일찍 줄 수 있다', () => {
  const short = simulate({ postReturn: 3, years: 40 })
  const long = simulate({ postReturn: 3 })
  assert.equal(short.coverage, 100)
  assert.equal(short.firstDecline, null)
  assert.equal(short.longTerm.status, 'limited')
  assert.ok(short.points[40].nominal > base.assets && short.points[40].real < base.assets)
  assert.deepEqual(long.points.slice(0, 41), short.points)
  assert.deepEqual(long.longTerm, short.longTerm)
  assert.equal(long.peakMonth, 576)
  assert.equal(long.firstDecline, 577)
  assert.equal(long.depletionMonth, 1069)
  assert.equal(long.endingAssets, 0)
  const [first] = long.monthlyChanges
  const decline = long.monthlyChanges.find(row => row.month === long.firstDecline)
  close(first.gain, Math.round((100000 - 140) * (1.03 ** (1 / 12) - 1) * 100) / 100)
  close(first.change, first.gain - 140)
  assert.equal(decline.month, long.firstDecline)
  assert.ok(decline.gain < -decline.netDeposit)
})

test('장기 충당 경계는 월초 성장 영구연금과 일치하고 금액이 커져도 1,000년까지 복리로 증가한다', () => {
  const threshold = ((1.02 / (1 - base.spending / base.assets) ** 12) - 1) * 100
  const minimum = Math.ceil(threshold * 100) / 100
  assert.equal(simulate({ postReturn: minimum - 0.01 }).longTerm.status, 'limited')
  assert.equal(simulate({ postReturn: minimum }).longTerm.status, 'covered')
  const plan = simulate({})
  assert.deepEqual(plan.longTerm, { status: 'covered', threshold: minimum })
  assert.equal(plan.firstDecline, null)
  assert.equal(plan.depletionMonth, null)
  assert.equal(plan.points.length, 1001)
  assert.ok(plan.endingAssets > Number.MAX_SAFE_INTEGER)
  const ratio = (1.02 / 1.04) ** (1 / 12)
  const presentValue = base.spending * (1 - ratio ** 12000) / (1 - ratio)
  close(plan.endingAssets, (base.assets - presentValue) * 1.04 ** 1000)
  close(plan.points[1000].real, plan.endingAssets / 1.02 ** 1000)
  const exact = simulate({ assets: base.spending / (1 - ratio) })
  assert.equal(exact.points[1000].real, exact.projectedAssets)
  assert.equal(exact.depletionMonth, null)
})

test('고정 임대료와 물가 연동 지출의 정확한 충당 경계에서 수백 년 뒤 가짜 손실을 만들지 않는다', () => {
  const expense = base.spending / (1 - (1.02 / 1.1) ** (1 / 12))
  const income = 100 / (1 - (1 / 1.1) ** (1 / 12))
  const plan = simulate({ assets: expense - income, rent: 100, rentGrowth: 0, postReturn: 10 })
  assert.equal(plan.longTerm.status, 'covered')
  assert.equal(plan.firstDecline, null)
  assert.equal(plan.depletionMonth, null)
  close(plan.endingAssets, expense * 1.02 ** 1000 - income)
})

test('수입과 생활비가 같은 경우 오차가 자금 부족이나 가짜 복리 수익으로 쌓이지 않는다', () => {
  const plan = simulate({ assets: 0, spending: 300, pension: 200, rent: 100, postReturn: 5 }, '2040-01-01')
  assert.deepEqual(plan.longTerm, { status: 'covered', threshold: 0 })
  assert.equal(plan.depletionMonth, null)
  assert.equal(plan.coverage, 100)
  assert.equal(plan.endingAssets, 0)
  assert.ok(plan.points.every(point => point.nominal === 0))
})

test('연금 수령 전 부족, 고정된 수입, 물가보다 빠르게 늘어나는 수입을 구분한다', () => {
  const delayed = simulate({ assets: 1600, pension: 140, pensionStart: '2031-01-01' })
  assert.equal(delayed.depletionMonth, 12)
  assert.equal(delayed.longTerm.status, 'limited')
  assert.ok(delayed.longTerm.threshold > base.postReturn)
  assert.equal(simulate({ assets: 0 }).longTerm.threshold, null)
  assert.equal(simulate({ assets: 0, pension: 140 }).longTerm.threshold, 0)
  const fixed = simulate({ rent: 100, rentGrowth: 0 })
  assert.ok(fixed.longTerm.threshold > simulate({ rent: 100 }).longTerm.threshold)
  const faster = simulate({ rent: 100, rentGrowth: 3 })
  assert.equal(faster.longTerm.status, 'custom')
  assert.equal(faster.coverage, 100)
})

test('표시 단위보다 작은 부족액을 충족으로 표시하지 않는다', () => {
  const details = { ...base, years: 1, postReturn: 0, assets: 1695.34 }
  const result = goalProgress({ category: 'retirement', target: today, details }, today)
  assert.equal(result.plan.depletionMonth, 12)
  assert.equal(result.plan.shortfall, 0)
  assert.equal(result.summary, '100원 미만 부족')
})
