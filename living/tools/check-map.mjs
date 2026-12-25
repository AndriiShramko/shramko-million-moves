// Checks docs/architecture.md against the code: every file of the world stands in the map, every file and function the map names is there.
//   node living/tools/check-map.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SERVER = path.join(ROOT, 'living', 'server');
const LIVING = path.join(ROOT, 'living');

// `client/app.js` is a file of the page, `test/run.js` and `cage.js` are files of the server
const place = (name) => (/^client\//.test(name) ? path.join(LIVING, name) : path.join(SERVER, name));

// a function, a method or a constant with this name
export function defines(source, name) {
  const n = name.replace(/\$/g, '\\$');
  return [
    `\\bfunction\\*?\\s+${n}\\b`,
    `\\b(?:const|let|var)\\s+${n}\\b`,
    `[,;{]\\s*${n}\\s*=(?!=)`,
    `(?:^|[\\n;{},])\\s*(?:static\\s+)?(?:async\\s+)?\\*?${n}\\s*\\([^)]*\\)\\s*\\{`,
    `[{,]\\s*${n}\\s*:`,
  ].some((p) => new RegExp(p).test(source));
}

export function check(map, read, files) {
  const wrong = [];
  const named = new Set();
  for (const [, body] of map.matchAll(/`([^`\n]+)`/g)) {
    for (const [, file, name] of body.matchAll(
      /((?:[a-z]+\/)*[\w.-]+\.(?:js|json|md|css|html))(?::([A-Za-z_$][\w$]*))?/g,
    )) {
      if (/^(?:docs|living|library|deploy)\//.test(body) || body.startsWith('.')) continue;
      named.add(file);
      if (!name) continue;
      const source = read(file);
      if (source === null) wrong.push(`${file}:${name}: there is no file ${file}`);
      else if (!defines(source, name)) wrong.push(`${file}:${name}: ${file} has nothing called ${name}`);
    }
  }
  for (const f of files) if (!named.has(f)) wrong.push(`${f} is not in the map`);
  return wrong;
}

export function files() {
  const list = (dir, at) =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
      if (e.name === 'node_modules' || e.name === 'data' || e.name === 'facts' || e.name === 'lang') return [];
      if (e.isDirectory()) return list(path.join(dir, e.name), at + e.name + '/');
      return /\.(js|css|html)$/.test(e.name) ? [at + e.name] : [];
    });
  return [...list(SERVER, ''), ...list(path.join(LIVING, 'client'), 'client/')];
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const map = fs.readFileSync(path.join(ROOT, 'docs', 'architecture.md'), 'utf8');
  const read = (f) => {
    try {
      return fs.readFileSync(place(f), 'utf8');
    } catch {
      return null;
    }
  };
  const all = files();
  const wrong = check(map, read, all);
  for (const w of wrong) console.log('not right:', w);
  console.log(
    wrong.length
      ? `${wrong.length} to repair in docs/architecture.md`
      : `the map is right: ${all.length} files, every name is there`,
  );
  process.exitCode = wrong.length ? 1 : 0;
}
