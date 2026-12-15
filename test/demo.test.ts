import { describe, expect, it, vi } from 'vitest';
import { main } from '../src/cli.js';
import { runDemo } from '../src/demo.js';

describe('runDemo', () => {
  it('shows an honest chain as valid and every attack as invalid', () => {
    const lines: string[] = [];
    const result = runDemo({ difficulty: 2, blocks: 3, log: (l) => lines.push(l), now: () => new Date(0) });

    expect(result.chain.length).toBe(4);
    expect(result.honest.valid).toBe(true);
    expect(result.editedData.problems.map((p) => p.kind)).toEqual(['hash-mismatch']);
    expect(result.recomputedHash.problems.map((p) => p.kind)).toEqual(['not-mined']);
    expect(result.remined.problems.map((p) => p.kind)).toEqual(['broken-link']);
    expect(lines.join('\n')).toContain('Is the chain valid? yes');
  });

  it('can print the chain as JSON', () => {
    const lines: string[] = [];
    runDemo({ difficulty: 1, json: true, log: (l) => lines.push(l) });
    expect(lines.join('\n')).toContain('"difficulty": 1');
  });
});

describe('cli main', () => {
  it('prints help and exits 0', () => {
    const spy = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    expect(main(['--help'])).toBe(0);
    expect(spy.mock.calls[0]?.[0]).toMatch(/Usage/);
    spy.mockRestore();
  });

  it('exits 1 on a bad option', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(main(['--difficulty', 'lots'])).toBe(1);
    expect(main(['--nope'])).toBe(1);
    spy.mockRestore();
  });
});
