import { addDays, isDateKey } from './calendar.js'

export const eventKinds = {
  appointment: { label: '약속', color: '#7766d2' },
  task: { label: '할 일', color: '#429e91' },
  personal: { label: '개인', color: '#d86e9a' },
  health: { label: '건강', color: '#66a665' },
  anniversary: { label: '기념일', color: '#db9341' },
}

const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/

export function monthGrid(month) {
  if (!/^\d{4}-\d{2}$/.test(month)) return []
  const first = month + '-01'
  if (!isDateKey(first)) return []
  const offset = (new Date(first).getUTCDay() + 6) % 7
  const start = addDays(first, -offset)
  return Array.from({ length: 42 }, (_, index) => addDays(start, index))
}

export function shiftMonth(month, amount) {
  const match = /^(\d{4})-(\d{2})$/.exec(month)
  if (!match) return month
  const index = Number(match[1]) * 12 + Number(match[2]) - 1 + amount
  const year = Math.floor(index / 12)
  const value = index - year * 12 + 1
  if (year < 1 || year > 9999) return month
  return String(year).padStart(4, '0') + '-' + String(value).padStart(2, '0')
}

export function eventError(event) {
  if (!event || typeof event.id !== 'string' || !event.id.trim()) return '일정 식별자를 확인해 주세요.'
  if (typeof event.title !== 'string' || !event.title.trim() || event.title.trim().length > 60) {
    return '일정 제목을 60자 이내로 입력해 주세요.'
  }
  if (!isDateKey(event.startDate) || !isDateKey(event.endDate) || event.startDate > event.endDate) {
    return '시작일과 종료일을 확인해 주세요.'
  }
  if (typeof event.allDay !== 'boolean') return '일정 시간을 확인해 주세요.'
  if (!event.allDay) {
    if (!timePattern.test(event.startTime) || !timePattern.test(event.endTime)) return '시작 및 종료 시간을 확인해 주세요.'
    if (event.startDate === event.endDate && event.startTime >= event.endTime) {
      return '같은 날 일정의 종료 시간은 시작 시간보다 늦어야 해요.'
    }
  }
  if (!Object.hasOwn(eventKinds, event.kind)) return '일정 분류를 선택해 주세요.'
  if (typeof event.location !== 'string' || event.location.length > 100) return '장소는 100자 이내로 입력해 주세요.'
  if (typeof event.note !== 'string' || event.note.length > 500) return '메모는 500자 이내로 입력해 주세요.'
  return ''
}

export const isCalendarEvent = event => !eventError(event)

export function eventsForDay(events, date) {
  return events.filter(event => event.startDate <= date && date <= event.endDate)
    .sort((a, b) => Number(b.allDay) - Number(a.allDay)
      || (a.startDate === date ? a.startTime : '').localeCompare(b.startDate === date ? b.startTime : '')
      || a.title.localeCompare(b.title, 'ko'))
}

export function saveEvent(events, event) {
  if (eventError(event)) return events
  return events.some(item => item.id === event.id)
    ? events.map(item => item.id === event.id ? event : item)
    : [...events, event]
}

export const removeEvent = (events, id) => events.filter(event => event.id !== id)

export function eventTimeLabel(event, date) {
  if (event.allDay) return event.startDate === event.endDate ? '하루 종일' : '여러 날'
  if (date > event.startDate && date < event.endDate) return '계속'
  if (date > event.startDate) return '종료 ' + event.endTime
  if (date < event.endDate) return event.startTime + ' 시작'
  return event.startTime + '–' + event.endTime
}
