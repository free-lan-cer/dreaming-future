import assert from 'node:assert/strict'
import test from 'node:test'
import { retirementPlan } from '../src/lib/retirement.js'

const start = '2035-01-01'
const base = {
  assets: 60000, saving: 0, annualReturn: 0, spending: 220, pension: 140, pensionStart: '',
  rent: 0, dividend: 0, other: 0, inflation: 2, postReturn: 5, years: 25,
}
const project = changes => retirementPlan({ ...base, ...changes }, start, start)
const round = n => Math.round(n * 100) / 100
const withdrawal = base.spending - base.pension
const realFactor = 1.05 / 1.02
const discount = realFactor ** (-1 / 12)
const reserve = withdrawal / (1 - discount)

test('물가 연동 순인출과 실질 운용 수익의 합은 각 연도의 구매력 변화와 일치한다', () => {
  const plan = project({})
  // The reserve exactly finances the indexed withdrawals. Only the initial
  // surplus compounds freely, providing a check independent of the monthly loop.
  const realAt = year => reserve + (base.assets - reserve) * realFactor ** year
  const firstYearOutflow = withdrawal * (1.02 - 1) / (1.02 ** (1 / 12) - 1)
  assert.equal(round(plan.firstWithdrawalRate), round(100 * firstYearOutflow / base.assets))
  assert.equal(round(plan.realAnnualReturn), round(100 * (realFactor - 1)))
  assert.equal(plan.preservationLimit, round(base.assets * (1 - discount)))
  for (const point of plan.points.slice(1)) {
    const before = realAt(point.year - 1)
    const after = realAt(point.year)
    const nominalChange = after * 1.02 ** point.year - before * 1.02 ** (point.year - 1)
    const outflow = firstYearOutflow * 1.02 ** (point.year - 1)
    assert.equal(point.real, round(after))
    assert.equal(point.nominal, round(after * 1.02 ** point.year))
    assert.equal(point.realFlow, -12 * withdrawal)
    assert.equal(point.realGain, round(after - before + 12 * withdrawal))
    assert.equal(point.realChange, round(after - before))
    assert.equal(point.nominalFlow, round(-outflow))
    assert.equal(point.nominalGain, round(nominalChange + outflow))
    assert.equal(point.nominalChange, round(nominalChange))
  }
  assert.equal(plan.endingReal, round(realAt(base.years)))
  assert.equal(plan.realChange, round(realAt(base.years) - base.assets))
})

test('계획 기간을 모두 충당해도 장기 기준 원금 전후에 따라 부족·유지·성장을 구분한다', () => {
  const below = project({ assets: reserve - 100 })
  const exact = project({ assets: reserve })
  const above = project({ assets: reserve + 100 })
  for (const plan of [below, exact, above]) {
    assert.equal(plan.coverage, 100)
    assert.equal(round(plan.outlook.reserve), round(reserve))
  }
  assert.equal(below.outlook.kind, 'limited')
  assert.ok(below.points[1].nominalChange > 0 && below.points[1].realChange < 0)
  assert.equal(exact.outlook.kind, 'stable')
  assert.equal(exact.preservationLimit, withdrawal)
  assert.ok(exact.points.slice(1).every(row => row.realChange === 0))
  assert.equal(exact.growthFrom, null)
  assert.equal(above.outlook.kind, 'growth')
  assert.equal(above.growthFrom, 1)
  assert.ok(above.points.at(-1).realChange > above.points[1].realChange)
})

test('연금 수령 전 인출분을 더 확보해야 하고 연금 개시 후 실질 자산이 증가한다', () => {
  const plan = project({ pensionStart: '2037-01-01' })
  const bridge = base.pension * (1 - discount ** 24) / (1 - discount)
  assert.equal(round(plan.outlook.reserve), round(reserve + bridge))
  assert.equal(plan.outlook.kind, 'growth')
  assert.equal(plan.growthFrom, 25)
  assert.equal(plan.points[2].realFlow, -12 * base.spending)
  assert.equal(plan.points[3].realFlow, -12 * withdrawal)
  assert.ok(plan.points[2].realChange < 0 && plan.points[3].realChange > 0)
})

test('고정 월세로 첫해 실질 잔액이 늘어도 장기 성장을 단정하지 않는다', () => {
  const rent = { spending: 300, pension: 100, rent: 150, rentGrowth: 0 }
  const indexedCost = 200 / (1 - discount)
  const fixedIncome = rent.rent / (1 - 1.05 ** (-1 / 12))
  const short = project({ ...rent, assets: 35000, years: 1 })
  assert.ok(short.realChange > 0)
  assert.equal(short.outlook.kind, 'limited')
  const exact = project({ ...rent, assets: indexedCost - fixedIncome, years: 200 })
  assert.equal(exact.outlook.kind, 'converging')
  assert.equal(exact.endingReal, round(indexedCost - fixedIncome / 1.02 ** 200))
})

test('수익률이 물가와 같으면 실질 운용 손익은 0이고 소득 충당 여부에 따라 장기 기준이 달라진다', () => {
  const plan = project({ postReturn: base.inflation })
  assert.equal(plan.outlook.reserve, null)
  assert.equal(plan.outlook.kind, 'limited')
  assert.equal(plan.points[1].realGain, 0)
  assert.equal(plan.realChange, -12 * withdrawal * base.years)
  const income = project({ postReturn: base.inflation, pension: base.spending })
  assert.equal(income.outlook.kind, 'income')
  assert.equal(income.outlook.reserve, 0)
  assert.equal(income.realChange, 0)
})

test('첫해 필요 인출률은 부족액을 포함하고 연간 실질 입출금은 실제 인출액으로 제한한다', () => {
  const plan = project({ assets: 30, inflation: 0, postReturn: 0 })
  assert.equal(plan.firstWithdrawalRate, 100 * withdrawal * 12 / 30)
  assert.equal(plan.points[1].unfunded, true)
  assert.equal(plan.points[1].realFlow, -30)
  assert.equal(plan.points[2].realFlow, 0)
  assert.equal(plan.endingReal, 0)
  assert.equal(project({ assets: 0 }).firstWithdrawalRate, null)
})
