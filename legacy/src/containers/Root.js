import React from 'react';
import PropTypes from 'prop-types';
import { Provider } from 'react-redux';
import App from './App';
import ErrorBoundary from 'components/ErrorBoundary';

// Authentication was removed in Phase 0 (it pointed at the original
// project's Auth0 tenant). GigFlow's own API-based auth arrives in Phase 2.
const Root = ({ store, history }) => (
  <ErrorBoundary>
    <Provider store={store}>
      <App history={history} />
    </Provider>
  </ErrorBoundary>
);

Root.propTypes = {
  store: PropTypes.object.isRequired,
  history: PropTypes.object.isRequired
};

export default Root;
