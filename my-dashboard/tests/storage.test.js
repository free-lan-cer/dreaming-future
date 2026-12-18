import assert from 'node:assert/strict'
import test from 'node:test'
import { parseDetails } from '../src/lib/goals.js'
import { readDashboard, writeDashboard } from '../src/lib/storage.js'

const key = 'dreaming-future:dashboard:v3'
const legacyKey = 'dreaming-future:dashboard:v1'
const empty = { goals: [], routines: [], completed: {} }
const goal = { name: '첫 마라톤', target: '2028-02-29' }
const legacyGoal = { ...goal, id: 'legacy-goal', category: 'general', details: {} }
const dashboard = {
  goals: [legacyGoal, { ...legacyGoal, id: 'trip', name: '바다 여행' }],
  routines: [{ id: 'run', name: '달리기', time: '07:00', tag: '건강' }],
  completed: { '2026-12-15': ['old'], '2026-12-16': ['run'], '2026-12-17': [] },
}

function memoryStore() {
  const items = new Map()
  return {
    getItem: name => items.get(name) ?? null,
    setItem: (name, value) => items.set(name, value),
  }
}

test('첫 방문에는 빈 목록을 반환하고 저장하지 않는다', () => {
  const store = memoryStore()
  assert.deepEqual(readDashboard(store), { data: empty, error: '' })
  assert.equal(store.getItem(key), null)
})

test('v2 시험, 체중, 은퇴 목표를 불러오고 첫 저장 이후 v3을 우선한다', () => {
  const store = memoryStore()
  const old = JSON.stringify({ ...dashboard, goals: [
    { ...legacyGoal, category: 'exam', details: { total: 20, done: 6, unit: '강' } },
    { ...legacyGoal, id: 'diet', category: 'diet', details: { start: 72, current: 69, goal: 66 } },
    { ...legacyGoal, id: 'fire', category: 'retirement', details: {
      assets: 5000, saving: 80, annualReturn: 4, spending: 200, years: 30,
      pension: 100, pensionStart: '', rent: 0, dividend: 20, other: 5,
    } },
  ] })
  store.setItem('dreaming-future:dashboard:v2', old)
  const { data, error } = readDashboard(store)
  assert.equal(error, '')
  assert.equal(data.goals[0].details.subjects[0].done, 6)
  assert.equal(data.goals[1].details.start, 72)
  assert.equal(data.goals[2].details.inflation, 2)
  assert.equal(data.goals[2].details.matchReturn, true)
  assert.equal(data.goals[2].details.postReturn, 4)
  assert.deepEqual(data.completed, dashboard.completed)
  assert.equal(writeDashboard({ ...data, goals: [] }, store), '')
  assert.deepEqual(readDashboard(store).data.goals, [])
  assert.equal(store.getItem('dreaming-future:dashboard:v2'), old)
})

test('여러 목표, 날짜별 완료 기록, 빈 루틴 목록을 그대로 복원한다', () => {
  const store = memoryStore()
  for (const data of [dashboard, { ...dashboard, routines: [] }, empty]) {
    assert.equal(writeDashboard(data, store), '')
    assert.deepEqual(readDashboard(store), { data, error: '' })
  }
})

test('저장한 은퇴 후 0%와 별도 수익률이 없던 목표를 구분한다', () => {
  const store = memoryStore()
  const input = parseDetails('retirement', { annualReturn: 6, years: 20, spending: 90 })
  delete input.matchReturn
  delete input.postReturn
  const goals = [input, { ...input, postReturn: 0 }, { ...input, postReturn: 3 }].map((details, i) =>
    ({ ...legacyGoal, id: 'test-' + i, category: 'retirement', details }))
  store.setItem(key, JSON.stringify({ ...empty, goals }))
  const restored = readDashboard(store)
  assert.equal(restored.error, '')
  const rates = restored.data.goals.map(goal => parseDetails('retirement', goal.details))
  assert.deepEqual(rates.map(item => item.postReturn), [6, 0, 3])
  assert.deepEqual(rates.map(item => item.matchReturn), [true, false, false])
})

test('카테고리별 상세 값과 목표 등록 순서를 유지한다', () => {
  const store = memoryStore()
  const inputs = {
    diet: { start: 75, current: 73.5, goal: 70 },
    exam: { unit: '문제', total: 300, done: 15 },
    retirement: {
      assets: 30000, saving: 120, annualReturn: 2.5, spending: 260, years: 35,
      pension: 90, pensionStart: '2040-03-01', rent: 40, dividend: 12.5,
    },
  }
  const goals = Object.entries(inputs).map(([category, values]) => ({
    id: category, name: category, target: '2030-01-01', category, details: parseDetails(category, values),
  }))
  const data = { ...dashboard, goals: [...goals, legacyGoal] }
  assert.equal(writeDashboard(data, store), '')
  assert.deepEqual(readDashboard(store), { data, error: '' })
})

test('이전 목표를 일반 목표로 변환하고 예시 루틴 기록은 버린다', () => {
  const store = memoryStore()
  const old = { goal, routines: null, completed: { '2026-12-16': ['sample-morning'] } }
  store.setItem(legacyKey, JSON.stringify(old))
  const expected = { data: { ...empty, goals: [legacyGoal] }, error: '' }
  assert.deepEqual(readDashboard(store), expected)
  assert.deepEqual(readDashboard(store), expected)
  assert.equal(store.getItem(key), null)
  assert.equal(store.getItem(legacyKey), JSON.stringify(old))
  store.setItem(legacyKey, JSON.stringify({ ...old, goal: null }))
  assert.deepEqual(readDashboard(store), { data: empty, error: '' })
})

test('개인이 저장한 루틴과 완료 기록을 유지하고 새 기록이 있으면 이전 기록을 다시 가져오지 않는다', () => {
  const store = memoryStore()
  const id = 'da9b970e-03ac-4e3d-b19b-4a449979e86d'
  const routines = [{ id, name: '기분 좋은 아침 시작하기', time: '07:00', tag: '생활' }]
  const completed = { '2026-12-15': [id], '2026-12-16': [] }
  const old = JSON.stringify({ goal, routines, completed })
  store.setItem(legacyKey, old)
  const result = readDashboard(store)
  assert.deepEqual(result, { data: { goals: [legacyGoal], routines, completed }, error: '' })
  assert.equal(writeDashboard({ ...result.data, goals: [] }, store), '')
  assert.deepEqual(readDashboard(store), { data: { goals: [], routines, completed }, error: '' })
  assert.equal(store.getItem(legacyKey), old)
})

test('변환할 수 없는 이전 기록은 원본을 유지하고 오류를 알린다', () => {
  const store = memoryStore()
  for (const raw of ['{', 'null', '{}', JSON.stringify({
    goal: { ...goal, target: '2026-02-29' }, routines: null, completed: {},
  })]) {
    store.setItem(legacyKey, raw)
    assert.ok(readDashboard(store).error)
    assert.equal(store.getItem(legacyKey), raw)
    assert.equal(store.getItem(key), null)
  }
})

test('손상된 기록을 덮어쓰지 않고 빈 상태와 오류를 반환한다', () => {
  const store = memoryStore()
  store.setItem(legacyKey, JSON.stringify({ goal, routines: null, completed: {} }))
  for (const raw of [
    '{', 'null', '{}',
    JSON.stringify({ ...empty, goals: [{ ...legacyGoal, target: '2026-02-29' }] }),
    JSON.stringify({ ...empty, goals: [{ ...legacyGoal, category: 'invalid' }] }),
    JSON.stringify({ ...empty, goals: [{ ...legacyGoal, category: 'exam' }] }),
    JSON.stringify({ ...empty, goals: [legacyGoal, legacyGoal] }),
    JSON.stringify({ ...empty, goals: null }),
    JSON.stringify({ ...empty, routines: null }),
    JSON.stringify({ ...empty, routines: [{ ...dashboard.routines[0], time: '24:00' }] }),
    JSON.stringify({ ...empty, routines: [...dashboard.routines, ...dashboard.routines] }),
    JSON.stringify({ ...empty, completed: { '2026-12-32': [] } }),
    JSON.stringify({ ...empty, completed: { '2026-12-16': [null] } }),
  ]) {
    store.setItem(key, raw)
    const { data, error } = readDashboard(store)
    assert.deepEqual(data, empty)
    assert.ok(error)
    assert.equal(store.getItem(key), raw)
  }
})

test('목표 ID가 중복되면 마지막 저장 상태를 유지한다', () => {
  const store = memoryStore()
  assert.equal(writeDashboard(dashboard, store), '')
  assert.ok(writeDashboard({ ...dashboard, goals: [legacyGoal, legacyGoal] }, store))
  assert.deepEqual(readDashboard(store), { data: dashboard, error: '' })
})

test('저장 차단과 용량 초과 오류를 안내한다', () => {
  const blocked = () => { throw new Error('blocked') }
  assert.ok(readDashboard({ getItem: blocked }).error)
  assert.ok(writeDashboard(dashboard, { setItem: blocked }))
  const full = { setItem() { throw new DOMException('full', 'QuotaExceededError') } }
  assert.match(writeDashboard(dashboard, full), /저장 공간/)
})
