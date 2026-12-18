import { useState } from 'react'
import { addDays, formatDate } from '../lib/calendar.js'
import { eventKinds, eventsForDay, eventTimeLabel, monthGrid, shiftMonth } from '../lib/events.js'
import { categories } from '../lib/goals.js'
import { Icon } from './Icon.jsx'
import './CalendarBoard.css'

const weekdays = ['월', '화', '수', '목', '금', '토', '일']
const monthTitle = month => {
  const [year, value] = month.split('-').map(Number)
  return year + '년 ' + value + '월'
}

function DayCell({ date, month, today, selected, events, goals, onSelect }) {
  const dayEvents = eventsForDay(events, date)
  const dayGoals = goals.filter(goal => goal.target === date)
  const previews = [
    ...dayGoals.map(goal => ({ id: 'goal-' + goal.id, title: goal.name, goal: true, color: '#7162ca' })),
    ...dayEvents.map(event => ({ id: event.id, title: event.title, color: eventKinds[event.kind].color })),
  ]
  const move = amount => {
    const next = addDays(date, amount)
    onSelect(next, true)
  }
  return (
    <div className={'calendar-day' + (date.slice(0, 7) !== month ? ' outside' : '')
      + (selected ? ' selected' : '')}>
      <button type="button" className="date-hit" data-calendar-date={date}
        aria-label={formatDate(date, true) + (previews.length ? ', 일정 ' + previews.length + '개' : '')}
        aria-pressed={selected} aria-current={date === today ? 'date' : undefined}
        onClick={() => onSelect(date)}
        onKeyDown={event => {
          const moves = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }
          if (moves[event.key] === undefined) return
          event.preventDefault()
          move(moves[event.key])
        }}>
        <span className="date-number">{Number(date.slice(-2))}</span>
        <span className="cell-items" aria-hidden="true">
          {previews.slice(0, 2).map(item => (
            <span key={item.id} className={item.goal ? 'cell-item goal' : 'cell-item'}
              style={{ '--event-color': item.color }}>
              {item.goal && '✦ '}{item.title}
            </span>
          ))}
          {previews.length > 2 && <span className="more-items">+{previews.length - 2}</span>}
        </span>
      </button>
    </div>
  )
}

function DayAgenda({ date, events, goals, onAdd, onEdit, onGoal }) {
  const dayEvents = eventsForDay(events, date)
  const dayGoals = goals.filter(goal => goal.target === date)
  return (
    <aside className="day-agenda-card" aria-labelledby="selected-date">
      <div className="agenda-heading">
        <div>
          <span>선택한 날짜</span>
          <h3 id="selected-date">{formatDate(date, true)}</h3>
        </div>
        <button type="button" className="calendar-add compact" onClick={() => onAdd(date)}>
          <Icon name="plus" /> 일정
        </button>
      </div>
      <div className="agenda-list">
        {dayGoals.map(goal => (
          <button type="button" className="agenda-goal" key={goal.id} onClick={() => onGoal(goal)}>
            <span className="agenda-symbol">✦</span>
            <span><small>목표일 · {categories[goal.category].label}</small><strong>{goal.name}</strong></span>
            <Icon name="arrow" />
          </button>
        ))}
        {dayEvents.map(event => (
          <button type="button" className="agenda-event" key={event.id}
            style={{ '--event-color': eventKinds[event.kind].color }} onClick={() => onEdit(event)}>
            <span className="event-time">{eventTimeLabel(event, date)}</span>
            <span>
              <strong>{event.title}</strong>
              <small>{eventKinds[event.kind].label}{event.location && ' · ' + event.location}</small>
            </span>
            <Icon name="arrow" />
          </button>
        ))}
        {!dayEvents.length && !dayGoals.length && (
          <div className="agenda-empty">
            <span aria-hidden="true">☀</span>
            <strong>여유 있는 하루예요</strong>
            <p>약속이나 할 일을 이 날짜에 추가해 보세요.</p>
            <button type="button" onClick={() => onAdd(date)}>＋ 일정 만들기</button>
          </div>
        )}
      </div>
    </aside>
  )
}

export function CalendarBoard({ today, events, goals, onAdd, onEdit, onGoal }) {
  const [month, setMonth] = useState(today.slice(0, 7))
  const [selected, setSelected] = useState(today)
  const dates = monthGrid(month)

  function select(date, focus = false) {
    setSelected(date)
    if (date.slice(0, 7) !== month) setMonth(date.slice(0, 7))
    if (focus) requestAnimationFrame(() =>
      document.querySelector('[data-calendar-date="' + date + '"]')?.focus())
  }

  function changeMonth(amount) {
    const next = shiftMonth(month, amount)
    setMonth(next)
    setSelected(next + '-01')
  }

  return (
    <section className="calendar-panel" aria-labelledby="calendar-title">
      <div className="calendar-toolbar">
        <div>
          <span className="calendar-eyebrow">MY CALENDAR</span>
          <h2 id="calendar-title">나의 일정</h2>
        </div>
        <div className="calendar-nav">
          <button type="button" className="today-button" onClick={() => select(today)}>오늘</button>
          <button type="button" className="month-arrow previous" aria-label="이전 달" onClick={() => changeMonth(-1)}>
            <Icon name="arrow" />
          </button>
          <strong aria-live="polite">{monthTitle(month)}</strong>
          <button type="button" className="month-arrow" aria-label="다음 달" onClick={() => changeMonth(1)}>
            <Icon name="arrow" />
          </button>
          <button type="button" className="calendar-add" onClick={() => onAdd(selected)}>
            <Icon name="plus" /> 일정 추가
          </button>
        </div>
      </div>
      <div className="calendar-layout">
        <div className="month-calendar" role="grid" aria-label={monthTitle(month) + ' 일정'}>
          <div className="weekday-row" role="row">
            {weekdays.map(day => <span key={day} role="columnheader">{day}</span>)}
          </div>
          <div className="calendar-grid">
            {dates.map(date => (
              <DayCell key={date} date={date} month={month} today={today}
                selected={selected === date} events={events} goals={goals} onSelect={select} />
            ))}
          </div>
        </div>
        <DayAgenda date={selected} events={events} goals={goals}
          onAdd={onAdd} onEdit={onEdit} onGoal={onGoal} />
      </div>
    </section>
  )
}
