import assert from 'node:assert/strict'
import test from 'node:test'
import { addDays, dDay, formatDate, isDateKey, localDateKey } from '../src/lib/calendar.js'

test('local date keys change at local midnight', () => {
  assert.equal(localDateKey(new Date(2027, 0, 1, 0, 1)), '2027-01-01')
  assert.equal(localDateKey(new Date(2027, 0, 1, 23, 59)), '2027-01-01')
})

test('date keys must be real Gregorian dates from 0001 to 9999', () => {
  for (const key of ['0001-01-01', '2024-02-29', '9999-12-31']) {
    assert.equal(isDateKey(key), true)
  }
  for (const key of [null, '0000-01-01', '2025-02-29', '2025-13-01', '2027-3-1', '2027-04-31']) {
    assert.equal(isDateKey(key), false)
  }
})

test('D-Day counts calendar days before, on and after the target', () => {
  const target = addDays('2026-12-16', 100)
  assert.equal(target, '2027-03-26')
  assert.equal(dDay(target, '2026-12-16'), 'D-100')
  assert.equal(dDay(target, target), 'D-DAY')
  assert.equal(dDay(target, '2027-03-27'), 'D+1')
})

test('calendar arithmetic crosses DST transitions and leap days', () => {
  assert.equal(dDay('2026-03-09', '2026-03-08'), 'D-1')
  assert.equal(dDay('2026-11-01', '2026-11-02'), 'D+1')
  assert.equal(addDays('2024-03-01', -1), '2024-02-29')
})

test('formatting preserves the calendar date in Korean with an optional weekday', () => {
  assert.equal(formatDate('2027-03-26'), '2027년 3월 26일')
  assert.equal(formatDate('2027-03-26', true), '2027년 3월 26일 금요일')
})
