import { fetchExchangeRates } from './currency';

describe('fetchExchangeRates without a configured service', () => {
  it('resolves the base currency rate when only the base is requested', async () => {
    await expect(fetchExchangeRates('USD', [], '')).resolves.toEqual({ USD: 1 });
    await expect(fetchExchangeRates('USD', ['USD'], '')).resolves.toEqual({ USD: 1 });
  });

  it('rejects with a clear error when other currencies are requested', async () => {
    await expect(fetchExchangeRates('USD', ['EUR'], '')).rejects.toThrow(
      /not configured/
    );
  });

  it('does not mutate the caller’s target array', async () => {
    const target = ['EUR'];
    await fetchExchangeRates('USD', target, '').catch(() => {});
    expect(target).toEqual(['EUR']);
  });
});
