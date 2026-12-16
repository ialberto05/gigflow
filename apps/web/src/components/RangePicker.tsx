import { RANGE_PRESETS, isRangePreset, type RangePreset } from '../range';
import { shortDate } from '../format';
import type { DateRange } from '@gigflow/core';

export function RangePicker({
  preset,
  range,
  onChange
}: {
  preset: RangePreset;
  range: DateRange;
  onChange: (preset: RangePreset) => void;
}) {
  return (
    <div className="filter-row">
      <label className="range-picker">
        <span className="visually-hidden">Date range</span>
        <select
          value={preset}
          onChange={(event) => {
            if (isRangePreset(event.target.value)) onChange(event.target.value);
          }}
        >
          {Object.entries(RANGE_PRESETS).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <span className="range-dates">
        {shortDate(range.start, true)} – {shortDate(range.end, true)}
      </span>
    </div>
  );
}
