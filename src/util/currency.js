import fetch from 'isomorphic-fetch';

/**
 * Fetch exchange rates from `base` to every currency in `target`.
 * Resolves to a map like { USD: 1, EUR: 0.92 }.
 *
 * Without REACT_APP_XCHANGE_URL configured, only the base currency is
 * supported: it resolves { [base]: 1 } when nothing else is requested
 * and rejects with a clear error otherwise.
 */
export function fetchExchangeRates(base, target, serviceUrl = process.env.REACT_APP_XCHANGE_URL) {
  const codes = target.includes(base) ? target : [...target, base];

  if (!serviceUrl) {
    if (codes.every(code => code === base)) {
      return Promise.resolve({ [base]: 1 });
    }
    return Promise.reject(
      new Error('Exchange rate service is not configured (REACT_APP_XCHANGE_URL).')
    );
  }

  const pairs = codes.map(code => `${base}${code}`);

  return fetch(`${serviceUrl}?pairs=${pairs.join(',')}`)
    .then(body => body.json())
    .then(response =>
      response.rates.reduce((result, row) => {
        result[row.id.substring(3)] = parseFloat(row['rate']);
        return result;
      }, {})
    );
}
