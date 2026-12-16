import { fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { mockApi, renderWithProviders } from './test-utils';

const user = {
  id: 'u1',
  email: 'maria@example.com',
  filingStatus: 'single',
  isDemo: false,
  localMinWageCents: null
};

const summary = {
  range: { start: '2026-03-02', end: '2026-03-08' },
  asOf: '2026-03-08',
  mileageRate: { year: 2026, tenthCentsPerMile: 725 },
  profit: {
    shifts: 3,
    minutes: 540,
    shiftMilesTenths: 1000,
    tripMilesTenths: 55,
    milesTenths: 1055,
    payCents: 14000,
    tipsCents: 8000,
    grossCents: 22000,
    expensesCents: 6500,
    vehicleExpensesCents: 3000,
    otherExpensesCents: 3500,
    profitCents: 15500,
    mileageDeductionCents: 7649,
    taxableProfitCents: 10851,
    grossPerHourCents: 2444,
    netPerHourCents: 1722,
    netPerMileCents: 147,
    byPlatform: [
      {
        platform: 'doordash',
        label: 'DoorDash',
        shifts: 1,
        minutes: 240,
        milesTenths: 600,
        grossCents: 10000,
        tipsCents: 4000,
        directExpensesCents: 0,
        sharedExpensesCents: 2400,
        profitCents: 7600,
        shareOfGross: 0.4545,
        grossPerHourCents: 2500,
        netPerHourCents: 1900
      }
    ]
  },
  weekly: [
    {
      weekStart: '2026-03-02',
      grossCents: 22000,
      expensesCents: 6500,
      profitCents: 15500,
      minutes: 540,
      netPerHourCents: 1722
    }
  ],
  weekday: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((weekday) => ({
    weekday,
    shifts: 0,
    minutes: 0,
    grossCents: 0,
    grossPerHourCents: null
  })),
  volatility: {
    weeks: 1,
    meanWeeklyProfitCents: null,
    coefficientOfVariation: null,
    level: 'not_enough_data',
    worstWeekCents: null
  },
  expensesByCategory: [
    { category: 'gas', label: 'Gas / charging', amountCents: 3000, share: 1 }
  ],
  tax: {
    year: 2026,
    asOf: '2026-03-08',
    ytdGrossCents: 22000,
    ytdTaxableProfitCents: 10851,
    plan: {
      projectedProfitCents: 590000,
      ytdTaxCents: 2400,
      reserveRate: 0.109,
      projected: {} as never,
      installments: [],
      nextInstallment: {
        authority: 'federal',
        due: '2026-04-15',
        amountCents: 21000,
        isPast: false
      }
    }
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

afterEach(() => vi.unstubAllGlobals());

describe('App', () => {
  it('sends signed-out visitors to the sign-in page', async () => {
    mockApi({
      'GET /api/auth/me': () => ({
        status: 401,
        body: { error: 'unauthenticated', message: 'Sign in.' }
      })
    });
    renderWithProviders(<App />);
    expect(
      await screen.findByRole('heading', { name: 'Know what you really earn.' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Try the demo, no sign-up' })
    ).toBeInTheDocument();
  });

  it('shows the dashboard numbers from the API', async () => {
    mockApi({
      'GET /api/auth/me': () => ({ body: { user } }),
      'GET /api/summary': () => ({ body: summary })
    });
    renderWithProviders(<App />);
    const stats = await screen.findByRole('region', { name: 'Key numbers' });
    expect(within(stats).getByText('$17.22/hr')).toBeInTheDocument();
    expect(within(stats).getByText('$220.00')).toBeInTheDocument();
    expect(within(stats).getByText('$155.00')).toBeInTheDocument();
    expect(screen.getByText('11%')).toBeInTheDocument(); // tax reserve
    expect(
      screen.getByText(/\$210\.00 to the IRS by Apr 15, 2026/)
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /DoorDash: \$19\.00\/hr/ })
    ).toBeInTheDocument();
  });

  it('returns to the sign-in page after signing out', async () => {
    mockApi({
      'GET /api/auth/me': () => ({ body: { user } }),
      'GET /api/summary': () => ({ body: summary }),
      'POST /api/auth/logout': () => ({ status: 204 })
    });
    renderWithProviders(<App />);
    await screen.findByRole('region', { name: 'Key numbers' });
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(
      await screen.findByRole('button', { name: 'Try the demo, no sign-up' })
    ).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Key numbers' })).toBeNull();
  });

  it('shows the error from a failed sign-in', async () => {
    mockApi({
      'GET /api/auth/me': () => ({ status: 401, body: {} }),
      'POST /api/auth/login': () => ({
        status: 401,
        body: {
          error: 'invalid_credentials',
          message: 'Email or password is incorrect.'
        }
      })
    });
    renderWithProviders(<App />, { route: '/login' });
    fireEvent.change(await screen.findByLabelText('Email'), {
      target: { value: 'a@example.com' }
    });
    fireEvent.change(screen.getByLabelText(/^Password/), {
      target: { value: 'wrong password' }
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Email or password is incorrect.'
    );
  });
});
