/**
 * The walkthrough printed by `pnpm demo`. It is the 2018 script's story
 * (mine a few blocks, then tamper with one) plus two attacks the old code
 * didn't catch or didn't show.
 */
import { type Block, calculateHash, mineBlock } from './block.js';
import { Blockchain, DEFAULT_DIFFICULTY } from './blockchain.js';
import { meetsDifficulty } from './hash.js';
import { type ValidationResult, validateChain } from './validate.js';

export interface DemoOptions {
  /** Leading zeros needed per block. */
  readonly difficulty?: number;
  /** How many blocks to mine after the genesis block (at least 2, so there is a block after the tampered one). */
  readonly blocks?: number;
  /** Print the whole chain as JSON instead of a short table. */
  readonly json?: boolean;
  /** Where lines go. Defaults to `console.log`; tests capture them instead. */
  readonly log?: (line: string) => void;
  /** Clock for new blocks, so tests get the same hashes every run. */
  readonly now?: () => Date;
}

/** What the demo found, returned so tests can check it. */
export interface DemoResult {
  readonly chain: Blockchain;
  readonly honest: ValidationResult;
  readonly editedData: ValidationResult;
  readonly recomputedHash: ValidationResult;
  readonly remined: ValidationResult;
}

type Transfer = { from: string; to: string; amount: number };

const SAMPLE_TRANSFERS: readonly Transfer[] = [
  { from: 'alice', to: 'bob', amount: 4 },
  { from: 'bob', to: 'carol', amount: 10 },
  { from: 'carol', to: 'alice', amount: 2 },
  { from: 'alice', to: 'dave', amount: 7 },
];

export function runDemo(options: DemoOptions = {}): DemoResult {
  const log = options.log ?? ((line: string) => { console.log(line); });
  const difficulty = options.difficulty ?? DEFAULT_DIFFICULTY;
  const blockCount = Math.max(2, options.blocks ?? 2);

  log(`Creating a chain at difficulty ${String(difficulty)} (every hash must start with ${'0'.repeat(difficulty) || 'nothing'}).`);
  const chain = new Blockchain({ difficulty, ...(options.now ? { now: options.now } : {}) });

  for (let i = 0; i < blockCount; i++) {
    const transfer = SAMPLE_TRANSFERS[i % SAMPLE_TRANSFERS.length] ?? { from: 'alice', to: 'bob', amount: i };
    const started = performance.now();
    const block = chain.addBlock(transfer);
    const ms = Math.round(performance.now() - started);
    log(`Mined block ${String(block.index)} in ${String(ms)} ms after ${String(block.nonce + 1)} tries: ${transfer.from} pays ${transfer.to} ${String(transfer.amount)}`);
  }

  log('');
  if (options.json) {
    log(JSON.stringify(chain, null, 2));
  } else {
    for (const block of chain.blocks) {
      log(`  #${String(block.index)}  nonce ${String(block.nonce).padStart(8)}  hash ${short(block.hash)}  prev ${short(block.previousHash)}`);
    }
  }

  log('');
  const honest = chain.validate();
  log(`Is the chain valid? ${yesNo(honest)}`);

  // Each attack edits a copy of the blocks, so the real chain stays intact.
  const target = chain.blocks[1];
  if (target === undefined) throw new Error('Demo needs at least one mined block');
  const forged = { ...(target.data as Transfer), amount: 100 };

  log('');
  log('Attack 1: change block 1 to pay 100 instead, and leave its hash alone.');
  const editedData = validateChain(replaceAt(chain.blocks, 1, { ...target, data: forged }), difficulty);
  report(log, editedData);

  log('');
  log(`Attack 2: change the last block (${String(chain.latest.index)}) and recompute its hash, without mining.`);
  log('  (The 2018 version called this chain valid, because it never checked the leading zeros.)');
  const last = chain.latest;
  const lastForged = { ...last, data: { ...(last.data as Transfer), amount: 100 } };
  // Keep the old nonce. At low difficulty that can hit a valid hash by luck
  // (1 in 16 at difficulty 1), so step past any lucky nonce to show the usual case.
  let lazyNonce = last.nonce;
  while (difficulty > 0 && meetsDifficulty(calculateHash(lastForged, lazyNonce), difficulty)) lazyNonce++;
  const recomputedHash = validateChain(
    replaceAt(chain.blocks, last.index, { ...lastForged, nonce: lazyNonce, hash: calculateHash(lastForged, lazyNonce) }),
    difficulty,
  );
  report(log, recomputedHash);
  if (recomputedHash.valid) log('  At difficulty 0 there is no proof of work to check, so nothing stops this edit.');

  log('');
  log('Attack 3: change block 1 and mine it again properly.');
  const remined = validateChain(replaceAt(chain.blocks, 1, mineBlock({ ...target, data: forged }, difficulty)), difficulty);
  report(log, remined);
  log('  Block 1 now has a new hash, so block 2 no longer points at it. To get away with');
  log('  the edit you would have to re-mine every block after it too, faster than everyone else.');

  return { chain, honest, editedData, recomputedHash, remined };
}

function replaceAt(blocks: readonly Block[], index: number, block: Block): Block[] {
  const copy = [...blocks];
  copy[index] = block;
  return copy;
}

function report(log: (line: string) => void, result: ValidationResult): void {
  log(`  Is the chain valid? ${yesNo(result)}`);
  for (const problem of result.problems) log(`  - ${problem.message}`);
}

function yesNo(result: ValidationResult): string {
  return result.valid ? 'yes' : 'no';
}

function short(hash: string): string {
  return `${hash.slice(0, 12)}…`;
}
