import assert from 'node:assert/strict'
import test from 'node:test'
import { orderGoals, saveGoal, isFutureTarget, isGoal, parseDetails } from '../src/lib/goals.js'
import { goalProgress } from '../src/lib/goalProgress.js'

const today = '2026-12-16'
const base = { id: '1', name: '여행', target: '2026-12-26', category: 'general', details: {} }

test('오늘이 최우선이며 동률이면 마지막 등록 건부터, 지난 목표는 최근 순으로 정렬한다', () => {
  const goals = [base, { ...base, id: 'past', target: '2026-12-01' },
    { ...base, id: 'today', target: today }, { ...base, id: 'latest' }]
  assert.deepEqual(orderGoals(goals, today).map(g => g.id), ['today', 'latest', '1', 'past'])
  assert.equal(orderGoals(goals, '2026-12-17')[0].id, 'latest')
  assert.equal(orderGoals(goals, '2026-12-31').find(g => g.target >= '2026-12-31'), undefined)
  assert.equal(goals[0].id, '1')
})

test('목표 추가와 수정은 이름이 같아도 고유 ID로 구분한다', () => {
  const two = saveGoal([base], { ...base, id: '2' }, today)
  const updated = saveGoal(two, { ...base, target: '2026-12-17' }, today)
  assert.equal(updated.length, 2)
  assert.equal(updated[1].target, base.target)
  assert.equal(updated[0].target, '2026-12-17')
  assert.equal(two[0].target, base.target)
})

test('모든 목표를 내일부터 저장하되 원래 저장한 D-DAY와 과거 목표는 읽을 수 있다', () => {
  for (const target of ['2026-12-15', today, '2026-12-32', '']) {
    assert.equal(isFutureTarget(target, today), false)
    assert.deepEqual(saveGoal([], { ...base, target }, today), [])
    assert.deepEqual(saveGoal([base], { ...base, target }, today), [base])
  }
  assert.equal(isFutureTarget('2026-12-17', today), true)
  assert.equal(isGoal({ ...base, target: today }), true)
})

test('처음 입력한 현재 체중을 시작점으로 유지한다', () => {
  const initial = parseDetails('diet', { current: '70.5', goal: '65.5' })
  assert.deepEqual(initial, { start: 70.5, current: 70.5, goal: 65.5 })
  const details = parseDetails('diet', { ...initial, current: '69' })
  assert.equal(goalProgress({ ...base, category: 'diet', details }, today).percent, 30)
})

test('다이어트 목표 감량과 현재 체중의 차이를 표시하고 진행률을 0~100%로 제한한다', () => {
  const goal = current => ({ ...base, category: 'diet', details: { start: 72, current, goal: 68 } })
  assert.equal(isGoal(goal(71)), true)
  assert.equal(goalProgress(goal(71), today).percent, 25)
  assert.equal(goalProgress(goal(73), today).percent, 0)
  assert.equal(goalProgress(goal(67), today).percent, 100)
  assert.equal(isGoal({ ...goal(72), details: { start: 68, current: 70, goal: 68 } }), false)
  assert.equal(goalProgress(goal(71), today).metrics.at(-1)[1], '2.1kg / 7일')
})

test('시험 날짜 전까지만 하루 학습량을 계산하고 초과 입력을 거절한다', () => {
  const goal = { ...base, category: 'exam', details: { done: 30, total: 50, unit: '강' } }
  assert.equal(goalProgress(goal, today).percent, 60)
  assert.equal(goalProgress(goal, today).metrics[1][1], '2강')
  assert.equal(goalProgress(goal, base.target).metrics.length, 1)
  assert.equal(isGoal({ ...goal, details: { ...goal.details, done: 51 } }), false)
})

test('은퇴의 선택 입력만 0으로 환산하고 필수 입력과 날짜를 확인한다', () => {
  const details = parseDetails('retirement', { spending: '250', years: '20', pension: '100', inflation: '0' })
  const goal = { ...base, category: 'retirement', details }
  assert.equal(isGoal(goal), true)
  assert.equal(details.saving, 0)
  assert.equal(goalProgress(goal, today).summary, '36,000만원 부족')
  assert.equal(isGoal({ ...goal, details: parseDetails('retirement', {}) }), false)
  assert.equal(isGoal({ ...goal, details: { ...details, pensionStart: '2028-02-30' } }), false)
  assert.equal(isGoal({ ...goal, details: { ...details, rent: -1 } }), false)
})
