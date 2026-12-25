// Finds an object or a class that says one name twice. The later one wins without a word, and what stood under the earlier one is gone. So the key `raw`
// of the cockpit was lost on 25.12.2026, when two lines of work had been put together: nothing was red.
//   node living/tools/check-doubled-names.mjs [folder]     red when there is such a name; folder: another copy of the repository
// What it can not see: a name that comes from outside (`...other`, `[key]`), and two files that give one class the same name (the server does not start then).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'acorn';
import { files, HERE } from './format.mjs';
import { kind } from './check-names.mjs';

const isNode = (n) => n && typeof n === 'object' && typeof n.type === 'string';

// { get a() {}, set a(x) {} } is one name with two sides, everything else takes the place of what stood there
const sides = (kind) => (kind === 'get' || kind === 'set' ? [kind] : ['get', 'set']);

// text: a file. Gives [{ name, line, first }]: where the name stands again, and where it stood at first
export function doubled(text, { module = false } = {}) {
  const found = [];
  function look(list) {
    const seen = new Map();
    for (const p of list) {
      if (!p.key || p.computed) continue; // ...other, [key], static {}
      const name = (p.key.type === 'PrivateIdentifier' ? '#' : '') + String(p.key.name ?? p.key.value),
        at = sides(p.kind).map((s) => `${p.static ? 'static ' : ''}${s} ${name}`),
        before = at.find((s) => seen.has(s)),
        line = p.loc.start.line;
      if (before) found.push({ name, line, first: seen.get(before) });
      for (const s of at) seen.set(s, line);
    }
  }
  function go(n) {
    if (n.type === 'ObjectExpression') look(n.properties);
    if (n.type === 'ClassBody') look(n.body);
    for (const k of Object.keys(n)) for (const x of [n[k]].flat()) if (isNode(x)) go(x);
  }
  go(
    parse(text, {
      ecmaVersion: 'latest',
      sourceType: module ? 'module' : 'script',
      allowHashBang: true,
      allowReturnOutsideFunction: !module,
      locations: true,
    }),
  );
  return found.sort((a, b) => a.line - b.line);
}

export function check(root = HERE) {
  const list = files(root);
  return {
    looked: list.length,
    found: list.flatMap((file) => {
      const text = fs.readFileSync(path.join(root, file), 'utf8');
      return doubled(text, kind(file, text)).map(
        (x) => `${file}:${x.line} says ${x.name} again, it stood in line ${x.first} already`,
      );
    }),
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { found, looked } = check(process.argv[2] ? path.resolve(process.argv[2]) : HERE);
  for (const x of found) console.log('not right:', x);
  console.log(
    found.length ? `${found.length} names said twice in ${looked} files` : `${looked} files, no name said twice`,
  );
  process.exitCode = found.length || !looked ? 1 : 0;
}
