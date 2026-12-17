import { Link } from 'react-router';

/**
 * Plain-language privacy notice. Every statement here must match what the
 * code does; update it with any change to data collection or retention.
 */
export function Privacy() {
  return (
    <main className="page prose">
      <p>
        <Link to="/">← Back to GigFlow</Link>
      </p>
      <h1>Privacy</h1>
      <p className="muted">Last updated December 15, 2026</p>

      <p>
        GigFlow is a portfolio project that helps gig workers understand their
        earnings. It collects only what it needs to do that, and nothing is sold
        or shared for advertising.
      </p>

      <h2>What GigFlow stores</h2>
      <ul>
        <li>
          <strong>Your account:</strong> your email address and a scrypt hash of
          your password (never the password itself), your filing status and, if
          you enter one, a local minimum wage.
        </li>
        <li>
          <strong>What you log:</strong> shifts, expenses and business trips,
          including any notes you write.
        </li>
        <li>
          <strong>Sessions:</strong> a random sign-in token, stored only as a
          SHA-256 hash, that expires after 30 days or when you sign out.
        </li>
      </ul>

      <h2>Cookies and tracking</h2>
      <p>
        GigFlow sets one cookie, <code>gigflow_session</code>, which keeps you
        signed in. It is strictly necessary, cannot be read by scripts on the
        page, and is not used for tracking. There are no analytics, advertising
        or third-party scripts.
      </p>

      <h2>Server logs</h2>
      <p>
        To keep the service secure and working, the server records each
        request&rsquo;s time, path, status and IP address. Logs never contain
        passwords or session tokens. Logs and backups are kept by the hosting
        provider according to its retention policy.
      </p>

      <h2>Your choices</h2>
      <ul>
        <li>
          <strong>Download</strong> everything you have logged as CSV files in{' '}
          Settings → Your data.
        </li>
        <li>
          <strong>Delete your account</strong> in Settings. Your account and
          every record you logged are deleted immediately.
        </li>
        <li>
          <strong>Sign out everywhere</strong> in Settings ends every session.
        </li>
        <li>
          <strong>Demo accounts</strong> and their sample data are deleted
          automatically after 24 hours.
        </li>
      </ul>
      <p>
        California residents have the right to know, delete and correct personal
        information under the CCPA. GigFlow gives you those controls directly in
        the app. GigFlow does not sell or share personal information.
      </p>

      <h2>Not financial advice</h2>
      <p>
        Tax estimates and the Prop 22 check are planning tools based on the
        numbers you enter. They are not tax, legal or financial advice.
      </p>
    </main>
  );
}
