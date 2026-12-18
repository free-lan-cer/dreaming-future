export const studyUnits = ['강', '쪽', '문제', '시간', '단원']
const number = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 2 })

export function newSubject() {
  return { id: crypto.randomUUID(), name: '', unit: studyUnits[0], total: '', done: '' }
}

function subjectRows(values) {
  if (!values || typeof values !== 'object') return []
  if ('subjects' in values) return Array.isArray(values.subjects) ? values.subjects : []
  // A saved single-course goal had no name or row ID.
  if (!('total' in values)) return []
  return [{ id: 'legacy-subject', name: '기존 학습', unit: values.unit, total: values.total, done: values.done }]
}

function amount(raw, fallback) {
  if (raw === '' || raw === undefined) return fallback
  if (typeof raw === 'number') return raw
  return typeof raw === 'string' && raw.trim() ? Number(raw) : null
}

export function parseExam(values) {
  const subjects = subjectRows(values).map(row => ({
    id: row?.id,
    name: typeof row?.name === 'string' ? row.name.trim() : '',
    unit: row?.unit,
    total: amount(row?.total, null),
    done: amount(row?.done, 0),
  }))
  return { subjects }
}

export function examError(details) {
  const rows = subjectRows(details)
  if (!rows.length) return '과목이나 강의를 한 개 이상 추가해 주세요.'
  const ids = new Set()
  for (const [index, row] of rows.entries()) {
    const label = (index + 1) + '번째 과목의 '
    if (typeof row?.id !== 'string' || !row.id.trim() || ids.has(row.id)) return label + '정보를 확인해 주세요.'
    ids.add(row.id)
    if (typeof row.name !== 'string' || !row.name.trim()) return label + '이름을 입력해 주세요.'
    if (!studyUnits.includes(row.unit)) return label + '학습 단위를 선택해 주세요.'
    if (!Number.isSafeInteger(row.total) || row.total < 1) return label + '전체 학습량은 1 이상의 정수로 입력해 주세요.'
    if (!Number.isSafeInteger(row.done) || row.done < 0 || row.done > row.total) {
      return label + '완료 학습량을 0부터 전체 학습량 사이로 입력해 주세요.'
    }
  }
  return ''
}

export function studyPercent(fraction) {
  return fraction >= 1 ? 100 : Math.min(99, Math.max(0, Math.round(fraction * 100)))
}

function dailyAmount(remaining, days, unit) {
  const daily = remaining / days
  return daily < 0.01 ? '0.01' + unit + ' 미만' : number.format(daily) + unit
}

export function examProgress(details, days) {
  if (examError(details)) return null
  const rows = subjectRows(details)
  const complete = rows.filter(row => row.total === row.done).length
  const average = rows.reduce((sum, row) => sum + row.done / row.total, 0) / rows.length
  const metrics = []
  for (const [index, { name, total, done, unit }] of rows.entries()) {
    const remaining = total - done
    const value = remaining ? number.format(remaining) + unit : '학습 완료'
    const daily = days > 0 && remaining ? dailyAmount(remaining, days, unit) : ''
    if (rows.length === 1) {
      metrics.push(['남은 학습량', value])
      if (daily) metrics.push(['시험 전날까지 하루 평균', daily])
    } else {
      const description = remaining ? value + ' 남음' : value
      metrics.push([(index + 1) + '. ' + name, daily ? description + ' · 하루 ' + daily : description])
    }
  }
  const first = rows[0]
  return {
    label: '학습 진도',
    percent: studyPercent(average),
    summary: rows.length === 1
      ? number.format(first.done) + ' / ' + number.format(first.total) + first.unit
      : rows.length + '과목 중 ' + complete + '과목 완료',
    metrics,
    note: rows.length > 1 ? '전체 진도는 각 과목의 진행률을 같은 비중으로 평균한 값이에요.' : '',
  }
}
