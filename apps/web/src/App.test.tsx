import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './App';

describe('App', () => {
  it('shows weekly totals computed by @gigflow/core', () => {
    render(<App />);
    const totals = screen.getByRole('region', { name: 'Weekly totals' });
    // income 1101.90, expenses 128.84 in the sample week
    expect(within(totals).getByText('$1,101.90')).toBeInTheDocument();
    expect(within(totals).getByText('$128.84')).toBeInTheDocument();
    expect(within(totals).getByText('$973.06')).toBeInTheDocument();
  });

  it('lists every day of the week and spending categories largest first', () => {
    render(<App />);
    expect(screen.getAllByRole('row')).toHaveLength(8); // header + 7 days
    const categories = screen
      .getAllByRole('listitem')
      .map((li) => li.textContent);
    expect(categories[0]).toBe('gas$100.85');
  });
});
