import { describe, expect, it } from 'vitest';
import config from '../vite.config';

describe('development proxy', () => {
  it('keeps the browser Host header so the API origin check passes', () => {
    const proxy = config.server?.proxy?.['/api'];
    expect(proxy).toMatchObject({
      target: 'http://127.0.0.1:3000',
      changeOrigin: false
    });
  });
});
