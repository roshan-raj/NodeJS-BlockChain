#!/usr/bin/env node
/**
 * Command line entry point: `pnpm demo` (or `blockchain-demo` after a build).
 *
 *   pnpm demo                      # difficulty 4, two blocks
 *   pnpm demo --difficulty 5       # the 2018 setting, a few seconds per block
 *   pnpm demo --blocks 4 --json    # more blocks, print the whole chain
 */
import { realpathSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { runDemo } from './demo.js';

const USAGE = `Usage: blockchain-demo [--difficulty N] [--blocks N] [--json]

  -d, --difficulty N  leading zeros each block hash needs (default 4)
  -b, --blocks N      blocks to mine after the genesis block (default 2, min 2)
      --json          print the whole chain as JSON
  -h, --help          show this help`;

/** Parses arguments and runs the demo. Returns the process exit code. */
export function main(argv: readonly string[]): number {
  let parsed;
  try {
    parsed = parseArgs({
      args: [...argv],
      options: {
        difficulty: { type: 'string', short: 'd' },
        blocks: { type: 'string', short: 'b' },
        json: { type: 'boolean', default: false },
        help: { type: 'boolean', short: 'h', default: false },
      },
      strict: true,
    });
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    console.error(USAGE);
    return 1;
  }

  const { values } = parsed;
  if (values.help) {
    console.log(USAGE);
    return 0;
  }

  try {
    runDemo({
      json: values.json,
      ...(values.difficulty !== undefined && { difficulty: toInt(values.difficulty, 'difficulty') }),
      ...(values.blocks !== undefined && { blocks: toInt(values.blocks, 'blocks') }),
    });
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    return 1;
  }
  return 0;
}

function toInt(value: string, name: string): number {
  const n = Number(value);
  if (!Number.isInteger(n)) throw new RangeError(`--${name} must be a whole number, got "${value}"`);
  return n;
}

/** True when this file is the script Node was asked to run (not imported by a test). */
function isEntryPoint(): boolean {
  const script = process.argv[1];
  if (script === undefined) return false;
  // realpath follows the symlink pnpm makes for the `blockchain-demo` bin.
  return import.meta.url === pathToFileURL(realpathSync(script)).href;
}

if (isEntryPoint()) {
  process.exitCode = main(process.argv.slice(2));
}
