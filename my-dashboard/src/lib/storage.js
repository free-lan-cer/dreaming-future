import { isDateKey } from './calendar.js'
import { isGoal, retirementDefaults } from './goals.js'
import { parseExam } from './exam.js'
import { retirementRates } from './savings.js'
import { hasOverlaps, toMinutes, validInterval } from './schedule.js'
import { isCalendarEvent } from './events.js'

const key = 'dreaming-future:dashboard:v3'
const multiKey = 'dreaming-future:dashboard:v2'
const legacyKey = 'dreaming-future:dashboard:v1'
const isText = value => typeof value === 'string' && value.trim().length > 0
const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value)

function isRoutine(item) {
  if (!isObject(item) || !isText(item.id) || !isText(item.name) || !isText(item.tag)) return false
  if (item.day === undefined && item.end === undefined) return toMinutes(item.time) < 1440
  return validInterval(item) && typeof item.custom === 'boolean'
}

function isSchedule(items) {
  if (!isList(items, isRoutine)) return false
  if (items.every(item => item.day === undefined)) return true
  return items.every(item => item.day !== undefined) && !hasOverlaps(items)
}

function isList(items, validate) {
  return Array.isArray(items) && items.every(validate)
    && new Set(items.map(item => item.id)).size === items.length
}

function isCompleted(completed) {
  return isObject(completed)
    && Object.entries(completed).every(([date, ids]) =>
      isDateKey(date) && Array.isArray(ids) && ids.every(isText))
}

function isDashboard(value) {
  return isObject(value) && isList(value.goals, isGoal)
    && isSchedule(value.routines) && isCompleted(value.completed)
    && (value.events === undefined || isList(value.events, isCalendarEvent))
}

function migrateLegacy(value) {
  if (!isObject(value) || !isCompleted(value.completed)) return null
  const { goal, routines, completed } = value
  if (goal !== null && !isObject(goal)) return null
  const goals = goal === null ? [] : [{
    id: 'legacy-goal', name: goal.name, target: goal.target, category: 'general', details: {},
  }]
  // In v1 null meant the demo list. A saved list (even an empty one) was personal.
  return routines === null ? { goals, routines: [], completed: {} } : { goals, routines, completed }
}

function migrateMulti(value) {
  if (!Array.isArray(value?.goals)) return null
  const goals = value.goals.map(goal => {
    if (!isObject(goal?.details)) return goal
    if (goal.category === 'exam') return { ...goal, details: parseExam(goal.details) }
    if (goal.category === 'retirement') {
      return { ...goal, details: { ...retirementDefaults, ...goal.details, ...retirementRates(goal.details) } }
    }
    return goal
  })
  return { ...value, goals }
}

export function watchDashboard(onChange) {
  function handleStorage(event) {
    if ([key, multiKey, legacyKey, null].includes(event.key)) onChange(readDashboard())
  }
  window.addEventListener('storage', handleStorage)
  return () => window.removeEventListener('storage', handleStorage)
}

export function readDashboard(storage) {
  const data = { goals: [], routines: [], completed: {} }
  let raw
  let migrate
  try {
    const store = storage ?? window.localStorage
    raw = store.getItem(key)
    if (raw === null) {
      raw = store.getItem(multiKey)
      migrate = migrateMulti
    }
    if (raw === null) {
      raw = store.getItem(legacyKey)
      migrate = migrateLegacy
    }
  } catch {
    return { data, error: '저장된 기록을 열 수 없어요. 브라우저의 사이트 데이터 설정을 확인해 주세요.' }
  }
  if (raw === null) return { data, error: '' }

  try {
    const parsed = JSON.parse(raw)
    const saved = migrate ? migrate(parsed) : parsed
    if (isDashboard(saved)) return { data: saved, error: '' }
  } catch {
    // Keep the original record intact if it cannot be decoded.
  }
  return { data, error: '저장된 기록의 형식이 올바르지 않아 불러오지 못했어요.' }
}

export function writeDashboard(data, storage) {
  if (!isDashboard(data)) return '목표와 일정의 입력 내용을 확인해 주세요.'
  try {
    const store = storage ?? window.localStorage
    store.setItem(key, JSON.stringify(data))
    return ''
  } catch (error) {
    return error?.name === 'QuotaExceededError'
      ? '저장 공간이 부족해요. 공간을 확보한 후 다시 저장해 주세요.'
      : '변경 사항을 저장하지 못했어요. 브라우저의 사이트 데이터 설정을 확인해 주세요.'
  }
}
