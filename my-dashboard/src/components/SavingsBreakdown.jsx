import './SavingsBreakdown.css'

const number = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 4 })
const compact = new Intl.NumberFormat('ko-KR', { notation: 'compact', maximumFractionDigits: 2 })

function amount(value) {
  const sum = Math.round(Math.abs(value) * 100) / 100
  if (sum >= 1e12) return sum.toExponential(2) + '만원'
  if (sum >= 1e8) return compact.format(sum * 10000) + '원'
  const eok = Math.floor(sum / 10000)
  const rest = sum % 10000
  if (!eok) return number.format(sum) + '만원'
  return number.format(eok) + '억' + (rest ? ' ' + number.format(rest) + '만원' : '원')
}

export function SavingsBreakdown({ savings }) {
  if (!savings) return <p>은퇴할 날짜를 선택하고 자산과 수익률을 입력해 주세요.</p>

  const { initial, contributions, earnings, total, realTotal, months, extraDays,
    monthlyRate, annualReturn, saving } = savings
  if (!initial && !saving) return <p>현재 금융자산이나 월 저축액을 입력하면 원금과 복리 수익이 보여요.</p>
  const loss = earnings < 0
  const parts = [
    ['현재 자산', initial, 'initial', ''],
    ['추가 저축 원금', contributions, 'deposits', '+'],
    [loss ? '복리 손실' : '복리 수익', earnings, loss ? 'loss' : 'gain', loss ? '−' : '+'],
  ]
  // A loss reduces the principal. Overlay that portion instead of adding it to the bar.
  const base = initial + contributions + Math.max(0, earnings)
  return (
    <section className="savings-breakdown" aria-label="은퇴 자산 구성">
      <div className="savings-total">
        <div>은퇴 시 예상 자산<strong aria-live="polite">{amount(total)}</strong></div>
        <div>현재 구매력<b>{amount(realTotal)}</b></div>
      </div>
      <div className="savings-bar" aria-hidden="true">
        {base > 0 && parts.map(([, value, tone]) => (
          <span key={tone} className={tone} style={{ width: Math.abs(value) / base * 100 + '%' }} />
        ))}
      </div>
      <dl>
        {parts.map(([label, value, tone, sign]) => (
          <div key={tone} className={tone}>
            <dt>{label}</dt>
            <dd>{value !== 0 && sign}{amount(value)}</dd>
          </div>
        ))}
      </dl>
      <div className="savings-terms">
        <span>매월 {amount(saving)} × {number.format(months)}회</span>
        <span>연 {number.format(annualReturn)}% → 월 {number.format(monthlyRate)}%</span>
        {extraDays > 0 && <span>잔여 {extraDays}일 반영</span>}
      </div>
    </section>
  )
}
