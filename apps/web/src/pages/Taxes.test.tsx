import { planTaxes } from '@gigflow/core';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockApi, renderWithProviders } from '../test-utils';
import { Settings } from './Settings';
import { Taxes } from './Taxes';

afterEach(() => vi.unstubAllGlobals());

const user = {
  id: 'u1',
  email: 'maria@example.com',
  filingStatus: 'single',
  isDemo: false
};
// Real numbers from the tax engine: $20,000 taxable profit by June 30.
const plan = planTaxes({
  year: 2026,
  filingStatus: 'single',
  ytdProfitCents: 20_000_00,
  ytdGrossCents: 26_000_00,
  asOf: '2026-06-30'
});
const summary = {
  range: { start: '2026-01-01', end: '2026-06-30' },
  asOf: '2026-06-30',
  mileageRate: { year: 2026, tenthCentsPerMile: 725 },
  tax: {
    year: 2026,
    asOf: '2026-06-30',
    ytdGrossCents: 26_000_00,
    ytdTaxableProfitCents: 20_000_00,
    plan
  },
  taxUnavailableReason: null
};

describe('Taxes page', () => {
  it('shows the reserve, the breakdown that adds up, and the payment schedule', async () => {
    mockApi({
      'GET /api/auth/me': () => ({ body: { user } }),
      'GET /api/summary': () => ({ body: summary })
    });
    renderWithProviders(<Taxes />);
    const stats = await screen.findByRole('region', { name: 'Tax summary' });
    expect(
      within(stats).getByText(`${Math.round(plan.reserveRate * 100)}%`)
    ).toBeInTheDocument();

    const total = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(plan.projected.totalTaxCents / 100);
    expect(
      screen.getByRole('heading', { name: `Projected 2026 tax: ${total}` })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /^Self-employment tax/ })
    ).toBeInTheDocument();

    const rows = within(
      screen.getByRole('table', { name: 'How the projected tax is calculated' })
    ).getAllByRole('row');
    expect(rows.at(-1)).toHaveTextContent(`Total${total}`);

    const schedule = screen
      .getAllByRole('table')
      .find((t) => within(t).queryByText('Due'));
    expect(schedule).toBeDefined();
    expect(within(schedule!).getAllByText('past')).toHaveLength(4); // Apr 15 and Jun 15, federal and California
    expect(screen.getByText(/not tax advice/)).toBeInTheDocument();
  });

  it('explains when a year has no tax rates yet', async () => {
    mockApi({
      'GET /api/auth/me': () => ({ body: { user } }),
      'GET /api/summary': () => ({
        body: {
          ...summary,
          tax: null,
          taxUnavailableReason: '2027 tax rates are not available yet.'
        }
      })
    });
    renderWithProviders(<Taxes />);
    expect(
      await screen.findByText('2027 tax rates are not available yet.')
    ).toBeInTheDocument();
  });
});

describe('Settings page', () => {
  it('saves the filing status', async () => {
    const calls = mockApi({
      'GET /api/auth/me': () => ({ body: { user } }),
      'PUT /api/profile': (body) => ({
        body: { user: { ...user, ...(body as object) } }
      })
    });
    renderWithProviders(<Settings />);
    fireEvent.click(
      await screen.findByRole('radio', { name: /Married filing jointly/ })
    );
    await waitFor(() =>
      expect(
        screen.getByRole('radio', { name: /Married filing jointly/ })
      ).toBeChecked()
    );
    expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({
      filingStatus: 'married_joint'
    });
  });
});
