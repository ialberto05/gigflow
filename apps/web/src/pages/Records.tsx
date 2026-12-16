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
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode
} from 'react';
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

// ---------------------------------------------------------------------------
// Form value conversion: text in, exact integers out (and back for editing).

/** Parses a dollar amount into cents; throws a message for the user on bad input. */
export function dollars(text: string, label: string, required = true): number {
  if (!text.trim() && !required) return 0;
  try {
    const cents = parseAmount(text, 'USD');
    if (cents < 0) throw new Error();
    return cents;
  } catch {
    throw new Error(`${label}: enter an amount like 42.50`);
  }
}

export function miles(text: string, label: string, required = true): number {
  if (!text.trim() && !required) return 0;
  try {
    return parseMiles(text);
  } catch {
    throw new Error(`${label}: enter miles like 12.4`);
  }
}

/** Cents as an input value: 6240 -> "62.40", 0 -> "". */
const centsInput = (cents: number) => (cents ? (cents / 100).toFixed(2) : '');
const milesInput = (tenths: number) =>
  tenths ? formatMiles(tenths).replace(/,/g, '') : '';

function errorText(error: unknown): string | null {
  if (!error) return null;
  if (error instanceof ApiError && error.issues.length) {
    return error.issues.map((i) => `${i.path}: ${i.message}`).join(' ');
  }
  return error instanceof Error ? error.message : 'Something went wrong.';
}

const field = (form: FormData, name: string) => String(form.get(name) ?? '');

/** Optional Prop 22 fields: both null when left empty. */
function engaged(form: FormData): {
  engagedMinutes: number | null;
  engagedMilesTenths: number | null;
} {
  const h = field(form, 'engagedHours').trim();
  const m = field(form, 'engagedMinutes').trim();
  const mi = field(form, 'engagedMiles').trim();
  if (!h && !m && !mi)
    return { engagedMinutes: null, engagedMilesTenths: null };
  return {
    engagedMinutes: Math.round(Number(h || 0) * 60 + Number(m || 0)),
    engagedMilesTenths: miles(mi, 'Engaged miles', false)
  };
}

// ---------------------------------------------------------------------------
// Generic records page

interface Column<Row> {
  header: string;
  cell: (row: Row) => ReactNode;
  numeric?: boolean;
  /**
   * Phone layout (two lines per record): `title` and `value` share the
   * first line, `meta` cells form the second, smaller line.
   */
  phone: 'title' | 'value' | 'meta';
}

interface RecordConfig<K extends RecordKind> {
  kind: K;
  title: string;
  /** e.g. "shift": used in "Log a shift", "Edit shift". */
  noun: string;
  addTitle: string;
  listTitle: string;
  intro?: ReactNode;
  /** Form fields; `row` is set when editing, so fields show its values. */
  fields: (row: RecordTypes[K]['row'] | null) => ReactNode;
  parse: (form: FormData) => RecordTypes[K]['input'];
  columns: Column<RecordTypes[K]['row']>[];
  describe: (row: RecordTypes[K]['row']) => string;
}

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
  const save = useMutation({
    mutationFn: ({
      id,
      input
    }: {
      id: string | null;
      input: RecordTypes[K]['input'];
    }) => (id ? api.update(kind, id, input) : api.create(kind, input)),
    onSuccess: invalidate
  });
  const remove = useMutation({
    mutationFn: (id: string) => api.remove(kind, id),
    onSuccess: invalidate
  });
  return { list, save, remove };
}

/** Two-step delete: the first click asks, the second deletes. No modal needed. */
function DeleteButton({
  onDelete,
  label
}: {
  onDelete: () => void;
  label: string;
}) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const timer = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(timer);
  }, [armed]);
  return (
    <button
      type="button"
      className={armed ? 'link-button danger' : 'link-button'}
      onClick={() => (armed ? onDelete() : setArmed(true))}
      aria-label={armed ? `Confirm: delete ${label}` : `Delete ${label}`}
    >
      {armed ? 'Confirm delete' : 'Delete'}
    </button>
  );
}

function RecordsPage<K extends RecordKind>({
  config
}: {
  config: RecordConfig<K>;
}) {
  const { preset, range, setPreset } = useRange('4w');
  const { list, save, remove } = useRecords(config.kind, range);
  const [editing, setEditing] = useState<RecordTypes[K]['row'] | null>(null);
  const [inputError, setInputError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const items = list.data?.items ?? [];

  function startEdit(row: RecordTypes[K]['row']) {
    save.reset();
    setInputError(null);
    setEditing(row);
    // Bring the form into view on phones, where it sits above the list.
    formRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  }

  function cancelEdit() {
    save.reset();
    setInputError(null);
    setEditing(null);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setInputError(null);
    setNotice(null);
    let input: RecordTypes[K]['input'];
    try {
      input = config.parse(new FormData(form));
    } catch (error) {
      setInputError(errorText(error));
      return;
    }
    try {
      await save.mutateAsync({ id: editing?.id ?? null, input });
    } catch {
      return; // shown from save.error
    }
    setNotice(editing ? `Updated ${config.noun}.` : `Saved ${config.noun}.`);
    setEditing(null);
    form.reset();
  }

  const message = inputError ?? errorText(save.error);
  const formTitle = editing ? `Edit ${config.noun}` : config.addTitle;

  return (
    <>
      <header className="page-header">
        <h1>{config.title}</h1>
        <RangePicker preset={preset} range={range} onChange={setPreset} />
      </header>
      <div className="records">
        <form
          ref={formRef}
          // Remount when switching records so inputs show the new defaults.
          key={editing?.id ?? 'new'}
          className={
            editing ? 'card record-form is-editing' : 'card record-form'
          }
          onSubmit={(e) => void submit(e)}
          aria-label={formTitle}
        >
          <h2>{formTitle}</h2>
          <div className="fields">{config.fields(editing)}</div>
          {message && (
            <p className="form-error" role="alert">
              {message}
            </p>
          )}
          <p className="form-notice" role="status">
            {notice}
          </p>
          <div className="form-actions">
            <button type="submit" className="button" disabled={save.isPending}>
              {save.isPending ? 'Saving…' : editing ? 'Save changes' : 'Save'}
            </button>
            {editing && (
              <button
                type="button"
                className="button button-secondary"
                onClick={cancelEdit}
              >
                Cancel
              </button>
            )}
          </div>
        </form>
        <section className="card" aria-labelledby={`${config.kind}-list`}>
          <h2 id={`${config.kind}-list`}>{config.listTitle}</h2>
          {config.intro && <p className="card-sub">{config.intro}</p>}
          {list.error ? (
            <p className="error-banner">{errorText(list.error)}</p>
          ) : list.isPending ? (
            <p className="muted">Loading…</p>
          ) : items.length === 0 ? (
            <p className="muted">Nothing logged in this range yet.</p>
          ) : (
            <table className="records-table">
              <thead>
                <tr>
                  {config.columns.map((c) => (
                    <th
                      key={c.header}
                      scope="col"
                      className={c.numeric ? 'num' : undefined}
                    >
                      {c.header}
                    </th>
                  ))}
                  <th scope="col">
                    <span className="visually-hidden">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.map((row) => (
                  <tr
                    key={row.id}
                    className={
                      editing?.id === row.id ? 'is-editing' : undefined
                    }
                  >
                    {config.columns.map((c) => (
                      <td
                        key={c.header}
                        data-label={c.header}
                        className={`cell-${c.phone}${c.numeric ? ' num' : ''}`}
                      >
                        {c.cell(row)}
                      </td>
                    ))}
                    <td className="row-actions">
                      <button
                        type="button"
                        className="link-button"
                        onClick={() => startEdit(row)}
                        aria-label={`Edit ${config.describe(row)}`}
                      >
                        Edit
                      </button>
                      <DeleteButton
                        label={config.describe(row)}
                        onDelete={() => {
                          if (editing?.id === row.id) cancelEdit();
                          remove.mutate(row.id);
                        }}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// Shared fields

function DateField({ value }: { value?: string }) {
  return (
    <label>
      Date
      <input
        name="date"
        type="date"
        defaultValue={value ?? todayIso()}
        required
      />
    </label>
  );
}

function PlatformSelect({
  name,
  value,
  label,
  allowShared = false
}: {
  name: string;
  value: string;
  label: string;
  allowShared?: boolean;
}) {
  return (
    <label>
      {label}
      <select name={name} defaultValue={value}>
        {allowShared && <option value="">Shared across apps</option>}
        {platformOptions.map(([key, p]) => (
          <option key={key} value={key}>
            {p.label}
          </option>
        ))}
      </select>
    </label>
  );
}

// ---------------------------------------------------------------------------
// The three pages

const shiftConfig: RecordConfig<'shifts'> = {
  kind: 'shifts',
  title: 'Shifts',
  noun: 'shift',
  addTitle: 'Log a shift',
  listTitle: 'Logged shifts',
  fields: (row) => (
    <>
      <DateField value={row?.date} />
      <PlatformSelect
        name="platform"
        label="App"
        value={row?.platform ?? 'doordash'}
      />
      <fieldset className="duration">
        <legend>Time online</legend>
        <label>
          <input
            name="hours"
            type="number"
            min="0"
            max="24"
            step="1"
            inputMode="numeric"
            defaultValue={row ? Math.floor(row.minutes / 60) : ''}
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
            inputMode="numeric"
            defaultValue={row ? row.minutes % 60 : ''}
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
          defaultValue={row ? centsInput(row.payCents) || '0.00' : ''}
          required
        />
      </label>
      <label>
        Tips ($)
        <input
          name="tips"
          inputMode="decimal"
          placeholder="38.00"
          defaultValue={row ? centsInput(row.tipsCents) : ''}
        />
      </label>
      <label>
        Miles driven
        <input
          name="miles"
          inputMode="decimal"
          placeholder="54.2"
          defaultValue={row ? milesInput(row.milesTenths) : ''}
        />
      </label>
      <details
        className="wide optional-fields"
        open={row?.engagedMinutes != null}
      >
        <summary>California Prop 22 check (optional)</summary>
        <p className="hint">
          From the app’s earnings statement: time and miles on active orders
          (accepted to delivered). GigFlow checks your pay against the Prop 22
          minimum.
        </p>
        <fieldset className="duration">
          <legend>Engaged time</legend>
          <label>
            <input
              name="engagedHours"
              type="number"
              min="0"
              max="24"
              step="1"
              inputMode="numeric"
              defaultValue={
                row?.engagedMinutes != null
                  ? Math.floor(row.engagedMinutes / 60)
                  : ''
              }
              placeholder="0"
              aria-label="Engaged hours"
            />
            <span>h</span>
          </label>
          <label>
            <input
              name="engagedMinutes"
              type="number"
              min="0"
              max="59"
              step="1"
              inputMode="numeric"
              defaultValue={
                row?.engagedMinutes != null ? row.engagedMinutes % 60 : ''
              }
              placeholder="0"
              aria-label="Engaged minutes"
            />
            <span>m</span>
          </label>
        </fieldset>
        <label>
          Engaged miles
          <input
            name="engagedMiles"
            inputMode="decimal"
            placeholder="38.0"
            defaultValue={
              row?.engagedMilesTenths != null
                ? milesInput(row.engagedMilesTenths) || '0'
                : ''
            }
          />
        </label>
      </details>
    </>
  ),
  parse: (form) => {
    const h = Number(field(form, 'hours') || 0);
    const m = Number(field(form, 'minutes') || 0);
    return {
      date: field(form, 'date'),
      platform: field(form, 'platform') as Platform,
      minutes: Math.round(h * 60 + m),
      payCents: dollars(field(form, 'pay'), 'App pay'),
      tipsCents: dollars(field(form, 'tips'), 'Tips', false),
      milesTenths: miles(field(form, 'miles'), 'Miles', false),
      ...engaged(form)
    };
  },
  columns: [
    { header: 'Date', cell: (s) => shortDate(s.date, true), phone: 'meta' },
    { header: 'App', cell: (s) => PLATFORMS[s.platform].label, phone: 'title' },
    {
      header: 'Time',
      cell: (s) => hours(s.minutes),
      numeric: true,
      phone: 'meta'
    },
    {
      header: 'Earned',
      cell: (s) => money(s.payCents + s.tipsCents),
      numeric: true,
      phone: 'value'
    },
    {
      header: 'Per hour',
      cell: (s) =>
        perHour(Math.round(((s.payCents + s.tipsCents) * 60) / s.minutes)),
      numeric: true,
      phone: 'meta'
    },
    {
      header: 'Miles',
      cell: (s) => `${formatMiles(s.milesTenths)} mi`,
      numeric: true,
      phone: 'meta'
    }
  ],
  describe: (s) =>
    `${PLATFORMS[s.platform].label} shift on ${shortDate(s.date, true)}`
};

const expenseConfig: RecordConfig<'expenses'> = {
  kind: 'expenses',
  title: 'Expenses',
  noun: 'expense',
  addTitle: 'Add an expense',
  listTitle: 'Expenses',
  intro:
    'With the standard mileage method, gas, insurance and other car costs are covered by the per-mile deduction. Log them anyway to see your real cash profit.',
  fields: (row) => (
    <>
      <DateField value={row?.date} />
      <label>
        Category
        <select name="category" defaultValue={row?.category ?? 'gas'}>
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
          defaultValue={row ? centsInput(row.amountCents) : ''}
          required
        />
      </label>
      <PlatformSelect
        name="platform"
        label="For one app only"
        value={row?.platform ?? ''}
        allowShared
      />
      <label className="wide">
        Note
        <input
          name="note"
          maxLength={200}
          placeholder="Optional"
          defaultValue={row?.note ?? ''}
        />
      </label>
    </>
  ),
  parse: (form) => {
    const platform = field(form, 'platform');
    return {
      date: field(form, 'date'),
      category: field(form, 'category') as ExpenseCategory,
      amountCents: dollars(field(form, 'amount'), 'Amount'),
      platform: platform ? (platform as Platform) : null,
      note: field(form, 'note').trim() || null
    };
  },
  columns: [
    { header: 'Date', cell: (e) => shortDate(e.date, true), phone: 'meta' },
    {
      header: 'Category',
      cell: (e) => (
        <>
          {EXPENSE_CATEGORIES[e.category].label}
          {e.note && <span className="row-note">{e.note}</span>}
        </>
      ),
      phone: 'title'
    },
    {
      header: 'App',
      cell: (e) => (e.platform ? PLATFORMS[e.platform].label : 'Shared'),
      phone: 'meta'
    },
    {
      header: 'Amount',
      cell: (e) => money(e.amountCents),
      numeric: true,
      phone: 'value'
    }
  ],
  describe: (e) =>
    `${EXPENSE_CATEGORIES[e.category].label} expense on ${shortDate(e.date, true)}`
};

const tripConfig: RecordConfig<'trips'> = {
  kind: 'trips',
  title: 'Mileage',
  noun: 'trip',
  addTitle: 'Log a business trip',
  listTitle: 'Business trips',
  intro:
    "Miles you drive during shifts are logged with each shift. Add other business driving here, such as supply runs or trips to the mechanic. Commuting doesn't count.",
  fields: (row) => (
    <>
      <DateField value={row?.date} />
      <label>
        Miles
        <input
          name="miles"
          inputMode="decimal"
          placeholder="6.5"
          defaultValue={row ? milesInput(row.milesTenths) : ''}
          required
        />
      </label>
      <label className="wide">
        Purpose
        <input
          name="purpose"
          maxLength={120}
          placeholder="Bought delivery bags"
          defaultValue={row?.purpose ?? ''}
          required
        />
      </label>
    </>
  ),
  parse: (form) => ({
    date: field(form, 'date'),
    milesTenths: miles(field(form, 'miles'), 'Miles'),
    purpose: field(form, 'purpose')
  }),
  columns: [
    { header: 'Date', cell: (t) => shortDate(t.date, true), phone: 'meta' },
    { header: 'Purpose', cell: (t) => t.purpose, phone: 'title' },
    {
      header: 'Miles',
      cell: (t) => `${formatMiles(t.milesTenths)} mi`,
      numeric: true,
      phone: 'value'
    }
  ],
  describe: (t) => `trip on ${shortDate(t.date, true)}`
};

export const Shifts = () => <RecordsPage config={shiftConfig} />;
export const Expenses = () => <RecordsPage config={expenseConfig} />;
export const Mileage = () => <RecordsPage config={tripConfig} />;
