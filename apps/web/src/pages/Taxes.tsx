import { todayIso } from '@gigflow/core';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { api } from '../api';
import { useCurrentUser } from '../auth';
import { SegmentedBar, StatTile } from '../components/charts';
import { money, percent, shortDate } from '../format';
import { presetRange } from '../range';

const FILING_LABEL = {
  single: 'Single',
  married_joint: 'Married filing jointly'
} as const;

export function Taxes() {
  const { data: user } = useCurrentUser();
  const range = presetRange('ytd', todayIso());
  const { data, isPending, error } = useQuery({
    queryKey: ['summary', range],
    queryFn: () => api.summary(range)
  });

  if (error) return <p className="error-banner">{error.message}</p>;
  if (isPending) return <p className="muted">Loading your tax estimate…</p>;
  if (!data.tax) return <p className="muted">{data.taxUnavailableReason}</p>;

  const { plan, year, ytdGrossCents, ytdTaxableProfitCents } = data.tax;
  const p = plan.projected;
  const federalTotal = p.selfEmploymentTaxCents + p.federalIncomeTaxCents;

  return (
    <>
      <header className="page-header">
        <h1>{year} taxes</h1>
        <p className="muted">
          Estimated from your records through {shortDate(data.tax.asOf, true)} ·{' '}
          {user ? FILING_LABEL[user.filingStatus] : ''} ·{' '}
          <Link to="/settings">change</Link>
        </p>
      </header>

      <section className="stats" aria-label="Tax summary">
        <StatTile
          hero
          label="Set aside from each payout"
          value={percent(plan.reserveRate)}
          note="covers federal and California tax"
        />
        <StatTile
          label="Tax on this year's profit so far"
          value={money(plan.ytdTaxCents)}
          note={`on ${money(ytdTaxableProfitCents)} taxable profit`}
        />
        <StatTile label="Earnings so far" value={money(ytdGrossCents)} />
        <StatTile
          label="Projected full-year profit"
          value={money(plan.projectedProfitCents)}
          note="at your current pace"
        />
      </section>

      <div className="dashboard">
        <section className="card span-2">
          <h2>
            Projected {year} tax: {money(p.totalTaxCents)}
          </h2>
          <p className="card-sub">
            {percent(p.effectiveRate, 1)} of projected profit · federal bracket{' '}
            {percent(p.federalMarginalRate)}
          </p>
          <SegmentedBar
            ariaLabel={`Projected ${year} tax by type`}
            format={money}
            segments={[
              {
                key: 'se',
                label: 'Self-employment tax (Social Security and Medicare)',
                value: p.selfEmploymentTaxCents,
                color: 'var(--series-1)'
              },
              {
                key: 'federal',
                label: 'Federal income tax',
                value: p.federalIncomeTaxCents,
                color: 'var(--series-2)'
              },
              {
                key: 'ca',
                label: 'California income tax',
                value: p.californiaTaxCents,
                color: 'var(--series-3)'
              }
            ]}
          />
          <table className="breakdown">
            <caption className="visually-hidden">
              How the projected tax is calculated
            </caption>
            <tbody>
              <tr>
                <th scope="row">
                  Projected profit (after mileage and expenses)
                </th>
                <td className="num">{money(p.profitCents)}</td>
              </tr>
              <tr>
                <th scope="row">Self-employment tax</th>
                <td className="num">{money(p.selfEmploymentTaxCents)}</td>
              </tr>
              <tr className="sub">
                <th scope="row">Deduction for half of self-employment tax</th>
                <td className="num">−{money(p.seDeductionCents)}</td>
              </tr>
              <tr className="sub">
                <th scope="row">Qualified business income deduction</th>
                <td className="num">−{money(p.qbiDeductionCents)}</td>
              </tr>
              <tr className="sub">
                <th scope="row">Federal taxable income</th>
                <td className="num">{money(p.federalTaxableIncomeCents)}</td>
              </tr>
              <tr>
                <th scope="row">Federal income tax</th>
                <td className="num">{money(p.federalIncomeTaxCents)}</td>
              </tr>
              <tr className="sub">
                <th scope="row">California taxable income</th>
                <td className="num">{money(p.californiaTaxableIncomeCents)}</td>
              </tr>
              <tr>
                <th scope="row">California income tax</th>
                <td className="num">{money(p.californiaTaxCents)}</td>
              </tr>
              <tr className="total">
                <th scope="row">Total</th>
                <td className="num">{money(p.totalTaxCents)}</td>
              </tr>
            </tbody>
          </table>
        </section>

        <section className="card">
          <h2>Quarterly payments</h2>
          <p className="card-sub">
            Federal {money(federalTotal)} to the IRS (Form 1040-ES) · California{' '}
            {money(p.californiaTaxCents)} to the FTB (Form 540-ES)
          </p>
          {plan.installments.length === 0 ? (
            <p className="muted">
              No estimated payments needed at your current pace.
            </p>
          ) : (
            <table className="installments">
              <thead>
                <tr>
                  <th scope="col">Due</th>
                  <th scope="col">To</th>
                  <th scope="col" className="num">
                    Amount
                  </th>
                </tr>
              </thead>
              <tbody>
                {plan.installments.map((i) => (
                  <tr
                    key={`${i.authority}-${i.due}`}
                    className={i.isPast ? 'past' : undefined}
                  >
                    <td>
                      {shortDate(i.due, true)}
                      {i.isPast && <span className="tag">past</span>}
                    </td>
                    <td>
                      {i.authority === 'federal' ? 'IRS' : 'California FTB'}
                    </td>
                    <td className="num">{money(i.amountCents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="card">
          <h2>How this is estimated</h2>
          <ul className="notes">
            <li>
              Profit uses the IRS standard mileage rate (
              {data.mileageRate.tenthCentsPerMile / 10}¢ per mile in{' '}
              {data.mileageRate.year}) instead of gas and other car costs.
              Parking, tolls, phone and supplies are deducted separately.
            </li>
            <li>
              Assumes gig work is your only income and you take the standard
              deduction.
            </li>
            <li>
              Not modeled: other income, credits, itemized deductions, the QBI
              phase-out at high incomes, and the 2025–2028 federal deduction for
              qualified tips. Leaving out the tips deduction can overstate
              federal tax, so the reserve errs on the safe side.
            </li>
            {p.warnings.map((w) => (
              <li key={w} className="warning">
                <span aria-hidden="true">⚠ </span>
                {w}
              </li>
            ))}
          </ul>
          <p className="disclaimer">
            GigFlow gives estimates for planning, not tax advice. Check with a
            tax professional before you file.
          </p>
        </section>
      </div>
    </>
  );
}
