import type { FilingStatus } from '@gigflow/core';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { ApiError, api } from '../api';
import { useCurrentUser } from '../auth';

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
              onChange={() => update.mutate(value)}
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
    </section>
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
      queryClient.clear();
      queryClient.setQueryData(['me'], null);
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
      queryClient.clear();
      queryClient.setQueryData(['me'], null);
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
