import { useState } from 'react'
import { segmentsForDay } from '../lib/schedule.js'
import { dayNames, timeRange } from './timetable.js'

const position = minutes => minutes / 1440 * 100 + '%'
const placement = (start, stop) => ({ left: position(start), width: position(stop - start) })

function minuteAt(event) {
  const { left, width } = event.currentTarget.getBoundingClientRect()
  return Math.min(1439, Math.max(0, Math.floor((event.clientX - left) / width * 1440)))
}

function selectRange(start, end) {
  const left = Math.floor(Math.min(start, end) / 15) * 15
  const right = Math.ceil(Math.max(start, end) / 15) * 15
  return { start: left, stop: Math.min(1440, Math.max(left + 15, right)) }
}

function TimeTrack({ day, segments, onPick, onSelect, ids }) {
  const [drag, setDrag] = useState(null)
  const range = drag && selectRange(drag.anchor, drag.cursor)

  function start(event) {
    if (event.button !== 0 || !event.isPrimary) return
    const anchor = minuteAt(event)
    event.currentTarget.setPointerCapture(event.pointerId)
    setDrag({ anchor, cursor: anchor, x: event.clientX })
  }

  function finish(event) {
    if (!drag) return
    const cursor = minuteAt(event)
    const interval = selectRange(drag.anchor, cursor)
    setDrag(null)
    if (Math.abs(event.clientX - drag.x) < 4) onPick(day, drag.anchor)
    else onPick(day, interval.start, interval.stop)
  }

  return (
    <div className="time-track">
      <button type="button" className="grid-surface" aria-label={dayNames[day] + '요일 빈 시간에 일정 만들기'}
        onPointerDown={start} onPointerCancel={() => setDrag(null)}
        onPointerMove={event => {
          if (drag && event.currentTarget.hasPointerCapture(event.pointerId)) setDrag({ ...drag, cursor: minuteAt(event) })
        }}
        onPointerUp={finish} onClick={event => { if (!event.detail) onPick(day) }} />
      {segments.map(({ start, stop, id, color, name, carry }) => {
        const label = dayNames[day] + '요일 ' + timeRange(start, stop) + ' ' + name + (carry ? ' (전날부터)' : '')
        return (
          <button type="button" key={id} style={{ ...placement(start, stop), '--slot': color }}
            className={'grid-slot' + (ids.has(id) ? ' pending' : '')} onClick={() => onSelect(id)}
            aria-label={label + ' 수정'} title={label}>
            <span>{name}</span>
          </button>
        )
      })}
      {range && <span className="grid-drag" style={placement(range.start, range.stop)}>{timeRange(range.start, range.stop)}</span>}
    </div>
  )
}

export function WeekGrid({ routines, today, day, onDay, onSelect, onPick, ids }) {
  return (
    <section className="week-grid" aria-label="요일별 24시간 시간표">
      <div className="week-scale" aria-hidden="true">
        {[0, 3, 6, 9, 12, 15, 18, 21, 24].map(hour => (
          <span key={hour} style={{ left: position(hour * 60) }}>{String(hour).padStart(2, '0')}</span>
        ))}
      </div>
      {dayNames.map((name, index) => (
        <div key={name} className={'week-row' + (index === day ? ' selected' : '')}>
          <button type="button" className="week-day" aria-label={name + '요일'} aria-pressed={day === index}
            aria-current={index === today ? 'date' : undefined} onClick={() => onDay(index)}>{name}</button>
          <TimeTrack day={index} segments={segmentsForDay(routines, index)} ids={ids}
            onPick={onPick} onSelect={onSelect} />
        </div>
      ))}
    </section>
  )
}
