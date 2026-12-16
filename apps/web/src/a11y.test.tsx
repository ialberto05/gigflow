import { planTaxes } from '@gigflow/core';
import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { axeViolations, mockApi, renderWithProviders } from './test-utils';

afterEach(() => vi.unstubAllGlobals());

const user = {
  id: 'u1',
  email: 'maria@example.com',
  filingStatus: 'single',
  isDemo: false,
  localMinWageCents: null
};
const plan = planTaxes({
  year: 2026,
  filingStatus: 'single',
  ytdProfitCents: 20_000_00,
  ytdGrossCents: 26_000_00,
  asOf: '2026-06-30'
});
const platform = {
  platform: 'doordash',
  label: 'DoorDash',
  shifts: 2,
  minutes: 300,
  milesTenths: 600,
  grossCents: 12000,
  tipsCents: 4000,
  directExpensesCents: 0,
  sharedExpensesCents: 2000,
  profitCents: 10000,
  shareOfGross: 1,
  grossPerHourCents: 2400,
  netPerHourCents: 2000
};
const summary = {
  range: { start: '2026-06-01', end: '2026-06-30' },
  asOf: '2026-06-30',
  mileageRate: { year: 2026, tenthCentsPerMile: 725 },
  profit: {
    shifts: 2,
    minutes: 300,
    shiftMilesTenths: 600,
    tripMilesTenths: 0,
    milesTenths: 600,
    payCents: 8000,
    tipsCents: 4000,
    grossCents: 12000,
    expensesCents: 2000,
    vehicleExpensesCents: 2000,
    otherExpensesCents: 0,
    profitCents: 10000,
    mileageDeductionCents: 4350,
    taxableProfitCents: 7650,
    grossPerHourCents: 2400,
    netPerHourCents: 2000,
    netPerMileCents: 167,
    byPlatform: [platform]
  },
  weekly: [
    {
      weekStart: '2026-06-01',
      grossCents: 12000,
      expensesCents: 2000,
      profitCents: 10000,
      minutes: 300,
      netPerHourCents: 2000
    },
    {
      weekStart: '2026-06-08',
      grossCents: 0,
      expensesCents: 500,
      profitCents: -500,
      minutes: 0,
      netPerHourCents: null
    }
  ],
  weekday: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(
    (weekday, i) => ({
      weekday,
      shifts: i === 0 ? 2 : 0,
      minutes: i === 0 ? 300 : 0,
      grossCents: i === 0 ? 12000 : 0,
      grossPerHourCents: i === 0 ? 2400 : null
    })
  ),
  volatility: {
    weeks: 1,
    meanWeeklyProfitCents: null,
    coefficientOfVariation: null,
    level: 'not_enough_data',
    worstWeekCents: null
  },
  expensesByCategory: [
    { category: 'gas', label: 'Gas / charging', amountCents: 2000, share: 1 }
  ],
  tax: {
    year: 2026,
    asOf: '2026-06-30',
    ytdGrossCents: 26_000_00,
    ytdTaxableProfitCents: 20_000_00,
    plan
  },
  paycheck: {
    weeks: 12,
    weeklyPaycheckCents: 61500,
    bufferCents: 42000,
    averageSpendableCents: 84210,
    spendable: []
  },
  prop22: {
    periods: [],
    shortfalls: [],
    totalShortfallCents: 0,
    uncheckedShifts: 0
  },
  taxUnavailableReason: null
};
const shiftRow = {
  id: '1',
  date: '2026-06-01',
  platform: 'doordash',
  minutes: 300,
  payCents: 8000,
  tipsCents: 4000,
  milesTenths: 600
};

function signedIn() {
  mockApi({
    'GET /api/auth/me': () => ({ body: { user } }),
    'GET /api/summary': () => ({ body: summary }),
    'GET /api/shifts': () => ({ body: { items: [shiftRow] } }),
    'GET /api/expenses': () => ({ body: { items: [] } }),
    'GET /api/trips': () => ({ body: { items: [] } })
  });
}

describe('accessibility (axe)', () => {
  it('sign-in page', async () => {
    mockApi({ 'GET /api/auth/me': () => ({ status: 401, body: {} }) });
    renderWithProviders(<App />, { route: '/login' });
    await screen.findByRole('heading', { level: 1 });
    expect(await axeViolations()).toEqual([]);
  });

  it('privacy page, reachable signed out', async () => {
    mockApi({ 'GET /api/auth/me': () => ({ status: 401, body: {} }) });
    renderWithProviders(<App />, { route: '/privacy' });
    await screen.findByRole('heading', { name: 'Privacy', level: 1 });
    expect(screen.getByText(/gigflow_session/)).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });

  it.each([
    ['/', 'Key numbers'],
    ['/taxes', 'Tax summary']
  ])('%s', async (route, region) => {
    signedIn();
    renderWithProviders(<App />, { route });
    await screen.findByRole('region', { name: region });
    expect(await axeViolations()).toEqual([]);
  });

  it.each([
    ['/shifts', 'Logged shifts'],
    ['/expenses', 'Expenses'],
    ['/mileage', 'Business trips'],
    ['/settings', 'Your data']
  ])('%s', async (route, heading) => {
    signedIn();
    renderWithProviders(<App />, { route });
    await screen.findByRole('heading', { name: heading, level: 2 });
    expect(await axeViolations()).toEqual([]);
  });
});
