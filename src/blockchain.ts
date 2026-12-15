/**
 * The chain itself: an ordered list of mined blocks plus the difficulty they
 * were mined at.
 */
import { assertDifficulty, type Block, type JsonValue, type MineOptions, mineBlock, ZERO_HASH } from './block.js';
import { type ValidationResult, validateChain } from './validate.js';

export interface BlockchainOptions {
  /**
   * How many leading zeros every block hash needs. Defaults to 4, which mines
   * in well under a second. The 2018 demo used 5 (a few seconds per block).
   */
  readonly difficulty?: number;
  /** Data stored in the first block. Defaults to `"Genesis block"`. */
  readonly genesisData?: JsonValue;
  /** Timestamp of the first block. Defaults to 25 Feb 2018, the date of the original demo. */
  readonly genesisTimestamp?: string;
  /** Clock used for new blocks. Tests pass a fixed clock so hashes are repeatable. */
  readonly now?: () => Date;
}

/** The JSON shape written by {@link Blockchain.toJSON} and read by {@link Blockchain.fromJSON}. */
export interface BlockchainJson {
  readonly difficulty: number;
  readonly blocks: readonly Block[];
}

export const DEFAULT_DIFFICULTY = 4;
export const DEFAULT_GENESIS_TIMESTAMP = '2018-02-25T00:00:00.000Z';

export class Blockchain {
  /** Set only while {@link fromJSON} runs, so the constructor reuses loaded blocks instead of mining a new genesis. */
  static #restoring: Block[] | undefined;

  readonly difficulty: number;
  readonly #blocks: Block[];
  readonly #now: () => Date;

  constructor(options: BlockchainOptions = {}) {
    this.difficulty = options.difficulty ?? DEFAULT_DIFFICULTY;
    assertDifficulty(this.difficulty);
    this.#now = options.now ?? (() => new Date());

    const restored = Blockchain.#restoring;
    if (restored !== undefined) {
      this.#blocks = restored;
      return;
    }

    // The genesis block is mined like any other block, so validation can
    // check it too. (In 2018 its hash was computed before the nonce existed,
    // so it never matched a recheck.)
    const genesis = mineBlock(
      {
        index: 0,
        timestamp: options.genesisTimestamp ?? DEFAULT_GENESIS_TIMESTAMP,
        data: options.genesisData ?? 'Genesis block',
        previousHash: ZERO_HASH,
      },
      this.difficulty,
    );
    this.#blocks = [genesis];
  }

  /** A read-only view of the blocks, oldest first. Copy it if you want to experiment with tampering. */
  get blocks(): readonly Block[] {
    return this.#blocks;
  }

  get length(): number {
    return this.#blocks.length;
  }

  /** The newest block. */
  get latest(): Block {
    const block = this.#blocks.at(-1);
    if (block === undefined) throw new Error('Chain is empty'); // can't happen: there is always a genesis block
    return block;
  }

  /**
   * Mines a new block holding `data` and adds it to the end of the chain.
   *
   * The block's index, timestamp and previous hash are filled in here, before
   * mining. (The 2018 code set the previous hash after the block had already
   * computed its first hash, so mining started from a stale value.)
   */
  addBlock<T extends JsonValue>(data: T, options: MineOptions = {}): Block<T> {
    const block = mineBlock(
      {
        index: this.#blocks.length,
        timestamp: this.#now().toISOString(),
        data,
        previousHash: this.latest.hash,
      },
      this.difficulty,
      options,
    );
    this.#blocks.push(block);
    return block;
  }

  /** Checks the whole chain and lists any problems. */
  validate(): ValidationResult {
    return validateChain(this.#blocks, this.difficulty);
  }

  /** True when {@link validate} finds no problems. */
  isValid(): boolean {
    return this.validate().valid;
  }

  /** Lets `JSON.stringify(chain)` produce `{ difficulty, blocks }`. */
  toJSON(): BlockchainJson {
    return { difficulty: this.difficulty, blocks: this.#blocks };
  }

  /**
   * Rebuilds a chain from JSON, for example one saved to a file.
   * Throws if the chain isn't valid, listing every problem found.
   */
  static fromJSON(json: BlockchainJson, options: Pick<BlockchainOptions, 'now'> = {}): Blockchain {
    const result = validateChain(json.blocks, json.difficulty);
    if (!result.valid) {
      throw new Error(`Invalid chain:\n${result.problems.map((p) => `- ${p.message}`).join('\n')}`);
    }
    Blockchain.#restoring = json.blocks.map((b) => Object.freeze({ ...b }));
    try {
      return new Blockchain({ ...options, difficulty: json.difficulty });
    } finally {
      Blockchain.#restoring = undefined;
    }
  }
}
