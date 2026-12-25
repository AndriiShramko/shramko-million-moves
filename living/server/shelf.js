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
module.exports = { add, rows, FULL };
