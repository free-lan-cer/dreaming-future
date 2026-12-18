import { useId, useState } from 'react'
import './AssetChart.css'

const number = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 2 })
const percent = ratio => ratio * 100 + '%'

function signedAmount(value) {
  return (value > 0 ? '+' : value < 0 ? '−' : '') + amount(Math.abs(value))
}

function amount(value, compact = false) {
  if (value === 0) return compact ? '0' : '0원'
  if (value < 0.01) return '100원 미만'
  if (value >= 1e12) return value.toExponential(2) + '만원'
  if (value >= 1e8) return number.format(value / 1e8) + (compact ? '조' : '조원')
  if (value < 1e4) return number.format(value) + (compact ? '만' : '만원')
  if (compact) return number.format(value / 1e4) + '억'
  const rounded = Math.round(value * 100)
  const rest = rounded % 1e6 / 100
  return Math.floor(rounded / 1e6) + '억' + (rest ? ' ' + number.format(rest) + '만' : '') + '원'
}

export function AssetChart({ points }) {
  const gradient = useId()
  const [mode, setMode] = useState('real')
  const [selected, setSelected] = useState(null)
  if (!points?.length) return null

  const last = points.length - 1
  const index = Math.min(selected ?? last, last)
  const values = points.map(point => point[mode])
  const peak = Math.max(...values)
  const peakIndex = values.indexOf(peak)
  const trough = Math.min(...values)
  const padding = (peak - trough || peak || 1) * 0.12
  const bottom = Math.max(0, trough - padding)
  const top = peak + padding
  const y = value => (top - value) / (top - bottom)
  const years = points[last].year || 1
  const x = i => points[i].year / years
  const line = values.map((value, i) => x(i) * 1000 + ',' + y(value) * 100).join(' ')
  const yearLabel = index ? points[index].year + '년 후' : '은퇴 시점'
  const balance = amount(values[index])
  const basis = mode === 'real' ? '은퇴 시점 구매력 기준' : '해당 연도의 금액 기준'
  const point = points[index]
  const change = point[mode + 'Change']
  const jumps = [...new Set([1, Math.ceil(last / 2), last])]

  function hover(event) {
    if (event.pointerType !== 'mouse' || event.buttons) return
    const { left, width } = event.currentTarget.getBoundingClientRect()
    setSelected(Math.round(Math.max(0, Math.min(1, (event.clientX - left) / width)) * last))
  }

  return (
    <section className="asset-chart" aria-label="은퇴 후 잔액 추이" aria-live="off">
      <div className="row">
        <h4>은퇴 후 잔액</h4>
        <div className="asset-mode" role="group" aria-label="금액 기준">
          <button type="button" aria-pressed={mode === 'real'} onClick={() => setMode('real')}>실질</button>
          <button type="button" aria-pressed={mode === 'nominal'} onClick={() => setMode('nominal')}>명목</button>
        </div>
      </div>
      <div className="row asset-value"><span>{yearLabel}</span><b>{balance}</b></div>
      <div className="asset-graph">
        <div className="asset-scale" aria-hidden="true">
          <span>{amount(top, true)}</span><span>{amount((top + bottom) / 2, true)}</span><span>{amount(bottom, true)}</span>
        </div>
        <div className="asset-plot">
          <svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <linearGradient id={gradient} x2="0" y2="1">
                <stop stopColor="#8273e9" stopOpacity=".32" />
                <stop offset="1" stopColor="#8273e9" stopOpacity=".04" />
              </linearGradient>
            </defs>
            <path d="M0 0H1000 M0 50H1000 M0 100H1000" stroke="#ddd8f4" strokeDasharray="4 3"
              vectorEffect="non-scaling-stroke" />
            <polygon points={'0,100 ' + line + ' 1000,100'} fill={'url(#' + gradient + ')'} />
            <path d={'M0 ' + y(values[0]) * 100 + 'h1000'} stroke="#309784" strokeDasharray="5 4"
              strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
            <polyline points={line} fill="none" stroke="currentColor" strokeWidth="2.5"
              strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          </svg>
          <span className="asset-cursor" style={{ left: percent(x(index)) }} aria-hidden="true">
            <span style={{ bottom: percent(1 - y(values[index])) }} />
          </span>
          <input type="range" aria-label="은퇴 후 연도" min="0" max={last} value={index}
            aria-valuetext={yearLabel + ' ' + basis + ' ' + balance}
            onChange={event => setSelected(Number(event.target.value))} onPointerMove={hover} />
        </div>
        <div className="asset-years" aria-hidden="true">
          <span>은퇴</span>{years >= 4 && <span>{years / 2}년</span>}<span>{years}년</span>
        </div>
      </div>
      <div className="row asset-caption">
        <span className="asset-baseline">은퇴 당시 자산</span>
        {peakIndex > 0 && peakIndex < last && (
          <button type="button" onClick={() => setSelected(peakIndex)}>최고점 {points[peakIndex].year}년 후</button>
        )}
      </div>
      <div className="asset-year-select" role="group" aria-label="연도별 손익 보기">
        {jumps.map(i => (
          <button type="button" key={i} onClick={() => setSelected(i)} aria-pressed={index === i}>{i}년 차</button>
        ))}
      </div>
      {index > 0 && (
        <div className="annual-result">
          <div className="row"><b>{index}년 차 손익</b><span>{basis}</span></div>
          <div className="row"><span>{mode === 'real' ? '물가를 뺀 운용 손익' : '운용 손익'}</span>
            <b>{signedAmount(point[mode + 'Gain'])}</b></div>
          <div className="row"><span>수입 − 생활비{point.unfunded ? ' (실제 입출금)' : ''}</span>
            <b>{signedAmount(point[mode + 'Flow'])}</b></div>
          <div className="row"><span>한 해 자산 증감</span>
            <b className={change < 0 ? 'negative' : 'positive'}>{signedAmount(change)}</b></div>
          {point.unfunded && <span className="negative">생활비를 모두 충당하지 못한 달이 있어요.</span>}
        </div>
      )}
    </section>
  )
}
