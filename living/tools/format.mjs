// One look for all the code of the world, so that two people who change it do not fight over spaces.
//   npm ci --ignore-scripts --prefix living/tools      once
//   node living/tools/format.mjs                       formats what is not formatted
//   node living/tools/format.mjs --check               only says what is not (CI)
//   node living/tools/format.mjs [--check] <folder>    the same in another copy of the repository (carry.mjs)
// It never changes what the code does: the tree of a file is compared before and after, and a file that would change is left alone.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'acorn';
import prettier from 'prettier';

export const HERE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const LOOK = JSON.parse(fs.readFileSync(path.join(HERE, 'living', '.prettierrc.json'), 'utf8'));
const FOLDERS = ['living/server', 'living/client', 'living/tools'];
// built or made by others; patterns/ goes to the AI of a player word for word, as text (living/seed/ too, it is not in FOLDERS)
const NEVER = /^living\/(?:client\/(?:three\.min|gsfpv)\.js|server\/(?:patterns|facts|data)\/.*)$/;
const ROUNDS = 5;

export function files(root = HERE) {
  const walk = (dir) => {
    let list = [];
    try {
      list = fs.readdirSync(path.join(root, dir), { withFileTypes: true });
    } catch {
      return []; // an older commit does not have every folder
    }
    return list.flatMap((e) => {
      const at = `${dir}/${e.name}`;
      if (e.name === 'node_modules' || NEVER.test(e.isDirectory() ? `${at}/` : at)) return [];
      return e.isDirectory() ? walk(at) : /\.[cm]?js$/.test(e.name) ? [at] : [];
    });
  };
  return FOLDERS.flatMap(walk).sort();
}

// the files of the page are modules of the browser, the files of the server are not
export const isModule = (file) => /\.mjs$|(?:^|\/)client\/[^/]+\.js$/.test(file);

// what the code says, without places, spaces and remarks
export function tree(text, file) {
  const clean = (n) => {
    if (Array.isArray(n)) return n.map(clean);
    if (typeof n === 'bigint' || n instanceof RegExp) return String(n);
    if (!n || typeof n !== 'object') return n;
    const o = {};
    for (const k of Object.keys(n)) if (k !== 'start' && k !== 'end' && k !== 'raw') o[k] = clean(n[k]);
    return o;
  };
  const sourceType = isModule(file) ? 'module' : 'script';
  const how = { ecmaVersion: 'latest', sourceType, allowHashBang: true, allowReturnOutsideFunction: true };
  return JSON.stringify(clean(parse(text, how)));
}

// some files are at rest only after the second time
export async function format(text) {
  let now = text;
  for (let i = 0; i < ROUNDS; i++) {
    const next = await prettier.format(now, { ...LOOK, parser: 'babel' });
    if (next === now) return now;
    now = next;
  }
  throw new Error(`does not come to rest in ${ROUNDS} rounds`);
}

export async function run(root, { check = false, say = console.log } = {}) {
  const all = files(root),
    other = [],
    wrong = [];
  for (const f of all) {
    const at = path.join(root, f),
      text = fs.readFileSync(at, 'utf8').replace(/\r\n/g, '\n');
    try {
      const next = await format(text);
      if (next === text) continue;
      if (tree(text, f) !== tree(next, f)) throw new Error('would do something else afterwards');
      other.push(f);
      if (!check) fs.writeFileSync(at, next);
    } catch (e) {
      wrong.push(f);
      say(`NOT FORMATTED ${f}: ${String(e.message).split('\n')[0]}`);
    }
  }
  if (check) for (const f of other) say(`not formatted: ${f}`);
  return { all: all.length, other, wrong };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check');
  const root = process.argv.slice(2).find((a) => !a.startsWith('--')) || HERE;
  const { all, other, wrong } = await run(root, { check });
  if (check && other.length) {
    console.log('\nRepair it with:\n  npm ci --ignore-scripts --prefix living/tools\n  node living/tools/format.mjs');
  }
  console.log(
    `${all} files, ${other.length} ${check ? 'to format' : 'formatted'}${wrong.length ? `, ${wrong.length} wrong` : ''}`,
  );
  process.exitCode = wrong.length || (check && other.length) ? 1 : 0;
}
