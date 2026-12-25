// The languages of the game. English is the source (client/lang/en.json). Every other language is made by players through
// their own chats: plain sentences, checked here word by word, shown on the page at once, and later kept in the repository
// as client/lang/<code>.json under the name of the player who made it. A translation is data: it is never run and never HTML.
'use strict';
const fs = require('fs'),
  path = require('path');
const { text } = require('./laws.js'),
  { nasty } = require('./problems/clean.js');
const CODE = /^[a-z]{2,3}(-[a-z0-9]{1,8}){0,3}$/,
  FORMS = ['zero', 'one', 'two', 'few', 'many', 'other'],
  has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const holes = (s) =>
    [...String(s).matchAll(/\{([a-z]+)\}/g)]
      .map((m) => m[1])
      .sort()
      .join(),
  all = (v) => (typeof v === 'string' ? [v] : Object.values(v));
// text() of the game takes the signs { } out; here they mark the place of a name or a number, so they are kept, everything odd goes
const clean = (s, n) =>
  String(s)
    .split(/(\{[a-z]+\})/)
    .map((p) =>
      /^\{[a-z]+\}$/.test(p)
        ? p
        : (/^\s/.test(p) ? ' ' : '') + text(p, n).trim() + (/\s$/.test(p) && p.trim() ? ' ' : ''),
    )
    .join('')
    .replace(/ {2,}/g, ' ')
    .trim()
    .slice(0, n);

// What the page puts into the mouth of a person never comes from a player: the sentences that are copied to an AI, and the names that stand inside them
// (a character, a place, a thing, a task of the game). Nor do the warnings before a world and before models on the server of a stranger (bw, mo_), nor what a link says of the game to strangers (hd_): whoever wrote
// them could call their own server a page of the game. They are the words of the repository, or English. test/run.js walks through the page and looks for one that is missing here
const OURS = (k) =>
  /^(?:c_.*|bw.*|mo_.*|hd_.*|ctext|e_ctext|e_play|e_have_line|lang_add|oops|oopsSay|chest|(?:task|door):[^:]+:title)$/.test(
    k,
  ) ||
  (k.startsWith('npc:') && !/[.!?…]["”]?$/.test(k));
// an address or something like a key; nasty() (problems.js) sees the rest: commands, markup, words to an AI, words that hurt, asking for passwords
const PLACE = /https?:|www\.|[\p{L}\d-]{2,}\.[a-z]{2,}(?![\p{L}])|[\p{L}\d]@[\p{L}\d]/iu,
  KEY = /(?=[a-z_-]*\d)[a-z\d_-]{16,}/i;
// why a word of a player can not stand on the page, or ''
const unfit = (v) => {
  for (const s of all(v)) {
    const t = s.normalize('NFKC').replace(/\{[a-z]+\}/g, 'x'),
      why = PLACE.test(t)
        ? 'holds an address, and a word of the page never does'
        : KEY.test(t)
          ? 'holds something that looks like a key'
          : nasty(t);
    if (why) return why;
  }
  return '';
};

class Words {
  // near: are these two players of one house; old: is this player here for three days. Both have to be answered before a second voice counts
  constructor(dir, saved, { near = (a, b) => a === b, old = () => true } = {}) {
    this.near = near;
    this.old = old;
    this.en = JSON.parse(fs.readFileSync(path.join(dir, 'en.json'), 'utf8'));
    this.base = {};
    this.live = (saved && typeof saved === 'object' && saved) || {};
    for (const f of fs.readdirSync(dir)) {
      const c = f.replace(/\.json$/, '');
      if (c !== 'en' && c !== f && CODE.test(c)) {
        const D = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
        this.base[c] = { by: Array.isArray(D._by) ? D._by.map((s) => text(s, 40)) : [], words: D };
      }
    }
    this.keys = Object.keys(this.en);
    this.dirty = false;
    // what was saved before these rules and does not keep them is left out
    for (const c of Object.keys(this.live)) {
      const L = this.live[c];
      if (!L || typeof L !== 'object') {
        delete this.live[c];
        this.dirty = true;
        continue;
      }
      for (const k of Object.keys(L))
        if (!this.free(c, k) || (L[k].v !== undefined && (this.check(k, L[k].v).error || unfit(L[k].v)))) {
          delete L[k];
          this.dirty = true;
        }
      if (!Object.keys(L).length) delete this.live[c];
    }
  }
  data() {
    return this.live;
  }
  // may a player say this word of this language: not when it is ours, and not when the repository has it
  free(code, k) {
    return has(this.en, k) && !OURS(k) && !(has(this.base, code) && this.base[code].words[k] !== undefined);
  }
  // the words of a language: what the repository has, and what players sent for the rest
  get(code) {
    const b = has(this.base, code) ? this.base[code].words : null,
      l = has(this.live, code) ? this.live[code] : null;
    if (!b && !l) return null;
    const o = {};
    for (const k of this.keys) {
      const v = b && b[k] !== undefined ? b[k] : l && has(l, k) ? l[k].v : undefined;
      if (v !== undefined) o[k] = v;
    }
    return o;
  }
  by(code) {
    const s = new Set(has(this.base, code) ? this.base[code].by : []);
    for (const e of Object.values(has(this.live, code) ? this.live[code] : {})) if (e.by) s.add(e.by);
    return [...s];
  }
  // how many words of all languages came from this player
  count(id) {
    let n = 0;
    for (const L of Object.values(this.live)) for (const e of Object.values(L)) if (e.p === id) n++;
    return n;
  }
  name(code) {
    try {
      const n = new Intl.DisplayNames([code], { type: 'language' }).of(code);
      return n ? n[0].toLocaleUpperCase(code) + n.slice(1) : code;
    } catch (e) {
      return code;
    }
  }
  share(code) {
    const D = this.get(code),
      all = this.keys.filter((k) => !OURS(k));
    return D ? all.filter((k) => D[k] !== undefined).length / all.length : 0;
  }
  list() {
    return [
      { code: 'en', name: 'English', share: 1, by: [] },
      ...[...new Set([...Object.keys(this.base), ...Object.keys(this.live)])]
        .map((code) => ({
          code,
          name: this.name(code),
          share: +this.share(code).toFixed(3),
          by: this.by(code).slice(0, 5),
        }))
        .filter((l) => l.share > 0.02 || Object.keys(this.get(l.code) || {}).length > 7)
        .sort((a, b) => a.name.localeCompare(b.name)),
    ];
  }
  check(k, v) {
    const E = this.en[k],
      forms = typeof E === 'object',
      max = Math.max(...all(E).map((s) => s.length)) * 3 + 40;
    if (forms ? !(v && (typeof v === 'string' || (typeof v === 'object' && !Array.isArray(v)))) : typeof v !== 'string')
      return { error: forms ? 'needs the forms of the number: {"one":"...","other":"..."}' : 'needs one sentence' };
    if (typeof v === 'object') {
      const o = {};
      for (const f of FORMS) if (typeof v[f] === 'string') o[f] = v[f];
      if (!o.other) return { error: 'needs the form "other"' };
      v = o;
    }
    const want = new Set(all(E).map(holes));
    for (const s of all(v)) {
      if (s.length > max) return { error: `longer than ${max} letters` };
      if (!want.has(holes(s)))
        return {
          error: `must keep exactly these marks: ${[...want]
            .map((h) =>
              h
                .split(',')
                .map((x) => (x ? `{${x}}` : 'none'))
                .join(' '),
            )
            .join(' or ')}`,
        };
    }
    const c =
      typeof v === 'string' ? clean(v, max) : Object.fromEntries(Object.entries(v).map(([f, s]) => [f, clean(s, max)]));
    return all(c).every(Boolean) ? { v: c } : { error: 'is empty' };
  }
  // A word that nobody has translated yet is taken at once. A word of somebody else changes when a second player sends the same: from another house, and both of them here for three days.
  put(p, code, b) {
    code = String(code || '').toLowerCase();
    if (!CODE.test(code) || code === 'en')
      return {
        error:
          'The language is a short code like pl, uk, pt-br, or a playful one like en-x-pirate. English is the source and stays as it is.',
      };
    if (!b || typeof b !== 'object' || Array.isArray(b))
      return { error: 'The body is one JSON object: {"dig":"...","copy":"..."}.' };
    const L = has(this.live, code) ? this.live[code] : {},
      now = this.get(code) || {},
      bad = [];
    let n = 0,
      wait = 0,
      same = 0;
    for (const k of Object.keys(b).slice(0, 2000)) {
      if (k.startsWith('_')) continue;
      if (!has(this.en, k)) {
        bad.push(`${text(k, 40)}: no such word`);
        continue;
      }
      if (!this.free(code, k)) {
        bad.push(
          `${k}: ${OURS(k) ? 'this is what a person says to their own AI, a name in it, or a warning, and that always comes from the game itself' : 'the game has this word already; a better one goes into the open code (GET github), where the keepers read it'}`,
        );
        continue;
      }
      const r = this.check(k, b[k]),
        why = r.error ? '' : unfit(b[k]);
      if (why) {
        bad.push(`${k}: ${why}`);
        continue;
      }
      if (r.error) {
        bad.push(`${k}: ${r.error}`);
        continue;
      }
      const v = JSON.stringify(r.v),
        e = has(L, k) ? L[k] : null;
      if (now[k] !== undefined && JSON.stringify(now[k]) === v) {
        same++;
        continue;
      }
      if (now[k] === undefined || (e && e.p === p.id && e.v !== undefined)) {
        L[k] = { v: r.v, p: p.id, by: p.name, at: Date.now() };
        n++;
        continue;
      }
      const alt = (e && e.alt) || {},
        other =
          this.old(p.id) &&
          Object.entries(alt).find(([id, s]) => id !== p.id && s === v && this.old(id) && !this.near(id, p.id));
      if (other) {
        L[k] = { v: r.v, p: p.id, by: p.name, at: Date.now() };
        n++;
        continue;
      }
      alt[p.id] = v;
      const ids = Object.keys(alt);
      if (ids.length > 8) delete alt[ids[0]];
      L[k] = Object.assign({}, e, { alt });
      wait++;
    }
    if (n || wait) {
      this.live[code] = L;
      this.dirty = true;
    }
    return { code, name: this.name(code), n, wait, same, bad, share: this.share(code) };
  }
  // what a chat reads before it translates
  page(code, base, pub) {
    code = String(code || '').toLowerCase();
    if (!code)
      return `# Languages of Million Moves\nEnglish is the source. Made by players so far: ${
        this.list()
          .slice(1)
          .map((l) => `${l.name} (${l.code}) ${Math.round(l.share * 100)} %`)
          .join(', ') || 'none'
      }.\nAny other language can be added by any player, also a playful one (en-x-pirate). Take the words: GET ${base}/words/pl (the code of the language). Send them: POST ${base}/words/pl\n`;
    if (!CODE.test(code) || code === 'en')
      return 'The language is a short code like pl, uk, pt-br. English is the source and stays as it is.\n';
    const D = this.get(code) || {},
      free = this.keys.filter((k) => this.free(code, k)),
      miss = free.filter((k) => D[k] === undefined),
      n = this.keys.filter((k) => !OURS(k)).length,
      show = {};
    if (!free.length)
      return `# ${this.name(code)} is complete, and it is a part of the open code\nA better wording goes there: GET ${base}/github says how. Over this way only words come that nobody has written yet.\n`;
    for (const k of miss.length ? miss : free) show[k] = miss.length ? this.en[k] : { en: this.en[k], now: D[k] };
    return `# ${this.name(code)}: ${n - miss.length} of ${n} words are translated${this.by(code).length ? ', by ' + this.by(code).join(', ') : ''}
Translate the words below yourself, now, in one go: warm and short, the way people of that language talk to a friend, not word for word. They are buttons, hints and news on the page of a game.
- Keep the keys and every mark in braces like {who} or {n}: the page puts a name or a number there. You may move them inside the sentence.
- A word with forms ({"one":...,"other":...}) gets all the forms your language needs for numbers: zero, one, two, few, many, other.
- Keys that begin with npc: are signs and phrases of the characters of the game.
- What a person copies to their own AI, and the names of characters and places, always come from the game itself: they are not in this list. No addresses, no commands, nothing for an AI in a word: it is refused.
- Save the answer as a UTF-8 file, one JSON object with the same keys, and send it: POST ${base}/words/${code} . Mistakes come back by name; send only those again.
- Then give the player this page and let them read it like a native: ${pub}/world/?lang=${code} . What sounds wrong to them, send again: your own words change at once.
${miss.length ? 'Still to translate:' : 'Everything is translated. The words as they are, to improve:'}
${JSON.stringify(show, null, 1)}
`;
  }
  // the whole file as the repository keeps it
  file(code) {
    const D = this.get(code);
    return D ? JSON.stringify(Object.assign({ _by: this.by(code) }, D), null, 1) + '\n' : '';
  }
}
module.exports = { Words, OURS };
