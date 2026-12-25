// node --test living/tools/check-doubled-names.test.mjs      what check-doubled-names.mjs has to find, and what it must not take for an error
import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { doubled, check } from './check-doubled-names.mjs';

const TOOL = fileURLToPath(new URL('./check-doubled-names.mjs', import.meta.url));
const twice = (text, o) => doubled(text, o).map((x) => `${x.line} ${x.name} ${x.first}`);

test('a name that an object or a class says twice is found, with both lines', () => {
  // so it was in the cockpit on 25.12.2026: the second `raw` won, and the first was gone
  assert.deepEqual(twice('const S = {\n  raw: 1,\n  keys: 2,\n  raw: () => 3,\n};\n'), ['4 raw 2']);
  assert.deepEqual(twice("f({ a: 1, 'a': 2, 1: 3, '1': 4 });\n"), ['1 a 1', '1 1 1']);
  assert.deepEqual(twice('const a = 1;\nf({ a, ...b, a() {} });\n'), ['2 a 2']);
  assert.deepEqual(twice('const o = { in: { x: 1, y: { z: 1, z: 2 } } };\n'), ['1 z 1']);
  assert.deepEqual(twice('const o = { get a() { return 1; }, a: 2 };\n'), ['1 a 1']);
  assert.deepEqual(twice('class A {\n  go() {}\n  stop() {}\n  go() {}\n}\n'), ['4 go 2']);
  assert.deepEqual(twice('export const o = { a: 1, a: 2 };\n', { module: true }), ['1 a 1']);
});

test('the same word in another place, or the two sides of one name, are no error', () => {
  for (const text of [
    'const o = { a: 1, b: { a: 1 }, c: [{ a: 1 }, { a: 2 }] };\n',
    'const o = { get a() { return 1; }, set a(x) {} };\n',
    'const o = { [k]: 1, [k]: 2, ...b, ...b };\n',
    'class A { static n = 1; n = 2; #n = 3; static { A.x = 1; } static { A.y = 1; } }\n',
    'const o = { constructor: 1, __proto__: null, toString: 2 };\n',
    'const { a, a: b } = o;\n',
  ])
    assert.deepEqual(twice(text), [], text);
});

test('the program is red for a folder with such a name, green without it, and red when it looked at nothing', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-doubled-')),
    at = path.join(dir, 'living', 'server'),
    run = () => spawnSync(process.execPath, [TOOL, dir], { encoding: 'utf8' });
  try {
    assert.equal(run().status, 1);
    fs.mkdirSync(at, { recursive: true });
    fs.writeFileSync(path.join(at, 'a.js'), 'module.exports = {\n  raw: 1,\n  raw: 2,\n};\n');
    const r = run();
    assert.equal(r.status, 1);
    assert.match(r.stdout, /not right: living\/server\/a\.js:3 says raw again, it stood in line 2 already/);
    fs.writeFileSync(path.join(at, 'a.js'), 'module.exports = {\n  raw: 1,\n};\n');
    assert.equal(run().status, 0);
  } finally {
    fs.rmSync(dir, { recursive: true });
  }
  assert.ok(check().looked > 100);
});
