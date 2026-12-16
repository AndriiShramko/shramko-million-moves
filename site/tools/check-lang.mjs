// Every translation must have the same shape as en.json: same keys, same list lengths, same
// {placeholders}, same ids and flags, no empty text. Usage: node tools/check-lang.mjs [ru pl es]
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = join(dirname(fileURLToPath(import.meta.url)), '../content');
const load = (l) => JSON.parse(readFileSync(join(dir, `${l}.json`), 'utf8'));
const FIXED = new Set(['id', 'game', 'url', 'href', 'link', 'star', 'test']);
const marks = (s) => (s.match(/\{[a-z]+\}/g) || []).sort().join(' ');
const en = load('en');
let bad = 0;
for (const l of process.argv.slice(2).length ? process.argv.slice(2) : ['ru', 'pl', 'es']) {
  if (!existsSync(join(dir, `${l}.json`))) { console.log(`${l}: no file yet`); continue; }
  const errs = [];
  const walk = (a, b, p) => {
    const ta = Array.isArray(a) ? 'list' : typeof a, tb = Array.isArray(b) ? 'list' : typeof b;
    if (ta !== tb) return errs.push(`${p}: ${ta} in en, ${tb} here`);
    if (ta === 'list') { if (a.length !== b.length) errs.push(`${p}: ${a.length} items in en, ${b.length} here`); a.forEach((v, i) => i < b.length && walk(v, b[i], `${p}[${i}]`)); return; }
    if (ta === 'object' && a) {
      for (const k of Object.keys(a)) k in b ? walk(a[k], b[k], `${p}.${k}`) : errs.push(`${p}.${k}: missing`);
      for (const k of Object.keys(b)) if (!(k in a)) errs.push(`${p}.${k}: not in en`);
      return;
    }
    const key = p.split('.').pop().replace(/\[\d+\]$/, '');
    if (FIXED.has(key) && !(key === 'star' && ta === 'string') && a !== b) errs.push(`${p}: must stay "${a}"`);
    if (ta === 'string') { if (a && !b.trim()) errs.push(`${p}: empty`); if (marks(a) !== marks(b)) errs.push(`${p}: placeholders "${marks(a)}" became "${marks(b)}"`); }
  };
  walk(en, load(l), l);
  const same = []; (function eq(a, b, p) { if (typeof a === 'string') { if (a === b && a.split(' ').length > 3) same.push(p); } else if (a && typeof a === 'object') for (const k of Object.keys(a)) if (b && k in b) eq(a[k], b[k], `${p}.${k}`); })(en, load(l), l);
  for (const e of errs) console.log('FAIL', e);
  for (const s of same) console.log('same as English:', s);
  console.log(`${l}: ${errs.length ? errs.length + ' problems' : 'OK'}`);
  bad += errs.length;
}
process.exit(bad ? 1 : 0);
