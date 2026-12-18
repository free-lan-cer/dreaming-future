import { isDateKey, localDateKey } from './calendar.js'

function numeric(value) {
  if (typeof value === 'number') return value
  return typeof value === 'string' && value.trim() ? Number(value) : null
}

export function parseRecord(raw) {
  const record = { date: raw?.date, weight: numeric(raw?.weight) }
  for (const key of ['bodyFat', 'waist', 'exercise']) {
    const value = raw?.[key]
    if (value == null || (typeof value === 'string' && !value.trim())) continue
    record[key] = numeric(value)
  }
  const note = typeof raw?.note === 'string' ? raw.note.trim() : raw?.note
  if (note != null && note !== '') record.note = note
  return record
}

function tenths(value, min = 0.1) {
  return Number.isFinite(value) && value >= min && Number.isSafeInteger(value * 10)
}

export function recordError(record, today) {
  if (!isDateKey(record?.date)) return '기록 날짜를 확인해 주세요.'
  if (today && record.date > today) return '오늘까지의 기록만 등록할 수 있어요.'
  if (!tenths(record.weight)) return '체중은 0.1kg 이상, 소수점 한 자리까지 입력해 주세요.'
  if (record.bodyFat !== undefined && (!tenths(record.bodyFat, 0) || record.bodyFat > 100)) {
    return '체지방률은 0~100% 사이, 소수점 한 자리까지 입력해 주세요.'
  }
  if (record.waist !== undefined && !tenths(record.waist)) {
    return '허리둘레는 0.1cm 이상, 소수점 한 자리까지 입력해 주세요.'
  }
  if (record.exercise !== undefined
    && (!Number.isInteger(record.exercise) || record.exercise < 0 || record.exercise > 1440)) {
    return '운동 시간은 0~1,440분 사이의 정수로 입력해 주세요.'
  }
  if (record.note !== undefined && (typeof record.note !== 'string' || record.note.length > 500)) {
    return '메모는 500자 이내로 입력해 주세요.'
  }
  return ''
}

export function historyError(details) {
  const { records = [], baseCurrent, current } = details
  if (!Array.isArray(records)) return '체중 기록 목록을 확인해 주세요.'
  if (baseCurrent !== undefined && (!Number.isFinite(baseCurrent) || baseCurrent < 0.1)) {
    return '경과 기록 전 체중을 확인해 주세요.'
  }
  let previous = ''
  for (const record of records) {
    const error = recordError(record)
    if (error) return error
    if (record.date <= previous) return '기록 날짜의 중복과 순서를 확인해 주세요.'
    previous = record.date
  }
  if (records.length && records.at(-1).weight !== current) return '최근 기록과 현재 체중이 달라요.'
  return ''
}

// Legacy goals only have undated start/current values. Keep the last one
// available if all dated entries are later deleted, without inventing a date.
function withRecords(details, records) {
  const baseCurrent = details.records?.length ? details.baseCurrent ?? details.start : details.current
  return { ...details, baseCurrent, records, current: records.at(-1)?.weight ?? baseCurrent }
}

export function saveRecord(details, record, today = localDateKey(), originalDate) {
  if (recordError(record, today) || historyError(details)) return details
  const { records = [] } = details
  if (originalDate != null && !records.some(row => row.date === originalDate)) return details
  const next = records.filter(row => row.date !== originalDate)
  if (next.some(row => row.date === record.date)) return details
  next.push({ ...record })
  next.sort((a, b) => a.date.localeCompare(b.date))
  return withRecords(details, next)
}

export function removeRecord(details, date) {
  if (!details.records?.some(row => row.date === date)) return details
  return withRecords(details, details.records.filter(row => row.date !== date))
}

export function recordCurrent(details, weight, date) {
  const existing = details.records?.find(row => row.date === date)
  return saveRecord(details, { ...existing, date, weight }, date, existing?.date)
}
