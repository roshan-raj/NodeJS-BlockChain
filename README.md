# NodeJS-BlockChain

A small, readable blockchain in TypeScript. It shows the two ideas that make a
blockchain hard to tamper with:

1. **Linking.** Every block stores the hash of the block before it, so changing
   one block breaks the link to the next.
2. **Proof of work.** A block only counts once someone has found a nonce that
   makes its hash start with a set number of zeros. That takes many tries to
   find and one hash to check.

> This is a teaching project, not a secure or networked blockchain. There are
> no peers, no consensus, no wallets and no signatures.

The first version was written in February 2018. In December 2026 it was rebuilt
in TypeScript, and two bugs in the original were fixed along the way (see
[What changed from 2018](#what-changed-from-2018)).

## Quick start

You need Node.js 22.12 or newer and [pnpm](https://pnpm.io).

```sh
pnpm install
pnpm demo
```

Here is what `pnpm demo --blocks 3` prints:

![Output of pnpm demo --blocks 3](docs/images/demo-output.png)

<details>
<summary>The same output as text</summary>

```text
$ pnpm demo --blocks 3
Creating a chain at difficulty 4 (every hash must start with 0000).
Mined block 1 in 115 ms after 48599 tries: alice pays bob 4
Mined block 2 in 438 ms after 140919 tries: bob pays carol 10
Mined block 3 in 174 ms after 56982 tries: carol pays alice 2

  #0  nonce    65741  hash 0000eb1f3203…  prev 000000000000…
  #1  nonce    48598  hash 0000ad78a883…  prev 0000eb1f3203…
  #2  nonce   140918  hash 000075b9578e…  prev 0000ad78a883…
  #3  nonce    56981  hash 000083b0a841…  prev 000075b9578e…

Is the chain valid? yes

Attack 1: change block 1 to pay 100 instead, and leave its hash alone.
  Is the chain valid? no
  - Block 1's content was changed after it was mined (its hash doesn't match).

Attack 2: change the last block (3) and recompute its hash, without mining.
  (The 2018 version called this chain valid, because it never checked the leading zeros.)
  Is the chain valid? no
  - Block 3's hash doesn't start with 4 zeros, so it was never mined.

Attack 3: change block 1 and mine it again properly.
  Is the chain valid? no
  - Block 2 points at a previous hash that no longer matches block 1.
  Block 1 now has a new hash, so block 2 no longer points at it. To get away with
  the edit you would have to re-mine every block after it too, faster than everyone else.
```

</details>

### Demo options

| Option | What it does |
| --- | --- |
| `-d`, `--difficulty N` | Leading zeros each hash needs (default 4). Each extra zero makes mining about 16 times slower. `5` is the 2018 setting. |
| `-b`, `--blocks N` | Blocks to mine after the genesis block (default 2, minimum 2). |
| `--json` | Print the whole chain as JSON. |
| `-h`, `--help` | Show help. |

```sh
pnpm demo --difficulty 5 --blocks 4
pnpm demo --json
```

## Using it as a library

```ts
import { Blockchain } from './src/index.js';

const chain = new Blockchain({ difficulty: 4 });
chain.addBlock({ from: 'alice', to: 'bob', amount: 4 });
chain.addBlock({ from: 'bob', to: 'carol', amount: 10 });

chain.isValid(); // true
chain.validate(); // { valid: true, problems: [] }

// Save and load. fromJSON throws if the chain was tampered with.
const saved = JSON.stringify(chain);
const loaded = Blockchain.fromJSON(JSON.parse(saved));
```

The main pieces:

| Export | Purpose |
| --- | --- |
| `Blockchain` | Holds the blocks. `addBlock(data)`, `validate()`, `isValid()`, `toJSON()`, `Blockchain.fromJSON(json)`. |
| `mineBlock(content, difficulty)` | Proof of work for one block. |
| `calculateHash(content, nonce)` | SHA-256 of a block's fields. |
| `validateChain(blocks, difficulty)` | Checks any list of blocks and returns every problem with a plain-English message. |
| `sha256`, `canonicalJson`, `meetsDifficulty` | Small helpers. |

[docs/how-it-works.md](docs/how-it-works.md) walks through the code and the
reasoning in more detail.

## Project layout

```text
src/
  hash.ts        SHA-256 (Node's built-in crypto) and stable JSON
  block.ts       Block shape, hashing and mining
  validate.ts    Chain validation with readable problem messages
  blockchain.ts  The Blockchain class
  demo.ts        The walkthrough printed by `pnpm demo`
  cli.ts         Command-line options
  index.ts       Public exports
test/            Vitest tests
docs/            Longer explanations and the README screenshot
legacy/          The original 2018 script, lockfile and screenshot, unchanged
```

## Scripts

| Command | What it does |
| --- | --- |
| `pnpm demo` | Run the demo from source (via tsx). |
| `pnpm test` | Run the tests once. `pnpm test:watch` keeps them running. |
| `pnpm lint` | ESLint with type-aware TypeScript rules. |
| `pnpm typecheck` | TypeScript type check. |
| `pnpm build` | Compile to `dist/`. Then `node dist/cli.js` runs the demo without tsx. |
| `pnpm check` | All of the above, the same as CI. |

CI runs `pnpm check` on Node 22 and 24 for every push to `master` and every
pull request.

## What changed from 2018

| 2018 | Now |
| --- | --- |
| `isChainValid()` never checked that hashes start with enough zeros, so you could edit the last block, recompute its hash and the chain still passed. | Validation checks proof of work on every block. |
| The genesis block's hash was computed before its nonce was set, so it never matched a recheck. Validation skipped it, so nobody noticed. | The genesis block is mined and validated like any other. |
| `addBlock` set `previousHash` after the block had already hashed itself, so mining started from a stale hash. | The block is built with its previous hash before mining starts. |
| Fields were joined as strings before hashing (`1` + `23` looks like `12` + `3`). | Fields are hashed as a JSON array with sorted keys. |
| `crypto-js` (no longer maintained). | Node's built-in `node:crypto`. |
| No `package.json`, only a lockfile; setup was `npm install --save crypto-js`. | pnpm project with tests, lint, CI and a build. |
| Validation said only `true` or `false`. | Validation lists every problem in plain English. |
| Typos such as `nounce`. | `nonce`. |

The original script is kept in [legacy/](legacy/) for comparison. Here is its
2018 output:

![2018 output](legacy/output-2018.png)
