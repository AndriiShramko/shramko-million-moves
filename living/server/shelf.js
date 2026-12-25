// Files that strangers fill: one line for every note, and never more than twice FULL on the disk. A full file is put aside as .old,
// the one that was aside before is gone. inbox.js reads both.
'use strict';
const fs = require('fs'),
  FULL = 6e6;

function add(file, row, full = FULL) {
  const s = JSON.stringify(row) + '\n';
  let size = 0;
  try {
    size = fs.statSync(file).size;
  } catch (e) {
    /* the first line */
  }
  if (size && size + Buffer.byteLength(s) > full) fs.renameSync(file, file + '.old');
  fs.appendFileSync(file, s);
}
// all lines, the oldest first; a line that was cut off is left out
function rows(file) {
  const out = [];
  for (const f of [file + '.old', file]) {
    let s = '';
    try {
      s = fs.readFileSync(f, 'utf8');
    } catch (e) {
      continue;
    }
    for (const l of s.split('\n'))
      if (l)
        try {
          const r = JSON.parse(l);
          if (r && typeof r === 'object') out.push(r);
        } catch (e) {
          /* cut off */
        }
  }
  return out;
}
// a shelf on which nothing that waits is ever thrown away. Full: what is over becomes short, short(row) says how, and gives back the row itself as long as it
// waits. No room even then: false, the new one is not taken and the old ones stay. at: { full, most }, and what this remembers between two calls
function keep(file, row, short, at) {
  const s = JSON.stringify(row) + '\n',
    n = Buffer.byteLength(s),
    most = at.most || 5 * FULL;
  let size = 0;
  try {
    size = fs.statSync(file).size;
  } catch (e) {
    /* the first line */
  }
  if (size && size + n > Math.max(at.full || FULL, Math.min(most, at.next || 0))) {
    const l = rows(file)
      .map((r) => JSON.stringify(short(r)) + '\n')
      .join('');
    fs.writeFileSync(file + '.new', l);
    fs.renameSync(file + '.new', file);
    fs.rmSync(file + '.old', { force: true });
    size = Buffer.byteLength(l);
    at.next = 1.5 * size;
    if (size + n > most) return false;
  } else if (size && !at.whole) {
    const h = fs.openSync(file, 'r'),
      b = Buffer.alloc(1);
    try {
      fs.readSync(h, b, 0, 1, size - 1);
    } finally {
      fs.closeSync(h);
    }
    if (b[0] !== 10) fs.appendFileSync(file, '\n'); /* a crash cut the last line off */
  }
  at.whole = false;
  fs.appendFileSync(file, s);
  at.whole = true;
  return true;
}
module.exports = { add, keep, rows, FULL };
