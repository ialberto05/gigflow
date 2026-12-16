import React from 'react';

/**
 * Catches render errors anywhere below it and shows a recovery screen
 * instead of a blank page. Errors are logged to the console only; no
 * third-party error reporting is configured (see docs/adr/0002).
 */
class ErrorBoundary extends React.Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('GigFlow crashed:', error, errorInfo);
  }

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <div role="alert" style={{ padding: '2em', textAlign: 'center' }}>
        <h2>Something went wrong.</h2>
        <p>Reload the page to try again.</p>
        <button onClick={() => window.location.reload()}>Reload</button>
      </div>
    );
  }
}

export default ErrorBoundary;
