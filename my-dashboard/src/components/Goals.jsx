import { dDay, formatDate } from '../lib/calendar.js'
import { categories } from '../lib/goals.js'
import { goalProgress } from '../lib/goalProgress.js'
import { Dialog } from './Dialog.jsx'
import { Icon } from './Icon.jsx'

export function Hero({ goal, today, hasGoals, onManage, onEdit, onAdd }) {
  const countdown = goal && dDay(goal.target, today)
  return (
    <section className="hero" aria-labelledby="headline">
      <div className="intro">
        <div className="eyebrow">DREAM YOUR EVERYDAY <span aria-hidden="true">✦</span></div>
        <h1 id="headline">꿈꾸는 <em>어른이</em>가 되자!</h1>
        <p>어른이 되었다고 꿈까지 어른스러울 필요는 없으니까.<br />오늘의 작은 실천으로 내일의 꿈을 만들어가요.</p>
        <button className="edit-goal" onClick={onManage} aria-haspopup="dialog">
          <span aria-hidden="true">✦</span> 나의 꿈 {hasGoals ? '관리하기' : '등록하기'}
          <Icon name={hasGoals ? 'arrow' : 'plus'} />
        </button>
      </div>
      <button className="countdown" aria-live="polite" aria-haspopup="dialog"
        onClick={goal ? () => onEdit(goal) : onAdd}>
        <span className="count-label">가장 소중한 나의 목표</span>
        {goal ? (
          <>
            <strong className={countdown.length > 6 ? 'days long' : 'days'}>{countdown}</strong>
            <span className="goal-name">{goal.name}</span>
            <time dateTime={goal.target}>{formatDate(goal.target)}</time>
            <span className="sr-only">수정하기</span>
          </>
        ) : (
          <>
            <strong className="no-goal">{hasGoals ? '다음 목표를 정해 볼까요?' : '어떤 꿈을 이루고 싶나요?'}</strong>
            <span className="count-link"><Icon name="plus" /> {hasGoals ? '새로운 꿈 등록하기' : '첫 번째 꿈 등록하기'}</span>
          </>
        )}
      </button>
    </section>
  )
}

function GoalRows({ goals, today, onEdit }) {
  return (
    <ul className="dream-list">
      {goals.map(goal => {
        const { label, icon } = categories[goal.category]
        const progress = goalProgress(goal, today)
        return (
          <li key={goal.id}>
            <button className="dream" onClick={() => onEdit(goal)} aria-haspopup="dialog">
              <span className={'dream-icon ' + icon}><Icon name={icon} /></span>
              <span className="dream-title">
                <strong>{goal.name}</strong>
                <small>{label} · <time dateTime={goal.target}>{formatDate(goal.target)}</time></small>
              </span>
              <b className={goal.target < today ? 'past' : ''}>{dDay(goal.target, today)}</b>
              {goal.category === 'retirement' && !progress && (
                <span className="dream-summary">은퇴 계산 범위를 벗어났어요. 입력값을 확인해 주세요.</span>
              )}
              {goal.category === 'general' && goal.details.customFields?.length > 0 && (
                <span className="dream-summary custom-summary" aria-label="추가 목표 기록">
                  {goal.details.customFields.slice(0, 3).map(field => (
                    <span key={field.id}><b>{field.label}</b> {field.value}</span>
                  ))}
                  {goal.details.customFields.length > 3 && (
                    <span>외 {goal.details.customFields.length - 3}개</span>
                  )}
                </span>
              )}
              {progress && (
                <span className="dream-summary">
                  <span className="row"><span>{progress.summary}</span><b>{progress.percent}%</b></span>
                  <progress aria-label={progress.label} value={progress.percent} max="100" />
                </span>
              )}
              <span className="sr-only">수정하기</span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

export function DreamList({ goals, today, onEdit, onAdd }) {
  return (
    <section className="panel dreams" aria-labelledby="dreams">
      <div className="row">
        <h3 id="dreams">나의 꿈 리스트</h3>
        {goals.length > 0 && (
          <div className="row">
            <span className="muted">목표 {goals.length}개</span>
            <button className="panel-action" onClick={onAdd} aria-haspopup="dialog">
              <Icon name="plus" /> 꿈 추가
            </button>
          </div>
        )}
      </div>
      {goals.length ? (
        <GoalRows goals={goals} today={today} onEdit={onEdit} />
      ) : (
        <button className="add-entry" aria-haspopup="dialog" onClick={onAdd}>＋ 첫 꿈 추가하기</button>
      )}
    </section>
  )
}

export function GoalManager({ goals, today, onEdit, onAdd, onClose }) {
  return (
    <Dialog title="나의 꿈 관리하기" onClose={onClose}>
      <p>목표를 선택하면 날짜와 진행 상황을 수정할 수 있어요.</p>
      <button className="add-entry" onClick={onAdd} aria-haspopup="dialog">＋ 새 꿈 등록하기</button>
      <GoalRows goals={goals} today={today} onEdit={onEdit} />
    </Dialog>
  )
}
