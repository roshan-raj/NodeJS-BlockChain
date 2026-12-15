import { describe, expect, it } from 'vitest';
import { type Block, calculateHash, mineBlock, ZERO_HASH } from '../src/block.js';
import { Blockchain, type BlockchainJson } from '../src/blockchain.js';
import { validateChain } from '../src/validate.js';

const DIFFICULTY = 2; // fast enough for tests
const fixedClock = () => new Date('2026-12-15T08:00:00.000Z');

function buildChain(blocks = 3): Blockchain {
  const chain = new Blockchain({ difficulty: DIFFICULTY, now: fixedClock });
  for (let i = 1; i <= blocks; i++) chain.addBlock({ amount: i });
  return chain;
}

function replaceAt(blocks: readonly Block[], index: number, block: Block): Block[] {
  const copy = [...blocks];
  copy[index] = block;
  return copy;
}

function kinds(blocks: readonly Block[]): string[] {
  return validateChain(blocks, DIFFICULTY).problems.map((p) => `${String(p.index)}:${p.kind}`);
}

describe('Blockchain', () => {
  it('starts with a mined genesis block that passes validation', () => {
    const chain = new Blockchain({ difficulty: DIFFICULTY });
    const genesis = chain.blocks[0];
    expect(chain.length).toBe(1);
    expect(genesis?.previousHash).toBe(ZERO_HASH);
    // The 2018 genesis hash never matched a recheck; this one must.
    expect(genesis && calculateHash(genesis, genesis.nonce)).toBe(genesis?.hash);
    expect(chain.isValid()).toBe(true);
  });

  it('links each new block to the one before and mines it', () => {
    const chain = buildChain();
    expect(chain.length).toBe(4);
    chain.blocks.forEach((block, i) => {
      expect(block.index).toBe(i);
      expect(block.hash.startsWith('00')).toBe(true);
      if (i > 0) expect(block.previousHash).toBe(chain.blocks[i - 1]?.hash);
    });
    expect(chain.validate()).toEqual({ valid: true, problems: [] });
  });

  it('uses the clock it was given for timestamps', () => {
    expect(buildChain(1).latest.timestamp).toBe('2026-12-15T08:00:00.000Z');
  });

  it('gives the same hashes every run with a fixed clock', () => {
    expect(buildChain().latest.hash).toBe(buildChain().latest.hash);
  });

  it('round-trips through JSON', () => {
    const chain = buildChain();
    const restored = Blockchain.fromJSON(JSON.parse(JSON.stringify(chain)) as BlockchainJson);
    expect(restored.blocks).toEqual(chain.blocks);
    expect(restored.difficulty).toBe(DIFFICULTY);
    restored.addBlock({ amount: 99 });
    expect(restored.isValid()).toBe(true);
  });

  it('refuses to load a tampered chain from JSON', () => {
    const json = JSON.parse(JSON.stringify(buildChain())) as { difficulty: number; blocks: Block[] };
    json.blocks[1] = { ...json.blocks[1]!, data: { amount: 100 } };
    expect(() => Blockchain.fromJSON(json)).toThrow(/content was changed/);
  });
});

describe('validateChain catches tampering', () => {
  it('editing data without touching the hash', () => {
    const blocks = buildChain().blocks;
    const tampered = replaceAt(blocks, 1, { ...blocks[1]!, data: { amount: 100 } });
    expect(kinds(tampered)).toEqual(['1:hash-mismatch']);
  });

  it('editing the last block and recomputing its hash without mining (missed in 2018)', () => {
    const blocks = buildChain().blocks;
    const last = blocks.at(-1)!;
    const forged = { ...last, data: { amount: 100 } };
    // Pick a nonce whose hash does NOT meet the difficulty, as a lazy attacker would get.
    let nonce = last.nonce;
    while (calculateHash(forged, nonce).startsWith('00')) nonce++;
    const tampered = replaceAt(blocks, last.index, { ...forged, nonce, hash: calculateHash(forged, nonce) });
    expect(kinds(tampered)).toEqual([`${String(last.index)}:not-mined`]);
  });

  it('re-mining an edited block breaks the link from the next block', () => {
    const blocks = buildChain().blocks;
    const remined = mineBlock({ ...blocks[1]!, data: { amount: 100 } }, DIFFICULTY);
    expect(kinds(replaceAt(blocks, 1, remined))).toEqual(['2:broken-link']);
  });

  it('a wrong index or a bad genesis link', () => {
    const blocks = buildChain().blocks;
    const genesis = mineBlock({ ...blocks[0]!, previousHash: 'f'.repeat(64) }, DIFFICULTY);
    expect(kinds(replaceAt(blocks, 0, genesis))).toContain('0:bad-genesis');
    expect(kinds([blocks[0]!, blocks[2]!])).toContain('1:wrong-index');
  });

  it('an empty chain', () => {
    expect(validateChain([], DIFFICULTY)).toMatchObject({ valid: false, problems: [{ kind: 'empty-chain' }] });
  });
});
