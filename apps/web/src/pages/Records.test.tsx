import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockApi, renderWithProviders } from '../test-utils';
import { Shifts } from './Records';

afterEach(() => vi.unstubAllGlobals());

function fill(label: string | RegExp, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

describe('Log a shift', () => {
  it('converts the form to exact cents, minutes and tenths of a mile', async () => {
    const calls = mockApi({
      'GET /api/shifts': () => ({ body: { items: [] } }),
      'POST /api/shifts': (body) => ({
        status: 201,
        body: { item: { id: 'x', ...(body as object) } }
      })
    });
    renderWithProviders(<Shifts />);
    fill('Date', '2026-03-02');
    fill('App', 'ubereats');
    fill('Hours', '3');
    fill('Minutes', '45');
    fill('App pay ($)', '$1,062.40');
    fill('Tips ($)', '38.1');
    fill('Miles driven', '54.2');
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(calls.some((c) => c.method === 'POST')).toBe(true)
    );
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual({
      date: '2026-03-02',
      platform: 'ubereats',
      minutes: 225,
      payCents: 106240,
      tipsCents: 3810,
      milesTenths: 542
    });
  });

  it('explains invalid input without calling the API', async () => {
    const calls = mockApi({
      'GET /api/shifts': () => ({ body: { items: [] } })
    });
    renderWithProviders(<Shifts />);
    fill('Hours', '2');
    fill('App pay ($)', '12.345');
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'App pay: enter an amount like 42.50'
    );
    expect(calls.filter((c) => c.method === 'POST')).toEqual([]);
  });

  it('shows validation messages from the server', async () => {
    mockApi({
      'GET /api/shifts': () => ({ body: { items: [] } }),
      'POST /api/shifts': () => ({
        status: 400,
        body: {
          error: 'validation_error',
          message: 'Some fields are invalid.',
          issues: [{ path: 'minutes', message: 'Log at least one minute.' }]
        }
      })
    });
    renderWithProviders(<Shifts />);
    fill('App pay ($)', '10');
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'minutes: Log at least one minute.'
    );
  });
});
