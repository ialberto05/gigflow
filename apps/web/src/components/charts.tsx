import { useId, useState, type ReactNode } from 'react';

/*
 * Small, dependency-free chart components. Conventions (see docs/adr/0010):
 * thin marks with 4px rounded data ends, hairline gridlines, text in text
 * colors (never the series color), a tooltip on hover AND keyboard focus,
 * and a table view under every chart so no value depends on hovering.
 */

export interface Datum {
  key: string;
  /** Axis or row label. */
  label: string;
  value: number;
  /** Extra lines for the tooltip. */
  details?: string[];
}

/** 3-5 round tick values covering [min, max]. */
export function niceTicks(min: number, max: number, count = 4): number[] {
  const lo = Math.min(0, min);
  const hi = Math.max(0, max);
  if (lo === hi) return [0];
  const raw = (hi - lo) / count;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step =
    ([1, 2, 2.5, 5, 10].find((m) => m * magnitude >= raw) ?? 10) * magnitude;
  const ticks: number[] = [];
  for (
    let t = Math.floor(lo / step) * step;
    t <= hi + step * 0.999;
    t += step
  ) {
    ticks.push(Math.round(t * 1e6) / 1e6);
    if (t >= hi) break;
  }
  return ticks;
}

function Tooltip({
  title,
  value,
  details
}: {
  title: string;
  value: string;
  details?: string[];
}) {
  return (
    <div className="chart-tooltip" role="presentation">
      <strong>{value}</strong>
      <span>{title}</span>
      {details?.map((line) => (
        <span key={line} className="chart-tooltip-detail">
          {line}
        </span>
      ))}
    </div>
  );
}

export function ChartTable({
  caption,
  labelHeader,
  valueHeader,
  rows
}: {
  caption: string;
  labelHeader: string;
  valueHeader: string;
  rows: { key: string; label: string; value: string; details?: string[] }[];
}) {
  return (
    <details className="chart-table">
      <summary>Show as table</summary>
      <table>
        <caption className="visually-hidden">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">{labelHeader}</th>
            <th scope="col" className="num">
              {valueHeader}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              <th scope="row">{row.label}</th>
              <td className="num">{row.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

/**
 * Vertical columns from a zero baseline (negative values hang below it).
 * One series, so no legend: the card title says what is plotted.
 */
export function ColumnChart({
  data,
  format,
  formatTick = format,
  ariaLabel,
  labelEvery = 1,
  height = 180
}: {
  data: Datum[];
  format: (value: number) => string;
  formatTick?: (value: number) => string;
  ariaLabel: string;
  /** Show every nth x-axis label to avoid collisions. */
  labelEvery?: number;
  height?: number;
}) {
  const [active, setActive] = useState<string | null>(null);
  const values = data.map((d) => d.value);
  const ticks = niceTicks(Math.min(...values, 0), Math.max(...values, 0));
  const lo = Math.min(...ticks);
  const hi = Math.max(...ticks);
  const span = hi - lo || 1;
  const y = (v: number) => ((hi - v) / span) * 100; // % from top
  const zero = y(0);

  return (
    <div className="column-chart" role="group" aria-label={ariaLabel}>
      <div className="column-plot" style={{ height }}>
        {ticks.map((t) => (
          <div
            key={t}
            className={t === 0 ? 'gridline baseline' : 'gridline'}
            style={{ top: `${y(t)}%` }}
          >
            <span className="tick">{formatTick(t)}</span>
          </div>
        ))}
        <div className="columns">
          {data.map((d) => {
            const top = Math.min(y(d.value), zero);
            const size = Math.abs(y(d.value) - zero);
            const negative = d.value < 0;
            return (
              <button
                type="button"
                key={d.key}
                className={`column-slot${active === d.key ? ' is-active' : ''}`}
                aria-label={`${d.label}: ${format(d.value)}`}
                onPointerEnter={() => setActive(d.key)}
                onPointerLeave={() => setActive(null)}
                onFocus={() => setActive(d.key)}
                onBlur={() => setActive(null)}
              >
                {size > 0 && (
                  <span
                    className={`column${negative ? ' negative' : ''}`}
                    style={{ top: `${top}%`, height: `max(${size}%, 2px)` }}
                  />
                )}
                {active === d.key && (
                  <Tooltip
                    title={d.label}
                    value={format(d.value)}
                    details={d.details}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>
      <div className="column-labels" aria-hidden="true">
        {data.map((d, i) => (
          <span key={d.key}>{i % labelEvery === 0 ? d.label : ''}</span>
        ))}
      </div>
    </div>
  );
}

/** Horizontal bars, one per row, value printed at the tip. */
export function BarList({
  data,
  format,
  ariaLabel
}: {
  data: Datum[];
  format: (value: number) => string;
  ariaLabel: string;
}) {
  const [active, setActive] = useState<string | null>(null);
  const max = Math.max(...data.map((d) => d.value), 0) || 1;
  return (
    <ul className="bar-list" aria-label={ariaLabel}>
      {data.map((d) => (
        <li key={d.key}>
          <button
            type="button"
            className={`bar-row${active === d.key ? ' is-active' : ''}`}
            aria-label={`${d.label}: ${format(d.value)}${d.details ? `. ${d.details.join('. ')}` : ''}`}
            onPointerEnter={() => setActive(d.key)}
            onPointerLeave={() => setActive(null)}
            onFocus={() => setActive(d.key)}
            onBlur={() => setActive(null)}
          >
            <span className="bar-label" title={d.label}>
              {d.label}
            </span>
            <span className="bar-track">
              <span
                className="bar"
                // Width = share of the track left after the value label, so the
                // bars stay proportional and the value sits at the tip.
                style={{
                  width: `calc((100% - var(--bar-value-space)) * ${Math.max(d.value, 0) / max})`
                }}
              />
              <span className="bar-value">{format(d.value)}</span>
            </span>
            {active === d.key && d.details && (
              <Tooltip
                title={d.label}
                value={format(d.value)}
                details={d.details}
              />
            )}
          </button>
        </li>
      ))}
    </ul>
  );
}

export interface Segment {
  key: string;
  label: string;
  value: number;
  /** CSS color variable for the categorical slot, e.g. var(--series-1). */
  color: string;
}

/**
 * One whole split into parts (tall segmented bar), with a legend that
 * carries each share. Shares sit in the legend, in text colour, because
 * white text on the lighter series fills fails WCAG contrast.
 */
export function SegmentedBar({
  segments,
  format,
  ariaLabel
}: {
  segments: Segment[];
  format: (value: number) => string;
  ariaLabel: string;
}) {
  const [active, setActive] = useState<string | null>(null);
  const tooltipId = useId();
  const total = segments.reduce((sum, s) => sum + Math.max(s.value, 0), 0);
  const visible = segments.filter((s) => s.value > 0);
  return (
    <div className="segmented" role="group" aria-label={ariaLabel}>
      <div className="segmented-bar">
        {visible.map((s) => {
          const share = s.value / total;
          return (
            <button
              type="button"
              key={s.key}
              className={`segment${active === s.key ? ' is-active' : ''}`}
              style={{ flexGrow: s.value, background: s.color }}
              aria-label={`${s.label}: ${format(s.value)}, ${Math.round(share * 100)}%`}
              aria-describedby={active === s.key ? tooltipId : undefined}
              onPointerEnter={() => setActive(s.key)}
              onPointerLeave={() => setActive(null)}
              onFocus={() => setActive(s.key)}
              onBlur={() => setActive(null)}
            >
              {active === s.key && (
                <Tooltip
                  title={s.label}
                  value={format(s.value)}
                  details={[`${Math.round(share * 100)}% of the total`]}
                />
              )}
            </button>
          );
        })}
      </div>
      <ul className="legend">
        {visible.map((s) => (
          <li key={s.key}>
            <span
              className="swatch"
              style={{ background: s.color }}
              aria-hidden="true"
            />
            {s.label}{' '}
            <span className="legend-share">
              {Math.round((s.value / total) * 100)}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function StatTile({
  label,
  value,
  note,
  hero = false
}: {
  label: string;
  value: string;
  note?: ReactNode;
  hero?: boolean;
}) {
  return (
    <div className={hero ? 'stat stat-hero' : 'stat'}>
      <span className="stat-label">{label}</span>
      <span className="stat-value">{value}</span>
      {note && <span className="stat-note">{note}</span>}
    </div>
  );
}
