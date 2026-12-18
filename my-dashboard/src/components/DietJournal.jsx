import { useRef, useState } from 'react'
import { dDay, formatDate } from '../lib/calendar.js'
import { parseRecord, recordError, removeRecord, saveRecord } from '../lib/diet.js'
import { goalProgress } from '../lib/goalProgress.js'
import { Dialog } from './Dialog.jsx'
import { DietOverview } from './DietOverview.jsx'
import { WeightChart } from './WeightChart.jsx'
import './DietJournal.css'

const extras = [
  { key: 'bodyFat', label: '체지방률', unit: '%', min: 0, max: 100 },
  { key: 'waist', label: '허리둘레', unit: 'cm', min: 0.1 },
  { key: 'exercise', label: '운동 시간', unit: '분', min: 0, max: 1440, step: 1 },
]

function Measurement({ field, draft, update }) {
  const { key, label, unit, min, max, step = 0.1 } = field
  const required = key === 'weight'
  return (
    <label>
      <span>{label}{required && <span aria-hidden="true"> *</span>}</span>
      <span className="numeric-field">
        <input type="number" name={key} aria-label={label} inputMode={step === 1 ? 'numeric' : 'decimal'}
          min={min} max={max} step={step} required={required} placeholder={required ? '체중 입력' : '선택'}
          value={draft[key] ?? ''} onChange={event => update(key, event.target.value)} />
        <span>{unit}</span>
      </span>
    </label>
  )
}

function RecordList({ records, onSelect, onRemove, listRef }) {
  const [limit, setLimit] = useState(6)
  const [confirm, setConfirm] = useState(null)
  return (
    <section className="diet-log" aria-label="측정 이력" ref={listRef} tabIndex={-1}>
      <div className="row">
        <h3>나의 경과 기록 <span>{records.length}일</span></h3>
        <span className="muted">최근 측정일 순</span>
      </div>
      {!records.length && <p>아직 날짜별 기록이 없어요. 측정일과 체중을 입력해 첫 기록을 남겨 보세요.</p>}
      <ul>
        {records.slice(-limit).reverse().map((record, index) => {
          const { date, weight, note } = record
          const previous = records[records.length - index - 2]
          const delta = previous ? Math.round((weight - previous.weight) * 10) / 10 : null
          return (
            <li key={date}>
              <div className="log-data">
                <div className="log-main">
                  <time dateTime={date}>{date.replaceAll('-', '.')}</time>
                  <strong>{weight}kg</strong>
                  {previous && <span>직전 대비 {delta > 0 && '+'}{delta}kg</span>}
                </div>
                <div className="log-extras">
                  {extras.map(({ key, label, unit }) => record[key] != null && (
                    <span key={key}>{label} <b>{record[key]}{unit}</b></span>
                  ))}
                </div>
                {note && <p>{note}</p>}
              </div>
              {confirm === date ? (
                <div className="log-controls">
                  <span>이 기록을 삭제할까요?</span>
                  <button onClick={() => setConfirm(null)}>취소</button>
                  <button className="remove" onClick={() => { onRemove(date); setConfirm(null) }}>삭제 확정</button>
                </div>
              ) : (
                <div className="log-controls">
                  <button aria-label={date + ' 기록 수정'} onClick={() => { setConfirm(null); onSelect(date) }}>수정</button>
                  <button aria-label={date + ' 기록 삭제'} className="remove" onClick={() => setConfirm(date)}>삭제</button>
                </div>
              )}
            </li>
          )
        })}
      </ul>
      {limit < records.length && (
        <button className="add-entry" onClick={() => setLimit(limit + 12)}>이전 기록 더 보기</button>
      )}
    </section>
  )
}

export function DietJournal({ goal, today, onSave, onClose }) {
  const { details } = goal
  const { records = [] } = details
  const [date, setDate] = useState(today)
  const [drafts, setDrafts] = useState({})
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')
  const editor = useRef(null)
  const chart = useRef(null)
  const history = useRef(null)
  const existing = records.find(row => row.date === date)
  const draft = drafts[date] ?? existing ?? {}
  const result = goalProgress(goal, today)

  function jumpTo(section) {
    section.current.focus({ preventScroll: true })
    section.current.scrollIntoView({ block: 'start' })
  }

  function update(key, value) {
    setDrafts({ ...drafts, [date]: { ...draft, [key]: value } })
    setFeedback('')
    setError('')
  }

  function selectDate(next, focus) {
    setDate(next)
    setFeedback('')
    setError('')
    if (focus) {
      editor.current.elements.weight.focus({ preventScroll: true })
      editor.current.scrollIntoView({ block: 'start' })
    }
  }

  function persist(next, changedDate, message) {
    const failure = next === details ? '기록을 다시 확인해 주세요.' : onSave(next)
    if (failure) {
      setError(failure)
      setFeedback('')
      editor.current.scrollIntoView({ block: 'nearest' })
      return
    }
    const remaining = { ...drafts }
    delete remaining[changedDate]
    setDrafts(remaining)
    setError('')
    setFeedback(formatDate(changedDate) + ' 기록을 ' + message)
  }

  function submit(event) {
    event.preventDefault()
    const record = parseRecord({ ...draft, date })
    const invalid = recordError(record, today)
    if (invalid) return setError(invalid)
    persist(saveRecord(details, record, today, existing?.date), date, existing ? '수정했어요.' : '저장했어요.')
  }

  return (
    <Dialog title="다이어트 경과 기록" onClose={onClose}>
      <div className="diet-journal">
        <div className="journal-intro row">
          <strong>{goal.name}</strong>
          <span>{formatDate(goal.target)} · {dDay(goal.target, today)}</span>
        </div>
        <div className="journal-jump">
          <button onClick={() => jumpTo(chart)}>체중 추이 보기</button>
          <button onClick={() => jumpTo(history)}>기록 목록 보기 · {records.length}일</button>
        </div>
        <div className="journal-grid">
          <form ref={editor} onSubmit={submit}>
            <div className="row">
              <h3>{existing ? '기록 수정' : '새 기록'}</h3>
              <button type="button" className="today-link" onClick={() => selectDate(today)}>오늘로 이동</button>
            </div>
            <div className="journal-fields">
              <label>
                <span>측정일 <span aria-hidden="true">*</span></span>
                <input type="date" name="measureDate" value={date} min="0001-01-01" max={today}
                  required onChange={event => selectDate(event.target.value)} />
              </label>
              <Measurement field={{ key: 'weight', label: '체중', unit: 'kg', min: 0.1 }} draft={draft} update={update} />
            </div>
            <p className="journal-help">날짜를 고르면 그날의 기록을 불러와요. 하루에 한 건씩 저장할 수 있어요.</p>
            <div className="journal-fields journal-extra">
              {extras.map(field => <Measurement key={field.key} field={field} draft={draft} update={update} />)}
            </div>
            <label>
              <span className="row">메모 <small>{draft.note?.length ?? 0} / 500</small></span>
              <textarea name="note" maxLength={500} rows={3} value={draft.note ?? ''}
                onChange={event => update('note', event.target.value)} placeholder="식사나 운동, 오늘의 컨디션을 자유롭게 남겨 보세요." />
            </label>
            <button type="submit" className="primary">{existing ? '기록 수정 저장' : '기록 저장'}</button>
            {error && <p role="alert">{error}</p>}
            <p role="status">{feedback || '기록은 현재 브라우저에만 저장돼요.'}</p>
            {Object.keys(drafts).some(key => key !== date) && (
              <p className="pending-records">저장하지 않은 날짜가 있어요. 창을 닫기 전에 해당 날짜를 선택해 저장해 주세요.
                {Object.keys(drafts).filter(key => key && key !== date).map(key => (
                  <button type="button" key={key} onClick={() => selectDate(key)}>{key}</button>
                ))}
              </p>
            )}
          </form>
          <div className="journal-visual" ref={chart} tabIndex={-1}>
            <DietOverview details={details} result={result} />
            <WeightChart records={records} goal={details.goal} />
          </div>
        </div>
        <RecordList records={records} listRef={history} onSelect={value => selectDate(value, true)}
          onRemove={value => persist(removeRecord(details, value), value, '삭제했어요.')} />
      </div>
    </Dialog>
  )
}
