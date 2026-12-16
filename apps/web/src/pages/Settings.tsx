import type { FilingStatus } from '@gigflow/core';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api';
import { useCurrentUser } from '../auth';

export function Settings() {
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
    <>
      <header className="page-header">
        <h1>Settings</h1>
      </header>
      <div className="records">
        <section className="card">
          <h2>Tax profile</h2>
          <fieldset className="radio-group" disabled={update.isPending}>
            <legend>Filing status</legend>
            {(
              [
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
              ] as [FilingStatus, string, string][]
            ).map(([value, label, hint]) => (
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
          <p className="muted">
            State: California (the only state supported for now).
          </p>
        </section>
        <section className="card">
          <h2>Account</h2>
          <p>
            {user.isDemo
              ? 'You are using a temporary demo account. It is deleted after 24 hours.'
              : user.email}
          </p>
        </section>
      </div>
    </>
  );
}
