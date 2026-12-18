import { useState } from 'react'
import { addDays, dDay, isDateKey } from '../lib/calendar.js'
import { categories, detailError, dietDraft, isFutureTarget, parseDetails, retirementDefaults } from '../lib/goals.js'
import { newSubject } from '../lib/exam.js'
import { goalProgress } from '../lib/goalProgress.js'
import { retirementPlan } from '../lib/retirement.js'
import { projectSavings } from '../lib/savings.js'
import { Dialog } from './Dialog.jsx'
import { DietOverview } from './DietOverview.jsx'
import { ExamFields } from './ExamFields.jsx'
import { RetirementPreview } from './RetirementPreview.jsx'
import { SavingsBreakdown } from './SavingsBreakdown.jsx'
import './GoalEditor.css'

function CategoryPicker({ category, onChange }) {
  return (
    <label className="category-select">카테고리
      <select name="category" value={category} onChange={event => onChange(event.target.value)}>
        {Object.entries(categories).map(([key, item]) => (
          <option key={key} value={key}>{item.label}</option>
        ))}
      </select>
    </label>
  )
}

function GeneralFields({ fields, onChange }) {
  const update = (id, key, value) => onChange(fields.map(field =>
    field.id === id ? { ...field, [key]: value } : field))
  return (
    <section className="goal-group general-fields" aria-labelledby="general-details">
      <div className="row">
        <h3 id="general-details">추가로 기록할 내용</h3>
        <span>선택</span>
      </div>
      <p>목표에 맞는 항목과 내용을 직접 추가해 보세요.</p>
      {fields.map((field, index) => (
        <div className="custom-field" key={field.id}>
          <label>
            <span>항목 이름</span>
            <input name={'customFields.' + index + '.label'} value={field.label} maxLength={30}
              placeholder="예: 예상 비용" onChange={event => update(field.id, 'label', event.target.value)} />
          </label>
          <label>
            <span>내용</span>
            <input name={'customFields.' + index + '.value'} value={field.value} maxLength={500}
              placeholder="예: 300만원" onChange={event => update(field.id, 'value', event.target.value)} />
          </label>
          <button type="button" className="remove-custom-field"
            aria-label={(field.label.trim() || '추가 항목 ' + (index + 1)) + ' 삭제'}
            onClick={() => onChange(fields.filter(item => item.id !== field.id))}>삭제</button>
        </div>
      ))}
      {fields.length < 10 ? (
        <button type="button" className="add-entry"
          onClick={() => onChange([...fields, { id: crypto.randomUUID(), label: '', value: '' }])}>
          ＋ 항목 추가
        </button>
      ) : <p>직접 입력 항목은 10개까지 추가할 수 있어요.</p>}
    </section>
  )
}

function DetailInput({ field, value, onChange, disabled }) {
  const { label, key, type, options, unit, required } = field
  const props = { name: key, 'aria-label': label, value: value ?? '', onChange: e => onChange(key, e.target.value) }
  return (
    <label className={'field-' + key}>
      <span>{label}{required && <span aria-hidden="true" className="required"> *</span>}</span>
      {options ? (
        <select {...props}>
          {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      ) : type === 'date' ? (
        <input {...props} type="date" min="0001-01-01" max="9999-12-31" />
      ) : (
        <span className="numeric-field">
          <input {...props} disabled={disabled} required={required} type="number" inputMode={field.step ? 'decimal' : 'numeric'}
            min={field.min ?? 0} max={field.max} step={field.step ?? 1}
            placeholder={field.linked ? '물가 연동' : required ? '' : '0'} />
          {unit && <span>{unit}</span>}
        </span>
      )}
    </label>
  )
}

function PensionHint({ basis }) {
  return (
    <p className="form-hint">
      {basis === 'current' ? '현재가치로 조회한 금액은 수령 시작일까지 물가를 반영해요.'
        : '수령 시작 시점의 금액에는 수령 전 물가를 다시 더하지 않아요.'}
      {' '}수령일을 비우면 은퇴일부터 받아요. 수령 후에는 입력한 물가상승률을 적용해요.{' '}
      <a target="_blank" rel="noreferrer" href="https://www.nps.or.kr/comm/quick/getOHAH0011M0.do">
        국민연금 예상액 확인 ↗
      </a>
    </p>
  )
}

function Results({ result }) {
  return (
    <section className="goal-results" aria-live="polite">
      <div className="row"><h3>{result.label}</h3><strong>{result.percent}%</strong></div>
      <progress aria-label={result.label} value={result.percent} max="100" />
      <dl>
        {result.metrics.map(([key, value]) => (
          <div key={key}><dt>{key}</dt><dd>{value}</dd></div>
        ))}
      </dl>
      {result.note && <p>{result.note}</p>}
    </section>
  )
}

function initialDrafts(goal) {
  const drafts = { exam: { subjects: [newSubject()] }, retirement: retirementDefaults }
  if (goal) drafts[goal.category] = goal.details
  return drafts
}

export function GoalEditor({ goal, today, initialCategory = 'general', onClose, onSave, onDelete, onJournal }) {
  const [category, setCategory] = useState(goal?.category ?? initialCategory)
  const [firstDate, setFirstDate] = useState(today)
  const [target, setTarget] = useState(goal?.target ?? '')
  const [name, setName] = useState(goal?.name ?? '')
  const [drafts, setDrafts] = useState(() => initialDrafts(goal))
  const [deleting, setDeleting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [lastProjection, setLastProjection] = useState(null)
  const fields = drafts[category] ?? {}
  const diet = category === 'diet'
  const previous = goal?.category === 'diet' ? goal.details : null
  const details = diet ? dietDraft(fields, previous, previous ? today : firstDate) : parseDetails(category, fields)
  const unchangedDiet = diet && previous && name === goal.name && target === goal.target
    && previous.current === details.current && previous.goal === details.goal
  const dietRecords = previous?.records ?? []
  const latestDietRecord = dietRecords.at(-1)
  const validDate = isFutureTarget(target, today)
  const invalid = diet && !previous && (!isDateKey(firstDate) || firstDate > today)
    ? '첫 측정일은 오늘까지 선택할 수 있어요.' : detailError(category, details)
  const result = (validDate || (diet && isDateKey(target))) && !invalid && goalProgress({ category, details, target }, today)
  const retirement = category === 'retirement'
  const savings = retirement && validDate ? result?.plan?.savings ?? projectSavings(details, target, today) : null
  const linkedPlan = result && retirement && !details.matchReturn && details.postReturn === 0 && details.annualReturn > 0
    ? retirementPlan({ ...details, matchReturn: true }, target, today) : null
  const error = invalid || (retirement && validDate && !result
    ? '계산 범위를 초과했어요. 기간과 금액, 연간 비율을 확인해 주세요.' : '')
  const message = !validDate ? '내일부터 목표 날짜로 선택할 수 있어요.'
    : details.years === null || details.spending === null ? '월 생활비와 계획 기간을 입력하면 준비율과 월수지를 계산해요.' : error

  function update(key, value) {
    setDrafts({ ...drafts, [category]: { ...fields, [key]: value } })
  }

  function linkReturns(checked) {
    setDrafts({ ...drafts, retirement: {
      ...fields, matchReturn: checked, postReturn: fields.postReturn ?? details.postReturn,
    } })
  }

  function submit(event) {
    event.preventDefault()
    setSubmitted(true)
    if (error || !validDate || !name.trim()) return
    onSave({ id: goal?.id ?? crypto.randomUUID(), name: name.trim(), target, category, details })
  }

  if (deleting) {
    return (
      <Dialog key="confirm" title="꿈을 삭제할까요?" onClose={() => setDeleting(false)}>
        <p>‘{goal.name}’의 목표와 진행 기록을 삭제합니다. 삭제한 내용은 복구할 수 없어요.</p>
        <div className="actions">
          <button className="secondary" onClick={() => setDeleting(false)}>취소</button>
          <button className="danger" onClick={() => onDelete(goal.id)}>삭제하기</button>
        </div>
      </Dialog>
    )
  }

  return (
    <Dialog key="edit" title={goal ? '나의 꿈 수정하기' : '나의 꿈 등록하기'} onClose={onClose}>
      <form className={'goal-form ' + category} onSubmit={submit}>
        <CategoryPicker category={category} onChange={key => { setCategory(key); setSubmitted(false) }} />
        <div className="editor-body">
          <div className="goal-inputs" onChangeCapture={retirement && result ? () => setLastProjection(result) : undefined}>
            {goal && goal.category !== category && (
              <p className="change-note">저장하면 이전 카테고리의 상세 기록이 새 설정으로 바뀝니다.</p>
            )}
            <div className="goal-fields">
              <label><span>목표 이름<span className="required" aria-hidden="true"> *</span></span>
                <input name="name" value={name} onChange={e => setName(e.target.value)} placeholder="이루고 싶은 꿈을 적어 주세요"
                  required maxLength={50} pattern=".*\S.*" title="공백 외의 문자를 입력해 주세요." />
              </label>
              <label>
                <span>목표 날짜<span className="required" aria-hidden="true"> *</span>
                  {validDate && <span className="target-hint" aria-hidden="true">{dDay(target, today)}</span>}
                </span>
                <input name="target" type="date" value={target} onChange={e => setTarget(e.target.value)}
                  required min={addDays(today, 1)} max="9999-12-31" aria-invalid={!!target && !validDate} />
              </label>
            </div>
            {isDateKey(target) && !validDate && (
              <p role="alert" className="form-error">내일부터 목표 날짜로 선택할 수 있어요.</p>
            )}
            {category === 'general' && (
              <GeneralFields fields={fields.customFields ?? []} onChange={rows => update('customFields', rows)} />
            )}
            {category === 'exam' && (
              <ExamFields subjects={fields.subjects} onChange={rows => update('subjects', rows)} />
            )}
            {categories[category].groups.map(group => (
              <section key={group.title} className="goal-group">
                <h3>{group.title}</h3>
                <div className={'goal-fields columns-' + (group.columns ?? 2)}>
                  {group.fields.map(field => {
                    const linked = field.key === 'postReturn' && details.matchReturn
                    return <DetailInput key={field.key} field={field} disabled={linked}
                      value={linked ? details.annualReturn : fields[field.key]} onChange={update} />
                  })}
                </div>
                {group.fields.some(field => field.key === 'annualReturn') && (
                  <SavingsBreakdown savings={savings} />
                )}
                {group.fields.some(field => field.key === 'postReturn') && (
                  <div className="return-policy">
                    <label className="match-return">
                      <input type="checkbox" name="matchReturn" checked={details.matchReturn}
                        onChange={event => linkReturns(event.target.checked)} />
                      은퇴 후에도 은퇴 전 수익률 적용 (연 {details.annualReturn}%)
                    </label>
                    <p>{details.matchReturn
                      ? '은퇴 전 복리 수익까지 전액 이어서 운용해요. 다른 수익률을 쓰려면 체크를 해제하세요.'
                      : '은퇴 시 자산 전액을 이월하고, 매달 생활비와 수입을 정산한 잔액에 은퇴 후 수익률을 적용해요.'}</p>
                  </div>
                )}
                {category === 'diet' && (
                  previous ? <p>처음 등록한 {fields.start}kg이 기준이에요. 현재 체중을 바꾸면 오늘의 기록에 반영돼요.</p>
                    : <label className="first-weigh-in">첫 측정일
                      <input type="date" name="firstDate" min="0001-01-01" max={today} value={firstDate}
                        required onChange={event => setFirstDate(event.target.value)} />
                    </label>
                )}
                {group.hint && <p>{group.hint}</p>}
                {group.fields.some(field => field.key === 'pension') && <PensionHint basis={fields.pensionBasis} />}
              </section>
            ))}
            {diet && result && <DietOverview details={details} result={result} />}
            {diet && previous && (
              <section className="diet-record-management" aria-labelledby="diet-record-heading">
                <div>
                  <span>상세 기록</span>
                  <h3 id="diet-record-heading">다이어트 경과 관리</h3>
                  <p>{dietRecords.length
                    ? dietRecords.length + '일 기록 · 최근 ' + latestDietRecord.date.replaceAll('-', '.')
                    : '체중과 신체 변화를 날짜별로 기록해 보세요.'}</p>
                </div>
                <button type="button" disabled={!unchangedDiet} onClick={() => onJournal(goal.id)}>
                  {unchangedDiet ? '기록 관리하기' : '수정 저장 후 이용'}
                </button>
              </section>
            )}
            {diet && !previous && (
              <p className="diet-guide">목표를 저장하면 상세 화면에서 체중, 체지방률, 허리둘레, 운동 시간과 메모를 날짜별로 관리할 수 있어요.</p>
            )}
            {result && !retirement && !diet && <Results result={result} />}
            {category !== 'general' && <p className="form-hint">입력한 기록은 이 브라우저에만 저장돼요.</p>}
          </div>
          {retirement && <RetirementPreview result={result} lastValid={lastProjection} message={message}
            linkedPlan={linkedPlan} onLink={() => linkReturns(true)} />}
        </div>
        {submitted && error && <p role="alert" className="form-error">{error}</p>}
        <div className="actions">
          {retirement && (result || lastProjection) && (
            <button type="button" className="show-projection"
              onClick={() => document.getElementById('projection').scrollIntoView({ block: 'start' })}>
              {result ? '준비율 ' + result.percent + '%' : '입력값 확인'} · 계산 결과 보기
            </button>
          )}
          {goal && <button type="button" className="delete" onClick={() => setDeleting(true)}>삭제</button>}
          <button type="button" className="secondary" onClick={onClose}>취소</button>
          <button type="submit" className="primary">{goal ? '수정 저장' : '꿈 등록하기'}</button>
        </div>
      </form>
    </Dialog>
  )
}
