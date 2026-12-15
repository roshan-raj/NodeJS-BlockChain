/**
 * Hashing helpers.
 *
 * The 2018 version used the `crypto-js` package. That package is no longer
 * maintained, and Node.js has SHA-256 built in, so we use `node:crypto`.
 */
import { createHash } from 'node:crypto';

/** Returns the SHA-256 hash of `input` as a 64-character lowercase hex string. */
export function sha256(input: string): string {
  return createHash('sha256').update(input, 'utf8').digest('hex');
}

/**
 * Turns any JSON-compatible value into a string that is always the same for
 * the same content.
 *
 * Plain `JSON.stringify` keeps object keys in insertion order, so
 * `{ a: 1, b: 2 }` and `{ b: 2, a: 1 }` would produce different hashes even
 * though they hold the same data. Sorting keys makes the hash depend only on
 * the content.
 */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(value, (_key, val: unknown) => {
    if (val !== null && typeof val === 'object' && !Array.isArray(val)) {
      const sorted: Record<string, unknown> = {};
      for (const key of Object.keys(val).sort()) {
        sorted[key] = (val as Record<string, unknown>)[key];
      }
      return sorted;
    }
    return val;
  });
}

/** True when `hash` starts with `difficulty` zero characters. */
export function meetsDifficulty(hash: string, difficulty: number): boolean {
  return hash.startsWith('0'.repeat(difficulty));
}
