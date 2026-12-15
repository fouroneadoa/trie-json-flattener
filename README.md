# Path-Trie JSON Flattener

[![make.fun · u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![rank](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/fouroneadoa/trie-json-flattener/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![reward](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/fouroneadoa/trie-json-flattener/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)

Fastest nested JSON flattener to dotted CSV, in pure Node (`node main.ts`).

Mechanism:

- `JSON.parse` once, then walk each row through a **path trie**: a dotted
  column name is built and hashed only the first time its path is seen.
  Every later cell is just an integer column id plus its finished CSV text,
  so deep paths never re-concatenate or re-hash long names per cell.
- A dotted key (`{"a.b":1}`) and the same nested path (`{"a":{"b":2}}`)
  merge into one column through a name-to-id map checked once per path.
- Null and empty-string cells register their column but store no pair —
  a missing field renders identically.
- Columns sort once with JavaScript's default string sort (UTF-16 code
  units). Numbers and booleans skip the quoting scan; arrays of two or
  more items are quoted directly (a top-level comma is certain).
- Sparse rows render as values stitched with prebuilt comma runs after an
  in-place insertion sort of their few cells; dense rows reuse one filled
  array and `join`.

Verified byte-for-byte against the official examples (including the
practice test) and against an independent reference implementation on
hand-written edge cases and seeded random data.
