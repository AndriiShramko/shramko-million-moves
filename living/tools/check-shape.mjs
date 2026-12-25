// Keeps files and functions of the world small, and each part away from what it need not know (docs/cutting-plan.md, section 3).
//   node living/tools/check-shape.mjs            red when something grew too big or knows too much
//   node living/tools/check-shape.mjs --write    writes the sizes of today into shape.json; a number that rises needs its reason in the commit
// What was too big when this check came stands in shape.json with its size. It may shrink there, not grow: something new goes into a file of its own.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'acorn';
import { files, HERE, isModule } from './format.mjs';

const LIST = path.join(path.dirname(fileURLToPath(import.meta.url)), 'shape.json');
export const LIMIT = { file: 800, test: 1200, func: 150 };
// a part may know itself and what stands before it; server.js knows everything and nobody knows server.js
export const ORDER = ['laws', 'world', 'game', 'save', 'doors', 'server'];
const isTest = (f) => f.startsWith('server/test/');

// every function with its name and its length. A function that only wraps a whole file is not counted: the file is
export function functions(text, module = false) {
  const root = parse(text, {
    ecmaVersion: 'latest',
    sourceType: module ? 'module' : 'script',
    allowHashBang: true,
    allowReturnOutsideFunction: true,
    locations: true,
  });
  const found = [];
  const nameOf = (n) =>
    !n ? '' : n.type === 'MemberExpression' ? nameOf(n.property) : String(n.name ?? n.value ?? '');
  const wraps = new Set();
  for (const s of root.body) {
    const call = s.type === 'ExpressionStatement' && s.expression.type === 'CallExpression' && s.expression.callee;
    if (call && /Function/.test(call.type)) wraps.add(call);
  }
  const visit = (n, name, inside) => {
    if (Array.isArray(n)) return n.forEach((x) => visit(x, name, inside));
    if (!n || typeof n.type !== 'string') return;
    let own = inside;
    if (/Function/.test(n.type) && !wraps.has(n)) {
      own = [...inside, nameOf(n.id) || name || 'nameless'];
      found.push({ name: own.join('/'), lines: n.loc.end.line - n.loc.start.line + 1 });
    }
    for (const k of Object.keys(n)) {
      if (k === 'type' || k === 'loc' || !n[k] || typeof n[k] !== 'object') continue;
      const named =
        (n.type === 'VariableDeclarator' && k === 'init' && nameOf(n.id)) ||
        (/^(?:Property|MethodDefinition|PropertyDefinition)$/.test(n.type) && k === 'value' && nameOf(n.key)) ||
        (n.type === 'AssignmentExpression' && k === 'right' && nameOf(n.left)) ||
        (n.type === 'CallExpression' && k === 'arguments' && `${nameOf(n.callee) || 'call'}()`);
      visit(n[k], named || '', own);
    }
  };
  visit(root.body, '', []);
  return found;
}

// what a file of the server loads, seen from the folder of the server
export const loads = (text, file) =>
  [...text.matchAll(/require\(\s*'(\.[^']+)'\s*,?\s*\)/g)].map((m) =>
    path.posix.normalize(path.posix.join(path.posix.dirname(file), m[1])),
  );

export function measure(read, all) {
  const lines = {},
    func = {};
  for (const f of all) {
    const text = read(f),
      n = text.replace(/\n$/, '').split('\n').length;
    if (n > (isTest(f) ? LIMIT.test : LIMIT.file)) lines[f] = n;
    if (isTest(f)) continue; // a test file is one list of checks
    for (const x of functions(text, isModule(f))) {
      if (x.lines > LIMIT.func) func[`${f}:${x.name}`] = Math.max(x.lines, func[`${f}:${x.name}`] || 0);
    }
  }
  return { lines, functions: func };
}

export function strangers(read, all, list) {
  const wrong = [],
    part = new Map();
  for (const [name, l] of Object.entries(list.parts)) for (const f of l) part.set(f, name);
  const server = all.filter((f) => f.startsWith('server/') && !isTest(f)).map((f) => f.slice('server/'.length));
  for (const f of part.keys()) if (!server.includes(f)) wrong.push(`shape.json names ${f}, and there is no such file`);
  for (const f of server) {
    if (!part.has(f)) {
      wrong.push(`${f} has no part. Say in living/tools/shape.json where it belongs: ${ORDER.slice(0, -1).join(', ')}`);
      continue;
    }
    for (const to of new Set(loads(read(`server/${f}`), f))) {
      if (to.startsWith('../client/')) {
        const page = to.slice('../client/'.length);
        if (!list.shared.includes(page))
          wrong.push(`${f} loads ${page} of the page, which is not a file of arithmetic (shared)`);
      } else if (/\.js$/.test(to) && !list.knows[`${f} > ${to}`]) {
        const a = ORDER.indexOf(part.get(f)),
          b = ORDER.indexOf(part.get(to));
        if (to === 'server.js' || b > a)
          wrong.push(`${f} (${ORDER[a]}) may not know ${to} (${part.get(to) || 'no part'})`);
      }
    }
  }
  for (const k of Object.keys(list.knows)) {
    const [f, to] = k.split(' > ');
    if (!server.includes(f) || !loads(read(`server/${f}`), f).includes(to))
      wrong.push(`"${k}" is over: take it out of shape.json`);
  }
  return wrong;
}

export function compare(now, list) {
  const grown = [],
    less = [];
  for (const [kind, limit] of [
    ['lines', (f) => (isTest(f) ? LIMIT.test : LIMIT.file)],
    ['functions', () => LIMIT.func],
  ]) {
    for (const [k, n] of Object.entries(now[kind])) {
      const may = list[kind][k] || limit(k);
      if (n > may) grown.push(`${k} has ${n} lines, ${may} at most`);
    }
    for (const [k, n] of Object.entries(list[kind])) if ((now[kind][k] || 0) < n) less.push(k);
  }
  return { grown, less };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const read = (f) => fs.readFileSync(path.join(HERE, 'living', f), 'utf8');
  const all = files()
    .map((f) => f.slice('living/'.length))
    .filter((f) => !f.startsWith('tools/'));
  const list = JSON.parse(fs.readFileSync(LIST, 'utf8')),
    now = measure(read, all);
  if (process.argv.includes('--write')) {
    const sorted = (o) => Object.fromEntries(Object.entries(o).sort((a, b) => (a[0] < b[0] ? -1 : 1)));
    fs.writeFileSync(
      LIST,
      JSON.stringify({ ...list, lines: sorted(now.lines), functions: sorted(now.functions) }, null, 2) + '\n',
    );
    console.log(
      `written: ${Object.keys(now.lines).length} files and ${Object.keys(now.functions).length} functions are too big`,
    );
  } else {
    const { grown, less } = compare(now, list),
      wrong = [...grown, ...strangers(read, all, list)];
    for (const w of wrong) console.log('not right:', w);
    if (grown.length)
      console.log(
        '\nPut what is new into a file of its own. If this one has to grow now: --write, and say why in the commit.',
      );
    if (less.length)
      console.log(`${less.length} got smaller, write it down: node living/tools/check-shape.mjs --write`);
    if (!wrong.length)
      console.log(
        `the shape is right; still too big: ${Object.keys(now.lines).length} files, ${Object.keys(now.functions).length} functions`,
      );
    process.exitCode = wrong.length ? 1 : 0;
  }
}
