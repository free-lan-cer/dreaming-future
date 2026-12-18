import { DayClock } from './DayClock.jsx'
import { Icon } from './Icon.jsx'
import { RoutineSymbol } from './RoutineSymbol.jsx'
import { routineAt } from '../lib/dashboard.js'
import { clockTime } from '../lib/schedule.js'
import { dayNames, formatMinutes, timeRange } from './timetable.js'
import './Routines.css'

function LiveSchedule({ current, next, elapsed, remaining, day, minute }) {
  const tomorrow = next && next.day !== day
  const untilNext = next && next.start + (tomorrow ? 1440 : 0) - minute
  return (
    <div className="live-schedule">
      <div className="now-card">
        <div className="now-label">지금{current && current.tag !== current.name && ' · ' + current.tag}</div>
        <strong aria-live="polite" aria-atomic="true">{current?.name ?? '자유 시간'}</strong>
        {current ? (
          <>
            <div className="time-ruler" aria-hidden="true"
              style={{ '--position': elapsed / (elapsed + remaining) * 100 + '%' }} />
            <div className="row time-range">
              <span>{current.carry && '어제 '}{current.time}</span>
              <span>{current.stop === 1440 && current.end !== '24:00' && current.end !== '00:00' && '내일 '}{current.end}</span>
            </div>
          </>
        ) : (
          <span className="free-time">{next && untilNext < 1440
            ? '다음 일정까지 ' + formatMinutes(untilNext)
            : '오늘 남은 시간은 비어 있어요.'}</span>
        )}
      </div>
      {next ? (
        <div className="coming-up">
          <div className="row"><span>다음 일정</span><b>{tomorrow && '내일 '}{clockTime(next.start)}</b></div>
          <strong style={{ '--next': next.color }}>{next.name}</strong>
        </div>
      ) : current && <div className="no-upcoming">오늘의 마지막 일정이에요.</div>}
    </div>
  )
}

function DayList({ entries, current, onEdit }) {
  return (
    <details className="day-list">
      <summary>오늘 일정 <b>{entries.length}개</b><Icon name="arrow" /></summary>
      <ul>
        {entries.map(({ id, start, stop, name, color, carry }) => (
          <li key={id}>
            <button type="button" aria-haspopup="dialog" aria-current={id === current?.id ? 'time' : undefined}
              style={{ '--slot': color }} onClick={() => onEdit({ id })}>
              <span>{timeRange(start, stop)}</span>
              <strong>{name}{carry && ' · 전날부터'}</strong>
              {id === current?.id && <b>지금</b>}
              <Icon name="arrow" />
            </button>
          </li>
        ))}
      </ul>
    </details>
  )
}

export function RoutinePanel({ routines, day, minute, onEdit }) {
  const live = routineAt(routines, day, minute)
  const { entries, current, remaining, next } = live
  const detail = current ? formatMinutes(remaining) + ' 남음'
    : next?.day === day ? '다음 ' + next.time : '자유 시간'
  return (
    <section className="panel routines" aria-labelledby="routines">
      <div className="row routine-heading">
        <h3 id="routines">오늘의 루틴 <span>{dayNames[day]}요일</span></h3>
        <button className="panel-action" aria-haspopup="dialog" onClick={() => onEdit()}>
          <Icon name="calendar" /> 주간 시간표 편집
        </button>
      </div>
      <div className="day-plan" style={{ '--slot': current?.color ?? '#8070ce' }}>
        <div className="clock-wrap">
          <DayClock segments={entries} minute={minute} selectedId={current?.id}
            onSelect={id => onEdit({ id })} onPick={start => onEdit({ start })}>
            <div className="dc-center">
              <RoutineSymbol tag={current?.tag} />
              <time dateTime={clockTime(minute)}>{clockTime(minute)}</time>
              <small>{detail}</small>
            </div>
          </DayClock>
        </div>
        {entries.length === 0 ? (
          <div className="empty-plan">
            <strong>오늘은 비어 있어요</strong>
            <p>{next ? '내일 첫 일정 · ' + next.time + ' ' + next.name
              : '시계의 빈 구간을 누르거나 주간 시간표에서 일정을 정해 보세요.'}</p>
            <button className="add-entry" aria-haspopup="dialog" onClick={() => onEdit({ start: minute })}>
              ＋ 오늘 일정 만들기
            </button>
          </div>
        ) : <LiveSchedule {...live} day={day} minute={minute} />}
      </div>
      {entries.length > 0 && <DayList entries={entries} current={current} onEdit={onEdit} />}
    </section>
  )
}
