import { describe, expect, it } from 'vitest';
import { canonicalJson, meetsDifficulty, sha256 } from '../src/hash.js';

describe('sha256', () => {
  it('matches the standard test vector for "abc"', () => {
    expect(sha256('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });

  it('returns 64 lowercase hex characters', () => {
    expect(sha256('')).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('canonicalJson', () => {
  it('gives the same string whatever order the keys were added in', () => {
    expect(canonicalJson({ b: 2, a: { d: 4, c: 3 } })).toBe(canonicalJson({ a: { c: 3, d: 4 }, b: 2 }));
  });

  it('keeps array order', () => {
    expect(canonicalJson([2, 1])).toBe('[2,1]');
  });
});

describe('meetsDifficulty', () => {
  it('checks the number of leading zeros', () => {
    expect(meetsDifficulty('00ab', 2)).toBe(true);
    expect(meetsDifficulty('0ab0', 2)).toBe(false);
    expect(meetsDifficulty('abcd', 0)).toBe(true);
  });
});
