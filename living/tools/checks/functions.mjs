// What the game can do, read from its own sources, and which check speaks of each of these things.
//   node living/tools/check.mjs functions [--check] [--holes] [--page FILE [ru]]
// A new word for an AI, a button, a vehicle, a setting or an address stands in this table by itself, and as long as no check speaks of it the check
// "list" is red. functions.json holds what cannot be read: the names for people, proofs whose code does not say the word, and the holes that are known.
// The list of holes may only grow shorter.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { HERE, ROOT, checks, inSuite, named } from './list.mjs';
import * as log from './log.mjs';

const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8'),
  need = createRequire(import.meta.url),
  BOOK = JSON.parse(fs.readFileSync(path.join(HERE, 'functions.json'), 'utf8'));
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
  // a word as code says it: in quotes, or as a part of an address
  said = (w) => new RegExp(`['"\`/]${esc(w)}(['"\`?/]|\\$\\{)`),
  key = (w) => new RegExp(`[{,]\\s*['"]?${esc(w)}['"]?:`);

// the name of a function for people. Settings and vehicles have one on the page already
const TONGUES = ['en', 'ru'],
  LANG = TONGUES.map((l) => JSON.parse(read(`living/client/lang/${l}.json`))),
  HANDS = {
    keys: ['with the keys', 'с клавиш'],
    touch: ['with a finger on a phone', 'пальцем на телефоне'],
    radio: ['with a radio', 'с пульта'],
    ring: ['a race in a ring', 'гонка по кольцу'],
    line: ['a race from start to finish', 'гонка от старта до финиша'],
  };
const title = (f, i) => {
  if (BOOK.names[f.id]) return BOOK.names[f.id][i];
  if (f.group === 'setting') {
    const k = 'fs_' + f.name.replace(/\W/g, '_');
    return LANG[i][k] || (LANG[i][k + 'H'] || f.name).split(/[.:!?] /)[0]; // the simulator names some of its settings itself: then the hint of ours
  }
  const [a, b] = f.name.split('-');
  return HANDS[b] ? `${LANG[i]['fl_' + a] || LANG[i].flDrone || a}: ${HANDS[b][i]}` : '/' + f.name;
};

// { id, needle, where }: where narrows down whose word counts; a button is proved by a browser only
const BROWSER = /^(living\/tools\/browser|site\/tools)\//;
export function functions() {
  const out = [],
    add = (group, name, needle, where) => out.push({ id: `${group}:${name}`, group, name, needle, where });
  const { TOOLS } = need('../../server/doors/tools.js');
  for (const t of TOOLS) add('ai', t.name, said(t.name));
  for (const m of TOOLS.find((t) => t.name === 'do')
    .description.split('] (')[0]
    .matchAll(/\{"(\w+)":/g))
    if (!out.some((f) => f.id === 'do:' + m[1]) && !/^(to|text|kind|not|coins)$/.test(m[1])) add('do', m[1], key(m[1]));
  for (const a of Object.keys(need('../../server/doors/pages.js').PAGES)) {
    const w = a.replace(/^\/api\/world\/|\/$/g, '');
    if (!out.some((f) => f.id === 'address:' + w))
      add('address', w, new RegExp(`api/world/${esc(w)}\\b|['"\`/]${esc(w)}(\\?|['"\`])`));
  }
  const page = read('living/client/index.html');
  for (const m of page.matchAll(/<button\b[^>]*\bid="([\w-]+)"/g))
    add('button', m[1], new RegExp(`['"#]${esc(m[1])}['"\\s]`), BROWSER);
  const makers = /const MAKERS = \{([^}]*)\}/.exec(read('living/client/garage.js'))[1],
    vehicles = [...makers.matchAll(/(\w+):/g)].map((m) => m[1]);
  for (const v of vehicles) for (const hand of ['keys', 'touch', 'radio']) add('drive', `${v}-${hand}`, null);
  for (const v of vehicles) for (const way of ['ring', 'line']) add('event', `${v}-${way}`, null);
  const list = read('living/client/pilot-list.js');
  for (const m of list.slice(list.indexOf('const GROUPS'), list.indexOf('].map(')).matchAll(/'([\w. ]+\.[\w. ]+)'/g))
    for (const s of m[1].split(' ')) add('setting', s, new RegExp(esc(s) + '\\b'));
  for (const l of fs.readdirSync(path.join(ROOT, 'site/content')).filter((f) => /^[a-z]{2}\.json$/.test(f)))
    for (const p of ['', 'fpv/', 'support/', 'privacy/']) add('site', `${l.slice(0, 2)}/${p}`, null);
  return out;
}

// the code of every check: [name of the check, file, text]
function code() {
  const out = [];
  for (const c of [...checks(), ...inSuite()])
    for (const f of c.files || []) {
      const full = path.join(ROOT, f);
      if (
        !fs.existsSync(full) ||
        fs.statSync(full).isDirectory() ||
        !/\.(js|mjs|py|sh)$/.test(f) ||
        /tools\/checks\/|\.test\.mjs$/.test(f)
      )
        continue;
      out.push([c.name, f, fs.readFileSync(full, 'utf8')]);
    }
  return out;
}
export function table() {
  const all = code(),
    rows = log.rows();
  return functions().map((f) => {
    const by = new Set((BOOK.proof[f.id] || BOOK.proof[f.group + ':*'] || []).flat());
    if (f.needle)
      for (const [name, file, text] of all) if ((!f.where || f.where.test(file)) && f.needle.test(text)) by.add(name);
    const greens = [...by]
      .map((n) =>
        log
          .runs(rows, n.startsWith('suite/') ? 'suite' : n)
          .filter((r) => r.ok && r.clean)
          .at(-1),
      )
      .filter(Boolean);
    greens.sort((a, b) => (a.at < b.at ? 1 : -1));
    return {
      ...f,
      title: title(f, 0),
      titles: TONGUES.map((_, i) => title(f, i)),
      by: [...by],
      green: greens[0],
      hole: BOOK.holes[f.id],
    };
  });
}
// what is wrong with the table, in words
export function wrong(t = table()) {
  const bad = [],
    ids = new Set(t.map((f) => f.id));
  for (const f of t) {
    if (!f.by.length && !f.hole)
      bad.push(
        `${f.id} (${f.title}) has no check: make one, or name it in "holes" of living/tools/checks/functions.json with the reason`,
      );
    if (f.by.length && f.hole)
      bad.push(`${f.id} has a check now (${f.by.slice(0, 3).join(', ')}): take it out of "holes"`);
  }
  for (const f of t)
    if (f.titles.some((n) => !n || n === '/' + f.name) && f.group !== 'site')
      bad.push(`${f.id} has no name for people: give it one in "names" of living/tools/checks/functions.json`);
  for (const part of ['names', 'proof', 'holes'])
    for (const id of Object.keys(BOOK[part]))
      if (!ids.has(id) && !id.endsWith(':*')) bad.push(`the game has no ${id} any more: take it out of "${part}"`);
  for (const [id, l] of Object.entries(BOOK.proof))
    for (const n of l) if (!named(n)) bad.push(`${id}: there is no check "${n}"`);
  return bad;
}

const html = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const SAY = {
  en: {
    h: 'What the game can do, and which check speaks of it',
    of: (a, b) => `<b>${a} of ${b}</b> functions have a check.`,
    red: (n) => `Red (${n}): nobody checks it yet.`,
    old: (n) => `Yellow (${n}): has a check, but it was not green on a clean commit yet.`,
    none: 'no check yet',
    more: (n) => ` and ${n} more`,
  },
  ru: {
    h: 'Что умеет игра и чем это проверено',
    of: (a, b) => `<b>${a} из ${b}</b> умений игры имеют проверку.`,
    red: (n) => `Красные (${n}): пока никто не проверяет.`,
    old: (n) => `Жёлтые (${n}): проверка есть, но на чистом коммите ещё не прошла зелёной.`,
    none: 'проверки пока нет',
    more: (n) => ` и ещё ${n}`,
  },
};
function page(t, lang) {
  const W = SAY[lang],
    i = TONGUES.indexOf(lang),
    color = (f) => (!f.by.length ? 'red' : f.green ? '' : 'old'),
    count = (c) => t.filter((f) => color(f) === c).length,
    row = (f) =>
      `<tr class="${color(f)}"><td>${html(f.titles[i])}<small>${html(f.id)}</small></td><td>${f.by.length ? f.by.slice(0, 4).map(html).join(', ') + (f.by.length > 4 ? W.more(f.by.length - 4) : '') : W.none}</td><td>${f.green ? `${f.green.at.slice(0, 10)}<small>${f.green.commit}</small>` : ''}</td></tr>`;
  return `<!DOCTYPE html><html lang="${lang}"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${W.h}</title>
<style>body{font:16px/1.5 system-ui;margin:0 auto;max-width:1000px;padding:24px;color:#1c2430;background:#fafbfc}h1{font-size:26px}h2{font-size:19px;margin:32px 0 8px}table{border-collapse:collapse;width:100%}td{padding:7px 10px;border-bottom:1px solid #e3e7ec;vertical-align:top;overflow-wrap:anywhere}td:first-child{width:42%}td:last-child{white-space:nowrap;color:#5b6675}small{display:block;color:#7c8796;font-size:12px}.red td{background:#fde8e6}.old td{background:#fff6de}p b{font-size:22px}</style>
<h1>${W.h}</h1><p>${W.of(count('') + count('old'), t.length)} ${count('red') ? W.red(count('red')) : ''} ${count('old') ? W.old(count('old')) : ''}</p>
${Object.entries(BOOK.groups)
  .map(
    ([g, name]) =>
      `<h2>${html(name[i])}</h2><table>${t
        .filter((f) => f.group === g)
        .sort((a, b) => ['red', 'old', ''].indexOf(color(a)) - ['red', 'old', ''].indexOf(color(b)))
        .map(row)
        .join('')}</table>`,
  )
  .join('\n')}</html>
`;
}

export function show(flags, args) {
  const t = table(),
    bad = wrong(t);
  if (flags.includes('--page')) {
    if (!args[0]) throw new Error('functions --page FILE [ru]');
    fs.writeFileSync(args[0], page(t, SAY[args[1]] ? args[1] : 'en'));
    console.log(args[0]);
  } else if (!flags.includes('--check'))
    for (const f of t)
      if (!flags.includes('--holes') || !f.by.length)
        console.log(
          `${f.by.length ? '     ' : 'HOLE '} ${f.id.padEnd(28)} ${f.by.length ? f.by.slice(0, 5).join(', ') : f.hole || 'nobody has written down why'}${f.green ? `   green ${f.green.at.slice(0, 10)} ${f.green.commit}` : ''}`,
        );
  for (const b of bad) console.log('FAIL ' + b);
  console.log(
    `${t.filter((f) => f.by.length).length} of ${t.length} functions have a check, ${t.filter((f) => !f.by.length).length} do not`,
  );
  return bad.length ? 1 : 0;
}
