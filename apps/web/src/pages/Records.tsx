import {
  EXPENSE_CATEGORIES,
  PLATFORMS,
  formatMiles,
  parseAmount,
  parseMiles,
  todayIso,
  type DateRange,
  type ExpenseCategory,
  type Platform
} from '@gigflow/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent, type ReactNode } from 'react';
import { ApiError, api, type RecordKind, type RecordTypes } from '../api';
import { RangePicker } from '../components/RangePicker';
import { hours, money, perHour, shortDate } from '../format';
import { useRange } from '../range';

const platformOptions = Object.entries(PLATFORMS) as [
  Platform,
  { label: string }
][];
const categoryOptions = Object.entries(EXPENSE_CATEGORIES) as [
  ExpenseCategory,
  { label: string }
][];

function useRecords<K extends RecordKind>(kind: K, range: DateRange) {
  const queryClient = useQueryClient();
  const list = useQuery({
    queryKey: [kind, range],
    queryFn: () => api.list(kind, range)
  });
  const invalidate = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: [kind] }),
      queryClient.invalidateQueries({ queryKey: ['summary'] })
    ]);
  const create = useMutation({
    mutationFn: (input: RecordTypes[K]['input']) => api.create(kind, input),
    onSuccess: invalidate
  });
  const remove = useMutation({
    mutationFn: (id: string) => api.remove(kind, id),
    onSuccess: invalidate
  });
  return { list, create, remove };
}

/** Turns form text into API values; throws a message for the user on bad input. */
function dollars(text: string, field: string, required = true): number {
  if (!text.trim() && !required) return 0;
  try {
    const cents = parseAmount(text, 'USD');
    if (cents < 0) throw new Error();
    return cents;
  } catch {
    throw new Error(`${field}: enter an amount like 42.50`);
  }
}

function miles(text: string, field: string, required = true): number {
  if (!text.trim() && !required) return 0;
  try {
    return parseMiles(text);
  } catch {
    throw new Error(`${field}: enter miles like 12.4`);
  }
}

function errorText(error: unknown): string | null {
  if (!error) return null;
  if (error instanceof ApiError && error.issues.length) {
    return error.issues.map((i) => `${i.path}: ${i.message}`).join(' ');
  }
  return error instanceof Error ? error.message : 'Something went wrong.';
}

function RecordForm({
  title,
  onSubmit,
  pending,
  serverError,
  children
}: {
  title: string;
  onSubmit: (form: FormData) => Promise<void>;
  pending: boolean;
  serverError: unknown;
  children: ReactNode;
}) {
  const [inputError, setInputError] = useState<string | null>(null);
  async function handle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setInputError(null);
    try {
      await onSubmit(new FormData(form));
      form.reset();
    } catch (error) {
      if (!(error instanceof ApiError)) setInputError(errorText(error));
    }
  }
  const message = inputError ?? errorText(serverError);
  return (
    <form
      className="card record-form"
      onSubmit={(e) => void handle(e)}
      aria-label={title}
    >
      <h2>{title}</h2>
      <div className="fields">{children}</div>
      {message && (
        <p className="form-error" role="alert">
          {message}
        </p>
      )}
      <button type="submit" className="button" disabled={pending}>
        {pending ? 'Saving…' : 'Save'}
      </button>
    </form>
  );
}

const field = (form: FormData, name: string) => String(form.get(name) ?? '');

function DateField() {
  return (
    <label>
      Date
      <input name="date" type="date" defaultValue={todayIso()} required />
    </label>
  );
}

function DeleteButton({
  onDelete,
  label
}: {
  onDelete: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      className="link-button"
      onClick={onDelete}
      aria-label={`Delete ${label}`}
    >
      Delete
    </button>
  );
}

function ListState({
  isPending,
  error,
  empty,
  children
}: {
  isPending: boolean;
  error: unknown;
  empty: boolean;
  children: ReactNode;
}) {
  if (error) return <p className="error-banner">{errorText(error)}</p>;
  if (isPending) return <p className="muted">Loading…</p>;
  if (empty) return <p className="muted">Nothing logged in this range yet.</p>;
  return <>{children}</>;
}

export function Shifts() {
  const { preset, range, setPreset } = useRange('4w');
  const { list, create, remove } = useRecords('shifts', range);
  const items = list.data?.items ?? [];
  return (
    <>
      <header className="page-header">
        <h1>Shifts</h1>
        <RangePicker preset={preset} range={range} onChange={setPreset} />
      </header>
      <div className="records">
        <RecordForm
          title="Log a shift"
          pending={create.isPending}
          serverError={create.error}
          onSubmit={async (form) => {
            const h = Number(field(form, 'hours') || 0);
            const m = Number(field(form, 'minutes') || 0);
            await create.mutateAsync({
              date: field(form, 'date'),
              platform: field(form, 'platform') as Platform,
              minutes: Math.round(h * 60 + m),
              payCents: dollars(field(form, 'pay'), 'App pay'),
              tipsCents: dollars(field(form, 'tips'), 'Tips', false),
              milesTenths: miles(field(form, 'miles'), 'Miles', false)
            });
          }}
        >
          <DateField />
          <label>
            App
            <select name="platform" defaultValue="doordash">
              {platformOptions.map(([key, p]) => (
                <option key={key} value={key}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>
          <fieldset className="duration">
            <legend>Time online</legend>
            <label>
              <input
                name="hours"
                type="number"
                min="0"
                max="24"
                step="1"
                defaultValue=""
                placeholder="0"
                aria-label="Hours"
              />
              <span>h</span>
            </label>
            <label>
              <input
                name="minutes"
                type="number"
                min="0"
                max="59"
                step="1"
                defaultValue=""
                placeholder="0"
                aria-label="Minutes"
              />
              <span>m</span>
            </label>
          </fieldset>
          <label>
            App pay ($)
            <input
              name="pay"
              inputMode="decimal"
              placeholder="62.40"
              required
            />
          </label>
          <label>
            Tips ($)
            <input name="tips" inputMode="decimal" placeholder="38.00" />
          </label>
          <label>
            Miles driven
            <input name="miles" inputMode="decimal" placeholder="54.2" />
          </label>
        </RecordForm>
        <section className="card">
          <h2>Logged shifts</h2>
          <ListState
            isPending={list.isPending}
            error={list.error}
            empty={items.length === 0}
          >
            <table className="records-table">
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">App</th>
                  <th scope="col" className="num">
                    Time
                  </th>
                  <th scope="col" className="num">
                    Earned
                  </th>
                  <th scope="col" className="num">
                    Per hour
                  </th>
                  <th scope="col" className="num">
                    Miles
                  </th>
                  <th scope="col">
                    <span className="visually-hidden">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.map((s) => {
                  const earned = s.payCents + s.tipsCents;
                  return (
                    <tr key={s.id}>
                      <td>{shortDate(s.date, true)}</td>
                      <td>{PLATFORMS[s.platform].label}</td>
                      <td className="num">{hours(s.minutes)}</td>
                      <td className="num">{money(earned)}</td>
                      <td className="num">
                        {perHour(Math.round((earned * 60) / s.minutes))}
                      </td>
                      <td className="num">{formatMiles(s.milesTenths)}</td>
                      <td>
                        <DeleteButton
                          label={`${PLATFORMS[s.platform].label} shift on ${s.date}`}
                          onDelete={() => remove.mutate(s.id)}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </ListState>
        </section>
      </div>
    </>
  );
}

export function Expenses() {
  const { preset, range, setPreset } = useRange('4w');
  const { list, create, remove } = useRecords('expenses', range);
  const items = list.data?.items ?? [];
  return (
    <>
      <header className="page-header">
        <h1>Expenses</h1>
        <RangePicker preset={preset} range={range} onChange={setPreset} />
      </header>
      <div className="records">
        <RecordForm
          title="Add an expense"
          pending={create.isPending}
          serverError={create.error}
          onSubmit={async (form) => {
            const platform = field(form, 'platform');
            await create.mutateAsync({
              date: field(form, 'date'),
              category: field(form, 'category') as ExpenseCategory,
              amountCents: dollars(field(form, 'amount'), 'Amount'),
              platform: platform ? (platform as Platform) : null,
              note: field(form, 'note').trim() || null
            });
          }}
        >
          <DateField />
          <label>
            Category
            <select name="category" defaultValue="gas">
              {categoryOptions.map(([key, c]) => (
                <option key={key} value={key}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Amount ($)
            <input
              name="amount"
              inputMode="decimal"
              placeholder="48.20"
              required
            />
          </label>
          <label>
            For one app only
            <select name="platform" defaultValue="">
              <option value="">Shared across apps</option>
              {platformOptions.map(([key, p]) => (
                <option key={key} value={key}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>
          <label className="wide">
            Note
            <input name="note" maxLength={200} placeholder="Optional" />
          </label>
        </RecordForm>
        <section className="card">
          <h2>Expenses</h2>
          <p className="card-sub">
            With the standard mileage method, gas, insurance and other car costs
            are covered by the per-mile deduction. Log them anyway to see your
            real cash profit.
          </p>
          <ListState
            isPending={list.isPending}
            error={list.error}
            empty={items.length === 0}
          >
            <table className="records-table">
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Category</th>
                  <th scope="col">App</th>
                  <th scope="col" className="num">
                    Amount
                  </th>
                  <th scope="col">
                    <span className="visually-hidden">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.map((e) => (
                  <tr key={e.id}>
                    <td>{shortDate(e.date, true)}</td>
                    <td>
                      {EXPENSE_CATEGORIES[e.category].label}
                      {e.note && <span className="row-note">{e.note}</span>}
                    </td>
                    <td>
                      {e.platform ? PLATFORMS[e.platform].label : 'Shared'}
                    </td>
                    <td className="num">{money(e.amountCents)}</td>
                    <td>
                      <DeleteButton
                        label={`${EXPENSE_CATEGORIES[e.category].label} expense on ${e.date}`}
                        onDelete={() => remove.mutate(e.id)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ListState>
        </section>
      </div>
    </>
  );
}

export function Mileage() {
  const { preset, range, setPreset } = useRange('4w');
  const { list, create, remove } = useRecords('trips', range);
  const items = list.data?.items ?? [];
  return (
    <>
      <header className="page-header">
        <h1>Mileage</h1>
        <RangePicker preset={preset} range={range} onChange={setPreset} />
      </header>
      <div className="records">
        <RecordForm
          title="Log a business trip"
          pending={create.isPending}
          serverError={create.error}
          onSubmit={async (form) => {
            await create.mutateAsync({
              date: field(form, 'date'),
              milesTenths: miles(field(form, 'miles'), 'Miles'),
              purpose: field(form, 'purpose')
            });
          }}
        >
          <DateField />
          <label>
            Miles
            <input
              name="miles"
              inputMode="decimal"
              placeholder="6.5"
              required
            />
          </label>
          <label className="wide">
            Purpose
            <input
              name="purpose"
              maxLength={120}
              placeholder="Bought delivery bags"
              required
            />
          </label>
        </RecordForm>
        <section className="card">
          <h2>Business trips</h2>
          <p className="card-sub">
            Miles you drive during shifts are logged with each shift. Add other
            business driving here, such as supply runs or trips to the mechanic.
            Commuting doesn't count.
          </p>
          <ListState
            isPending={list.isPending}
            error={list.error}
            empty={items.length === 0}
          >
            <table className="records-table">
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Purpose</th>
                  <th scope="col" className="num">
                    Miles
                  </th>
                  <th scope="col">
                    <span className="visually-hidden">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.map((t) => (
                  <tr key={t.id}>
                    <td>{shortDate(t.date, true)}</td>
                    <td>{t.purpose}</td>
                    <td className="num">{formatMiles(t.milesTenths)}</td>
                    <td>
                      <DeleteButton
                        label={`trip on ${t.date}`}
                        onDelete={() => remove.mutate(t.id)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ListState>
        </section>
      </div>
    </>
  );
}
