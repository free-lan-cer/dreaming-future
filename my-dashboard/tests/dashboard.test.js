import assert from 'node:assert/strict'
import test from 'node:test'
import { routineAt } from '../src/lib/dashboard.js'

const slot = (id, day, time, end) => ({ id, day, time, end, name: id, tag: '운동', custom: false })
const run = slot('달리기', 0, '07:30', '08:00')
const walk = slot('걷기', 0, '08:00', '08:15')
const night = slot('수면', 6, '23:00', '07:00')

test('시작 분부터 시간이 흐르고 종료 분에는 맞닿은 다음 일정으로 넘어간다', () => {
  const at = minute => routineAt([walk, run], 0, minute)
  const first = at(450)
  assert.deepEqual(first.entries.map(e => e.id), [run.id, walk.id])
  assert.equal(first.current.id, run.id)
  assert.equal(first.next.id, walk.id)
  assert.deepEqual([first.elapsed, first.remaining], [0, 30])
  const later = at(451)
  assert.deepEqual([later.elapsed, later.remaining], [1, 29])
  const second = at(480)
  assert.equal(second.current.id, walk.id)
  assert.deepEqual([second.elapsed, second.remaining], [0, 15])
  assert.equal(at(495).current, undefined)
})

test('일정이 없거나 비어 있는 시간에는 다음 일정만 안내한다', () => {
  const empty = routineAt([], 0, 0)
  assert.deepEqual(empty.entries, [])
  assert.equal(empty.current, undefined)
  assert.equal(empty.next, undefined)
  const gap = routineAt([night, run], 0, 430)
  assert.equal(gap.current, undefined)
  assert.equal(gap.next.id, run.id)
  assert.deepEqual([gap.elapsed, gap.remaining], [0, 0])
})

test('일요일에서 월요일로 넘어가도 수면 경과는 이어지고 새벽 구간을 다음 일정으로 중복 안내하지 않는다', () => {
  const rows = [night, run]
  const before = routineAt(rows, 6, 1439)
  const after = routineAt(rows, 0, 0)
  assert.deepEqual([before.elapsed, before.remaining], [59, 421])
  assert.deepEqual([after.elapsed, after.remaining], [60, 420])
  for (const value of [before, after]) {
    assert.equal(value.current.id, night.id)
    assert.equal(value.next.id, run.id)
  }
})

test('기존 매일 루틴은 조회 중 변경하지 않고 오늘과 내일 일정에 반영한다', () => {
  const rows = [{ id: 'old', time: '12:00', name: '산책', tag: '일상' }]
  const original = structuredClone(rows)
  const now = routineAt(rows, 2, 735)
  assert.equal(now.current.name, '산책')
  assert.equal(now.remaining, 15)
  assert.equal(now.next.day, 3)
  assert.deepEqual(rows, original)
})
