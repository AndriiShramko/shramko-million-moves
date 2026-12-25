// node --test living/tools/check-names.test.mjs      what check-names.mjs has to find, and what it must not take for an error
import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { names, kind, check } from './check-names.mjs';

const TOOL = fileURLToPath(new URL('./check-names.mjs', import.meta.url));
const strange = (text, file = 'living/server/x.js') =>
  names(text, kind(file, text)).strange.map((x) => `${x.line} ${x.name}`);

test('a constant that stayed behind when its function moved is found, with its line', () => {
  // so it was in desk/say.js on 25.12.2026: 58 checks were green
  assert.deepEqual(strange("const q = require('./say.js');\nfunction say(p) {\n  return q(p) + F.length;\n}\n"), [
    '3 F',
  ]);
  assert.deepEqual(strange('function a() {\n  { const near = 1; use(near); }\n  return near;\n}\n'), [
    '2 use',
    '3 near',
  ]);
  assert.deepEqual(strange('for (const [k, v] of list) k(v);\nlist = k;\n'), ['1 list', '2 list', '2 k']);
  assert.deepEqual(strange('const f = ({ a = far }, ...rest) => a + rest;\n'), ['1 far']);
  assert.deepEqual(strange('try { go(); } catch (e) { e; }\ne;\n'), ['1 go', '2 e']);
  assert.deepEqual(strange('const o = { [key]: 1, name: 2, short };\no.any;\n'), ['1 key', '1 short']);
});

test('what is known in one way or another is no error', () => {
  for (const text of [
    'const { a, b: [c = 1, ...d], ...e } = require("x");\nmodule.exports = [a, c, d, e];\n',
    'later();\nfunction later() { return other; }\nconst other = 1;\n',
    'function f() { if (1) { var deep = 1; } return deep + arguments.length; }\nf();\n',
    'out: for (let i = 0; i < 3; i++) for (const k in {}) { if (k) continue out; else break out; }\n',
    'class A { static n = 1; #p = 2; get(x) { return this.#p + x + A.n; } }\nnew A();\n',
    'const f = function own(n) { return n ? own(n - 1) : 0; }, g = class Me { me() { return Me; } };\nf(g);\n',
    'switch (1) { case 1: { break; } default: let z = 1; z; }\n',
    'if (typeof window === "undefined") process.exit();\n',
    '#!/usr/bin/env node\nreturn;\n',
  ])
    assert.deepEqual(strange(text), [], text);
  assert.deepEqual(
    strange(
      'import a, { b as c } from "x";\nexport { d } from "y";\nexport const z = import.meta.url + a + c;\n',
      't.mjs',
    ),
    [],
  );
});

test('the server has no window, the page has no require, and an old script of the page is not judged alone', () => {
  assert.deepEqual(strange('window.x = 1;\n'), ['1 window']);
  assert.deepEqual(strange("crypto.createHash('sha256');\n"), ['1 crypto']); // its require was lost
  assert.deepEqual(strange("import './a.js';\nwindow.x = require;\n", 'living/client/x.js'), ['2 require']);
  assert.equal(kind('living/client/x.js', 'MMOther.go();\n').alone, false);
});

test('names at the top that nobody uses are told, what is exported counts as used', () => {
  const of = (text, file) => names(text, kind(file, text)).unused;
  assert.deepEqual(of("const { a, b } = require('./x.js');\na();\n", 'living/server/x.js'), ['b']);
  assert.deepEqual(
    of("import { a, b } from './x.js';\nexport const c = a;\nexport function d() {}\n", 'living/client/x.js'),
    ['b'],
  );
});

test('the program is red for a folder with such a name, green without it, and red when it looked at nothing', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-names-')),
    at = path.join(dir, 'living', 'server'),
    run = () => spawnSync(process.execPath, [TOOL, dir], { encoding: 'utf8' });
  try {
    assert.equal(run().status, 1);
    fs.mkdirSync(at, { recursive: true });
    fs.writeFileSync(path.join(at, 'a.js'), 'const L = 1;\nmodule.exports = () => L + FAR;\n');
    const r = run();
    assert.equal(r.status, 1);
    assert.match(r.stdout, /not right: living\/server\/a\.js:2 nobody knows FAR/);
    fs.writeFileSync(path.join(at, 'a.js'), 'const L = 1, FAR = 2;\nmodule.exports = () => L + FAR;\n');
    assert.equal(run().status, 0);
  } finally {
    fs.rmSync(dir, { recursive: true });
  }
  assert.ok(check().looked > 100);
});
