import './DietOverview.css'

export function DietOverview({ details, result }) {
  const { start, current, goal } = details
  const { percent, targetLoss, changeLabel, left, days, pace, note } = result
  return (
    <section className="diet-overview" aria-label="체중 목표 진행 상황" aria-live="polite">
      <div className="diet-summary">
        <div className="diet-ring" role="progressbar" aria-label={result.label} aria-valuenow={percent}>
          <svg viewBox="0 0 96 96" aria-hidden="true">
            <circle cx="48" cy="48" r="42" />
            <circle cx="48" cy="48" r="42" pathLength="100" strokeDasharray={percent + ' 100'} />
          </svg>
          <div><strong>{percent}%</strong><span>달성률</span></div>
        </div>
        <div className="diet-journey">
          <div className="row">
            <b>{current <= goal ? '목표 체중 도달' : '목표까지 ' + left}</b>
            <span>{changeLabel}</span>
          </div>
          <dl>
            <div><dt>시작</dt><dd>{start}<small>kg</small></dd></div>
            <div><dt>현재</dt><dd>{current}<small>kg</small></dd></div>
            <div><dt>목표</dt><dd>{goal}<small>kg</small></dd></div>
          </dl>
        </div>
      </div>
      {pace && (
        <div className="diet-pace">
          <span>목표 감량 {targetLoss}</span>
          <span>남은 {days}일 기준 <b>{pace}</b></span>
          <small>{note}</small>
        </div>
      )}
    </section>
  )
}
