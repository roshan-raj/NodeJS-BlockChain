# Legacy (2018)

The original version of this project, kept unchanged for comparison:

- `blockchain.js`: the 2018 script (CommonJS, `crypto-js`).
- `package-lock.json`: its lockfile. There was never a `package.json`.
- `output-2018.png`: a screenshot of it running at difficulty 5.

It still runs on current Node.js if you install `crypto-js` next to it, but it
has the bugs listed in the main README under "What changed from 2018". Use the
TypeScript version in `src/` instead.
