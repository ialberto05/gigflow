import pg from 'pg';
import { describe, expect, it } from 'vitest';
import { pgPoolOptions } from './client';

describe('pgPoolOptions', () => {
  it('uses verified TLS and channel binding when the URL asks for them', () => {
    const url =
      'postgresql://app:example@db.example.com/gigflow?sslmode=require&channel_binding=require';
    const options = pgPoolOptions(url);
    const { ssl } = new pg.Client(options);
    expect(ssl).toBeTruthy();
    // pg verifies the server certificate unless told otherwise.
    expect(ssl).not.toHaveProperty('rejectUnauthorized', false);
    expect(options.enableChannelBinding).toBe(true);
  });

  it('adds no TLS or channel binding when the URL does not ask', () => {
    const options = pgPoolOptions('postgresql://app:example@localhost/gigflow');
    expect(new pg.Client(options).ssl).toBeFalsy();
    expect(options.enableChannelBinding).toBe(false);
  });
});
