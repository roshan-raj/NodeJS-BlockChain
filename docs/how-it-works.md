# How it works

This walks through the code in the order a block is born: hashed, mined,
added to the chain and later checked.

## 1. A block

A block (`src/block.ts`) has six fields:

| Field | Meaning |
| --- | --- |
| `index` | Position in the chain. The first block, called the genesis block, is 0. |
| `timestamp` | When it was made, as an ISO 8601 string. |
| `data` | The payload. In the demo it is a transfer like `{ from: 'alice', to: 'bob', amount: 4 }`. |
| `previousHash` | The hash of the block before it. The genesis block uses 64 zeros. |
| `nonce` | A counter that miners change until the hash looks right. |
| `hash` | SHA-256 of all the fields above. |

## 2. Hashing

A hash function turns any input into a fixed-size fingerprint. SHA-256 gives
64 hex characters. Change one character of the input and the output changes
completely, and there is no shortcut for finding an input that gives a chosen
output.

`calculateHash` puts the fields into one JSON array and hashes that:

```ts
sha256(canonicalJson([index, timestamp, previousHash, data, nonce]))
```

Two details matter here:

- **A JSON array, not string gluing.** The 2018 code did
  `index + previousHash + timestamp + ...`. Gluing strings can make different
  blocks produce the same input. An array keeps fields separate.
- **Sorted keys.** `JSON.stringify` writes object keys in the order they were
  added, so `{ a, b }` and `{ b, a }` would hash differently. `canonicalJson`
  sorts keys first so only the content counts.

## 3. Mining (proof of work)

`mineBlock` tries `nonce = 0, 1, 2, ...` until the hash starts with
`difficulty` zeros.

Each hex character has 16 possible values, so each extra zero means about 16
times more tries on average:

| Difficulty | Average tries | Rough time on a laptop |
| --- | --- | --- |
| 3 | 4,096 | a few ms |
| 4 | 65,536 | about a tenth of a second |
| 5 | 1,048,576 | a few seconds |
| 6 | 16,777,216 | under a minute |

Checking the answer takes one hash. Being slow to make and fast to check is
the whole point: honest miners pay the cost once, and anyone can verify it
instantly.

The 2018 README said real chains use "15+". Bitcoin doesn't count zeros in a
hex string; it compares the hash to a numeric target that is adjusted every
2,016 blocks. Counting zeros is a simpler version of the same idea.

## 4. The chain

`Blockchain` (`src/blockchain.ts`) starts with a mined genesis block.
`addBlock(data)` fills in the index, timestamp and previous hash, mines the
block, then appends it.

Blocks are frozen after mining so normal code can't edit them by accident.
The demo builds edited copies on purpose to show what validation catches.

## 5. Validation

`validateChain` (`src/validate.ts`) checks every block, including the genesis
block, and reports every problem it finds:

| Check | Problem kind |
| --- | --- |
| `index` equals the block's position | `wrong-index` |
| Genesis points at the all-zero hash | `bad-genesis` |
| `previousHash` equals the previous block's `hash` | `broken-link` |
| `hash` equals a fresh `calculateHash` | `hash-mismatch` |
| `hash` starts with `difficulty` zeros | `not-mined` |

The last check is the one the 2018 version was missing.

## 6. The three attacks in the demo

1. **Edit the data only.** The stored hash no longer matches the content:
   `hash-mismatch`.
2. **Edit the last block and recompute its hash.** The hash now matches, but
   it doesn't have the leading zeros because nobody mined it: `not-mined`.
   The 2018 code accepted this.
3. **Edit a block and mine it properly.** That block is now fine on its own,
   but its hash changed, so the next block's `previousHash` points at
   nothing: `broken-link`.

To make attack 3 succeed you would have to re-mine every later block too. In
a real network you would also have to do it faster than every honest miner
adding new blocks, because nodes follow the chain with the most work behind
it. This project has no network, so editing and re-mining the very last block
does produce a valid chain here. That's the limit of a single-machine demo,
not a bug.

## What this project leaves out

- **Signatures.** Real transactions are signed, so only the owner can spend.
- **A network and consensus.** Real nodes share blocks and agree on the chain
  with the most work.
- **Difficulty adjustment.** Real chains change difficulty to keep block times
  steady.
- **Merkle trees.** Real blocks hash many transactions into one root hash.
