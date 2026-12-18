import { daysUntil } from './calendar.js'
import { examProgress } from './exam.js'
import { retirementPlan } from './retirement.js'

const number = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 2 })
export const formatAmount = amount => Math.abs(amount) >= 1e12 ? amount.toExponential(3) : number.format(amount || 0)
export const money = amount => formatAmount(amount) + '만원'
const kg = weight => number.format(weight) + 'kg'
const percent = ratio => ratio >= 1 ? 100 : Math.min(99, Math.max(0, Math.round(ratio * 100)))

function dietProgress({ start, current, goal }, days) {
  const remaining = Math.max(0, current - goal)
  const change = start - current
  const targetLoss = kg(start - goal)
  const changeLabel = change === 0 ? '변화 없음' : kg(Math.abs(change)) + (change < 0 ? ' 증가' : ' 감량')
  const left = kg(remaining)
  const period = Math.min(days, 7)
  const pace = days > 0 && remaining > 0 ? kg(remaining / days * period) + ' / ' + period + '일' : ''
  const metrics = [
    ['목표 감량', targetLoss],
    ['시작 대비', changeLabel],
    ['남은 감량', left],
  ]
  if (pace) metrics.push(['남은 ' + days + '일 기준', pace])
  return {
    label: '감량 진행률',
    percent: percent(change / (start - goal)),
    summary: kg(current) + ' → ' + kg(goal),
    targetLoss, changeLabel, left, days, pace,
    metrics,
    note: '남은 체중 차이를 기간에 나눈 값으로, 권장 감량 속도를 뜻하지 않아요.',
  }
}

function retirementProgress(details, target, today) {
  const plan = retirementPlan(details, target, today)
  if (!plan) return null
  const { depletionMonth, shortfall } = plan
  const summary = depletionMonth
    ? (shortfall ? money(shortfall) : '100원 미만') + ' 부족'
    : details.years + '년 후 실질 ' + (plan.endingReal >= 1e4 && plan.endingReal < 1e8
      ? formatAmount(plan.endingReal / 1e4) + '억원' : money(plan.endingReal))
      + (plan.longTerm.status === 'limited' ? ' · 이후 부족 예상' : '')
  return {
    label: '예상 자금 준비율',
    percent: plan.coverage,
    summary,
    plan,
  }
}

export function goalProgress({ category, details, target }, today) {
  const days = daysUntil(target, today)
  if (category === 'diet') return dietProgress(details, days)
  if (category === 'exam') return examProgress(details, days)
  if (category === 'retirement') return retirementProgress(details, target, today)
  return null
}
