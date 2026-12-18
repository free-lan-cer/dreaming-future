import { isDateKey, localDateKey } from './calendar.js'
import { examError, parseExam } from './exam.js'
import { historyError, recordCurrent } from './diet.js'
import { retirementRates } from './savings.js'

const weight = { unit: 'kg', step: 0.1, min: 0.1, required: true }
const money = { unit: '만원', step: 0.01 }
const rate = { unit: '%', step: 0.01, min: -99.99 }

export const retirementDefaults = {
  inflation: 2, pensionBasis: 'current',
  rentGrowth: null, dividendGrowth: null, otherGrowth: null,
}

// Field definitions are shared by the editor, conversion and storage validation.
export const categories = {
  general: { label: '기본', icon: 'trophy', groups: [] },
  diet: {
    label: '다이어트', icon: 'leaf',
    groups: [{
      title: '체중 기록',
      fields: [
        { ...weight, key: 'current', label: '현재 체중' },
        { ...weight, key: 'goal', label: '목표 체중' },
      ],
    }],
  },
  exam: { label: '시험', icon: 'book', groups: [] },
  retirement: {
    label: '은퇴', icon: 'wallet',
    groups: [
      {
        title: '은퇴 전 자산', columns: 3,
        fields: [
          { ...money, key: 'assets', label: '현재 금융자산' },
          { ...money, key: 'saving', label: '월 저축액' },
          { ...rate, key: 'annualReturn', label: '은퇴 전 연 수익률' },
        ],
      },
      {
        title: '은퇴 후 생활비와 운용', columns: 2,
        hint: '생활비는 오늘 기준이에요. 배당금을 월수입으로 따로 입력하면 은퇴 후 수익률에서 그만큼 제외해 주세요.',
        fields: [
          { ...money, key: 'spending', label: '현재 월 생활비', min: 0.01, required: true },
          { key: 'years', label: '은퇴 후 계획 기간', unit: '년', min: 1, max: 1000, required: true },
          { ...rate, key: 'inflation', label: '연 물가상승률', required: true },
          { ...rate, key: 'postReturn', label: '은퇴 후 연 수익률', required: true },
        ],
      },
      {
        title: '국민연금', columns: 2,
        fields: [
          { ...money, key: 'pension', label: '예상 월 국민연금' },
          { key: 'pensionStart', label: '연금 수령 시작일', type: 'date' },
          { key: 'pensionBasis', label: '연금액 입력 기준', options: [
            { value: 'current', label: '현재가치' },
            { value: 'future', label: '수령 시작 시점 금액' },
          ] },
        ],
      },
      {
        title: '은퇴 후 기타 소득', columns: 3,
        hint: '현재 가치로 입력하세요. 기본값은 물가상승률을 따르며, 금액이 고정되면 연 증가율을 0%로 설정하세요.',
        fields: [
          { ...money, key: 'rent', label: '월세 순수입' },
          { ...money, key: 'dividend', label: '월평균 배당금' },
          { ...money, key: 'other', label: '기타 월수입' },
          { ...rate, key: 'rentGrowth', label: '월세 연 증가율', linked: true },
          { ...rate, key: 'dividendGrowth', label: '배당 연 증가율', linked: true },
          { ...rate, key: 'otherGrowth', label: '기타 연 증가율', linked: true },
        ],
      },
    ],
  },
}

function fieldsFor(category) {
  return categories[category].groups.flatMap(group => group.fields)
}

export function parseDetails(category, values) {
  if (category === 'exam') return parseExam(values)
  if (category === 'general') {
    const customFields = (Array.isArray(values.customFields) ? values.customFields : [])
      .filter(field => field.label.trim() || field.value.trim())
      .map(field => ({ id: field.id, label: field.label.trim(), value: field.value.trim() }))
    return customFields.length ? { customFields } : {}
  }
  const details = {}
  for (const field of fieldsFor(category)) {
    const raw = values[field.key] ?? retirementDefaults[field.key] ?? ''
    if (field.type === 'date') details[field.key] = raw
    else if (field.options) details[field.key] = raw
    else details[field.key] = raw === '' && (field.required || field.linked) ? null : Number(raw)
  }
  if (category === 'diet') {
    details.start = values.start ?? details.current
    if (values.records) details.records = values.records
    if (values.baseCurrent !== undefined) details.baseCurrent = values.baseCurrent
  }
  if (category === 'retirement') Object.assign(details, retirementRates(values))
  return details
}

// Editing a name or deadline must never synthesize a new measurement.
export function dietDraft(fields, previous, date) {
  const parsed = parseDetails('diet', fields)
  if (!parsed.current || previous?.current === parsed.current) return parsed
  const prior = previous ? { ...previous, goal: parsed.goal } : parsed
  const next = recordCurrent(prior, parsed.current, date)
  return next === prior ? parsed : next
}

export function detailError(category, details) {
  if (category === 'exam') return examError(details)
  if (category === 'general') {
    const fields = details.customFields ?? []
    if (!Array.isArray(fields)) return '직접 입력 항목을 확인해 주세요.'
    if (fields.length > 10) return '직접 입력 항목은 10개까지 추가할 수 있어요.'
    const ids = new Set()
    for (const field of fields) {
      if (!field || typeof field.id !== 'string' || !field.id.trim() || ids.has(field.id)
        || typeof field.label !== 'string' || !field.label.trim() || field.label.trim().length > 30
        || typeof field.value !== 'string' || !field.value.trim() || field.value.trim().length > 500) {
        return '직접 입력 항목의 이름과 내용을 확인해 주세요.'
      }
      ids.add(field.id)
    }
    return ''
  }
  for (const field of fieldsFor(category)) {
    const value = details[field.key]
    if (field.linked && value === null) continue
    // A legacy goal without a separate rate follows the validated annualReturn.
    if (field.key === 'postReturn' && value === undefined && details.matchReturn !== false) continue
    if (field.key === 'years' && (!Number.isInteger(value) || value < 1 || value > field.max)) {
      return '은퇴 후 계획 기간은 1~1,000년 사이의 정수로 입력해 주세요.'
    }
    if (field.type === 'date') {
      if (value !== '' && !isDateKey(value)) return '연금 수령 시작일을 확인해 주세요.'
    } else if (field.options) {
      if (!field.options.some(option => option.value === value)) return '연금액 기준을 선택해 주세요.'
    } else if (!Number.isFinite(value) || value < (field.min ?? 0)
      || value > (field.max ?? Number.MAX_SAFE_INTEGER) || (!field.step && !Number.isInteger(value))) {
      return field.label + ' 값을 확인해 주세요.'
    }
  }
  if (category === 'diet') {
    if (!Number.isFinite(details.start) || details.start <= 0) return '처음 기록한 체중을 확인해 주세요.'
    if (details.goal >= details.start) return '목표 체중은 처음 기록한 체중보다 낮게 입력해 주세요.'
    return historyError(details)
  }
  return ''
}

export function isGoal(goal) {
  return Boolean(goal && typeof goal.id === 'string' && goal.id.trim()
    && typeof goal.name === 'string' && goal.name.trim() && isDateKey(goal.target)
    && typeof goal.category === 'string' && Object.hasOwn(categories, goal.category)
    && goal.details && typeof goal.details === 'object' && !Array.isArray(goal.details)
    && !detailError(goal.category, goal.details))
}

// Persist insertion order. For equal dates the most recently registered goal comes first.
export function orderGoals(goals, today) {
  return [...goals].reverse().sort((a, b) => {
    const pastA = a.target < today
    const pastB = b.target < today
    if (pastA !== pastB) return pastA ? 1 : -1
    return pastA ? b.target.localeCompare(a.target) : a.target.localeCompare(b.target)
  })
}

export function isFutureTarget(target, today) {
  return isDateKey(target) && target > today
}

export function saveGoal(goals, goal, today = localDateKey()) {
  if (!isFutureTarget(goal.target, today)) return goals
  return goals.some(item => item.id === goal.id)
    ? goals.map(item => item.id === goal.id ? goal : item)
    : [...goals, goal]
}
