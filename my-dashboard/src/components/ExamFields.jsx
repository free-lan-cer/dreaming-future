import { useRef } from 'react'
import { newSubject, studyPercent, studyUnits } from '../lib/exam.js'
import './ExamFields.css'

export function ExamFields({ subjects, onChange }) {
  const focusId = useRef(null)

  function update(id, key, value) {
    onChange(subjects.map(row => row.id === id ? { ...row, [key]: value } : row))
  }

  function add() {
    const subject = newSubject()
    focusId.current = subject.id
    onChange([...subjects, subject])
  }

  function remove(index) {
    const remaining = subjects.filter((_, i) => i !== index)
    focusId.current = (remaining[index] ?? remaining.at(-1)).id
    onChange(remaining)
  }

  return (
    <section className="goal-group exam-fields" aria-labelledby="study-heading">
      <h3 id="study-heading">과목별 학습 진도</h3>
      {subjects.map(({ id, name, unit, total, done }, index) => {
        const rowLabel = index + 1 + '번째 과목'
        const prefix = 'subjects.' + index + '.'
        const overLimit = total > 0 && Number(done) > Number(total)
        const percent = total > 0 && !overLimit ? studyPercent(done / total) : 0
        return (
          <div className="study-item" key={id} role="group" aria-label={rowLabel}>
            <div className="row">
              <strong>과목 {index + 1}</strong>
              {subjects.length > 1 && (
                <button type="button" aria-label={rowLabel + ' 삭제'} onClick={() => remove(index)}>
                  삭제
                </button>
              )}
            </div>
            <div className="study-inputs">
              <label>
                <span>과목 또는 강의명<span className="required" aria-hidden="true"> *</span></span>
                <input name={prefix + 'name'} value={name} required maxLength={50}
                  pattern=".*\S.*" title="공백 외의 문자를 입력해 주세요."
                  ref={node => {
                    if (node && focusId.current === id) {
                      focusId.current = null
                      node.focus()
                    }
                  }}
                  onChange={e => update(id, 'name', e.target.value)} />
              </label>
              <label>학습 단위
                <select name={prefix + 'unit'} value={unit} onChange={e => update(id, 'unit', e.target.value)}>
                  {studyUnits.map(value => <option key={value}>{value}</option>)}
                </select>
              </label>
              <label>
                <span>전체 학습량<span className="required" aria-hidden="true"> *</span></span>
                <input name={prefix + 'total'} type="number" inputMode="numeric" min="1" required
                  value={total} onChange={e => update(id, 'total', e.target.value)} />
              </label>
              <label>완료 학습량
                <input name={prefix + 'done'} type="number" inputMode="numeric" min="0" placeholder="0"
                  max={total || undefined} value={done} aria-invalid={overLimit}
                  onChange={e => update(id, 'done', e.target.value)} />
              </label>
            </div>
            {overLimit ? (
              <p className="form-error" role="alert">완료 학습량은 전체 학습량을 넘을 수 없어요.</p>
            ) : (
              <div className="study-meter">
                <progress value={percent} max="100" aria-label={(name.trim() || rowLabel) + ' 진도'} />
                <span>{percent}%</span>
              </div>
            )}
          </div>
        )
      })}
      <button type="button" className="add-entry" onClick={add}><span aria-hidden="true">＋ </span>과목 추가</button>
    </section>
  )
}
