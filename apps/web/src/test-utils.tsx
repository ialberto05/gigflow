import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router';
import { vi } from 'vitest';

type Handler = (body: unknown, url: URL) => { status?: number; body?: unknown };

/** Replace fetch with a router of `METHOD /path` handlers; records every call. */
export function mockApi(routes: Record<string, Handler>) {
  const calls: { method: string; path: string; body: unknown }[] = [];
  const fetchMock = vi.fn(
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input), 'http://localhost');
      const method = init?.method ?? 'GET';
      const body: unknown = init?.body
        ? JSON.parse(String(init.body))
        : undefined;
      calls.push({ method, path: url.pathname, body });
      const handler = routes[`${method} ${url.pathname}`];
      if (!handler)
        return new Response(
          JSON.stringify({ error: 'not_found', message: 'Not found.' }),
          { status: 404 }
        );
      const { status = 200, body: payload } = handler(body, url);
      return new Response(
        status === 204 ? null : JSON.stringify(payload ?? {}),
        { status }
      );
    }
  );
  vi.stubGlobal('fetch', fetchMock);
  return calls;
}

export function renderWithProviders(ui: ReactNode, { route = '/' } = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
}

/**
 * Runs axe-core accessibility rules on the rendered page. Color contrast is
 * skipped because jsdom has no layout or computed colors; it is checked in
 * the browser (Lighthouse) and with the palette validator instead.
 */
export async function axeViolations(container: Element = document.body) {
  const axe = (await import('axe-core')).default;
  const result = await axe.run(container, {
    rules: { 'color-contrast': { enabled: false } }
  });
  return result.violations.map(
    (v) =>
      `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(', ')})`
  );
}
