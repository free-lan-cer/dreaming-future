import { useState } from 'react'
import { formatAmount, money } from '../lib/goalProgress.js'
import { AssetChart } from './AssetChart.jsx'

function duration(months) {
  const years = Math.floor(months / 12)
  return [years && years + '년', months % 12 && months % 12 + '개월'].filter(Boolean).join(' ')
}

const rate = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 4 })

function Compounding({ plan }) {
  const rows = [
    ['월초 잔액', 'opening'], ['입출금', 'netDeposit'], ['운용 원금', 'invested'],
    ['월 운용 손익', 'gain'], ['월말 잔액', 'closing'],
  ]
  const [first, second] = plan.monthlyChanges
  return (
    <section className="rollover" aria-label="은퇴 후 복리 계산">
      <p>은퇴 전 누적 손익 <b>{money(plan.savings.earnings)}</b>을 포함한
        {' '}<b>{money(first.opening)}</b>이 은퇴 첫 달의 시작 잔액이에요.</p>
      <table>
        <caption>연 {plan.postReturn}% → 월 {rate.format(plan.postMonthlyRate)}% <span>단위 만원</span></caption>
        <thead><tr><th scope="col">구분</th><th scope="col">첫 달</th><th scope="col">둘째 달</th></tr></thead>
        <tbody>
          {rows.map(([label, key]) => (
            <tr key={key}>
              <th scope="row">{label}</th>
              <td className={key === 'closing' ? 'carried' : ''}>{formatAmount(first[key])}</td>
              <td className={key === 'opening' ? 'carried' : ''}>{formatAmount(second[key])}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>월초에 수입과 생활비를 정산하고 남은 돈이 운용 원금이에요.
        매달 손익을 합친 <b>월말 잔액</b>이 다음 달로 그대로 넘어가요. 표시는 반올림하고 계산은 원래 값으로 해요.</p>
    </section>
  )
}

function CashFlow({ plan }) {
  const rows = [
    ['은퇴 첫 달', plan.spendingAtRetirement, plan.incomeAtRetirement, plan.balanceAtRetirement],
    ['연금 반영 시', plan.spendingAtPension, plan.incomeAfter, plan.balanceAfter],
    ['계획 마지막 달', plan.spendingAtEnd, plan.incomeAtEnd, plan.balanceAtEnd],
  ]
  return (
    <>
      <table className="asset-changes">
        <caption>월별 잔액 변화 <span>단위 만원</span></caption>
        <thead><tr><th scope="col">시점</th><th scope="col">입출금</th><th scope="col">운용 수익</th><th scope="col">증감</th></tr></thead>
        <tbody>
          {plan.monthlyChanges.map(({ month, netDeposit, gain, change }) => (
            <tr key={month}>
              <th scope="row">{month === 1 ? '은퇴 첫 달' : duration(month) + '째'}</th>
              <td>{formatAmount(netDeposit)}</td>
              <td>{formatAmount(gain)}</td>
              <td className={change < 0 ? 'negative' : 'positive'}>{change > 0 && '+'}{formatAmount(change)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="settlement-note">입출금은 월수지 중 실제로 넣거나 꺼낸 금액이에요. 정산 후 남은 돈에만 수익률을 적용해요.</p>
      <table className="cash-flow">
        <caption>시점별 월수지 <span>단위 만원</span></caption>
        <thead><tr><th scope="col">시점</th><th scope="col">생활비</th><th scope="col">수입</th><th scope="col">수지</th></tr></thead>
        <tbody>
          {rows.map(([label, cost, income, balance]) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              <td>{formatAmount(cost)}</td>
              <td>{formatAmount(income)}</td>
              <td className={balance < 0 ? 'negative' : 'positive'}>{formatAmount(balance)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="pension-start">
        {!plan.pensionAtStart ? '입력한 연금액이 없어요.' : (
          <>
            {plan.monthsUntilPension >= plan.totalMonths
              ? '연금 수령은 계획 기간 이후예요. 비교용 연금액은 필요 자산 계산에서 제외했어요.'
              : plan.monthsUntilPension
                ? '은퇴 후 첫 ' + plan.monthsUntilPension + '개월은 연금 없이 계산해요.'
                : '은퇴 첫 달부터 연금을 반영해요.'}
            {' '}연금 반영 시점의 월 연금액은 {money(plan.pensionAtStart)}입니다.
          </>
        )}
      </p>
    </>
  )
}

const compact = value => Math.abs(value) >= 10000 && Math.abs(value) < 1e8
  ? formatAmount(value / 10000) + '억원' : money(value)
const signed = value => (value > 0 ? '+' : '') + money(value)

const outlookLabels = {
  growth: '생활비 인출 후에도 장기 실질 성장',
  stable: '장기적으로 구매력 유지',
  converging: '장기적으로 실질 잔액이 일정 수준에 수렴',
  income: '연금 등 정기 수입으로 생활비 충당',
  limited: '장기 생활비 부족 예상',
  custom: '계획 기간만 분석',
}

function GrowthSummary({ plan }) {
  const { totalMonths, projectedAssets, endingReal, realChange, outlook, growthFrom, postReturn,
    inflation, longTerm, depletionMonth, monthsUntilPension } = plan
  const years = totalMonths / 12
  const ratio = projectedAssets ? realChange / projectedAssets * 100 : null
  const change = ratio === null || !Number.isFinite(ratio) ? signed(realChange)
    : (ratio > 0 ? '+' : '') + formatAmount(ratio) + '%'
  return (
    <>
      <div className="row growth-heading">
        <h3>{years}년간 실질 자산 변화</h3>
        <strong className={realChange < 0 ? 'negative' : 'positive'}>{change}</strong>
      </div>
      <div className="growth-path" aria-label="은퇴 시점의 구매력으로 비교">
        <div>은퇴 시 자산<b>{compact(projectedAssets)}</b></div>
        <span aria-hidden="true">→</span>
        <div>{years}년 후 실질 잔액<b>{compact(endingReal)}</b></div>
      </div>
      <div className="row growth-total">
        <span>실질 증감 {signed(realChange)}</span><span>명목 잔액 {compact(plan.endingAssets)}</span>
      </div>
      <div className={'funding-insight ' + longTerm.status}>
        <div className="row">
          <b>{outlookLabels[outlook.kind]}</b>
          <span>운용 연 {postReturn}% · 물가 연 {inflation}%</span>
        </div>
        <p>
          {depletionMonth ? '은퇴 후 ' + duration(depletionMonth) + '째에 처음 자금이 부족해요. '
            : outlook.kind === 'growth' && growthFrom && monthsUntilPension < totalMonths
              ? (growthFrom === 1 ? '첫 달' : '은퇴 후 ' + duration(growthFrom) + '째') + '부터 매달 구매력이 늘어요. '
              : outlook.kind === 'limited' ? '계획 기간은 충당해도 이후에는 부족해져요. '
                : outlook.kind === 'custom' ? '물가보다 빠르게 늘어나는 소득이 있어 설정 기간만 비교해요. ' : ''}
          {longTerm.threshold != null && <>현재 가정에서 장기 충당 기준은 <b>연 {longTerm.threshold}%</b>예요.</>}
        </p>
      </div>
    </>
  )
}

function GrowthBoundary({ plan }) {
  const { outlook, projectedAssets, firstWithdrawalRate, realAnnualReturn, preservationLimit,
    balanceAtRetirement, longTerm } = plan
  return (
    <section className="growth-boundary" aria-label="생활비와 실질 자산 유지 기준">
      <h4>첫 달의 구매력 비교</h4>
      <dl>
        <div><dt>물가를 뺀 연 수익률</dt><dd>{rate.format(realAnnualReturn)}%</dd></div>
        <div><dt>{preservationLimit < 0 ? '구매력 유지에 필요한 입금' : '구매력 유지 가능한 인출액'}</dt>
          <dd>{money(Math.abs(preservationLimit))}</dd></div>
        <div><dt>{balanceAtRetirement > 0 ? '생활비 정산 후 입금' : '생활비에 필요한 인출액'}</dt>
          <dd>{money(Math.abs(balanceAtRetirement))}</dd></div>
        <div><dt>첫 달 실질 자산 증감</dt><dd>{signed(plan.monthlyChanges[0].realChange)}</dd></div>
      </dl>
      <h4>기간 제한 없이 생활비를 내려면</h4>
      <dl>
        <div><dt>첫해 필요 인출률</dt><dd>{firstWithdrawalRate == null ? '시작 자산 없음' : formatAmount(firstWithdrawalRate) + '%'}</dd></div>
        <div><dt>은퇴 시 예상 자산</dt><dd>{money(projectedAssets)}</dd></div>
        {outlook.reserve !== null && (
          <>
            <div><dt>장기 충당에 필요한 자산</dt><dd>{money(outlook.reserve)}</dd></div>
            <div><dt>{projectedAssets >= outlook.reserve ? '기준 초과액' : '부족액'}</dt>
              <dd>{money(Math.abs(projectedAssets - outlook.reserve))}</dd></div>
          </>
        )}
      </dl>
      <p>
        {outlook.kind === 'custom' ? '물가보다 빠르게 증가하는 별도 소득이 있어 장기 필요 자산은 계산하지 않아요.'
          : outlook.reserve === null ? '수익률이 물가상승률 이하이고 인출이 계속 필요해 어떤 유한한 원금으로도 무기한 충당하기 어려워요.'
            : '연금이 시작되기 전까지의 생활비와 이후 매달 필요한 인출액을 함께 계산해요.'}
        {longTerm.threshold === null && ' 현재 자산으로 연 100% 이내에서는 장기 충당 기준을 찾을 수 없어요.'}
      </p>
      <p>첫해 필요 인출률은 첫 12개월의 생활비 부족분 합계를 은퇴 시 자산으로 나눈 값이에요.
        첫 달 유지 한도는 그달에만 적용돼요. 수익률과 물가가 일정하다고 가정한 모의 계산입니다.</p>
    </section>
  )
}

export function RetirementPreview({ result, lastValid, message, linkedPlan, onLink }) {
  const [view, setView] = useState('assets')
  const preview = result || lastValid
  const plan = preview?.plan

  return (
    <section id="projection" className="goal-results projection" aria-live="polite" aria-label="은퇴 자금 계산">
      {!result && (
        <div className="projection-status">
          <strong>{plan ? '직전 계산 결과' : '은퇴 자금 미리보기'}</strong>
          <p>{message}</p>
        </div>
      )}
      {plan && (
        <>
          <GrowthSummary plan={plan} />
          {linkedPlan && (
            <div className="compare-returns">
              <b>은퇴 후 연 0%로 계산 중이에요.</b>
              <span>은퇴 전과 같은 연 {linkedPlan.postReturn}%로 운용하면 {linkedPlan.totalMonths / 12}년 뒤
                예상 잔액은 {money(linkedPlan.endingAssets)}이에요.</span>
              <button type="button" onClick={onLink}>연 {linkedPlan.postReturn}%로 계속 운용</button>
            </div>
          )}
          <div className="projection-switch" role="group" aria-label="계산 상세 보기">
            <button type="button" aria-pressed={view === 'assets'} onClick={() => setView('assets')}>자산 추이</button>
            <button type="button" aria-pressed={view === 'boundary'} onClick={() => setView('boundary')}>장기 기준</button>
            <button type="button" aria-pressed={view === 'compound'} onClick={() => setView('compound')}>복리 내역</button>
            <button type="button" aria-pressed={view === 'flow'} onClick={() => setView('flow')}>월수지와 연금</button>
          </div>
          {view === 'assets' && <AssetChart key={plan.totalMonths} points={plan.points} />}
          {view === 'boundary' && <GrowthBoundary plan={plan} />}
          {view === 'compound' && <Compounding plan={plan} />}
          {view === 'flow' && <CashFlow plan={plan} />}
          <details className="funding-details">
            <summary>{plan.totalMonths / 12}년간 {preview.label} {preview.percent}% · 금액 보기</summary>
            <progress aria-label={preview.label} value={preview.percent} max="100" />
            <dl>
              <div><dt>은퇴 시 예상 금융자산</dt><dd>{money(plan.projectedAssets)}</dd></div>
              <div><dt>계획 기간에 필요한 자산</dt><dd>{money(plan.requiredAssets)}</dd></div>
              <div><dt>추가로 필요한 금액</dt>
                <dd>{plan.depletionMonth && !plan.shortfall ? '100원 미만' : money(plan.shortfall)}</dd>
              </div>
              <div><dt>은퇴 후 누적 운용 손익</dt><dd>{money(plan.postEarnings)}</dd></div>
              <div><dt>계획 종료 시 명목 잔액</dt><dd>{money(plan.endingAssets)}</dd></div>
              <div><dt>첫 자금 부족 시점</dt>
                <dd>{plan.depletionMonth ? '은퇴 후 ' + duration(plan.depletionMonth) + '째' : '기간 내 없음'}</dd>
              </div>
            </dl>
          </details>
          <details>
            <summary>계산 기준 보기</summary>
            <p>실질 잔액은 은퇴 시점의 구매력으로 표시해요. 실질 수익률은 (1 + 운용 수익률) ÷ (1 + 물가상승률) − 1로 계산해요.
              물가를 반영한 생활비와 각 수입을 같은 시점의 구매력으로 환산해 물가를 두 번 빼지 않아요.</p>
            <p>자금 준비율은 설정한 기간의 생활비 충당 여부를 100%까지 표시해요. 실질 자산 변화에는 상한이 없어요.
              장기 성장 여부는 연금 개시 전의 생활비와 이후 물가에 따라 달라지는 순인출액까지 반영해 판단해요.</p>
            <p>
              오늘부터 매달 같은 날에 한 번씩 저축해요. 그 날짜가 없는 달에는 마지막 날에 넣어요.
              마지막 납입 후 남은 일수에도 수익률과 물가를 적용해요. 연 수익률은 12개월 복리로 같은 수익이 나는 월 수익률로 바꿔요.
            </p>
            <p>
              은퇴 후에는 매월 초 수입과 생활비를 정산하고 남은 자산에 월복리를 적용해요.
              생활비를 충당하지 못한 달의 잔액은 0원으로 두고 미지급액은 부채로 쌓지 않아요.
              필요 자산은 계획 기간의 매월 순지출을 은퇴 시점 가치로 환산해 누적한 최댓값이에요.
            </p>
            <p>
              장기 충당 기준은 기간 제한 없이 매달 생활비를 낼 수 있는 최소 은퇴 후 연 수익률을
              0~100% 사이에서 0.01% 단위로 구한 값이에요. 연금 개시 전 부족분도 포함해요.
              수익률과 물가가 일정하다는 가정이며 세금과 수수료, 투자 변동성은 반영하지 않아요.
            </p>
          </details>
        </>
      )}
    </section>
  )
}
