import {
  expenseByTagReport,
  expenseIncomeReport,
  formatMoney
} from '@gigflow/core';
import { SAMPLE_TRANSACTIONS, SAMPLE_WEEK } from './sampleWeek';
import './App.css';

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const usd = (minor: number) => formatMoney(minor, 'USD');
const weekday = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', {
    weekday: 'short',
    timeZone: 'UTC'
  });

export function App() {
  const report = expenseIncomeReport(SAMPLE_TRANSACTIONS, {
    range: SAMPLE_WEEK,
    granularity: 'day',
    base: 'USD'
  });
  const spending = expenseByTagReport(SAMPLE_TRANSACTIONS, {
    range: SAMPLE_WEEK,
    base: 'USD'
  });
  const totals = {
    earned: sum(report.income),
    spent: sum(report.expense),
    net: sum(report.net)
  };

  return (
    <>
      <header className="topbar">
        <img src="/favicon.svg" alt="" width={32} height={32} />
        <span className="wordmark">GigFlow</span>
      </header>
      <main className="page">
        <p className="eyebrow">Preview · sample data</p>
        <h1>Your week at a glance</h1>
        <p className="lede">
          GigFlow is being rebuilt. This page runs a sample week through the new
          money engine (<code>@gigflow/core</code>): every figure is calculated
          in integer cents.
        </p>

        <section aria-label="Weekly totals" className="stats">
          <Stat label="Earned" value={usd(totals.earned)} />
          <Stat label="Spent" value={usd(totals.spent)} />
          <Stat label="Net" value={usd(totals.net)} emphasis />
        </section>

        <div className="grid">
          <section>
            <h2>By day</h2>
            <table>
              <thead>
                <tr>
                  <th scope="col">Day</th>
                  <th scope="col" className="num">
                    Earned
                  </th>
                  <th scope="col" className="num">
                    Spent
                  </th>
                  <th scope="col" className="num">
                    Net
                  </th>
                </tr>
              </thead>
              <tbody>
                {report.buckets.map((day, i) => (
                  <tr key={day}>
                    <th scope="row">
                      {weekday(day)}{' '}
                      <span className="muted">{day.slice(5)}</span>
                    </th>
                    <td className="num">{usd(report.income[i] ?? 0)}</td>
                    <td className="num">{usd(report.expense[i] ?? 0)}</td>
                    <td className="num">{usd(report.net[i] ?? 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <section>
            <h2>Spending by category</h2>
            <ul className="tags">
              {spending.map(({ tag, amount }) => (
                <li key={tag}>
                  <span>{tag}</span>
                  <span className="num">{usd(amount)}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </main>
    </>
  );
}

function Stat({
  label,
  value,
  emphasis = false
}: {
  label: string;
  value: string;
  emphasis?: boolean;
}) {
  return (
    <div className={emphasis ? 'stat stat--emphasis' : 'stat'}>
      <span className="stat__label">{label}</span>
      <span className="stat__value">{value}</span>
    </div>
  );
}
