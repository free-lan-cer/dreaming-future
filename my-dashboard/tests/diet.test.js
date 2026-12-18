import assert from 'node:assert/strict'
import test from 'node:test'
import { historyError, parseRecord, recordCurrent, recordError, removeRecord, saveRecord } from '../src/lib/diet.js'
import { detailError, dietDraft } from '../src/lib/goals.js'
import { readDashboard, writeDashboard } from '../src/lib/storage.js'

const today = '2028-03-01'
const old = Object.freeze({ start: 74, current: 71.5, goal: 68 })
const first = Object.freeze({ date: '2028-02-28', weight: 71.1 })
const last = Object.freeze({ date: today, weight: 70.8, bodyFat: 25.2, waist: 79, exercise: 35, note: '산책' })

test('목표 편집은 새로 입력한 체중만 측정값으로 남기고 다른 상세 기록을 보존한다', () => {
  const created = dietDraft({ current: '71.1', goal: '68' }, null, first.date)
  assert.deepEqual(created.records, [first])
  assert.equal(created.start, 71.1)
  assert.deepEqual(dietDraft(old, old, today), old)
  const saved = saveRecord(created, last, today)
  const edited = dietDraft({ ...saved, current: '70.6', goal: '67' }, saved, today)
  assert.equal(edited.goal, 67)
  assert.equal(edited.start, 71.1)
  assert.deepEqual(edited.records, [first, { ...last, weight: 70.6 }])
  const next = dietDraft({ ...edited, goal: '66' }, edited, '2028-03-02')
  assert.deepEqual(next.records, edited.records)
  assert.ok(detailError('diet', dietDraft({ ...next, current: '' }, next, today)))
})

test('두 목표의 경과를 독립적으로 복구하고 최신 체중과 맞지 않는 저장은 거절한다', () => {
  const values = new Map()
  const store = { setItem: (k, v) => values.set(k, v), getItem: k => values.get(k) ?? null }
  const base = { category: 'diet', name: '기록', target: today }
  const data = { routines: [], completed: {}, goals: [
    { ...base, id: 'a', details: saveRecord(old, last, today) },
    { ...base, id: 'b', details: saveRecord(old, first, today) },
  ] }
  assert.equal(writeDashboard(data, store), '')
  const restored = readDashboard(store).data
  assert.deepEqual(restored, data)
  restored.goals[0].details.current = 99
  assert.ok(writeDashboard(restored, store))
  assert.deepEqual(readDashboard(store).data, data)
})

test('체중과 선택 측정값을 숫자로 바꾸고 빈값과 0을 구분한다', () => {
  const raw = { date: today, weight: '70.8', bodyFat: '25.2', waist: '79', exercise: '35', note: '  산책  ' }
  assert.deepEqual(parseRecord(raw), last)
  assert.deepEqual(parseRecord(last), last)
  assert.deepEqual(parseRecord({ ...first, waist: null, exercise: '  ', bodyFat: '', note: ' ' }), first)
  assert.deepEqual(parseRecord({ ...first, bodyFat: '0', exercise: '0' }), { ...first, bodyFat: 0, exercise: 0 })
  assert.equal(raw.note, '  산책  ')
})

test('윤일과 입력 한계를 확인하고 잘못된 기록은 저장하지 않는다', () => {
  assert.equal(recordError({ date: '2028-02-29', weight: 0.1, bodyFat: 100, waist: 0.1,
    exercise: 1440, note: '나'.repeat(500) }, today), '')
  for (const change of [
    { date: '' }, { date: '2027-02-29' }, { date: '2028-03-02' },
    { weight: ' ' }, { weight: false }, { weight: 0 }, { weight: 72.25 }, { weight: Infinity },
    { bodyFat: -1 }, { bodyFat: 100.1 }, { bodyFat: 2.21 }, { bodyFat: false },
    { waist: 0 }, { waist: 'abc' }, { waist: 70.01 },
    { exercise: -1 }, { exercise: 1441 }, { exercise: 8.5 }, { exercise: [] },
    { note: '나'.repeat(501) }, { note: 42 },
  ]) {
    const invalid = parseRecord({ ...first, ...change })
    assert.ok(recordError(invalid, today))
    assert.equal(saveRecord(old, invalid, today), old)
  }
})

test('과거 기록을 추가해도 시작 체중과 최신 체중은 유지하고 날짜 순으로 정렬한다', () => {
  const current = saveRecord(old, last, today)
  const backfilled = saveRecord(current, first, today)
  assert.deepEqual(backfilled, { ...old, current: last.weight, baseCurrent: old.current, records: [first, last] })
  assert.equal(historyError(backfilled), '')
  assert.deepEqual(current.records, [last])
  assert.equal(saveRecord(backfilled, { ...first, weight: 69 }, today), backfilled)
  assert.equal(saveRecord(backfilled, last, today, first.date), backfilled)
  assert.equal(saveRecord(backfilled, first, today, '2028-01-01'), backfilled)
})

test('최근 기록의 날짜를 옮기면 현재 체중을 다시 계산하고 원본은 유지한다', () => {
  const original = saveRecord(saveRecord(old, first, today), last, today)
  const moved = { ...last, date: '2028-02-27', note: '걷기' }
  const updated = saveRecord(original, moved, today, today)
  assert.deepEqual(updated.records, [moved, first])
  assert.equal(updated.current, first.weight)
  assert.equal(updated.start, old.start)
  assert.deepEqual(original.records, [first, last])
  assert.equal(original.current, last.weight)
})

test('빠른 체중 수정은 같은 날의 세부 내용을 보존하고 다른 날에는 새 기록을 만든다', () => {
  const initial = recordCurrent({ ...old, current: old.start }, old.start, first.date)
  assert.deepEqual(initial.records, [{ date: first.date, weight: old.start }])
  const logged = saveRecord(initial, last, today)
  const edited = recordCurrent(logged, 70.4, today)
  assert.deepEqual(edited.records, [initial.records[0], { ...last, weight: 70.4 }])
  assert.equal(edited.start, old.start)
  assert.equal(edited.current, 70.4)
  const tomorrow = recordCurrent(edited, 70.1, '2028-03-02')
  assert.equal(tomorrow.records.length, 3)
  assert.equal(tomorrow.current, 70.1)
  assert.equal(recordCurrent(edited, 0, today), edited)
})

test('전체 삭제 시 기록 전 체중을 복원하고 저장된 기준값이 없으면 시작 체중을 사용한다', () => {
  const full = saveRecord(saveRecord(old, first, today), last, today)
  assert.equal(removeRecord(full, '2028-01-01'), full)
  const earlier = removeRecord(full, today)
  assert.equal(earlier.current, first.weight)
  const empty = removeRecord(earlier, first.date)
  assert.equal(empty.current, old.current)
  assert.deepEqual(empty.records, [])
  assert.equal(historyError(empty), '')
  const noBase = { ...old, current: first.weight, records: [first] }
  assert.equal(removeRecord(noBase, first.date).current, old.start)
})

test('예전 데이터와 기기 날짜가 달라진 경우를 허용하고 손상된 내역은 거절한다', () => {
  assert.equal(historyError(old), '')
  const stored = { ...old, current: last.weight, records: [first, last] }
  assert.ok(recordError(last, '2028-02-29'))
  assert.equal(historyError(stored), '')
  for (const invalid of [
    { records: null }, { records: {} }, { records: [null] }, { records: [first, first] },
    { records: [last, first] }, { records: [{ ...last, waist: '70' }] },
    { baseCurrent: 0 }, { baseCurrent: '71' }, { current: 42 },
  ]) assert.ok(historyError({ ...stored, ...invalid }))
})
