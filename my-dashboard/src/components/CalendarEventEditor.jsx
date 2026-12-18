import { useState } from 'react'
import { addDays } from '../lib/calendar.js'
import { eventError, eventKinds } from '../lib/events.js'
import { Dialog } from './Dialog.jsx'
import './CalendarEventEditor.css'

const clock = minutes => String(Math.floor(minutes / 60)).padStart(2, '0')
  + ':' + String(minutes % 60).padStart(2, '0')

function newEvent(date, today, minute) {
  let startDate = date
  let endDate = date
  let start = date === today ? Math.ceil((minute + 1) / 30) * 30 : 9 * 60
  if (start >= 1440) {
    startDate = addDays(date, 1)
    endDate = startDate
    start = 9 * 60
  }
  const finish = start + 60
  if (finish >= 1440) endDate = addDays(startDate, 1)
  return {
    id: crypto.randomUUID(), title: '', startDate, endDate, allDay: false,
    startTime: clock(start), endTime: clock(finish % 1440),
    kind: 'appointment', location: '', note: '',
  }
}

export function CalendarEventEditor({ event, date, today, minute, onClose, onSave, onDelete }) {
  const [draft, setDraft] = useState(() => event ?? newEvent(date, today, minute))
  const [submitted, setSubmitted] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const error = eventError(draft)
  const update = patch => setDraft({ ...draft, ...patch })

  function submit(submitEvent) {
    submitEvent.preventDefault()
    setSubmitted(true)
    if (error) return
    onSave({
      ...draft,
      title: draft.title.trim(),
      location: draft.location.trim(),
      note: draft.note.trim(),
    })
  }

  if (deleting) {
    return (
      <Dialog key="calendar-delete" title="일정을 삭제할까요?" onClose={() => setDeleting(false)}>
        <p>‘{draft.title}’ 일정을 캘린더에서 삭제합니다.</p>
        <div className="actions">
          <button type="button" className="secondary" onClick={() => setDeleting(false)}>취소</button>
          <button type="button" className="danger" onClick={() => onDelete(draft.id)}>삭제하기</button>
        </div>
      </Dialog>
    )
  }

  return (
    <Dialog key="calendar-edit" title={event ? '일정 수정하기' : '새 일정 만들기'} onClose={onClose}>
      <form className="calendar-event-form" onSubmit={submit}>
        <label>일정 제목
          <input name="eventTitle" required maxLength={60} value={draft.title}
            placeholder="무엇을 할 예정인가요?" onChange={e => update({ title: e.target.value })} />
        </label>
        <div className="event-form-row dates">
          <label>시작일
            <input name="startDate" type="date" required value={draft.startDate}
              onChange={e => update({
                startDate: e.target.value,
                endDate: e.target.value > draft.endDate ? e.target.value : draft.endDate,
              })} />
          </label>
          <label>종료일
            <input name="endDate" type="date" required min={draft.startDate} value={draft.endDate}
              onChange={e => update({ endDate: e.target.value })} />
          </label>
        </div>
        <label className="all-day">
          <input name="allDay" type="checkbox" checked={draft.allDay}
            onChange={e => update({ allDay: e.target.checked })} />
          하루 종일
        </label>
        {!draft.allDay && (
          <div className="event-form-row times">
            <label>시작 시간
              <input name="startTime" type="time" required value={draft.startTime}
                onChange={e => update({ startTime: e.target.value })} />
            </label>
            <label>종료 시간
              <input name="endTime" type="time" required value={draft.endTime}
                onChange={e => update({ endTime: e.target.value })} />
            </label>
          </div>
        )}
        <label>분류
          <select name="eventKind" value={draft.kind} onChange={e => update({ kind: e.target.value })}>
            {Object.entries(eventKinds).map(([key, item]) => (
              <option key={key} value={key}>{item.label}</option>
            ))}
          </select>
        </label>
        <label>장소 <span className="optional">선택</span>
          <input name="eventLocation" maxLength={100} value={draft.location}
            placeholder="장소 또는 화상 회의 링크" onChange={e => update({ location: e.target.value })} />
        </label>
        <label>메모 <span className="optional">선택</span>
          <textarea name="eventNote" maxLength={500} rows="3" value={draft.note}
            placeholder="준비물이나 기억할 내용을 적어 두세요." onChange={e => update({ note: e.target.value })} />
        </label>
        {submitted && error && <p className="form-error" role="alert">{error}</p>}
        <div className="actions">
          {event && <button type="button" className="delete" onClick={() => setDeleting(true)}>삭제</button>}
          <button type="button" className="secondary" onClick={onClose}>취소</button>
          <button type="submit" className="primary">{event ? '수정 저장' : '일정 저장'}</button>
        </div>
      </form>
    </Dialog>
  )
}
