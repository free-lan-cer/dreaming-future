import { useRef, useState } from 'react'
import { prepareSchedule, routineTags, segmentsForDay, toMinutes, toWeekly } from '../lib/schedule.js'
import { dayNames, formatMinutes, freeSlot, timeRange } from './timetable.js'
import { Dialog } from './Dialog.jsx'
import { Icon } from './Icon.jsx'
import { DayClock } from './DayClock.jsx'
import { WeekGrid } from './WeekGrid.jsx'
import './RoutineEditor.css'

function makeDraft(rows, day, selection) {
  const existing = rows.find(row => row.id === selection?.id)
  if (existing) return {
    ...existing, name: existing.name === existing.tag ? '' : existing.name,
    days: [existing.day], editing: true,
  }
  const segments = segmentsForDay(rows, day)
  const gap = freeSlot(segments, selection?.start, selection?.stop) ?? freeSlot(segments) ?? freeSlot([])
  return { ...gap, day, days: [day], tag: '근무', custom: false, name: '', editing: false }
}

function Replacement({ conflicts, onReplace }) {
  return (
    <div className="replacement">
      <details>
        <summary>겹치는 일정 {conflicts.length}건 보기</summary>
        <ul>
          {conflicts.map(({ id, day, time, end, name }) => (
            <li key={id}>
              <span>{dayNames[day]} {time} – {end < time && end !== '00:00' && '다음 날 '}{end}</span>
              <b>{name}</b>
            </li>
          ))}
        </ul>
      </details>
      <p>일부만 겹쳐도 기존 일정 전체를 지우고 새 일정으로 바꿔요.</p>
      <button type="button" className="primary" onClick={onReplace}>{conflicts.length}건 모두 교체</button>
    </div>
  )
}

function DayChoices({ selected, onChange }) {
  const choices = { 평일: [0, 1, 2, 3, 4], 주말: [5, 6], 매일: [0, 1, 2, 3, 4, 5, 6] }
  return (
    <div className="day-choices">
      <div className="row"><b>적용 요일</b>
        <div>{Object.entries(choices).map(([label, days]) => (
          <button type="button" key={label} onClick={() => onChange(days)}>{label}</button>
        ))}</div>
      </div>
      <div className="day-toggle" role="group" aria-label="반복할 요일">
        {dayNames.map((name, index) => {
          const checked = selected.includes(index)
          return <button type="button" aria-pressed={checked} key={name} aria-label={name + '요일 적용'}
            onClick={() => onChange(checked ? selected.filter(day => day !== index) : [...selected, index])}>{name}</button>
        })}
      </div>
    </div>
  )
}

function SlotFields({ draft, onChange, onCancel, onDelete, onReplace, conflicts, error }) {
  const { time, end, tag, custom, name, editing, days } = draft
  const start = toMinutes(time)
  const stop = toMinutes(end)
  const duration = stop - start + (stop < start ? 1440 : 0)
  const label = editing ? dayNames[draft.day] + '요일 일정 수정' : '새 일정'
  return (
    <div className="slot-fields">
      <div className="row">
        <h3>{label}</h3>
        <span>{duration > 0 && (stop < start ? '다음 날 종료 · ' : '') + formatMinutes(duration)}</span>
      </div>
      <div className="slot-pair">
        <label>시작 시각<input type="time" required name="start" value={time}
          onChange={event => onChange({ time: event.target.value })} /></label>
        <label>종료 시각<input type="time" required name="end" value={end === '24:00' ? '00:00' : end}
          onChange={event => onChange({ end: event.target.value === '00:00' ? '24:00' : event.target.value })} /></label>
      </div>
      <div className="slot-pair category-line">
        <label>분류
          <select name="category" value={custom ? 'custom' : tag} onChange={event => {
            const choice = event.target.value
            onChange({ custom: choice === 'custom', tag: choice === 'custom' ? '' : choice })
          }}>
            {routineTags.map(text => <option key={text}>{text}</option>)}
            <option value="custom">직접 입력</option>
          </select>
        </label>
        {custom && <label>분류 이름<input name="customTag" required maxLength={20} value={tag}
          placeholder="예: 육아" onChange={event => onChange({ tag: event.target.value })} /></label>}
        <label className={custom ? 'full-name' : ''}>일정 이름 (선택)
          <input name="slotName" maxLength={40} value={name} placeholder={tag.trim() || '분류 이름으로 표시'}
            onChange={event => onChange({ name: event.target.value })} />
        </label>
      </div>
      <DayChoices selected={days} onChange={value => onChange({ days: value })} />
      {editing && days.length > 0 && !days.includes(draft.day) && (
        <p>{dayNames[draft.day]}요일 일정을 선택한 요일로 옮겨요.</p>
      )}
      {conflicts.length ? <Replacement conflicts={conflicts} onReplace={onReplace} />
        : <p>종료 시각이 시작보다 이르면 다음 날까지 이어져요. 종료 시각 00:00은 자정이에요.</p>}
      {error && <p className="planner-error" role="alert">{error}</p>}
      <div className="slot-actions">
        {editing && <button type="button" className="remove-slot" onClick={onDelete}>일정 삭제</button>}
        <button type="button" onClick={onCancel}>편집 취소</button>
        {!conflicts.length && <button type="submit" className="secondary">{editing ? '수정 적용' : '일정 추가'}</button>}
      </div>
    </div>
  )
}

function ScheduleSummary({ day, segments, onSelect, onAdd }) {
  const sum = segments.reduce((total, item) => total + item.stop - item.start, 0)
  return (
    <div className="schedule-summary">
      <div className="row">
        <h3>{dayNames[day]}요일 일정</h3>
        <span>계획 {formatMinutes(sum)} · 빈 시간 {formatMinutes(1440 - sum)}</span>
      </div>
      {segments.length ? (
        <div className="slot-list">
          {segments.map(item => (
            <button type="button" key={item.id} style={{ '--slot': item.color }} onClick={() => onSelect(item.id)}>
              <span>{timeRange(item.start, item.stop)}</span>
              <b>{item.name}{item.carry && ' · 전날부터'}</b>
              <Icon name="arrow" />
            </button>
          ))}
        </div>
      ) : (
        <p>비어 있는 요일이에요. 위 시간표나 원형 시계에서 원하는 시간을 눌러 일정을 만들어 보세요.</p>
      )}
      <button type="button" className="add-entry" onClick={onAdd}>＋ {dayNames[day]}요일 일정 만들기</button>
    </div>
  )
}

export function RoutineEditor({ routines, day: today, minute, selection, onClose, onSave }) {
  const [history, setHistory] = useState(() => [toWeekly(routines)])
  const rows = history.at(-1)
  const [draft, setDraft] = useState(() => selection ? makeDraft(rows, today, selection) : null)
  const [day, setDay] = useState(() => draft?.day ?? today)
  const [message, setMessage] = useState('')
  const [dirty, setDirty] = useState(false)
  const changed = history.length > 1
  const form = useRef(null)
  const prepared = prepareSchedule(rows, draft)
  const conflicts = prepared.conflicts ?? []
  const view = prepared.rows ?? rows
  const segments = segmentsForDay(view, day)

  function focusEditor() {
    requestAnimationFrame(() => form.current?.scrollIntoView({ block: 'nearest' }))
  }

  function choose(index, choice) {
    if (dirty) {
      setMessage('작성 중인 일정을 적용하거나 편집을 취소해 주세요.')
      focusEditor()
      return
    }
    const next = choice ? makeDraft(rows, index, choice) : null
    setDay(next?.day ?? index)
    setMessage('')
    setDraft(next)
    if (next) focusEditor()
  }

  function edit(id) {
    if (prepared.ids?.has(id)) { focusEditor(); return }
    choose(day, { id })
  }

  function finish(nextRows, note) {
    setHistory([...history, nextRows])
    setDraft(null)
    setMessage(note)
    setDirty(false)
  }

  function undo() {
    setHistory(history.slice(0, -1))
    setMessage('직전 변경을 되돌렸어요.')
  }

  function apply(save, replace = false) {
    if (prepared.error) { focusEditor(); return }
    if (conflicts.length && !replace) {
      const details = form.current.querySelector('.replacement details')
      details.open = true
      details.querySelector('summary').focus()
      details.parentElement.scrollIntoView({ block: 'nearest' })
      return
    }
    const next = prepared.rows.map(item => prepared.ids.has(item.id) && item.id !== draft?.id
      ? { ...item, id: crypto.randomUUID() } : item)
    if (save) { onSave(next); return }
    if (draft && !draft.days.includes(day)) setDay(draft.days[0])
    const note = replace ? '기존 ' + conflicts.length + '건을 교체했어요.' : '시간표에 반영했어요.'
    finish(next, note + ' 완료하려면 시간표 저장을 눌러 주세요.')
  }

  return (
    <Dialog title="주간 시간표 설계" onClose={onClose}>
      <div className="planner">
        <p className="grid-instructions">빈 시간대를 누르거나 드래그해 일정을 만들고, 색칠된 구간을 눌러 수정하세요.</p>
        {routines.some(item => item.day === undefined) && (
          <p>기존 매일 루틴은 시작 시각부터 최대 30분으로 표시했어요. 저장 전에 종료 시각을 조정할 수 있어요.</p>
        )}
        <WeekGrid routines={view} today={today} day={day} onDay={index => choose(index)}
          onPick={(index, start, stop) => choose(index, { start, stop })} onSelect={edit} ids={prepared.ids ?? new Set()} />
        <div className="planner-detail">
          <div className="preview-clock">
            <DayClock segments={segments} minute={day === today ? minute : null} onSelect={edit}
              selectedId={segments.find(segment => prepared.ids?.has(segment.id))?.id}
              onPick={start => choose(day, { start })} />
          </div>
          <form ref={form} onSubmit={event => { event.preventDefault(); apply(false) }}>
            {draft ? (
              <SlotFields draft={draft} error={prepared.error} conflicts={conflicts}
                onReplace={() => { if (form.current.reportValidity()) apply(false, true) }}
                onChange={patch => { setDraft({ ...draft, ...patch }); setDirty(true); setMessage('') }}
                onCancel={() => { setDraft(null); setDirty(false); setMessage('') }}
                onDelete={() => finish(rows.filter(row => row.id !== draft.id), '시간표에서 뺐어요. 저장 전에는 되돌릴 수 있어요.')} />
            ) : <ScheduleSummary day={day} segments={segments} onAdd={() => choose(day, {})} onSelect={edit} />}
            {message && <p role="status">{message}</p>}
          </form>
        </div>
        <div className="actions">
          {changed && !draft ? <button type="button" className="undo" onClick={undo}>되돌리기</button>
            : <span>{draft ? '저장 전 미리보기' : '매주 반복'}</span>}
          <button type="button" className="secondary" onClick={onClose}>전체 취소</button>
          <button type="button" className="primary" onClick={() => { if (form.current.reportValidity()) apply(true) }}>
            {conflicts.length ? '겹침 보기' : '시간표 저장'}
          </button>
        </div>
      </div>
    </Dialog>
  )
}
