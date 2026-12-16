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
      milesTenths: 542,
      engagedMinutes: null,
      engagedMilesTenths: null
    });
  });

  it('sends optional Prop 22 engaged time and miles', async () => {
    const calls = mockApi({
      'GET /api/shifts': () => ({ body: { items: [] } }),
      'POST /api/shifts': (body) => ({
        status: 201,
        body: { item: { id: 'x', ...(body as object) } }
      })
    });
    renderWithProviders(<Shifts />);
    fill('Date', '2026-03-02');
    fill('App', 'doordash');
    fill('Hours', '4');
    fill('Minutes', '0');
    fill('App pay ($)', '70');
    fill('Engaged hours', '2');
    fill('Engaged minutes', '30');
    fill('Engaged miles', '35.5');
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(calls.some((c) => c.method === 'POST')).toBe(true)
    );
    expect(calls.find((c) => c.method === 'POST')?.body).toMatchObject({
      minutes: 240,
      engagedMinutes: 150,
      engagedMilesTenths: 355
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

describe('editing and deleting', () => {
  const row = {
    id: 'abc',
    date: '2026-03-02',
    platform: 'ubereats',
    minutes: 225,
    payCents: 106240,
    tipsCents: 3810,
    milesTenths: 542,
    engagedMinutes: 150,
    engagedMilesTenths: 400
  };

  it('loads a shift into the form and saves the changes with PUT', async () => {
    const calls = mockApi({
      'GET /api/shifts': () => ({ body: { items: [row] } }),
      'PUT /api/shifts/abc': (body) => ({
        body: { item: { id: 'abc', ...(body as object) } }
      })
    });
    renderWithProviders(<Shifts />);
    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Edit Uber Eats shift on Mar 2, 2026'
      })
    );
    expect(
      screen.getByRole('form', { name: 'Edit shift' })
    ).toBeInTheDocument();
    expect(screen.getByLabelText('App pay ($)')).toHaveValue('1062.40');
    expect(screen.getByLabelText('Hours')).toHaveValue(3);
    expect(screen.getByLabelText('Minutes')).toHaveValue(45);
    expect(screen.getByLabelText('Miles driven')).toHaveValue('54.2');
    fill('Tips ($)', '40');
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() =>
      expect(calls.some((c) => c.method === 'PUT')).toBe(true)
    );
    expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({
      date: '2026-03-02',
      platform: 'ubereats',
      minutes: 225,
      payCents: 106240,
      tipsCents: 4000,
      milesTenths: 542,
      engagedMinutes: 150,
      engagedMilesTenths: 400
    });
    expect(
      await screen.findByRole('form', { name: 'Log a shift' })
    ).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Updated shift.');
  });

  it('asks for confirmation before deleting', async () => {
    const calls = mockApi({
      'GET /api/shifts': () => ({ body: { items: [row] } }),
      'DELETE /api/shifts/abc': () => ({ status: 204 })
    });
    renderWithProviders(<Shifts />);
    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Delete Uber Eats shift on Mar 2, 2026'
      })
    );
    expect(calls.some((c) => c.method === 'DELETE')).toBe(false);
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Confirm: delete Uber Eats shift on Mar 2, 2026'
      })
    );
    await waitFor(() =>
      expect(
        calls.some((c) => c.method === 'DELETE' && c.path === '/api/shifts/abc')
      ).toBe(true)
    );
  });
});
