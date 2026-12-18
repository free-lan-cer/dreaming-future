import assert from 'node:assert/strict'
import test from 'node:test'
import { retirementPlan } from '../src/lib/retirement.js'

const inputs = {
  assets: 1000, saving: 100, annualReturn: 0, spending: 300, pension: 150,
  pensionStart: '2031-01-01', rent: 40, dividend: 30, other: 10, years: 2,
}

test('은퇴 전 저축, 연금 수령 전후 월 수지와 계획 기간의 부족액을 계산한다', () => {
  const plan = retirementPlan(inputs, '2030-01-01', '2029-01-01')
  assert.partialDeepStrictEqual(plan, {
    monthsToRetire: 12, projectedAssets: 2200, monthsUntilPension: 12,
    incomeBefore: 80, incomeAfter: 230, balanceBefore: -220, balanceAfter: -70,
    requiredAssets: 3480, shortfall: 1280, coverage: 63,
    totalMonths: 24, spendingAtRetirement: 300, incomeAtRetirement: 80, balanceAtRetirement: -220,
    pensionAtStart: 150, spendingAtPension: 300,
    spendingAtEnd: 300, incomeAtEnd: 230, balanceAtEnd: -70, endingAssets: 0, depletionMonth: 11,
  })
})

test('유효 연 수익률을 월 복리로 환산하고 매월 말 저축분에 적용한다', () => {
  const plan = retirementPlan({ ...inputs, annualReturn: (1.01 ** 12 - 1) * 100 },
    '2029-03-01', '2029-01-01')
  assert.ok(Math.abs(plan.projectedAssets - (1000 * 1.01 ** 2 + 100 * 1.01 + 100)) < 1e-8)
})

test('월말과 윤년을 반영하고 저축은 한 달이 지난 뒤, 연금 대기는 하루만 남아도 한 달로 센다', () => {
  const plan = (today, target) => retirementPlan({ ...inputs, pensionStart: '2028-03-01' }, target, today)
  assert.equal(plan('2028-01-31', '2028-02-28').monthsToRetire, 0)
  assert.equal(plan('2028-01-31', '2028-02-29').monthsToRetire, 1)
  assert.equal(plan('2028-01-31', '2028-02-29').monthsUntilPension, 1)
  assert.equal(plan('2028-02-29', '2029-02-28').monthsToRetire, 12)
})

test('이미 은퇴했으면 오늘부터 계산하며 연금을 이미 받거나 수령일이 비어 있으면 바로 합산한다', () => {
  for (const pensionStart of ['', '2029-01-01', '2030-01-01']) {
    const plan = retirementPlan({ ...inputs, pensionStart }, '2026-01-01', '2030-01-01')
    assert.equal(plan.monthsToRetire, 0)
    assert.equal(plan.projectedAssets, 1000)
    assert.equal(plan.monthsUntilPension, 0)
    assert.equal(plan.requiredAssets, 70 * 24)
  }
})

test('연금 수령이 계획 기간보다 늦으면 계획 기간까지만 생활비를 계산한다', () => {
  const plan = retirementPlan(inputs, '2025-01-01', '2025-01-01')
  assert.equal(plan.monthsUntilPension, 72)
  assert.equal(plan.requiredAssets, 220 * 24)
})

test('연금 수령 후 흑자가 있어도 수령 전 적자에 필요한 금액은 남는다', () => {
  const plan = retirementPlan({ ...inputs, pension: 500, assets: 5000 }, '2030-01-01', '2030-01-01')
  assert.equal(plan.requiredAssets, 220 * 12)
  assert.equal(plan.shortfall, 0)
  assert.equal(plan.coverage, 100)
})

test('생활비를 월 수입으로 충당하면 자산이 없어도 준비율은 100%다', () => {
  const plan = retirementPlan({ ...inputs, assets: 0, spending: 80 }, '2030-01-01', '2030-01-01')
  assert.equal(plan.requiredAssets, 0)
  assert.equal(plan.coverage, 100)
})

test('계산 결과가 안전한 숫자 범위를 넘으면 null을 반환한다', () => {
  const plan = overrides => retirementPlan({ ...inputs, ...overrides }, '9999-12-31', '2026-01-01')
  assert.equal(plan({ annualReturn: 15 }), null)
  assert.equal(plan({ assets: Number.MAX_SAFE_INTEGER }), null)
  assert.equal(plan({ spending: Number.MAX_SAFE_INTEGER }), null)
})

test('소수점 오차로 충족된 목표에 부족액을 표시하지 않는다', () => {
  const details = { ...inputs, pensionStart: '', spending: 300.1,
    pension: 200, rent: 0, dividend: 0, other: 0, years: 1 }
  const calculate = assets => retirementPlan({ ...details, assets }, '2030-01-01', '2030-01-01')
  assert.equal(calculate(1201.2).shortfall, 0)
  assert.equal(calculate(1201.2).coverage, 100)
  assert.equal(calculate(1201.19).shortfall, 0.01)
  assert.equal(calculate(1201.19).coverage, 99)
  assert.equal(calculate(1201.2).depletionMonth, null)
  assert.equal(calculate(1201.19).depletionMonth, 12)
})

const round = n => Math.round(n * 100) / 100
const annual = monthlyFactor => (monthlyFactor ** 12 - 1) * 100

test('현재 가치의 생활비와 소득을 은퇴·연금 수령·마지막 달까지 물가에 연동한다', () => {
  const plan = retirementPlan({ ...inputs, inflation: 10, pensionBasis: 'current' },
    '2030-01-01', '2029-01-01')
  assert.equal(plan.spendingAtRetirement, 330)
  assert.equal(plan.incomeAtRetirement, 88)
  assert.equal(plan.balanceAtRetirement, -242)
  assert.equal(plan.spendingAtPension, 363)
  assert.equal(plan.pensionAtStart, 181.5)
  assert.equal(plan.incomeAfter, 278.3)
  assert.equal(plan.balanceAfter, -84.7)
  assert.equal(plan.spendingAtEnd, round(300 * 1.1 ** (35 / 12)))
  assert.equal(plan.incomeAtEnd, round(230 * 1.1 ** (35 / 12)))
})

test('수령일 금액은 중복 인상하지 않고 월세·배당·기타 수입의 성장률을 각각 적용한다', () => {
  const plan = retirementPlan({ ...inputs, inflation: 10, pensionBasis: 'future',
    rentGrowth: 0, dividendGrowth: 20, otherGrowth: null }, '2030-01-01', '2029-01-01')
  assert.equal(plan.incomeAtRetirement, 87)
  assert.equal(plan.pensionAtStart, 150)
  assert.equal(plan.incomeAfter, 245.3)
  assert.equal(plan.balanceAfter, -117.7)
  const endIncome = 40 + 30 * 1.2 ** (35 / 12) + 10 * 1.1 ** (35 / 12) + 150 * 1.1 ** (11 / 12)
  assert.equal(plan.incomeAtEnd, round(endIncome))
})

test('수령 시작일이 은퇴보다 빠르면 첫 수령 이후만 인상하고 비우면 은퇴일부터 받는다', () => {
  const calculate = pensionStart => retirementPlan({ ...inputs, pensionStart, inflation: 10,
    pensionBasis: 'future' }, '2031-01-01', '2029-01-01')
  const early = calculate('2030-01-01')
  assert.equal(early.monthsUntilPension, 0)
  assert.equal(early.pensionAtStart, 165)
  assert.equal(early.incomeAtRetirement, 261.8)
  assert.equal(calculate('').pensionAtStart, 150)
  assert.equal(calculate('').balanceAtRetirement, -116.2)
})

test('은퇴 후 월초 지출을 할인하고 지출 뒤 남는 자산에만 월복리 수익을 적용한다', () => {
  const plan = retirementPlan({ ...inputs, postReturn: annual(1.01), spending: 180,
    assets: 2000, years: 1 }, '2030-01-01', '2030-01-01')
  const required = 100 * (1 - 1.01 ** -12) / (1 - 1 / 1.01)
  assert.equal(plan.requiredAssets, round(required))
  assert.equal(plan.endingAssets, round((2000 - required) * 1.01 ** 12))
  assert.equal(plan.depletionMonth, null)
  assert.equal(plan.incomeAtEnd, 80)
})

test('이전 흑자를 재투자해 후반 적자에 쓸 수 있고 반대 순서는 불가능하다', () => {
  const plan = retirementPlan({ ...inputs, postReturn: annual(1.01), inflation: annual(1.1),
    rent: 125, rentGrowth: 0, dividend: 0, other: 0, spending: 100, assets: 0, years: 1 },
    '2030-01-01', '2030-01-01')
  let required = 0
  for (let month = 11; month >= 0; month--) required = required / 1.01 + 100 * 1.1 ** month - 125
  assert.equal(plan.requiredAssets, round(required))
  assert.equal(plan.depletionMonth, 6)
  assert.equal(plan.endingAssets, 0)
  const laterSurplus = retirementPlan({ ...inputs, pension: 400, assets: 0 }, '2030-01-01', '2030-01-01')
  assert.equal(laterSurplus.requiredAssets, 220 * 12)
  assert.equal(laterSurplus.depletionMonth, 1)
  assert.equal(laterSurplus.endingAssets, 180 * 12)
})

test('음의 수익률과 소득 변화율을 월복리로 환산한다', () => {
  const plan = retirementPlan({ ...inputs, assets: 10000, annualReturn: -10, saving: 0,
    postReturn: -10, rentGrowth: -10 }, '2030-01-01', '2029-01-01')
  assert.equal(plan.projectedAssets, 9000)
  assert.equal(plan.incomeAtRetirement, 76)
  assert.equal(plan.incomeAfter, 222.4)
  assert.ok(plan.endingAssets < 9000 * 0.9 ** 2)
  assert.equal(retirementPlan({ ...inputs, postReturn: -100 }, '2030-01-01', '2029-01-01'), null)
  assert.equal(retirementPlan({ ...inputs, annualReturn: -100 }, '2030-01-01', '2029-01-01'), null)
})

test('장기 계획도 끝까지 계산하고 유효하지 않은 기간은 월별 반복 전에 거절한다', () => {
  for (const years of [50, 100, 151, 1000]) {
    const plan = retirementPlan({ ...inputs, years }, '2030-01-01', '2029-01-01')
    assert.equal(plan.totalMonths, years * 12)
    assert.equal(plan.requiredAssets, 220 * 12 + 70 * (years - 1) * 12)
    const indexed = retirementPlan({ ...inputs, years, inflation: 2, postReturn: 2 }, '2030-01-01', '2029-01-01')
    assert.equal(indexed.requiredAssets, round(plan.requiredAssets * 1.02))
  }
  for (const years of [0, -1, 0.5, 1001, Infinity]) {
    assert.equal(retirementPlan({ ...inputs, years }, '2030-01-01', '2029-01-01'), null)
  }
})
