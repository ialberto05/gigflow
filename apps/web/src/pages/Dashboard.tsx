import { formatMiles, type VolatilityLevel } from '@gigflow/core';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { api } from '../api';
import {
  BarList,
  ChartTable,
  ColumnChart,
  StatTile
} from '../components/charts';
import { PaycheckCard, Prop22Card, TaxDueBanner } from '../components/Insights';
import { RangePicker } from '../components/RangePicker';
import {
  hours,
  money,
  moneyCompact,
  percent,
  perHour,
  shortDate
} from '../format';
import { useRange } from '../range';

const VOLATILITY_COPY: Record<
  VolatilityLevel,
  { title: string; body: string }
> = {
  steady: {
    title: 'Steady',
    body: 'Your weekly profit stays close to its average.'
  },
  variable: {
    title: 'Variable',
    body: 'Weekly profit swings noticeably. Budget from your worst recent week, not your average.'
  },
  volatile: {
    title: 'Volatile',
    body: 'Weekly profit swings a lot. Keep a cash buffer and budget from your worst recent week.'
  },
  not_enough_data: {
    title: 'Not enough data',
    body: 'Needs at least four full weeks with shifts. Pick a longer date range or keep logging.'
  }
};

export function Dashboard() {
  const { preset, range, setPreset } = useRange('4w');
  const { data, isPending, isFetching, error } = useQuery({
    queryKey: ['summary', range],
    queryFn: () => api.summary(range),
    placeholderData: keepPreviousData
  });

  return (
    <>
      <header className="page-header">
        <h1>Dashboard</h1>
        <RangePicker preset={preset} range={range} onChange={setPreset} />
      </header>
      {error && <p className="error-banner">{error.message}</p>}
      {isPending && <p className="muted">Loading your numbers…</p>}
      {data && data.profit.shifts === 0 && (
        <div className="empty card">
          <h2>No shifts in this range</h2>
          <p>
            Log a shift to see your true hourly pay, profit after expenses and
            tax reserve.
          </p>
          <Link className="button" to="/shifts">
            Log a shift
          </Link>
        </div>
      )}
      {data && data.profit.shifts > 0 && (
        <div className={isFetching ? 'dashboard is-refreshing' : 'dashboard'}>
          {data.tax && (
            <TaxDueBanner
              installment={data.tax.plan.nextInstallment}
              asOf={data.asOf}
            />
          )}
          <section className="stats" aria-label="Key numbers">
            <StatTile
              hero
              label="True hourly pay"
              value={perHour(data.profit.netPerHourCents)}
              note={`after expenses · ${perHour(data.profit.grossPerHourCents)} before`}
            />
            <StatTile
              label="Earnings"
              value={money(data.profit.grossCents)}
              note={`${money(data.profit.tipsCents)} in tips`}
            />
            <StatTile
              label="Profit after expenses"
              value={money(data.profit.profitCents)}
              note={`${money(data.profit.expensesCents)} spent`}
            />
            <StatTile
              label="Time worked"
              value={hours(data.profit.minutes)}
              note={`${data.profit.shifts} shifts`}
            />
            <StatTile
              label="Business miles"
              value={formatMiles(data.profit.milesTenths)}
              note={`${money(data.profit.mileageDeductionCents)} deduction`}
            />
          </section>

          <section className="card span-2">
            <h2>Profit by week</h2>
            <p className="card-sub">
              Earnings minus expenses, Monday to Sunday
            </p>
            <ColumnChart
              ariaLabel="Profit by week"
              data={data.weekly.map((w) => ({
                key: w.weekStart,
                label: shortDate(w.weekStart),
                value: w.profitCents,
                details: [
                  `Week of ${shortDate(w.weekStart, true)}`,
                  `${money(w.grossCents)} earned, ${money(w.expensesCents)} spent`,
                  `${hours(w.minutes)} · ${perHour(w.netPerHourCents)}`
                ]
              }))}
              format={money}
              formatTick={moneyCompact}
              labelEvery={Math.ceil(data.weekly.length / 8)}
            />
            <ChartTable
              caption="Profit by week"
              labelHeader="Week of"
              valueHeader="Profit"
              rows={data.weekly.map((w) => ({
                key: w.weekStart,
                label: shortDate(w.weekStart, true),
                value: money(w.profitCents)
              }))}
            />
          </section>

          <section className="card">
            <h2>Tax reserve</h2>
            {data.tax ? (
              <>
                <p className="big-figure">
                  {percent(data.tax.plan.reserveRate)}
                </p>
                <p>
                  of every payout to set aside for {data.tax.year} federal and
                  California taxes.
                </p>
                {data.tax.plan.nextInstallment && (
                  <p className="muted">
                    Next estimated payment:{' '}
                    {money(data.tax.plan.nextInstallment.amountCents)}{' '}
                    {data.tax.plan.nextInstallment.authority === 'federal'
                      ? 'to the IRS'
                      : 'to the FTB'}{' '}
                    by {shortDate(data.tax.plan.nextInstallment.due, true)}.
                  </p>
                )}
                <Link to="/taxes">See the tax breakdown</Link>
              </>
            ) : (
              <p className="muted">{data.taxUnavailableReason}</p>
            )}
          </section>

          <section className="card">
            <h2>True hourly pay by app</h2>
            <p className="card-sub">After each app's share of expenses</p>
            <BarList
              ariaLabel="True hourly pay by app"
              data={data.profit.byPlatform.map((p) => ({
                key: p.platform,
                label: p.label,
                value: p.netPerHourCents ?? 0,
                details: [
                  `${money(p.grossCents)} earned (${percent(p.shareOfGross)} of total)`,
                  `${money(p.directExpensesCents + p.sharedExpensesCents)} of expenses`,
                  `${hours(p.minutes)} · ${perHour(p.grossPerHourCents)} before expenses`
                ]
              }))}
              format={(v) => perHour(v)}
            />
            <ChartTable
              caption="Earnings by app"
              labelHeader="App"
              valueHeader="Profit"
              rows={data.profit.byPlatform.map((p) => ({
                key: p.platform,
                label: p.label,
                value: money(p.profitCents)
              }))}
            />
          </section>

          <section className="card">
            <h2>Best days to work</h2>
            <p className="card-sub">Earnings per hour by weekday</p>
            <ColumnChart
              ariaLabel="Earnings per hour by weekday"
              height={140}
              data={data.weekday.map((d) => ({
                key: d.weekday,
                label: d.weekday,
                value: d.grossPerHourCents ?? 0,
                details: d.shifts
                  ? [`${d.shifts} shifts · ${hours(d.minutes)}`]
                  : ['No shifts']
              }))}
              format={(v) => perHour(v)}
              formatTick={moneyCompact}
            />
            <ChartTable
              caption="Earnings per hour by weekday"
              labelHeader="Day"
              valueHeader="Per hour"
              rows={data.weekday.map((d) => ({
                key: d.weekday,
                label: d.weekday,
                value: perHour(d.grossPerHourCents)
              }))}
            />
          </section>

          <section className="card">
            <h2>Where the money goes</h2>
            {data.expensesByCategory.length === 0 ? (
              <p className="muted">No expenses in this range.</p>
            ) : (
              <>
                <BarList
                  ariaLabel="Expenses by category"
                  data={data.expensesByCategory.map((c) => ({
                    key: c.category,
                    label: c.label,
                    value: c.amountCents,
                    details: [`${percent(c.share)} of expenses`]
                  }))}
                  format={moneyCompact}
                />
                <ChartTable
                  caption="Expenses by category"
                  labelHeader="Category"
                  valueHeader="Amount"
                  rows={data.expensesByCategory.map((c) => ({
                    key: c.category,
                    label: c.label,
                    value: money(c.amountCents)
                  }))}
                />
              </>
            )}
          </section>

          <section className="card">
            <h2>Income stability</h2>
            <p className="card-sub">
              Based on {data.volatility.weeks} full weeks with work in this
              range
            </p>
            <p className="big-figure">
              {VOLATILITY_COPY[data.volatility.level].title}
            </p>
            <p>{VOLATILITY_COPY[data.volatility.level].body}</p>
            {data.volatility.worstWeekCents !== null &&
              data.volatility.meanWeeklyProfitCents !== null && (
                <dl className="facts">
                  <div>
                    <dt>Average week</dt>
                    <dd>{money(data.volatility.meanWeeklyProfitCents)}</dd>
                  </div>
                  <div>
                    <dt>Worst week</dt>
                    <dd>{money(data.volatility.worstWeekCents)}</dd>
                  </div>
                </dl>
              )}
          </section>

          <PaycheckCard paycheck={data.paycheck} />
          <Prop22Card check={data.prop22} />
        </div>
      )}
    </>
  );
}
