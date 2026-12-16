import { describe, expect, it } from 'vitest';
import { LoginThrottle } from './throttle';

describe('LoginThrottle', () => {
  it('locks an account after repeated failures and unlocks when the window passes', () => {
    let now = 0;
    const throttle = new LoginThrottle(3, 60_000, () => now);
    for (let i = 0; i < 3; i++) {
      expect(throttle.retryAfter('a@example.com')).toBe(0);
      throttle.fail('a@example.com');
      now += 1_000;
    }
    expect(throttle.retryAfter('a@example.com')).toBe(57); // first failure at 0s, window 60s, now 3s
    expect(throttle.retryAfter('b@example.com')).toBe(0); // other accounts unaffected
    now = 60_001;
    expect(throttle.retryAfter('a@example.com')).toBe(0);
  });

  it('clears failures after a successful sign-in', () => {
    const throttle = new LoginThrottle(2, 60_000, () => 0);
    throttle.fail('a');
    throttle.succeed('a');
    throttle.fail('a');
    expect(throttle.retryAfter('a')).toBe(0);
  });
});
