import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from './password';

const cost = { N: 2 ** 10, r: 8, p: 1 };

describe('password hashing', () => {
  it('verifies the right password and rejects the wrong one', async () => {
    const hash = await hashPassword('correct horse battery', cost);
    expect(hash).toMatch(
      /^scrypt\$1024\$8\$1\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+$/
    );
    expect(await verifyPassword('correct horse battery', hash)).toBe(true);
    expect(await verifyPassword('correct horse batterY', hash)).toBe(false);
  });

  it('salts every hash', async () => {
    expect(await hashPassword('same password!', cost)).not.toBe(
      await hashPassword('same password!', cost)
    );
  });

  it('normalizes Unicode so visually identical passwords match', async () => {
    const hash = await hashPassword('café-password', cost); // precomposed é
    expect(await verifyPassword('café-password', hash)).toBe(true); // e + combining accent
  });

  it('rejects malformed stored hashes instead of throwing', async () => {
    expect(await verifyPassword('anything', 'disabled')).toBe(false);
    expect(await verifyPassword('anything', 'bcrypt$x$y')).toBe(false);
  });
});
