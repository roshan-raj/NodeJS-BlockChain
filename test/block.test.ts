import { describe, expect, it } from 'vitest';
import { type BlockContent, calculateHash, mineBlock, ZERO_HASH } from '../src/block.js';

const content: BlockContent = {
  index: 1,
  timestamp: '2026-12-15T00:00:00.000Z',
  data: { from: 'alice', to: 'bob', amount: 4 },
  previousHash: ZERO_HASH,
};

describe('calculateHash', () => {
  it('is the same for the same content and nonce', () => {
    expect(calculateHash(content, 7)).toBe(calculateHash({ ...content }, 7));
  });

  it('changes when the data or the nonce changes', () => {
    const base = calculateHash(content, 7);
    expect(calculateHash(content, 8)).not.toBe(base);
    expect(calculateHash({ ...content, data: { from: 'alice', to: 'bob', amount: 5 } }, 7)).not.toBe(base);
  });

  it('does not mix up fields that the 2018 string concatenation would', () => {
    // index 1 + timestamp "23" vs index 12 + timestamp "3" used to give the same input.
    const a = calculateHash({ ...content, index: 1, timestamp: '23' }, 0);
    const b = calculateHash({ ...content, index: 12, timestamp: '3' }, 0);
    expect(a).not.toBe(b);
  });
});

describe('mineBlock', () => {
  it('finds a nonce whose hash has the required leading zeros', () => {
    const block = mineBlock(content, 3);
    expect(block.hash.startsWith('000')).toBe(true);
    expect(block.hash).toBe(calculateHash(content, block.nonce));
  });

  it('returns a frozen block', () => {
    expect(Object.isFrozen(mineBlock(content, 1))).toBe(true);
  });

  it('accepts difficulty 0 without searching', () => {
    expect(mineBlock(content, 0).nonce).toBe(0);
  });

  it('rejects a difficulty that is not a whole number from 0 to 64', () => {
    for (const bad of [-1, 1.5, 65, Number.NaN]) {
      expect(() => mineBlock(content, bad)).toThrow(RangeError);
    }
  });

  it('gives up after maxAttempts', () => {
    expect(() => mineBlock(content, 64, { maxAttempts: 10 })).toThrow(/No valid nonce/);
  });
});
