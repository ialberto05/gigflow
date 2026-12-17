import type { FilingStatus } from '@gigflow/core';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { ApiError, api, type RecordKind } from '../api';
import { switchUser, useCurrentUser } from '../auth';

const FILING_OPTIONS: [FilingStatus, string, string][] = [
  [
    'single',
    'Single',
    'Also use this for head of household (a slightly conservative estimate).'
  ],
  [
    'married_joint',
    'Married filing jointly',
    'Assumes your spouse has no other income. If they do, this estimate will be too low.'
  ]
];

function messageOf(error: unknown): string | null {
  if (!error) return null;
  if (error instanceof ApiError && error.issues.length)
    return error.issues.map((i) => i.message).join(' ');
  return error instanceof Error ? error.message : 'Something went wrong.';
}

function TaxProfile() {
  const { data: user } = useCurrentUser();
  const queryClient = useQueryClient();
  const update = useMutation({
    mutationFn: api.updateProfile,
    onSuccess: ({ user: updated }) => {
      queryClient.setQueryData(['me'], updated);
      void queryClient.invalidateQueries({ queryKey: ['summary'] });
    }
  });
  if (!user) return null;
  return (
    <section className="card" aria-labelledby="tax-profile">
      <h2 id="tax-profile">Tax profile</h2>
      <fieldset className="radio-group" disabled={update.isPending}>
        <legend>Filing status</legend>
        {FILING_OPTIONS.map(([value, label, hint]) => (
          <label key={value}>
            <input
              type="radio"
              name="filingStatus"
              value={value}
              checked={user.filingStatus === value}
              onChange={() => update.mutate({ filingStatus: value })}
            />
            <span>
              {label}
              <span className="hint">{hint}</span>
            </span>
          </label>
        ))}
      </fieldset>
      {update.error && <p className="form-error">{messageOf(update.error)}</p>}
      <p className="muted">
        State: California (the only state supported for now).
      </p>
      <LocalMinimumWage key={user.localMinWageCents ?? 'state'} />
    </section>
  );
}

/** Optional city minimum wage for the Prop 22 check (e.g. some Bay Area cities). */
function LocalMinimumWage() {
  const { data: user } = useCurrentUser();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const update = useMutation({
    mutationFn: api.updateProfile,
    onSuccess: ({ user: updated }) => {
      queryClient.setQueryData(['me'], updated);
      void queryClient.invalidateQueries({ queryKey: ['summary'] });
    }
  });
  if (!user) return null;
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    const raw = String(new FormData(event.currentTarget).get('wage') ?? '')
      .replace(/[$,\s]/g, '')
      .trim();
    if (!raw) {
      update.mutate({ localMinWageCents: null });
      return;
    }
    if (!/^\d+(\.\d{1,2})?$/.test(raw)) {
      setError('Enter an hourly wage like 18.67.');
      return;
    }
    update.mutate({ localMinWageCents: Math.round(Number(raw) * 100) });
  };
  return (
    <form className="inline-form" onSubmit={submit}>
      <label>
        Local minimum wage for Prop 22 (optional)
        <span className="hint">
          Prop 22 uses your city’s minimum wage if it is higher than
          California’s $16.90. Leave empty to use the state rate.
        </span>
        <input
          name="wage"
          inputMode="decimal"
          placeholder="16.90"
          defaultValue={
            user.localMinWageCents != null
              ? (user.localMinWageCents / 100).toFixed(2)
              : ''
          }
        />
      </label>
      <button
        type="submit"
        className="button button-secondary"
        disabled={update.isPending}
      >
        Save wage
      </button>
      {(error ?? update.error) && (
        <p className="form-error" role="alert">
          {error ?? messageOf(update.error)}
        </p>
      )}
      {update.isSuccess && (
        <p className="success" role="status">
          Saved.
        </p>
      )}
    </form>
  );
}

function ChangePassword() {
  const queryClient = useQueryClient();
  const [done, setDone] = useState(false);
  const change = useMutation({
    mutationFn: ({ current, next }: { current: string; next: string }) =>
      api.changePassword(current, next),
    onSuccess: ({ user }) => {
      queryClient.setQueryData(['me'], user);
      setDone(true);
    }
  });
  const [mismatch, setMismatch] = useState(false);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const next = String(data.get('new'));
    setDone(false);
    if (next !== String(data.get('confirm'))) {
      setMismatch(true);
      return;
    }
    setMismatch(false);
    change.mutate(
      { current: String(data.get('current')), next },
      { onSuccess: () => form.reset() }
    );
  }

  const error = mismatch
    ? 'The new passwords don’t match.'
    : messageOf(change.error);
  return (
    <form className="stack" onSubmit={submit} aria-label="Change password">
      <h3>Change password</h3>
      <label>
        Current password
        <input
          name="current"
          type="password"
          autoComplete="current-password"
          required
        />
      </label>
      <label>
        New password
        <input
          name="new"
          type="password"
          autoComplete="new-password"
          minLength={10}
          maxLength={200}
          required
        />
        <span className="hint">
          At least 10 characters. Other devices will be signed out.
        </span>
      </label>
      <label>
        Confirm new password
        <input
          name="confirm"
          type="password"
          autoComplete="new-password"
          minLength={10}
          maxLength={200}
          required
        />
      </label>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <p className="form-notice" role="status">
        {done ? 'Password changed. Other devices have been signed out.' : null}
      </p>
      <div>
        <button type="submit" className="button" disabled={change.isPending}>
          {change.isPending ? 'Saving…' : 'Change password'}
        </button>
      </div>
    </form>
  );
}

function Security() {
  const { data: user } = useCurrentUser();
  const queryClient = useQueryClient();
  const logoutAll = useMutation({
    mutationFn: api.logoutAll,
    onSuccess: () => {
      switchUser(queryClient, null);
    }
  });
  if (!user) return null;
  return (
    <section className="card" aria-labelledby="security">
      <h2 id="security">Sign-in and security</h2>
      <p>
        {user.isDemo
          ? 'You are using a temporary demo account. It is removed after 24 hours.'
          : user.email}
      </p>
      {!user.isDemo && <ChangePassword />}
      <div className="stack">
        <h3>Sessions</h3>
        <p className="muted">
          Lost a phone or signed in on a shared computer? End every session,
          including this one.
        </p>
        <div>
          <button
            type="button"
            className="button button-secondary"
            onClick={() => logoutAll.mutate()}
            disabled={logoutAll.isPending}
          >
            Sign out everywhere
          </button>
        </div>
      </div>
    </section>
  );
}

const IMPORT_KINDS: [RecordKind, string][] = [
  ['shifts', 'Shifts'],
  ['expenses', 'Expenses'],
  ['trips', 'Business trips']
];

function ImportCsv() {
  const queryClient = useQueryClient();
  const [kind, setKind] = useState<RecordKind>('shifts');
  const [done, setDone] = useState<string | null>(null);
  const importCsv = useMutation({
    mutationFn: async (file: File) => api.importCsv(kind, await file.text()),
    onSuccess: ({ imported }) => {
      setDone(`Imported ${imported} ${imported === 1 ? 'row' : 'rows'}.`);
      void queryClient.invalidateQueries();
    }
  });
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setDone(null);
    const input = event.currentTarget.elements.namedItem('file');
    const file =
      input instanceof HTMLInputElement ? input.files?.[0] : undefined;
    if (file) importCsv.mutate(file);
  };
  const error = importCsv.error;
  return (
    <form className="import-form" onSubmit={submit}>
      <h3>Import from CSV</h3>
      <p className="muted small">
        Use the same columns as the downloads above. If any row has a problem,
        nothing is imported and each problem is listed by line. Import each file
        once: rows aren’t checked for duplicates.
      </p>
      <label>
        Records
        <select
          name="kind"
          value={kind}
          onChange={(e) => setKind(e.target.value as RecordKind)}
        >
          {IMPORT_KINDS.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label>
        CSV file
        <input name="file" type="file" accept=".csv,text/csv" required />
      </label>
      <button
        type="submit"
        className="button button-secondary"
        disabled={importCsv.isPending}
      >
        {importCsv.isPending ? 'Importing…' : 'Import'}
      </button>
      <div role="status">{done && <p className="success">{done}</p>}</div>
      {error && (
        <div className="form-error" role="alert">
          <p>{error instanceof Error ? error.message : 'Import failed.'}</p>
          {error instanceof ApiError && error.lineErrors.length > 0 && (
            <ul>
              {error.lineErrors.map((e) => (
                <li key={`${e.line}-${e.message}`}>
                  Line {e.line}: {e.message}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </form>
  );
}

function YourData() {
  return (
    <section className="card" aria-labelledby="your-data">
      <h2 id="your-data">Your data</h2>
      <p className="muted">
        Download everything you have logged as CSV files that open in any
        spreadsheet.
      </p>
      <ul className="downloads">
        <li>
          <a href={api.exportUrl('shifts')} download>
            Shifts (CSV)
          </a>
        </li>
        <li>
          <a href={api.exportUrl('expenses')} download>
            Expenses (CSV)
          </a>
        </li>
        <li>
          <a href={api.exportUrl('trips')} download>
            Business trips (CSV)
          </a>
        </li>
      </ul>
      <ImportCsv />
    </section>
  );
}

function DeleteAccount() {
  const { data: user } = useCurrentUser();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  const remove = useMutation({
    mutationFn: (password?: string) => api.deleteAccount(password),
    onSuccess: () => {
      switchUser(queryClient, null);
      void navigate('/login', { replace: true });
    }
  });
  if (!user) return null;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = new FormData(event.currentTarget).get('password');
    remove.mutate(password ? String(password) : undefined);
  }

  return (
    <section className="card danger-zone" aria-labelledby="delete-account">
      <h2 id="delete-account">Delete account</h2>
      <p>
        Permanently delete your account and every shift, expense and trip. This
        can’t be undone, so download your data first.
      </p>
      {!confirming ? (
        <button
          type="button"
          className="button button-danger"
          onClick={() => setConfirming(true)}
        >
          Delete my account…
        </button>
      ) : (
        <form
          className="stack"
          onSubmit={submit}
          aria-label="Confirm account deletion"
        >
          {!user.isDemo && (
            <label>
              Enter your password to confirm
              <input
                name="password"
                type="password"
                autoComplete="current-password"
                required
              />
            </label>
          )}
          {remove.error && (
            <p className="form-error" role="alert">
              {messageOf(remove.error)}
            </p>
          )}
          <div className="form-actions">
            <button
              type="submit"
              className="button button-danger"
              disabled={remove.isPending}
            >
              Permanently delete
            </button>
            <button
              type="button"
              className="button button-secondary"
              onClick={() => setConfirming(false)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

export function Settings() {
  return (
    <>
      <header className="page-header">
        <h1>Settings</h1>
      </header>
      <div className="settings">
        <TaxProfile />
        <Security />
        <YourData />
        <DeleteAccount />
      </div>
    </>
  );
}
