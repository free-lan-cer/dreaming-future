import assert from 'node:assert/strict'
import test from 'node:test'
import { freeSlot } from '../src/components/timetable.js'
import { saveRoutines } from '../src/lib/dashboard.js'
import {
  clockTime, hasOverlaps, overlapError, prepareSchedule, routineColor, routineTags, segmentsForDay,
  toMinutes, toWeekly, weekday,
} from '../src/lib/schedule.js'
import { readDashboard, writeDashboard } from '../src/lib/storage.js'

const monday = '2026-12-14'
const tuesday = '2026-12-15'
const sunday = '2026-12-13'
const item = (id, day, time, end, tag = '근무') => ({ id, day, time, end, tag, name: id, custom: false })
const overnight = item('밤잠', 6, '23:20', '07:20', '수면')
const morning = item('준비', 0, '07:20', '08:00')
const draft = { day: 0, days: [0, 1], time: '01:31', end: '07:03', tag: '근무', name: '', custom: false }
const empty = { routines: [], completed: {}, goals: [] }
const ranges = (rows, day) => segmentsForDay(rows, day).map(row => [row.start, row.stop, row.carry])

test('월요일부터 일요일까지의 요일 번호와 24시간의 매 분을 변환한다', () => {
  assert.equal(weekday(monday), 0)
  assert.equal(weekday(tuesday), 1)
  assert.equal(weekday(sunday), 6)
  for (let minute = 0; minute <= 1440; minute++) assert.equal(toMinutes(clockTime(minute)), minute)
  assert.equal(clockTime(1440), '24:00')
  for (const invalid of ['24:01', '09:60', '3:50', '12:00:00', '', null]) {
    assert.ok(Number.isNaN(toMinutes(invalid)))
  }
})

test('일요일 밤부터 월요일 새벽까지 나누어 그리되 원래 일정의 ID와 시작일을 유지한다', () => {
  const rows = [morning, overnight]
  assert.deepEqual(ranges(rows, 6), [[1400, 1440, false]])
  assert.deepEqual(ranges(rows, 0), [[0, 440, true], [440, 480, false]])
  assert.deepEqual(ranges(rows, 1), [])
  const [carry] = segmentsForDay(rows, 0)
  assert.equal(carry.id, overnight.id)
  assert.equal(carry.day, overnight.day)
  assert.equal(carry.time, overnight.time)
  assert.equal(carry.color, routineColor(overnight))
  assert.equal(hasOverlaps(rows), false)
})

test('종료 자정, 하루 전체와 연속 구간을 허용하고 양방향으로 겹침을 찾는다', () => {
  const all = item('하루', 0, '00:00', '24:00')
  const dawn = item('새벽', 0, '07:19', '08:00')
  assert.deepEqual(ranges([all], 0), [[0, 1440, false]])
  for (const end of ['00:00', '24:00']) {
    const untilMidnight = { ...overnight, end }
    assert.deepEqual(ranges([untilMidnight], 0), [])
    assert.equal(overlapError([all], untilMidnight), '')
  }
  assert.equal(overlapError([overnight], morning), '')
  assert.equal(overlapError([overnight], { ...overnight, time: '23:00' }), '')
  assert.match(overlapError([overnight], dawn), /월요일.*밤잠/)
  assert.match(overlapError([dawn], overnight), /월요일.*새벽/)
  assert.ok(overlapError([all], morning))
  assert.ok(overlapError([morning], all))
  assert.ok(hasOverlaps([overnight, dawn]))
  for (const invalid of [{ day: 7 }, { day: -1 }, { day: 0.5 }, { time: '24:00' },
    { time: '08:00' }, { time: '00:00', end: '00:00' }, { time: '' }, { end: '24:59' }]) {
    assert.ok(overlapError([], { ...morning, ...invalid }))
  }
})

test('일괄 교체는 선택한 요일의 겹치는 일정만 통째로 빼고 원본과 인접 일정은 보존한다', () => {
  const replaced = [item('일기', 0, '02:03', '02:33'), item('독서', 0, '06:50', '07:30'),
    item('산책', 1, '01:00', '02:00')]
  const kept = [item('이전', 0, '00:00', '01:31'), item('다음', 1, '07:03', '08:00'),
    item('수요일', 2, '02:03', '02:33')]
  const source = [...replaced, ...kept]
  const before = structuredClone(source)
  const { rows, ids, conflicts } = prepareSchedule(source, draft)
  assert.deepEqual(source, before)
  assert.deepEqual(new Set(conflicts), new Set(replaced))
  assert.deepEqual(new Set(rows.filter(row => !ids.has(row.id))), new Set(kept))
  assert.deepEqual(rows.filter(row => ids.has(row.id)).map(row => row.day).sort(), [0, 1])
  assert.equal(hasOverlaps(rows), false)
})

test('일요일 밤과 월요일 새벽에 모두 겹치는 원본은 한 건으로 교체한다', () => {
  const { rows, conflicts } = prepareSchedule([overnight, morning],
    { ...draft, day: 6, days: [6], time: '23:30', end: '05:00' })
  assert.deepEqual(conflicts, [overnight])
  assert.deepEqual(ranges(rows, 6), [[1410, 1440, false]])
  assert.deepEqual(ranges(rows, 0), [[0, 300, true], [440, 480, false]])
})

test('수정 중인 일정은 교체 대상에서 제외하고 기존 ID를 유지한다', () => {
  const { rows, conflicts } = prepareSchedule([overnight, morning],
    { ...morning, days: [0], time: '07:00' })
  assert.deepEqual(conflicts, [overnight])
  assert.deepEqual(rows, [{ ...morning, time: '07:00' }])
})

test('요일·시각·분류가 잘못되면 교체할 수 없다', () => {
  for (const patch of [{ days: [] }, { time: '' }, { end: draft.time }, { tag: '  ', custom: true }]) {
    const result = prepareSchedule([overnight], { ...draft, ...patch })
    assert.ok(result.error)
    assert.equal(result.rows, undefined)
  }
})

test('빈칸 선택은 주변 일정 경계를 지키고, 직접 드래그한 범위는 겹침 검사 전에 줄이지 않는다', () => {
  const segments = segmentsForDay([overnight, item('출근', 0, '08:07', '17:09')], 0)
  assert.deepEqual(freeSlot(segments), { time: '07:20', end: '08:07' })
  assert.deepEqual(freeSlot(segments, 441), { time: '07:20', end: '08:07' })
  assert.deepEqual(freeSlot(segments, 1439), { time: '23:45', end: '24:00' })
  assert.deepEqual(freeSlot(segments, 450, 540), { time: '07:30', end: '09:00' })
  assert.equal(freeSlot([{ start: 0, stop: 1440 }]), null)
})

test('대표 분류는 고유 색상을 사용하고 직접 입력한 이웃 일정은 합치지 않는다', () => {
  const colors = routineTags.map(tag => routineColor({ tag }))
  assert.equal(new Set(colors).size, routineTags.length)
  for (const color of colors) assert.match(color, /^#[0-9a-f]{6}$/i)
  const a = { ...item('산책', 0, '14:00', '14:30', '반려견'), custom: true }
  const b = { ...item('놀이', 0, '14:30', '15:20', '반려견'), custom: true }
  assert.equal(routineColor(a), routineColor({ ...a, day: 2, id: '다른 날' }))
  assert.ok(!colors.includes(routineColor(a)))
  assert.deepEqual(ranges([a, b], 0), [[840, 870, false], [870, 920, false]])
  // More distinct names than available swatches, all touching.
  const manual = Array.from({ length: 20 }, (_, index) => ({
    ...a, id: String(index), name: '내 일정 ' + index, time: clockTime(index * 60), end: clockTime((index + 1) * 60),
  }))
  const segments = segmentsForDay(manual, 0)
  for (let i = 1; i < segments.length; i++) assert.notEqual(segments[i].color, segments[i - 1].color)
})

test('옛 매일 루틴의 시간과 날짜별 완료를 요일별 독립 일정으로 옮기고 이름을 바꿔도 유지한다', () => {
  const daily = [
    { id: 'run', time: '07:10', name: '걷기', tag: '운동' },
    { id: 'meal', time: '07:25', name: '아침', tag: '식사' },
    { id: 'etc', time: '23:55', name: '일기 쓰기', tag: '나만의 활동' },
  ]
  const loaded = { ...empty, routines: daily, completed: { [monday]: ['run'], [tuesday]: ['etc'] } }
  const expanded = toWeekly(daily)
  assert.equal(expanded.length, 21)
  assert.equal(new Set(expanded.map(item => item.id)).size, 21)
  assert.deepEqual(toWeekly(expanded), expanded)
  assert.deepEqual(toWeekly([...daily].reverse()), expanded)
  assert.deepEqual(ranges(daily, 1), [[430, 445, false], [445, 475, false], [1435, 1440, false]])
  const entries = segmentsForDay(loaded.routines, 0)
  assert.equal(entries.at(-1).custom, true)
  const next = saveRoutines(loaded, expanded.map(row => row.id === entries[0].id
    ? { ...row, name: '달리기' } : row))
  const mon = segmentsForDay(next.routines, 0)
  const tue = segmentsForDay(next.routines, 1)
  assert.deepEqual(next.completed, { [monday]: [mon[0].id], [tuesday]: [tue[2].id] })
  assert.equal(mon[0].name, '달리기')
  assert.equal(tue[0].name, '걷기')
  assert.deepEqual(loaded.completed[monday], ['run'])
  assert.equal(daily[0].name, '걷기')
})

test('예전 동시 시작 기록을 자정 부근에서도 빠짐없이 옮긴다', () => {
  const daily = ['a', 'b', 'c'].map(id => ({ id, name: id, tag: '일상', time: '23:59' }))
  const weekly = toWeekly(daily)
  assert.equal(weekly.length, 21)
  assert.equal(hasOverlaps(weekly), false)
  assert.deepEqual(ranges(weekly, 0), [[1437, 1438, false], [1438, 1439, false], [1439, 1440, false]])
})

test('주간 시간표를 다시 저장할 때 예전 날짜별 기록은 그대로 유지한다', () => {
  const completed = { [sunday]: [overnight.id], [monday]: [overnight.id, morning.id] }
  const data = { ...empty, routines: [overnight, morning], completed }
  assert.deepEqual(saveRoutines(data, [morning]).completed, completed)
  assert.deepEqual(saveRoutines(data, []).completed, completed)
})

test('주간 시간표는 저장 후 동일하게 복원되며 잘못된 변경이 원래 일정을 덮지 않는다', () => {
  const data = { ...empty, routines: [morning, overnight], completed: { [sunday]: [overnight.id] } }
  const map = new Map()
  const store = { setItem: (key, value) => map.set(key, value), getItem: key => map.get(key) ?? null }
  assert.equal(writeDashboard(data, store), '')
  assert.deepEqual(readDashboard(store), { data, error: '' })
  for (const bad of [{ day: 8 }, { day: undefined }, { end: undefined }, { time: '06:59' },
    { custom: 'true' }, { time: '08:00' }, { day: undefined, end: undefined }]) {
    assert.ok(writeDashboard({ ...data, routines: [{ ...morning, ...bad }, overnight] }, store))
    assert.deepEqual(readDashboard(store).data, data)
  }
})
