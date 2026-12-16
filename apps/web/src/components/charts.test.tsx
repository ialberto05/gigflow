import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ColumnChart, SegmentedBar, niceTicks } from './charts';

describe('niceTicks', () => {
  it('produces round ticks that include zero', () => {
    expect(niceTicks(0, 3870)).toEqual([0, 1000, 2000, 3000, 4000]);
    expect(niceTicks(-500, 1500)).toEqual([-500, 0, 500, 1000, 1500]);
    expect(niceTicks(0, 0)).toEqual([0]);
  });
});

describe('ColumnChart', () => {
  const data = [
    { key: 'a', label: 'Mar 2', value: 12000, details: ['3 shifts'] },
    { key: 'b', label: 'Mar 9', value: -2500 }
  ];
  const format = (v: number) => `$${v / 100}`;

  it('names every column for screen readers', () => {
    render(
      <ColumnChart ariaLabel="Profit by week" data={data} format={format} />
    );
    expect(
      screen.getByRole('group', { name: 'Profit by week' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Mar 9: $-25' })
    ).toBeInTheDocument();
  });

  it('shows the tooltip on keyboard focus, not only on hover', () => {
    render(<ColumnChart ariaLabel="Profit" data={data} format={format} />);
    fireEvent.focus(screen.getByRole('button', { name: 'Mar 2: $120' }));
    expect(screen.getByText('3 shifts')).toBeInTheDocument();
  });
});

describe('SegmentedBar', () => {
  it('labels parts by share, skips empty parts and lists them in the legend', () => {
    render(
      <SegmentedBar
        ariaLabel="Tax"
        format={(v) => String(v)}
        segments={[
          { key: 'se', label: 'Self-employment', value: 750, color: 'red' },
          { key: 'fed', label: 'Federal', value: 250, color: 'blue' },
          { key: 'ca', label: 'California', value: 0, color: 'green' }
        ]}
      />
    );
    expect(
      screen.getByRole('button', { name: 'Self-employment: 750, 75%' })
    ).toBeInTheDocument();
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual(
      ['Self-employment 75%', 'Federal 25%']
    );
  });
});
