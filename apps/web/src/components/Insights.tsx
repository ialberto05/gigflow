import {
  addDays,
  formatMiles,
  type Installment,
  type Paycheck,
  type Prop22Check
} from '@gigflow/core';
import { Link } from 'react-router';
import { hours, money, shortDate } from '../format';

/** Shown when an estimated tax payment is due within 30 days. */
export function TaxDueBanner({
  installment,
  asOf
}: {
  installment: Installment | null;
  asOf: string;
}) {
  if (!installment || installment.due > addDays(asOf, 30)) return null;
  const to =
    installment.authority === 'federal' ? 'the IRS' : 'the California FTB';
  return (
    <aside className="callout" aria-label="Upcoming tax payment">
      <strong>
        Estimated tax payment due {shortDate(installment.due, true)}:{' '}
        {money(installment.amountCents)} to {to}.
      </strong>{' '}
      <Link to="/taxes">See how it’s calculated</Link>
    </aside>
  );
}

export function PaycheckCard({ paycheck }: { paycheck: Paycheck }) {
  return (
    <section className="card" aria-labelledby="paycheck">
      <h2 id="paycheck">Steady paycheck</h2>
      {paycheck.weeklyPaycheckCents === null ? (
        <p className="muted">
          Log at least four full weeks to get a weekly amount you can count on.
          ({paycheck.weeks} so far in the last 12 weeks.)
        </p>
      ) : (
        <>
          <p className="big-figure">
            {money(paycheck.weeklyPaycheckCents)} a week
          </p>
          <p>
            Pay yourself this every week. Over your last {paycheck.weeks} weeks,
            you kept at least this much after expenses and the tax reserve in
            about three weeks out of four.
          </p>
          <dl className="facts">
            <div>
              <dt>Typical week</dt>
              <dd>{money(paycheck.averageSpendableCents ?? 0)}</dd>
            </div>
            <div>
              <dt>Buffer to keep</dt>
              <dd>{money(paycheck.bufferCents ?? 0)}</dd>
            </div>
          </dl>
          <p className="muted small">
            {paycheck.bufferCents
              ? 'The buffer covers the slow weeks: had you paid yourself this amount over the last weeks, your savings would have dipped by this much at most.'
              : 'Over the last weeks, every slow week was covered by earlier good ones, so no extra buffer was needed.'}
          </p>
        </>
      )}
    </section>
  );
}

export function Prop22Card({ check }: { check: Prop22Check }) {
  const checked = check.periods.length;
  return (
    <section className="card" aria-labelledby="prop22">
      <h2 id="prop22">California pay floor (Prop 22)</h2>
      {checked === 0 ? (
        <p className="muted">
          Add engaged time and miles from your app statements when you log
          shifts, and GigFlow will check each week’s pay against the Prop 22
          minimum.
        </p>
      ) : check.shortfalls.length === 0 ? (
        <p>
          <span className="status-good" aria-hidden="true">
            ✓
          </span>{' '}
          Every week checked ({checked} by app) met the Prop 22 minimum.
        </p>
      ) : (
        <>
          <p className="big-figure">{money(check.totalShortfallCents)}</p>
          <p>
            <span className="status-warn" aria-hidden="true">
              ⚠
            </span>{' '}
            Possibly underpaid in {check.shortfalls.length} of {checked} weeks
            checked (counted per app). Pay without tips was below 120% of
            minimum wage for engaged time plus the per-mile amount.
          </p>
          <table className="compact-table">
            <caption className="visually-hidden">
              Weeks below the Prop 22 minimum
            </caption>
            <thead>
              <tr>
                <th scope="col">Week of</th>
                <th scope="col">App</th>
                <th scope="col" className="num">
                  Short by
                </th>
              </tr>
            </thead>
            <tbody>
              {check.shortfalls.slice(0, 5).map((p) => (
                <tr key={`${p.platform}-${p.weekStart}`}>
                  <td>{shortDate(p.weekStart)}</td>
                  <td>{p.label}</td>
                  <td className="num">{money(p.shortfallCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <details className="chart-table">
            <summary>How it’s calculated</summary>
            <ul className="notes">
              {check.shortfalls.slice(0, 5).map((p) => (
                <li key={`${p.platform}-${p.weekStart}`}>
                  {p.label}, week of {shortDate(p.weekStart)}:{' '}
                  {hours(p.engagedMinutes)} engaged ×{' '}
                  {money(Math.round(p.minimumWageCents * 1.2))}/hr +{' '}
                  {formatMiles(p.engagedMilesTenths)} mi = floor{' '}
                  {money(p.floorCents)}; paid {money(p.payCents)} without tips.
                </li>
              ))}
            </ul>
            <p className="muted small">
              Apps must top up pay to the floor for each earnings period. If an
              app’s statement doesn’t show an adjustment, contact its support
              with these numbers. GigFlow uses Monday–Sunday weeks, which may
              differ from an app’s pay period.
            </p>
          </details>
        </>
      )}
      {check.uncheckedShifts > 0 && (
        <p className="muted small">
          {check.uncheckedShifts === 1
            ? '1 shift without engaged time wasn’t checked.'
            : `${check.uncheckedShifts} shifts without engaged time weren’t checked.`}
        </p>
      )}
    </section>
  );
}
