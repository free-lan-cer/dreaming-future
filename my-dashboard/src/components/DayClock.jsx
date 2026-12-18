import { clockTime as time, toMinutes } from '../lib/schedule.js'
import { formatMinutes as duration } from './timetable.js'
import './DayClock.css'

const DAY = 1440
const angle = minute => minute * 2 * Math.PI / DAY
const point = (minute, radius) => [Math.sin(angle(minute)) * radius, -Math.cos(angle(minute)) * radius]
const pad = value => String(value).padStart(2, '0')

// Use two arcs so that a full 24-hour event never has coincident endpoints.
function arc(start, stop, radius) {
  const to = minute => ' A ' + radius + ' ' + radius + ' 0 0 1 ' + point(minute, radius)
  return 'M ' + point(start, radius) + to((start + stop) / 2) + to(stop)
}

function slotsFor(segments) {
  const slots = []
  let cursor = 0
  for (const segment of segments) {
    if (segment.start > cursor) slots.push({ start: cursor, stop: segment.start })
    slots.push(segment)
    cursor = Math.max(cursor, segment.stop)
  }
  if (cursor < DAY) slots.push({ start: cursor, stop: DAY })
  return slots
}

function pickedMinute(event) {
  const rect = event.currentTarget.ownerSVGElement.getBoundingClientRect()
  const x = event.clientX - rect.left - rect.width / 2
  const y = event.clientY - rect.top - rect.height / 2
  return Math.floor((Math.atan2(x, -y) / (2 * Math.PI) + 1) * DAY) % DAY
}

function ink(color) {
  const channels = color.slice(1).match(/../g).map(hex => {
    const value = Number.parseInt(hex, 16) / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  })
  const light = channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722
  return 1.05 / (light + 0.05) >= 4.5 ? '#fff' : '#16122a'
}

function SlotLabel({ slot, minute }) {
  const { start, stop, name, tag, color } = slot
  let from = start
  let to = stop
  // Place the caption on the longer side of the live marker.
  if (minute != null && minute >= start && minute < stop) {
    if (minute - start > stop - minute) to = minute - 8
    else from = minute + 8
  }
  const middle = (from + to) / 2
  const sin = Math.abs(Math.sin(angle(middle)))
  const cos = Math.abs(Math.cos(angle(middle)))
  const [x, y] = point(middle, 98)
  // Fit horizontal labels within both the thickness and length of the band.
  for (const size of [13.5, 11.8]) {
    const label = [name, tag].find(text => {
      if (!text) return false
      const width = Array.from(text).reduce((w, char) => w + (char.charCodeAt(0) < 128 ? 0.7 : 1), 0) * size
      return width * sin + size * cos < 44 && width * cos + size * sin + 3 < angle(to - from) * 90
        && width < 80
    })
    if (label) {
      return <text aria-hidden="true" style={{ fontSize: size }} x={x} y={y} fill={ink(color)}>{label}</text>
    }
  }
  return null
}

function ClockSlot({ slot, minute, onSelect, onPick, selectedId }) {
  const { start, stop, id, name, color } = slot
  const label = time(start) + '–' + time(stop) + ' ' + (name || '빈 시간')
  const trigger = id ? onSelect : onPick
  function activate(event) {
    if (id) onSelect(id)
    else onPick(event.detail ? Math.min(stop - 1, Math.max(start, pickedMinute(event))) : start)
  }
  return (
    <g className="dc-slot">
      <path className="dc-band" d={arc(start, stop, 98)} stroke={color ?? '#efedf9'}
        role={trigger ? 'button' : 'img'} aria-label={label + (!id && onPick ? ' 일정 추가' : '')}
        tabIndex={trigger ? 0 : undefined}
        onClick={trigger ? activate : undefined}
        onKeyDown={trigger ? event => {
          if (event.key !== 'Enter' && event.key !== ' ') return
          event.preventDefault()
          activate(event)
        } : undefined}>
        <title>{label}</title>
      </path>
      <path className="dc-highlight" aria-hidden="true" d={arc(start, stop, 69)}
        data-selected={id != null && id === selectedId} />
      {id && <SlotLabel slot={slot} minute={minute} />}
    </g>
  )
}

const ticks = Array.from({ length: 96 }, (_, i) => {
  const major = i % 12 === 0
  const hourly = i % 4 === 0
  const [x, y] = point(i * 15, 148)
  return (
    <g key={i}>
      <line transform={'rotate(' + i * 3.75 + ')'} y1="-126" y2={major ? -136 : hourly ? -133 : -129}
        stroke={major ? '#7465b7' : hourly ? '#938dae' : '#cdc9e5'} strokeWidth={major ? 2.5 : hourly ? 1.7 : 1} />
      {major && <text x={x} y={y} className="dc-hour">{pad(i / 4)}</text>}
    </g>
  )
})

function ClockCenter({ segments, minute, selectedId }) {
  const live = minute != null
  const current = live ? segments.find(row => row.start <= minute && minute < row.stop)
    : segments.find(row => row.id === selectedId)
  const next = live && segments.find(row => row.start > minute)
  const occupied = segments.reduce((sum, row) => sum + row.stop - row.start, 0)
  // Include the post-midnight part of the current event in time remaining.
  const overnight = live && current?.stop === DAY ? toMinutes(current.end) % DAY : 0
  const detail = current
    ? duration(current.stop + overnight - (live ? minute : current.start)) + (live ? ' 남음' : '')
    : next ? '다음 ' + time(next.start) : live ? '남은 일정 없음' : '빈 시간 ' + duration(DAY - occupied)
  return (
    <div className="dc-center">
      {live ? <time dateTime={time(minute)}>{time(minute)}</time>
        : <b>{current ? time(current.start) + ' – ' + time(current.stop) : duration(occupied)}</b>}
      <span title={current?.name}>{current?.name || (live ? '빈 시간' : '계획한 시간')}</span>
      <small>{detail}</small>
    </div>
  )
}

export function DayClock({ segments, minute, onSelect, onPick, selectedId, children }) {
  const slots = slotsFor(segments)
  return (
    <div className="day-clock" role="group" aria-label="24시간 원형 시간표">
      <svg viewBox="-160 -160 320 320" role="group" aria-label="자정부터 시계 방향으로 보는 일정">
        <g aria-hidden="true">{ticks}</g>
        {slots.map(slot => (
          <ClockSlot key={slot.start + ':' + (slot.id ?? '')} slot={slot} minute={minute}
            onSelect={onSelect} onPick={onPick} selectedId={selectedId} />
        ))}
        <g className="dc-overlay" aria-hidden="true">
          {slots.length > 1 && slots.map((slot, index) => {
            const previous = slots.at(index - 1)
            const shortest = Math.min(slot.stop - slot.start, previous.stop - previous.start)
            return <line key={slot.start} transform={'rotate(' + slot.start / 4 + ')'}
              y1="-73" y2="-123" stroke="#fff" strokeWidth={Math.min(2.6, shortest * 0.14)} />
          })}
          {minute != null && (
            <g className="dc-now" transform={'rotate(' + minute / 4 + ')'}>
              <line y1="-64" y2="-131" stroke="#fff" strokeWidth="5" />
              <line y1="-64" y2="-131" stroke="#e33762" strokeWidth="2.5" />
              <circle cy="-131" r="5.2" fill="#e33762" stroke="white" strokeWidth="2" />
            </g>
          )}
        </g>
      </svg>
      {children ?? <ClockCenter segments={segments} minute={minute} selectedId={selectedId} />}
    </div>
  )
}
