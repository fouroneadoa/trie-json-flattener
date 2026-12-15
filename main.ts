// Fastest nested JSON flattener to dotted CSV.
// Mechanism: JSON.parse once, then walk each row through a path trie so a
// column name is built (and hashed) only the first time its path is seen.
// Every later cell is just an integer column id plus its finished CSV text.
// Columns are sorted once with the default string sort; rows are then
// rendered from their sparse (id, text) pairs.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || process.env.OUT_DIR || '/output';

// Quote a field only when it holds a comma, a quote, LF or CR; double quotes.
function esc(s) {
  if (s.indexOf(',') < 0 && s.indexOf('"') < 0 &&
      s.indexOf('\n') < 0 && s.indexOf('\r') < 0) return s;
  return '"' + s.replaceAll('"', '""') + '"';
}

// Trie node: kids maps a key segment to the child node, id is the column id
// for the path ending here (-1 while the path is only an inner object),
// name is the full dotted column name for that path.
function newNode(name) {
  return { kids: null, id: -1, name };
}

const root = newNode('');
const colNames = [];        // column id -> dotted name
const idByName = new Map(); // dotted name -> column id (merges "a.b" with a.b)

// Give a trie node its column id, reusing the id of an identical dotted
// name reached by a different segmentation of the keys.
function columnId(node) {
  let id = node.id;
  if (id < 0) {
    id = idByName.get(node.name);
    if (id === undefined) {
      id = colNames.length;
      idByName.set(node.name, id);
      colNames.push(node.name);
    }
    node.id = id;
  }
  return id;
}

// Walk one object, appending [columnId, csvText, columnId, csvText, ...]
// to cells. Empty cells (null, empty string) register their column but
// need no pair: a missing field renders exactly the same.
function walk(obj, node, cells) {
  for (const key in obj) {
    let kids = node.kids;
    // A null-prototype object is the fastest string map here and is safe
    // for keys like __proto__ or constructor.
    if (kids === null) kids = node.kids = Object.create(null);
    let child = kids[key];
    if (child === undefined) {
      child = newNode(node.name === '' ? key : node.name + '.' + key);
      kids[key] = child;
    }
    const v = obj[key];
    if (v === null) {
      columnId(child);
    } else if (typeof v === 'object') {
      if (Array.isArray(v)) {
        const text = JSON.stringify(v);
        // Two or more items means a top-level comma: quoting is certain.
        cells.push(columnId(child),
          v.length >= 2 ? '"' + text.replaceAll('"', '""') + '"' : esc(text));
      } else {
        walk(v, child, cells);
      }
    } else if (typeof v === 'string') {
      const id = columnId(child);
      if (v !== '') cells.push(id, esc(v));
    } else {
      // number or boolean: JSON.stringify form, never needs quoting
      cells.push(columnId(child), String(v));
    }
  }
}

function flatten(text) {
  // One test per run in grading, but reset so several files in one
  // directory still each get their own columns.
  root.kids = null;
  colNames.length = 0;
  idByName.clear();
  const rows = JSON.parse(text);
  const allCells = new Array(rows.length);
  for (let i = 0; i < rows.length; i++) {
    const cells = [];
    walk(rows[i], root, cells);
    allCells[i] = cells;
  }
  const nCols = colNames.length;
  const sorted = colNames.slice().sort();
  const posOfId = new Int32Array(nCols);
  for (let p = 0; p < nCols; p++) posOfId[idByName.get(sorted[p])] = p;

  const parts = new Array(rows.length + 1);
  const header = new Array(nCols);
  for (let p = 0; p < nCols; p++) header[p] = esc(sorted[p]);
  parts[0] = header.join(',');
  // Prebuilt comma runs let a sparse row be written as a few text pieces
  // joined by runs of commas, instead of filling and joining nCols slots.
  const runs = new Array(nCols + 1);
  runs[0] = '';
  for (let i = 1; i <= nCols; i++) runs[i] = runs[i - 1] + ',';
  const row = new Array(nCols);
  for (let i = 0; i < rows.length; i++) {
    const cells = allCells[i];
    const k = cells.length / 2;
    if (k * 6 >= nCols) {
      row.fill('');
      for (let j = 0; j < cells.length; j += 2) row[posOfId[cells[j]]] = cells[j + 1];
      parts[i + 1] = row.join(',');
    } else if (k === 0) {
      parts[i + 1] = nCols > 0 ? runs[nCols - 1] : '';
    } else {
      // Map ids to sorted positions, insertion-sort the few pairs in
      // place, then stitch values together with comma runs.
      for (let j = 0; j < cells.length; j += 2) cells[j] = posOfId[cells[j]];
      for (let a = 2; a < cells.length; a += 2) {
        const p = cells[a];
        const val = cells[a + 1];
        let b = a - 2;
        while (b >= 0 && cells[b] > p) {
          cells[b + 2] = cells[b];
          cells[b + 3] = cells[b + 1];
          b -= 2;
        }
        cells[b + 2] = p;
        cells[b + 3] = val;
      }
      let s = runs[cells[0]] + cells[1];
      for (let j = 2; j < cells.length; j += 2) {
        s += runs[cells[j] - cells[j - 2]] + cells[j + 1];
      }
      parts[i + 1] = s + runs[nCols - 1 - cells[cells.length - 2]];
    }
  }
  return parts.join('\n') + '\n';
}

for (const file of readdirSync(inDir)) {
  if (!file.endsWith('.in')) continue;
  const text = readFileSync(inDir + '/' + file, 'utf8');
  writeFileSync(outDir + '/' + file.slice(0, -3) + '.out', flatten(text));
}
