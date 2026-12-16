import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axeViolations, mockApi, renderWithProviders } from '../test-utils';
import { Settings } from '../pages/Settings';
import { PaycheckCard, Prop22Card, TaxDueBanner } from './Insights';

afterEach(() => vi.unstubAllGlobals());

const installment = {
  authority: 'federal' as const,
  due: '2027-01-15',
  amountCents: 123456,
  isPast: false
};

describe('TaxDueBanner', () => {
  it('shows a payment due within 30 days', () => {
    renderWithProviders(
      <TaxDueBanner installment={installment} asOf="2026-12-20" />
    );
    expect(
      screen.getByRole('complementary', { name: 'Upcoming tax payment' })
    ).toHaveTextContent('$1,234.56 to the IRS');
  });

  it('stays hidden when the payment is further out', () => {
    renderWithProviders(
      <TaxDueBanner installment={installment} asOf="2026-12-15" />
    );
    expect(screen.queryByRole('complementary')).toBeNull();
  });
});

describe('PaycheckCard', () => {
  it('asks for more history before suggesting an amount', () => {
    renderWithProviders(
      <PaycheckCard
        paycheck={{
          weeks: 2,
          weeklyPaycheckCents: null,
          bufferCents: null,
          averageSpendableCents: null,
          spendable: []
        }}
      />
    );
    expect(screen.getByText(/at least four full weeks/)).toHaveTextContent(
      '2 so far'
    );
  });

  it('shows the weekly amount and the buffer', () => {
    renderWithProviders(
      <PaycheckCard
        paycheck={{
          weeks: 12,
          weeklyPaycheckCents: 61500,
          bufferCents: 42000,
          averageSpendableCents: 84210,
          spendable: []
        }}
      />
    );
    expect(screen.getByText('$615.00 a week')).toBeInTheDocument();
    expect(screen.getByText('$420.00')).toBeInTheDocument();
  });
});

describe('Prop22Card', () => {
  const period = {
    platform: 'doordash' as const,
    label: 'DoorDash',
    weekStart: '2026-03-02',
    shifts: 2,
    engagedMinutes: 210,
    engagedMilesTenths: 355,
    payCents: 7000,
    floorCents: 8412,
    shortfallCents: 1412,
    minimumWageCents: 1690
  };

  it('lists weeks below the floor with the arithmetic, and passes axe', async () => {
    const { container } = renderWithProviders(
      <Prop22Card
        check={{
          periods: [
            period,
            { ...period, platform: 'lyft', label: 'Lyft', shortfallCents: 0 }
          ],
          shortfalls: [period],
          totalShortfallCents: 1412,
          uncheckedShifts: 3
        }}
      />
    );
    expect(screen.getAllByText('$14.12')).toHaveLength(2); // total and table row
    expect(
      screen.getByText(/Possibly underpaid in 1 of 2 weeks checked/)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/floor \$84\.12; paid \$70\.00 without tips/)
    ).toBeInTheDocument();
    expect(
      screen.getByText('3 shifts without engaged time weren’t checked.')
    ).toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);
  });

  it('confirms when every week met the floor', () => {
    renderWithProviders(
      <Prop22Card
        check={{
          periods: [{ ...period, shortfallCents: 0 }],
          shortfalls: [],
          totalShortfallCents: 0,
          uncheckedShifts: 0
        }}
      />
    );
    expect(
      screen.getByText(/Every week checked \(1 by app\) met/)
    ).toBeInTheDocument();
  });
});

describe('Settings: CSV import and local wage', () => {
  const user = {
    id: 'u',
    email: 'maria@example.com',
    filingStatus: 'single',
    isDemo: false,
    localMinWageCents: null
  };

  it('lists each bad line when an import is rejected', async () => {
    const calls = mockApi({
      'GET /api/auth/me': () => ({ body: { user } }),
      'POST /api/import/shifts': () => ({
        status: 400,
        body: {
          error: 'import_errors',
          message: 'Nothing was imported. Fix this row and try again.',
          errors: [
            {
              line: 3,
              message: 'minutes must be a whole number from 1 to 1440'
            }
          ]
        }
      })
    });
    renderWithProviders(<Settings />);
    const input = await screen.findByLabelText('CSV file');
    fireEvent.change(input, {
      target: {
        files: [
          new File(['date,platform,minutes,pay\n'], 'shifts.csv', {
            type: 'text/csv'
          })
        ]
      }
    });
    fireEvent.submit(input.closest('form') as HTMLFormElement);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Line 3: minutes must be a whole number'
    );
    expect(calls.find((c) => c.path === '/api/import/shifts')?.body).toEqual({
      csv: 'date,platform,minutes,pay\n'
    });
  });

  it('saves a local minimum wage in cents', async () => {
    const calls = mockApi({
      'GET /api/auth/me': () => ({ body: { user } }),
      'PUT /api/profile': () => ({
        body: { user: { ...user, localMinWageCents: 1867 } }
      })
    });
    renderWithProviders(<Settings />);
    fireEvent.change(await screen.findByLabelText(/Local minimum wage/), {
      target: { value: '$18.67' }
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save wage' }));
    await waitFor(() =>
      expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({
        localMinWageCents: 1867
      })
    );
  });
});
