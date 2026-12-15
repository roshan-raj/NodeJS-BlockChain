/**
 * A block is one entry in the chain. It stores some data plus the hash of the
 * block before it, which is what links the blocks into a chain.
 */
import { canonicalJson, meetsDifficulty, sha256 } from './hash.js';

/** Any value that survives a round trip through JSON. */
export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

/** Everything in a block except its nonce and hash. */
export interface BlockContent<T extends JsonValue = JsonValue> {
  /** Position in the chain. The genesis block is 0. */
  readonly index: number;
  /** When the block was created, as an ISO 8601 string (for example `2026-12-15T08:00:00.000Z`). */
  readonly timestamp: string;
  /** The payload, for example a list of transactions. */
  readonly data: T;
  /** Hash of the previous block. The genesis block uses 64 zeros. */
  readonly previousHash: string;
}

/** A finished, mined block. */
export interface Block<T extends JsonValue = JsonValue> extends BlockContent<T> {
  /**
   * "Number used once". Mining means trying nonce 0, 1, 2, ... until the
   * block's hash starts with enough zeros. (The 2018 code spelled it `nounce`.)
   */
  readonly nonce: number;
  /** SHA-256 of the content plus the nonce. */
  readonly hash: string;
}

/** The `previousHash` of the genesis block, since there is no block before it. */
export const ZERO_HASH = '0'.repeat(64);

/**
 * Computes a block's hash from its content and nonce.
 *
 * The fields go in as one JSON array. The 2018 code glued the values together
 * as strings, which is ambiguous: index 1 + "23..." and index 12 + "3..." can
 * give the same input. A JSON array keeps every field separate.
 */
export function calculateHash(content: BlockContent, nonce: number): string {
  return sha256(
    canonicalJson([content.index, content.timestamp, content.previousHash, content.data, nonce]),
  );
}

/** Options for {@link mineBlock}. */
export interface MineOptions {
  /**
   * Stop after this many attempts and throw, so a huge difficulty can't hang
   * the process forever. Defaults to no limit.
   */
  readonly maxAttempts?: number;
}

/**
 * Proof of work: tries nonce values until the hash starts with `difficulty`
 * zeros, then returns the finished block.
 *
 * Each extra zero makes mining about 16 times slower on average, because each
 * hex character has 16 possible values. Checking the result, though, takes a
 * single hash. That gap (slow to make, fast to check) is what makes it costly
 * to rewrite history.
 */
export function mineBlock<T extends JsonValue>(
  content: BlockContent<T>,
  difficulty: number,
  options: MineOptions = {},
): Block<T> {
  assertDifficulty(difficulty);
  const maxAttempts = options.maxAttempts ?? Number.POSITIVE_INFINITY;

  for (let nonce = 0; nonce < maxAttempts; nonce++) {
    const hash = calculateHash(content, nonce);
    if (meetsDifficulty(hash, difficulty)) {
      // Freeze so a mined block can't be edited by accident. Tampering on
      // purpose (as the demo does) has to build a new object.
      return Object.freeze({ ...content, nonce, hash });
    }
  }

  throw new Error(`No valid nonce found in ${String(maxAttempts)} attempts at difficulty ${String(difficulty)}`);
}

/** Throws unless `difficulty` is a whole number from 0 to 64 (a SHA-256 hex hash has 64 characters). */
export function assertDifficulty(difficulty: number): void {
  if (!Number.isInteger(difficulty) || difficulty < 0 || difficulty > 64) {
    throw new RangeError(`difficulty must be a whole number from 0 to 64, got ${String(difficulty)}`);
  }
}
