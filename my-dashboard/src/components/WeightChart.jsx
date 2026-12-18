import { useId, useState } from 'react'
import { daysUntil, formatDate } from '../lib/calendar.js'
import { Icon } from './Icon.jsx'
import './WeightChart.css'

const number = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 2 })
const kg = value => number.format(value) + 'kg'

function WeightPlot({ records, goal }) {
  const gradient = useId()
  const [selected, setSelected] = useState(null)
  const first = records[0]
  const last = records.at(-1)
  const span = daysUntil(last.date, first.date)
  const index = selected ? records.findIndex(row => row.date === selected) : -1
  const active = index < 0 ? records.length - 1 : index
  const record = records[active]
  const weights = records.map(row => row.weight)
  const min = Math.min(goal, ...weights)
  const max = Math.max(goal, ...weights)
  const padding = Math.max(0.2, (max - min) * 0.12)
  const low = Math.max(0, Math.floor((min - padding) * 10) / 10)
  const high = Math.ceil((max + padding) * 10) / 10
  const y = weight => (high - weight) / (high - low) * 100
  const x = date => span ? daysUntil(date, first.date) / span * 100 : 50
  const points = records.map(row => x(row.date) + ',' + y(row.weight)).join(' ')
  const tick = date => date.slice(span > 365 ? 2 : 5).replaceAll('-', '.')

  // The native slider steps through entries. A pointer instead follows the
  // calendar axis, so missing days don't shift the chosen measurement.
  function selectNearest(event) {
    const { left, width } = event.currentTarget.getBoundingClientRect()
    const position = (event.clientX - left) / width * 100
    const next = records.findIndex(row => x(row.date) >= position)
    const before = next > 0 && position < (x(records[next - 1].date) + x(records[next].date)) / 2
    setSelected(records.at(before ? next - 1 : next).date)
  }

  return (
    <>
      <div className="row wc-callout">
        <div aria-live="polite" aria-atomic="true">
          <time dateTime={record.date}>{formatDate(record.date)}</time>
          <b>{kg(record.weight)}</b>
        </div>
        {span > 0 && (
          <div className="wc-step">
            <button type="button" aria-label="이전 측정 기록" disabled={active === 0}
              onClick={() => setSelected(records[active - 1].date)}><Icon name="arrow" /></button>
            <button type="button" aria-label="다음 측정 기록" disabled={active === records.length - 1}
              onClick={() => setSelected(records[active + 1].date)}><Icon name="arrow" /></button>
          </div>
        )}
      </div>
      <div className="wc-grid">
        <div className="wc-scale" aria-hidden="true">
          {[high, (high + low) / 2, low].map(value => <span key={value}>{number.format(value)}</span>)}
        </div>
        <div className="wc-plot" onPointerDown={event => {
          event.currentTarget.setPointerCapture(event.pointerId)
          selectNearest(event)
        }} onPointerMove={event => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) selectNearest(event)
        }}>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <linearGradient id={gradient} x2="0" y2="1">
                <stop stopColor="#8876f2" stopOpacity=".28" />
                <stop offset="1" stopColor="#8876f2" stopOpacity=".02" />
              </linearGradient>
            </defs>
            <path d="M0 0H100 M0 50H100 M0 100H100" stroke="#e7e3f8" vectorEffect="non-scaling-stroke" />
            {span > 0 && (
              <polygon points={'0,100 ' + points + ' 100,100'} fill={'url(#' + gradient + ')'} />
            )}
            <path d={'M0 ' + y(goal) + 'H100'} stroke="#219882" strokeWidth="1.5"
              strokeDasharray="5 4" vectorEffect="non-scaling-stroke" />
            <polyline points={points} fill="none" stroke="currentColor" strokeWidth="2.5"
              strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          </svg>
          {records.length <= 20 && records.map(row => (
            <span key={row.date} className="wc-dot" style={{ left: x(row.date) + '%', top: y(row.weight) + '%' }} />
          ))}
          <span className="wc-selected" style={{ left: x(record.date) + '%' }}>
            <span className="wc-dot" style={{ top: y(record.weight) + '%' }} />
          </span>
          {span > 0 && (
            <input type="range" aria-label="측정일별 체중" min="0" max={records.length - 1}
              value={active} aria-valuetext={formatDate(record.date) + ' ' + kg(record.weight)}
              onChange={event => setSelected(records[Number(event.target.value)].date)} />
          )}
        </div>
        <div className="wc-dates" aria-hidden="true">
          {span > 0 && <span>{tick(first.date)}</span>}
          <span>{tick(last.date)}</span>
        </div>
      </div>
      <div className="row wc-legend">
        <span>측정 {records.length}회</span><span>목표 {kg(goal)}</span>
      </div>
    </>
  )
}

export function WeightChart({ records, goal }) {
  const [days, setDays] = useState(0)
  const latest = records.at(-1)
  const filters = latest && daysUntil(latest.date, records[0].date) >= 7
  const visible = filters && days ? records.filter(row => daysUntil(latest.date, row.date) < days) : records
  return (
    <section className="weight-chart" aria-label="체중 추이">
      <div className="row wc-title">
        <h4>체중 추이</h4>
        {filters && (
          <div role="group" aria-label="최근 측정일 기준 조회 기간">
            {[7, 30, 0].map(period => (
              <button key={period} type="button" aria-pressed={period === days} onClick={() => setDays(period)}>
                {period ? period + '일' : '전체'}
              </button>
            ))}
          </div>
        )}
      </div>
      {latest ? <WeightPlot key={latest.date + '-' + days} records={visible} goal={goal} />
        : <div className="wc-empty">날짜별로 체중을 기록하면 여기에 변화가 표시돼요.</div>}
    </section>
  )
}
