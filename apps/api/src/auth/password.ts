import {
  randomBytes,
  scrypt,
  timingSafeEqual,
  type ScryptOptions
} from 'node:crypto';

/**
 * Password hashing with scrypt (Node's built-in implementation, so there is
 * no native module to compile). Defaults follow the OWASP Password Storage
 * Cheat Sheet: N=2^17, r=8, p=1. The parameters are stored with each hash,
 * so the cost can be raised later without breaking existing passwords.
 *
 * Format: scrypt$<N>$<r>$<p>$<salt base64>$<hash base64>
 */
export interface HashCost {
  N: number;
  r: number;
  p: number;
}

export const OWASP_COST: HashCost = { N: 2 ** 17, r: 8, p: 1 };
const KEY_LENGTH = 32;

function derive(
  password: string,
  salt: Buffer,
  { N, r, p }: HashCost
): Promise<Buffer> {
  const options: ScryptOptions = { N, r, p, maxmem: 256 * N * r + 1024 * 1024 };
  return new Promise((resolve, reject) =>
    scrypt(
      password.normalize('NFKC'),
      salt,
      KEY_LENGTH,
      options,
      (error, key) => (error ? reject(error) : resolve(key))
    )
  );
}

export async function hashPassword(
  password: string,
  cost: HashCost = OWASP_COST
) {
  const salt = randomBytes(16);
  const key = await derive(password, salt, cost);
  return [
    'scrypt',
    cost.N,
    cost.r,
    cost.p,
    salt.toString('base64'),
    key.toString('base64')
  ].join('$');
}

export async function verifyPassword(
  password: string,
  stored: string
): Promise<boolean> {
  const [scheme, N, r, p, salt, hash] = stored.split('$');
  if (scheme !== 'scrypt' || !N || !r || !p || !salt || !hash) return false;
  const expected = Buffer.from(hash, 'base64');
  const actual = await derive(password, Buffer.from(salt, 'base64'), {
    N: Number(N),
    r: Number(r),
    p: Number(p)
  });
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/**
 * A hash of a random password, used to compare against when the email is
 * unknown, so a login attempt takes the same time whether or not the
 * account exists (prevents account enumeration by timing).
 */
const decoys = new Map<string, Promise<string>>();
export function decoyHash(cost: HashCost): Promise<string> {
  const key = `${cost.N}:${cost.r}:${cost.p}`;
  let decoy = decoys.get(key);
  if (!decoy) {
    decoy = hashPassword(randomBytes(16).toString('hex'), cost);
    decoys.set(key, decoy);
  }
  return decoy;
}
