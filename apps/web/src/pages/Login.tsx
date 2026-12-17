import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { ApiError, api, type User } from '../api';
import { switchUser } from '../auth';

export function Login() {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const onSuccess = ({ user }: { user: User }) => {
    switchUser(queryClient, user);
    void navigate('/', { replace: true });
  };
  const auth = useMutation({
    mutationFn: ({ email, password }: { email: string; password: string }) =>
      mode === 'login'
        ? api.login(email, password)
        : api.signup(email, password),
    onSuccess
  });
  const demo = useMutation({ mutationFn: api.demo, onSuccess });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    auth.mutate({
      email: String(form.get('email')),
      password: String(form.get('password'))
    });
  }

  const error = auth.error ?? demo.error;
  const message =
    error instanceof ApiError && error.issues.length
      ? error.issues.map((i) => i.message).join(' ')
      : error?.message;

  return (
    <main className="auth-page">
      <section className="auth-intro">
        <p className="wordmark">
          <img src="/favicon.svg" alt="" width={28} height={28} /> GigFlow
        </p>
        <h1>Know what you really earn.</h1>
        <p>
          GigFlow tracks your DoorDash, Uber Eats and Instacart shifts, miles
          and expenses, then shows your true hourly pay after costs and how much
          to set aside for federal and California taxes.
        </p>
        <button
          type="button"
          className="button button-light"
          onClick={() => demo.mutate()}
          disabled={demo.isPending}
        >
          {demo.isPending ? 'Preparing demo…' : 'Try the demo, no sign-up'}
        </button>
      </section>
      <section className="auth-card card">
        <div className="tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            onClick={() => setMode('login')}
          >
            Sign in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signup'}
            onClick={() => setMode('signup')}
          >
            Create account
          </button>
        </div>
        <form onSubmit={submit} className="auth-form">
          <label>
            Email
            <input name="email" type="email" autoComplete="email" required />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              autoComplete={
                mode === 'login' ? 'current-password' : 'new-password'
              }
              minLength={mode === 'signup' ? 10 : undefined}
              required
            />
            {mode === 'signup' && (
              <span className="hint">
                At least 10 characters. A short phrase works well.
              </span>
            )}
          </label>
          {message && (
            <p className="form-error" role="alert">
              {message}
            </p>
          )}
          <button type="submit" className="button" disabled={auth.isPending}>
            {mode === 'login' ? 'Sign in' : 'Create account'}
          </button>
        </form>
      </section>
      <p className="muted small login-footer">
        <Link to="/privacy">Privacy</Link> · Based on Money Tracker by Anatoliy
        Yastreb (MIT)
      </p>
    </main>
  );
}
