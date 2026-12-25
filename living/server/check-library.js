// Checks the files in library/ (things that players gave to the open code of the game). It only READS them: no file is ever run
// here. On a pull request CI copies this script, library.js and laws.js from the base branch, so a pull request can not change
// the check that judges it. node check-library.js <folder with library/> ; exit code 1 if something is wrong.
'use strict';
const fs = require('fs'),
  path = require('path'),
  { Library } = require('./library.js');
const root = path.resolve(process.argv[2] || '.'),
  dir = path.join(root, 'library'),
  out = [];
if (fs.existsSync(dir)) {
  // everything in library/ must be README.md, or library/NN/pID/name.js; nothing else may hide there
  const walk = (d) => {
    for (const f of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, f.name),
        rel = path.relative(root, p).split(path.sep).join('/');
      if (f.isSymbolicLink()) out.push(rel + ': a link, not a file');
      else if (f.isDirectory()) walk(p);
      else if (
        rel !== 'library/README.md' &&
        !/^library\/\d\d\/p\d{1,9}\/[a-z0-9][a-z0-9-]{0,38}[a-z0-9]?\.js$/.test(rel)
      )
        out.push(
          rel +
            ': files in library/ are library/NN/pID/name.js (NN the last two digits of the player number, the name in small English letters, digits and -)',
        );
      else if (fs.statSync(p).size > 70000) out.push(rel + ': bigger than 70 KB');
    }
  };
  walk(dir);
  const lib = new Library(dir);
  for (const b of lib.bad) out.push('library/' + b);
  for (const e of lib.all.values()) {
    const raw = fs.readFileSync(
      path.join(dir, e.p.slice(1).slice(-2).padStart(2, '0'), e.p, e.id.split('/')[1] + '.js'),
      'utf8',
    );
    if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u202a-\u202e\u2066-\u2069]/.test(raw))
      out.push(`library/${e.id}.js: control or direction characters`);
  }
  console.log(`library: ${lib.all.size} things, ${out.length} problems`);
} else console.log('library: no folder yet');
for (const o of out) console.log('- ' + o);
process.exit(out.length ? 1 : 0);
