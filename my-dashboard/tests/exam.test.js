import assert from 'node:assert/strict'
import test from 'node:test'
import { examError, examProgress, newSubject, parseExam, studyUnits } from '../src/lib/exam.js'

const course = { id: 'video', name: '한국사', unit: '강', total: 20, done: 10 }
const workbook = { id: 'workbook', name: '기출 풀이', unit: '문제', total: 200, done: 40 }

test('과목마다 고유 ID를 발급하고 입력값을 저장할 수 있는 숫자로 변환한다', () => {
  const first = newSubject()
  const second = newSubject()
  assert.notEqual(first.id, second.id)
  const subjects = [{ ...first, name: '  한국사 ', total: '20' }, { ...second, name: '실전', total: '100', done: '8' }]
  const saved = parseExam({ subjects })
  assert.equal(examError(saved), '')
  assert.deepEqual(saved.subjects[0], { ...first, name: '한국사', total: 20, done: 0 })
  assert.equal(saved.subjects[1].done, 8)
  assert.equal(subjects[0].total, '20')
})

test('기존 시험 한 건의 진도와 단위를 보존하고 재변환해도 ID가 바뀌지 않는다', () => {
  const old = { unit: '쪽', total: 50, done: 30 }
  const details = parseExam(old)
  assert.deepEqual(parseExam(details), details)
  assert.deepEqual(details.subjects[0], { ...old, id: 'legacy-subject', name: '기존 학습' })
  assert.equal(examError(details), '')
  assert.deepEqual(examProgress(details, 10), examProgress(old, 10))
  assert.equal(examProgress(details, 10).metrics[1][1], '2쪽')
})

test('서로 다른 단위를 합산하지 않고 과목별 진행률을 동일한 비중으로 평균한다', () => {
  const result = examProgress({ subjects: [course, workbook] }, 10)
  assert.equal(result.percent, 35)
  assert.equal(result.summary, '2과목 중 0과목 완료')
  assert.deepEqual(result.metrics, [
    ['1. 한국사', '10강 남음 · 하루 1강'],
    ['2. 기출 풀이', '160문제 남음 · 하루 16문제'],
  ])
})

test('완료된 과목과 시험일이 지난 과목의 하루 학습량은 표시하지 않는다', () => {
  const done = { ...course, done: 20 }
  const details = { subjects: [done, workbook] }
  assert.equal(examProgress(details, 5).metrics[0][1], '학습 완료')
  assert.equal(examProgress(details, 0).metrics[1][1], '160문제 남음')
  assert.equal(examProgress(details, -1).summary, '2과목 중 1과목 완료')
  assert.equal(examProgress({ subjects: [done] }, 0).percent, 100)
  assert.equal(examProgress({ subjects: [{ ...course, done: 999, total: 1000 }] }, 3).percent, 99)
})

test('과목이 비었거나 ID가 겹치거나 학습량이 올바르지 않으면 오류를 반환한다', () => {
  for (const unit of studyUnits) assert.equal(examError({ subjects: [{ ...course, unit }] }), '')
  for (const invalid of [null, {}, { id: '' }, { name: ' ' }, { unit: '장' }, { total: 0 }, { total: 2.5 },
    { done: Infinity }, { done: -1 }, { done: 21 }, { done: false }]) {
    const row = invalid && Object.keys(invalid).length ? { ...course, ...invalid } : invalid
    assert.ok(examError(parseExam({ subjects: [row] })))
  }
  for (const subjects of [[], null, '강의', [course, course]]) {
    assert.ok(examError({ subjects }))
    assert.equal(examProgress({ subjects }, 1), null)
  }
})
