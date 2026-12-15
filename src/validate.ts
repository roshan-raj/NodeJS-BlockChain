/**
 * Chain validation, kept as a plain function so it can check any list of
 * blocks: one built in memory, one loaded from JSON, or a tampered copy.
 */
import { type Block, calculateHash, ZERO_HASH } from './block.js';
import { meetsDifficulty } from './hash.js';

/** Why a block failed validation. */
export type ProblemKind =
  /** The block's `index` is not its position in the chain. */
  | 'wrong-index'
  /** The genesis block does not point at the all-zero hash. */
  | 'bad-genesis'
  /** `previousHash` does not match the hash of the block before it. */
  | 'broken-link'
  /** The stored hash does not match the block's content, so something was edited. */
  | 'hash-mismatch'
  /** The hash matches the content but does not start with enough zeros, so no proof of work was done. */
  | 'not-mined'
  /** There are no blocks at all. */
  | 'empty-chain';

export interface ValidationProblem {
  /** Position of the block with the problem (-1 for an empty chain). */
  readonly index: number;
  readonly kind: ProblemKind;
  /** A plain sentence for people, used by the demo and in errors. */
  readonly message: string;
}

export interface ValidationResult {
  readonly valid: boolean;
  /** Every problem found, in chain order. Empty when the chain is valid. */
  readonly problems: readonly ValidationProblem[];
}

/**
 * Checks that a list of blocks forms a valid chain at the given difficulty.
 *
 * Fixes two gaps in the 2018 version:
 * - The genesis block is now checked too (it used to be skipped).
 * - Every hash must meet the difficulty. Without this check you could edit
 *   the last block, recompute its hash, and the chain still looked valid.
 *
 * It reports every problem rather than stopping at the first, which makes it
 * easier to see how one edit breaks the blocks after it.
 */
export function validateChain(blocks: readonly Block[], difficulty: number): ValidationResult {
  const problems: ValidationProblem[] = [];

  if (blocks.length === 0) {
    problems.push({ index: -1, kind: 'empty-chain', message: 'The chain has no blocks.' });
    return { valid: false, problems };
  }

  blocks.forEach((block, i) => {
    if (block.index !== i) {
      problems.push({
        index: i,
        kind: 'wrong-index',
        message: `Block at position ${String(i)} says its index is ${String(block.index)}.`,
      });
    }

    const previous = i === 0 ? undefined : blocks[i - 1];
    if (previous === undefined) {
      if (block.previousHash !== ZERO_HASH) {
        problems.push({
          index: i,
          kind: 'bad-genesis',
          message: 'The genesis block should point at the all-zero hash.',
        });
      }
    } else if (block.previousHash !== previous.hash) {
      problems.push({
        index: i,
        kind: 'broken-link',
        message: `Block ${String(i)} points at a previous hash that no longer matches block ${String(i - 1)}.`,
      });
    }

    const expected = calculateHash(block, block.nonce);
    if (block.hash !== expected) {
      problems.push({
        index: i,
        kind: 'hash-mismatch',
        message: `Block ${String(i)}'s content was changed after it was mined (its hash doesn't match).`,
      });
    } else if (!meetsDifficulty(block.hash, difficulty)) {
      problems.push({
        index: i,
        kind: 'not-mined',
        message: `Block ${String(i)}'s hash doesn't start with ${String(difficulty)} zeros, so it was never mined.`,
      });
    }
  });

  return { valid: problems.length === 0, problems };
}
