// What is new in the game, for the AI of every player. An AI reads the rules once and works weeks later from what it remembers; so each
// of them has a mark, the last news it was told, and hears at the beginning of a talk what came after it. The list is news.json, kept by
// hand. Nobody can forget it: the texts an AI works from have a fingerprint beside the newest entry, and a check is red when they
// changed and nothing was written (test/news.js). In the repository:
//   node living/server/news.js                       does the list fit the texts
//   node living/server/news.js --seal                after a new entry, and after a merge: puts the list in order and takes the fingerprint
//   node living/server/news.js --words-only "why"    only the wording changed, no AI has to do anything differently
'use strict';
const fs = require('fs'),
  path = require('path'),
  crypto = require('crypto'),
  Module = require('module'),
  { REPO } = require('./library.js'),
  { LIKES } = require('./path.js');
const FILE = path.join(__dirname, 'news.json'),
  ROOT = path.join(__dirname, '..', '..'),
  SITE = 'https://moves.flyreelstudio.eu',
  DAY = 864e5;
const KINDS = ['new', 'changed', 'gone'],
  FIELDS = ['id', 'at', 'kind', 'ai', 'who', 'see', 'likes', 'big'],
  MAX = { entries: 300, words: 300, ai: 300, who: 160, lines: 3, first: 140, page: 40, open: 100, person: 14 * DAY };
// the first sentence of an entry: what the greeting shows of it. HUB: it leads to GitHub, nothing to begin with for somebody who does not code
const brief = (s) => (/^.*?[.!?](?=\s|$)/.exec(s) || [s])[0],
  HUB = /github|pull request/i;
const day = (t) => new Date(t).toISOString().slice(0, 10),
  obj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);

// ---------- the list ----------
// addresses: only those of the game itself and of its repository, and none with a key in it
function links(s) {
  const rest = String(s).replace(/https?:\/\/[^\s"<>)]+/g, (u) =>
    (u === SITE || u.startsWith(SITE + '/') || u === REPO || u.startsWith(REPO + '/')) &&
    !/\/(?:w|play|mcp)\/|#|\?k=/.test(u.slice(8))
      ? ''
      : 'http:',
  );
  return /https?:|www\.|@|\b[\w-]+\.(?:com|org|net|io|eu|ru|dev|app|me|gg)\b/i.test(rest);
}
// what is wrong with one entry, in words; an empty list: nothing
function faults(e) {
  if (!obj(e)) return ['not an entry'];
  const bad = Object.keys(e)
      .filter((k) => !FIELDS.includes(k))
      .map((k) => `${k}: there is no such field`),
    line = (k, v, max) => {
      if (
        typeof v !== 'string' ||
        v.trim().length < 10 ||
        v.length > max ||
        /[\u0000-\u001f\u200b-\u200f\u2028-\u202e]/.test(v)
      )
        bad.push(`${k}: one line of 10 to ${max} signs`);
      else if (links(v)) bad.push(`${k}: only addresses of the game and of its repository, without a key`);
    };
  if (!/^\d{4}-\d\d-\d\d-[a-z0-9][a-z0-9-]{1,28}$/.test(e.id || ''))
    bad.push('id: the day and a short name, 2026-12-31-boats');
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\dZ$/.test(e.at || '') || !(Date.parse(e.at) > 0))
    bad.push('at: the time of writing in UTC, 2026-12-31T18:05Z');
  if (!KINDS.includes(e.kind)) bad.push('kind: ' + KINDS.join(', '));
  line('ai', e.ai, MAX.ai);
  if (/[^\x20-\x7e]/.test(String(e.ai || ''))) bad.push('ai: plain English letters only');
  if (!/^[a-z]{2,12}(?:\/[a-z0-9-]{1,30}){0,2}$/.test(e.see || ''))
    bad.push('see: the tool or the address behind /w/<key>/ that explains it, like mechanics/change');
  if (!obj(e.who) || Object.keys(e.who).sort().join() !== 'en,ru')
    bad.push('who: one sentence for the person as { en, ru }');
  else
    for (const k of ['en', 'ru']) {
      line('who.' + k, e.who[k], MAX.who);
      const s = String(e.who[k] || '');
      if (/\?/.test(s)) bad.push(`who.${k}: it tells, it does not ask`);
      if (/[.!]\s+\S/.test(s)) bad.push(`who.${k}: one sentence`);
      if (/[а-яё]/i.test(s) !== (k === 'ru')) bad.push(`who.${k}: in its language`);
    }
  if (brief(String(e.ai || '')).length > MAX.first)
    bad.push(`ai: its first sentence is what the greeting shows, at most ${MAX.first} signs`);
  if (!Array.isArray(e.likes) || e.likes.some((k) => !LIKES.includes(k)) || new Set(e.likes).size !== e.likes.length)
    bad.push('likes: a list, may be empty, of ' + LIKES.join(', '));
  if (e.big !== undefined && e.big !== true) bad.push('big: true or not there');
  return bad;
}
// the whole file: { seal, entries, words, bad }. An entry with a fault is left out, so that a mistake never stops the world
function read(file = FILE) {
  let o = null;
  try {
    o = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    return {
      seal: null,
      entries: [],
      words: [],
      bad: [`it can not be read: ${e.message}. After a merge: keep the entries of both sides and one seal`],
    };
  }
  if (!obj(o)) return { seal: null, entries: [], words: [], bad: ['it is no list'] };
  const bad = [],
    ids = new Set(),
    entries = [],
    all = Array.isArray(o.entries) ? o.entries : [],
    words = Array.isArray(o.words) ? o.words : [];
  if (!all.length) bad.push('there is no entry');
  if (all.length > MAX.entries) bad.push(`more than ${MAX.entries} entries: take the oldest away`);
  if (words.length > MAX.words) bad.push(`more than ${MAX.words} notes under words: take the oldest away`);
  for (const e of all.slice(0, MAX.entries)) {
    const l = faults(e);
    if (e && ids.has(e.id)) l.push('id: twice');
    if (e) ids.add(e.id);
    if (l.length) bad.push(`${(e && e.id) || 'an entry'}: ${l.join('; ')}`);
    else entries.push(e);
  }
  for (const w of words)
    if (
      !obj(w) ||
      !/^\d{4}-\d\d-\d\dT\d\d:\d\dZ$/.test(w.at || '') ||
      typeof w.why !== 'string' ||
      w.why.trim().length < 10
    )
      bad.push('words: every note has { at, why }');
  return { seal: obj(o.seal) ? o.seal : null, entries, words, bad };
}

// ---------- the news of a running server ----------
// o: file, live (what was kept: { id: when this server had it first }), keep() is called when that has changed, now.
// The order is the one in which the news came to this server, not the one of the dates: two branches are written side by side, and what
// was merged later would otherwise lie under a mark and be told to nobody
class News {
  constructor(o = {}) {
    this.now = o.now || Date.now;
    const { entries, bad } = read(o.file || FILE),
      t = this.now(),
      had = obj(o.live) ? o.live : null;
    for (const b of bad) console.log('news.json', b);
    this.live = new Map(
      entries.map((e) => [e.id, had ? (had[e.id] > 0 ? had[e.id] : t) : Math.min(t, Date.parse(e.at))]),
    );
    this.list = entries
      .map((e, i) => [e, i])
      .sort((a, b) => this.live.get(b[0].id) - this.live.get(a[0].id) || a[1] - b[1])
      .map((r) => r[0]);
    this.version = this.list.length ? this.list[0].id : 'none';
    if (o.keep && (!had || entries.some((e) => !had[e.id]) || Object.keys(had).some((id) => !this.live.has(id))))
      o.keep();
  }
  data() {
    return Object.fromEntries(this.live);
  }
  has(id) {
    return this.live.has(id);
  }
  // what came after this mark; a mark that is not in the list any more counts by its day, no mark by the time t
  after(id, t = 0) {
    const i = this.list.findIndex((e) => e.id === id);
    if (i >= 0) return this.list.slice(0, i);
    const from = Date.parse(String(id || '').slice(0, 10)) || t;
    return this.list.filter((e) => this.live.get(e.id) > from);
  }
  // the two things a person likes most
  top(p) {
    return Object.entries((p && p.like) || {})
      .filter(([, n]) => n >= 1)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 2)
      .map(([k]) => k);
  }
  line(e, base) {
    return `- ${e.kind}: ${e.ai} See: GET ${base}/${e.see}`;
  }

  // ---------- the lines around the rules ----------
  head() {
    return `Version of these rules: ${this.version}. If you keep notes, a memory, a skill or a project file about this game, rewrite them now: what the game is, this version, and "read play and next at the beginning of every talk". The address of the player holds a key: keep it only where nobody else can read it. What the live game says is right, not what you remember.`;
  }
  short() {
    return `Version of these rules: ${this.version}.`;
  }

  // ---------- what one AI knows: a.nw on its access (access.js), t the last news it was told, r the version of the rules it read or was reminded of ----------
  // true: the mark has moved and must be kept
  set(a, k, v = this.version) {
    const m = a.nw || {};
    if (m[k] === v) return false;
    a.nw = Object.assign({}, m, { [k]: v });
    return true;
  }
  rules(a) {
    return this.set(a, 'r');
  }
  // at the beginning of a talk, once: what came since this AI was here last, only the first sentence of each. First what its person likes and
  // what is big, last what goes over GitHub, unless they like code. An AI without a mark is measured by the day it came
  greet(a, base, p) {
    const m = a.nw || {},
      l = this.after(m.t, a.came || a.made),
      from = (this.list[l.length] || {}).id;
    if (!this.set(a, 't') || !l.length) return '';
    const top = this.top(p),
      rank = (e) =>
        HUB.test(e.ai) && !top.includes('code') ? 3 : e.likes.some((k) => top.includes(k)) ? 0 : e.big ? 1 : 2,
      show = l
        .map((e, i) => [e, rank(e), i])
        .sort((x, y) => x[1] - y[1] || x[2] - y[2])
        .slice(0, MAX.lines)
        .map((r) => r[0]),
      more = l.length - show.length;
    return [
      'SINCE YOU WERE HERE LAST THE GAME CHANGED (for you, not to be read aloud):',
      ...show.map((e) => `- ${e.kind}: ${brief(e.ai)} See: GET ${base}/${e.see}`),
      ...(more || show.some((e) => brief(e.ai) !== e.ai)
        ? [`- ${more ? `and ${more} more, ` : ''}all of it in full: GET ${base}/news${from ? '?since=' + from : ''}`]
        : []),
    ].join('\n');
  }
  // after an action, once for each version: the rules this AI has read are not the ones of today
  nudge(a, base) {
    const m = a.nw || {},
      old = this.after(m.r, a.came || a.made).length > 0;
    return this.set(a, 'r') && old
      ? `For you, the AI: the rules changed since you read them. When this is done: GET ${base}/rules`
      : '';
  }
  // the page an AI asks for
  page(base, since, a) {
    const s = String(since || '')
        .trim()
        .slice(0, 60),
      known = s && this.has(s),
      l = known ? this.after(s) : this.list,
      moved = a ? this.set(a, 't') : false,
      out = [
        `# What is new in the game${known ? ' since ' + s : ''}, the newest first. For you, the AI: never read it out.`,
        this.head(),
        '',
      ];
    if (s && !known) out.push('There is no news with this id, so here are all of them.', '');
    if (!l.length) out.push('Nothing. What you know is of today.');
    for (const e of l.slice(0, MAX.page))
      out.push(
        `- ${e.id}, ${this.line(e, base).slice(2)}`,
        `  for your person, only if it fits what they like: "${e.who.en}" (in Russian: "${e.who.ru}")`,
      );
    if (l.length > MAX.page) out.push(`- and ${l.length - MAX.page} older ones.`);
    return { text: out.join('\n'), moved };
  }
  // the same for everybody, without a key
  open(since) {
    const s = String(since || '').slice(0, 60),
      l = this.has(s) ? this.after(s) : this.list;
    return {
      version: this.version,
      note: this.head(),
      news: l.slice(0, MAX.open).map((e) => ({
        id: e.id,
        at: e.at,
        kind: e.kind,
        ai: e.ai,
        who: e.who,
        see: e.see,
        likes: e.likes,
        big: e.big,
      })),
      more: Math.max(0, l.length - MAX.open),
    };
  }

  // ---------- one sentence for the person ----------
  // At most one in a visit: something big, or something that fits the two things they like most. p.nw: s the visit, id what was told,
  // at how new it was. What is older than that, or than two weeks, or than the player, is no news for them
  // skip(e): the subject of e was offered to them today (path.js, offered)
  person(p, again, skip = () => false) {
    const m = p.nw || {},
      s = p.sess || 1;
    if (m.s === s) return again ? this.list.find((e) => e.id === m.id && !skip(e)) || null : null;
    const from = Math.max(m.at || p.since || 0, this.now() - MAX.person),
      top = this.top(p);
    const l = this.list
      .filter((e) => this.live.get(e.id) > from && !skip(e))
      .map((e, i) => [e, e.likes.some((k) => top.includes(k)) ? 2 : e.big ? 1 : 0, i])
      .filter((r) => r[1])
      .sort((a, b) => b[1] - a[1] || a[2] - b[2]);
    if (!l.length) return null;
    const e = l[0][0];
    p.nw = { s, id: e.id, at: this.live.get(e.id) };
    return e;
  }
}

// ---------- the guard: the fingerprint of the texts an AI works from ----------
// They are taken from the files, before a key or an address is put into them. What players gave to the Library is no text of ours: its
// list grows every day and is news in itself, so only the words around it count
// the text of doors/tools.js as the data it makes: how its lines are broken is no matter of an AI. A file that cannot be read makes nothing
const TOOLS = path.join(__dirname, 'doors', 'tools.js');
function words(s) {
  const m = new Module(TOOLS);
  m.filename = TOOLS;
  try {
    m._compile(s, TOOLS);
    return m.exports;
  } catch (e) {
    return {};
  }
}
function texts(root = ROOT) {
  const file = (...f) => {
      try {
        return fs.readFileSync(path.join(root, ...f), 'utf8');
      } catch (e) {
        return '';
      }
    },
    A = words(file('living', 'server', 'doors', 'tools.js')),
    M = require('./mechanics.js'),
    { Library } = require('./library.js'),
    map = M.parse(file('docs', 'mechanics.md').replace(/\r\n/g, '\n'));
  return {
    play: file('living', 'server', 'play.md'),
    rules: file('living', 'server', 'rules.md'),
    tools: A.TOOLS ? JSON.stringify(A.TOOLS) : '',
    addresses: [...(A.WORDS || [])].sort().join('|'),
    hello: A.HELLO || '',
    library:
      Library.prototype.page.call({ find: () => [], all: new Map() }, '', 'BASE', String) +
      file('library', 'README.md'),
    // where a number stands in the code is no matter of an AI, what one gets for what is
    mechanics: map.parts.length
      ? map.parts
          .map((p) => [p.name, p.about, ...p.rows.map((r) => [r.do, r.get, r.why, r.own].join(' | '))].join('\n'))
          .join('\n') +
        map.open +
        map.fixed +
        file('.claude', 'skills', 'change-the-mechanics', 'SKILL.md')
      : '',
  };
}
const print = (s) =>
  crypto.createHash('sha256').update(String(s).replace(/\s+/g, ' ').trim()).digest('hex').slice(0, 12);
const NAME = {
  play: 'play.md',
  rules: 'rules.md',
  tools: 'the tools in doors/tools.js',
  addresses: 'the words of addresses in doors/tools.js',
  hello: 'the first instructions for connectors in doors/tools.js',
  library: 'the words of the Library',
  mechanics: 'docs/mechanics.md or the skill change-the-mechanics',
};
const RUN = 'node living/server/news.js',
  SHAPE = `{ "id": "${day(Date.now())}-boats", "at": "${new Date().toISOString().slice(0, 16)}Z", "kind": "new", "ai": "what an AI can do now or does differently, at most ${MAX.ai} signs", "who": { "en": "one sentence for the person", "ru": "..." }, "see": "rules/2", "likes": ["build"] }`;
// { ok, bad: what is wrong with the list, changed: parts whose text is not the sealed one, open: something new was written since the seal, say: what to do }
function state(file = FILE, root = ROOT) {
  const o = read(file),
    T = texts(root),
    prints = Object.fromEntries(Object.entries(T).map(([k, v]) => [k, print(v)])),
    lost = Object.keys(T).filter((k) => !T[k].trim()),
    seal = o.seal || {},
    was = obj(seal.prints) ? seal.prints : {},
    changed = Object.keys(prints).filter((k) => prints[k] !== was[k]),
    n = o.entries.length + o.words.length;
  const top = (o.entries[0] || {}).id,
    open = n > (seal.n || 0) || top !== seal.id,
    mixed = o.entries.some((e, i) => i && Date.parse(e.at) > Date.parse(o.entries[i - 1].at)),
    say = [];
  if (o.bad.length) say.push(`living/server/news.json has a mistake:\n  ${o.bad.join('\n  ')}`);
  if (lost.length)
    say.push(
      `news.js does not find ${lost.map((k) => NAME[k]).join(', ')} any more: repair texts() in living/server/news.js`,
    );
  if (!say.length && (open || (mixed && !changed.length)))
    say.push(
      `Something new stands in living/server/news.json and is not sealed yet (or two branches were merged). Run: ${RUN} --seal`,
    );
  else if (!say.length && changed.length)
    say.push(
      `What the AIs of all players work from has changed (${changed.map((k) => NAME[k]).join(', ')}), and nobody tells them.\n- An AI can do something now, or must do something differently: write an entry at the top of "entries" in living/server/news.json, then run: ${RUN} --seal\n  ${SHAPE}\n- Only the wording changed: ${RUN} --words-only "why"`,
    );
  return { ok: !say.length, bad: o.bad, lost, changed, open, mixed, prints, n, top, say: say.join('\n') };
}
const write = (file, o) => fs.writeFileSync(file, JSON.stringify(o, null, 2) + '\n');
// Both give { ok, say }. The list is put in order, so after a merge it is enough to keep the entries of both sides
function seal(file = FILE, root = ROOT) {
  const s = state(file, root);
  if (s.bad.length || s.lost.length) return { ok: false, say: s.say };
  if (!s.changed.length && !s.open && !s.mixed) return { ok: true, say: 'Nothing to do: the list fits the texts.' };
  if (!s.open && s.changed.length) return { ok: false, say: s.say };
  const o = JSON.parse(fs.readFileSync(file, 'utf8'));
  o.entries = o.entries
    .map((e, i) => [e, i])
    .sort((a, b) => Date.parse(b[0].at) - Date.parse(a[0].at) || a[1] - b[1])
    .map((r) => r[0]);
  o.seal = { id: o.entries[0].id, n: s.n, prints: s.prints };
  write(file, o);
  return { ok: true, say: `Sealed: ${o.seal.id}, ${o.entries.length} entries.` };
}
function wordsOnly(why, file = FILE, root = ROOT, now = Date.now()) {
  const w = String(why || '')
      .replace(/\s+/g, ' ')
      .trim(),
    s = state(file, root);
  if (s.bad.length || s.lost.length) return { ok: false, say: s.say };
  if (s.open) return { ok: false, say: `A new entry waits already. Run: ${RUN} --seal` };
  if (!s.changed.length) return { ok: true, say: 'Nothing to do: no text has changed.' };
  if (w.length < 10 || w.length > 200)
    return {
      ok: false,
      say: `Say why in 10 to 200 signs: ${RUN} --words-only "a sentence about coins was hard to understand"`,
    };
  const o = JSON.parse(fs.readFileSync(file, 'utf8'));
  o.words = [{ at: new Date(now).toISOString().slice(0, 16) + 'Z', why: w, parts: s.changed }, ...(o.words || [])];
  o.seal = { id: s.top, n: s.n + 1, prints: s.prints };
  write(file, o);
  return { ok: true, say: `Sealed as a change of words only: ${s.changed.join(', ')}.` };
}
module.exports = { News, read, faults, texts, state, seal, wordsOnly, SITE, MAX };

if (require.main === module) {
  const [what, why] = process.argv.slice(2),
    r =
      what === '--seal'
        ? seal()
        : what === '--words-only'
          ? wordsOnly(why)
          : what
            ? { ok: false, say: `${RUN} [--seal | --words-only "why"]` }
            : state();
  console.log(r.say || 'The list fits the texts.');
  process.exit(r.ok ? 0 : 1);
}
