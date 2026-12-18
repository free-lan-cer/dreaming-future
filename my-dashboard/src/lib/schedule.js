const colors = {
  근무: '#7766D2', 수면: '#536597', 운동: '#279F87', 창작: '#DE779F',
  공부: '#4D99D2', 여가: '#E7A746', 식사: '#E88465', 이동: '#669EA8', 가사: '#93AE56',
}
export const routineTags = Object.keys(colors)
const customColors = ['#A46BD4', '#4D9B6E', '#E27874', '#5988D1', '#B07B4C', '#3F9FAD', '#C46394']
export const weekdays = ['월', '화', '수', '목', '금', '토', '일']
const dayMinutes = 1440

export function weekday(dateKey) {
  // dateKey already represents the user's local calendar date.
  return (new Date(dateKey).getUTCDay() + 6) % 7
}

export function toMinutes(time) {
  if (time === '24:00') return dayMinutes
  if (typeof time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return NaN
  return Number(time.slice(0, 2)) * 60 + Number(time.slice(-2))
}

export function clockTime(minutes) {
  if (!Number.isInteger(minutes) || minutes < 0 || minutes > dayMinutes) return ''
  const pad = value => String(value).padStart(2, '0')
  return pad(Math.floor(minutes / 60)) + ':' + pad(minutes % 60)
}

export function routineColor(item) {
  if (!item.custom && Object.hasOwn(colors, item.tag)) return colors[item.tag]
  let hash = 0
  for (const char of (item.tag || '') + '/' + (item.name || '')) {
    hash = (hash * 31 + char.codePointAt(0)) >>> 0
  }
  return customColors[hash % customColors.length]
}

export const legacyDayId = (id, day) => 'daily:' + day + ':' + id

// Older routines repeated every day and had no duration. Allow up to 30
// minutes, ending at the next start or midnight. For simultaneous legacy
// starts, reserve one minute per entry, including duplicates at 23:59.
export function toWeekly(routines) {
  if (!routines.length || routines[0].day !== undefined) return [...routines]
  const rows = [...routines].sort((a, b) => a.time.localeCompare(b.time))
  const starts = []
  let nextFree = 0
  for (const [index, item] of rows.entries()) {
    const lastSlot = Math.max(0, dayMinutes - (rows.length - index))
    const start = Math.min(Math.max(nextFree, toMinutes(item.time)), lastSlot)
    starts.push(start)
    nextFree = start + 1
  }
  return weekdays.flatMap((_, day) => rows.map((item, index) => ({
    ...item,
    id: legacyDayId(item.id, day),
    day,
    time: clockTime(starts[index]),
    end: clockTime(Math.max(starts[index] + 1, Math.min(starts[index] + 30, starts[index + 1] ?? dayMinutes))),
    custom: !routineTags.includes(item.tag),
  })))
}

export function validInterval(item) {
  const start = toMinutes(item.time)
  const end = toMinutes(item.end)
  return Number.isInteger(item.day) && item.day >= 0 && item.day < 7
    && start < dayMinutes && Number.isFinite(end) && start !== end
}

// Half-open intervals make touching appointments legal, including midnight.
// Preserve the original day and ID for editing a carried-over segment.
function split(item) {
  const start = toMinutes(item.time)
  const end = toMinutes(item.end)
  const segments = [{ ...item, start, stop: end > start ? end : dayMinutes, carry: false }]
  if (end < start && end > 0) segments.push({ ...item, start: 0, stop: end, carry: true })
  return segments
}

const segmentDay = item => (item.day + Number(item.carry)) % 7

export function segmentsForDay(routines, day) {
  const segments = toWeekly(routines)
    .filter(item => item.day === day || (item.day + 1) % 7 === day)
    .flatMap(split)
    .filter(item => segmentDay(item) === day)
    .map(item => ({ ...item, color: routineColor(item) }))
    .sort((a, b) => a.start - b.start)
  // Different custom labels can hash to the same swatch. Keep the time
  // boundary legible even in that case, without changing saved categories.
  for (let i = 1; i < segments.length; i++) {
    const here = segments[i]
    const previous = segments[i - 1]
    if (here.custom && previous.stop === here.start && previous.color === here.color
      && (here.name !== previous.name || here.tag !== previous.tag)) {
      here.color = customColors[(customColors.indexOf(here.color) + 1) % customColors.length]
    }
  }
  return segments
}

const invalidTime = '시작과 종료 시각을 확인해 주세요. 같은 시각은 선택할 수 없어요.'

function* intersections(routines, candidate) {
  for (const part of split(candidate)) {
    const day = segmentDay(part)
    for (const item of segmentsForDay(routines, day)) {
      if (item.id !== candidate.id && item.start < part.stop && part.start < item.stop) {
        yield { day, item }
      }
    }
  }
}

export function overlapError(routines, candidate) {
  if (!validInterval(candidate)) return invalidTime
  for (const { day, item } of intersections(routines, candidate)) {
    const range = clockTime(item.start) + '–' + clockTime(item.stop)
    return weekdays[day] + '요일 ' + range + ' ‘' + item.name + '’ 일정과 겹쳐요.'
  }
  return ''
}

// A preview is never persisted until the editor explicitly accepts replacement.
export function prepareSchedule(rows, draft) {
  if (!draft) return { rows, ids: new Set(), conflicts: [] }
  const { day, time, end, custom, days } = draft
  const tag = draft.tag.trim()
  const name = draft.name.trim() || tag
  if (!tag) return { error: '직접 입력할 분류 이름을 적어 주세요.' }
  if (!days?.length) return { error: '적용할 요일을 하나 이상 선택해 주세요.' }
  const existing = rows.filter(row => row.id !== draft.id)
  const used = new Set(rows.map(row => row.id))
  const additions = []
  const removed = new Set()
  for (const index of new Set(days)) {
    let id = 'draft-' + index
    while (used.has(id)) id += '-'
    if (index === day && draft.id) id = draft.id
    const entry = { id, time, end, day: index, tag, custom, name }
    if (!validInterval(entry)) return { error: invalidTime }
    additions.push(entry)
    // An overnight entry may intersect two different days. Remove the entire row once.
    for (const { item } of intersections(existing, entry)) removed.add(item.id)
  }
  const conflicts = existing.filter(row => removed.has(row.id))
    .sort((a, b) => a.day - b.day || a.time.localeCompare(b.time))
  return {
    rows: [...existing.filter(row => !removed.has(row.id)), ...additions],
    ids: new Set(additions.map(item => item.id)),
    conflicts,
  }
}

export function hasOverlaps(routines) {
  return weekdays.some((_, day) => {
    const parts = segmentsForDay(routines, day)
    return parts.some((part, index) => index > 0 && parts[index - 1].stop > part.start)
  })
}
