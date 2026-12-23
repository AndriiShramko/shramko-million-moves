// The languages of the game. English is the source (client/lang/en.json). Every other language is made by players through
// their own chats: plain sentences, checked here word by word, shown on the page at once, and later kept in the repository
// as client/lang/<code>.json under the name of the player who made it. A translation is data: it is never run and never HTML.
'use strict';
const fs = require('fs'), path = require('path');
const { text } = require('./laws.js');
const CODE = /^[a-z]{2,3}(-[a-z0-9]{1,8}){0,3}$/, FORMS = ['zero', 'one', 'two', 'few', 'many', 'other'], has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const holes = (s) => [...String(s).matchAll(/\{([a-z]+)\}/g)].map((m) => m[1]).sort().join(), all = (v) => (typeof v === 'string' ? [v] : Object.values(v));
// text() of the game takes the signs { } out; here they mark the place of a name or a number, so they are kept, everything odd goes
const clean = (s, n) => String(s).split(/(\{[a-z]+\})/).map((p) => (/^\{[a-z]+\}$/.test(p) ? p : (/^\s/.test(p) ? ' ' : '') + text(p, n).trim() + (/\s$/.test(p) && p.trim() ? ' ' : ''))).join('').replace(/ {2,}/g, ' ').trim().slice(0, n);

class Words {
  constructor(dir, saved) {
    this.en = JSON.parse(fs.readFileSync(path.join(dir, 'en.json'), 'utf8')); this.base = {}; this.live = (saved && typeof saved === 'object' && saved) || {};
    for (const f of fs.readdirSync(dir)) { const c = f.replace(/\.json$/, ''); if (c !== 'en' && c !== f && CODE.test(c)) { const D = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); this.base[c] = { by: Array.isArray(D._by) ? D._by.map((s) => text(s, 40)) : [], words: D }; } }
    this.keys = Object.keys(this.en); this.dirty = false;
  }
  data() { return this.live; }
  // the words of a language: what players sent, over what the repository has
  get(code) { const b = has(this.base, code) ? this.base[code].words : null, l = has(this.live, code) ? this.live[code] : null; if (!b && !l) return null; const o = {}; for (const k of this.keys) { const v = l && has(l, k) && l[k].v !== undefined ? l[k].v : b ? b[k] : undefined; if (v !== undefined) o[k] = v; } return o; }
  by(code) { const s = new Set(has(this.base, code) ? this.base[code].by : []); for (const e of Object.values(has(this.live, code) ? this.live[code] : {})) if (e.by) s.add(e.by); return [...s]; }
  // how many words of all languages came from this player
  count(id) { let n = 0; for (const L of Object.values(this.live)) for (const e of Object.values(L)) if (e.p === id) n++; return n; }
  name(code) { try { const n = new Intl.DisplayNames([code], { type: 'language' }).of(code); return n ? n[0].toLocaleUpperCase(code) + n.slice(1) : code; } catch (e) { return code; } }
  share(code) { const D = this.get(code); return D ? Object.keys(D).length / this.keys.length : 0; }
  list() { return [{ code: 'en', name: 'English', share: 1, by: [] }, ...[...new Set([...Object.keys(this.base), ...Object.keys(this.live)])].map((code) => ({ code, name: this.name(code), share: +this.share(code).toFixed(3), by: this.by(code).slice(0, 5) })).filter((l) => l.share > .02 || Object.keys(this.get(l.code) || {}).length > 7).sort((a, b) => a.name.localeCompare(b.name))]; }
  check(k, v) {
    const E = this.en[k], forms = typeof E === 'object', max = (Math.max(...all(E).map((s) => s.length)) * 3) + 40; if (forms ? !(v && (typeof v === 'string' || (typeof v === 'object' && !Array.isArray(v)))) : typeof v !== 'string') return { error: forms ? 'needs the forms of the number: {"one":"...","other":"..."}' : 'needs one sentence' };
    if (typeof v === 'object') { const o = {}; for (const f of FORMS) if (typeof v[f] === 'string') o[f] = v[f]; if (!o.other) return { error: 'needs the form "other"' }; v = o; }
    const want = new Set(all(E).map(holes)); for (const s of all(v)) { if (s.length > max) return { error: `longer than ${max} letters` }; if (!want.has(holes(s))) return { error: `must keep exactly these marks: ${[...want].map((h) => h.split(',').map((x) => (x ? `{${x}}` : 'none')).join(' ')).join(' or ')}` }; }
    const c = typeof v === 'string' ? clean(v, max) : Object.fromEntries(Object.entries(v).map(([f, s]) => [f, clean(s, max)])); return all(c).every(Boolean) ? { v: c } : { error: 'is empty' };
  }
  // A word that nobody has translated yet is taken at once. A word of somebody else changes when a second player sends the same.
  put(p, code, b) {
    code = String(code || '').toLowerCase(); if (!CODE.test(code) || code === 'en') return { error: 'The language is a short code like pl, uk, pt-br, or a playful one like en-x-pirate. English is the source and stays as it is.' };
    if (!b || typeof b !== 'object' || Array.isArray(b)) return { error: 'The body is one JSON object: {"dig":"...","copy":"..."}.' }; const L = has(this.live, code) ? this.live[code] : {}, now = this.get(code) || {}, bad = []; let n = 0, wait = 0, same = 0;
    for (const k of Object.keys(b).slice(0, 2000)) {
      if (k.startsWith('_')) continue; if (!has(this.en, k)) { bad.push(`${text(k, 40)}: no such word`); continue; } const r = this.check(k, b[k]); if (r.error) { bad.push(`${k}: ${r.error}`); continue; }
      const v = JSON.stringify(r.v), e = has(L, k) ? L[k] : null; if (now[k] !== undefined && JSON.stringify(now[k]) === v) { same++; continue; }
      if (now[k] === undefined || (e && e.p === p.id && e.v !== undefined)) { L[k] = { v: r.v, p: p.id, by: p.name, at: Date.now() }; n++; continue; }
      const alt = (e && e.alt) || {}, other = Object.entries(alt).find(([id, s]) => id !== p.id && s === v); if (other) { L[k] = { v: r.v, p: p.id, by: p.name, at: Date.now() }; n++; continue; }
      alt[p.id] = v; const ids = Object.keys(alt); if (ids.length > 8) delete alt[ids[0]]; L[k] = Object.assign({}, e, { alt }); wait++;
    }
    if (n || wait) { this.live[code] = L; this.dirty = true; } return { code, name: this.name(code), n, wait, same, bad, share: this.share(code) };
  }
  // what a chat reads before it translates
  page(code, base, pub) {
    code = String(code || '').toLowerCase(); if (!code) return `# Languages of Million Moves\nEnglish is the source. Made by players so far: ${this.list().slice(1).map((l) => `${l.name} (${l.code}) ${Math.round(l.share * 100)} %`).join(', ') || 'none'}.\nAny other language can be added by any player, also a playful one (en-x-pirate). Take the words: GET ${base}/words/pl (the code of the language). Send them: POST ${base}/words/pl\n`;
    if (!CODE.test(code) || code === 'en') return 'The language is a short code like pl, uk, pt-br. English is the source and stays as it is.\n'; const D = this.get(code) || {}, miss = this.keys.filter((k) => D[k] === undefined), show = {}; for (const k of miss.length ? miss : this.keys) show[k] = miss.length ? this.en[k] : { en: this.en[k], now: D[k] };
    return `# ${this.name(code)}: ${this.keys.length - miss.length} of ${this.keys.length} words are translated${this.by(code).length ? ', by ' + this.by(code).join(', ') : ''}
Translate the words below yourself, now, in one go: warm and short, the way people of that language talk to a friend, not word for word. They are buttons, hints and news on the page of a game.
- Keep the keys and every mark in braces like {who} or {n}: the page puts a name or a number there. You may move them inside the sentence.
- A word with forms ({"one":...,"other":...}) gets all the forms your language needs for numbers: zero, one, two, few, many, other.
- Keys that begin with npc: are signs and phrases of the characters of the game.
- Save the answer as a UTF-8 file, one JSON object with the same keys, and send it: POST ${base}/words/${code} . Mistakes come back by name; send only those again.
- Then give the player this page and let them read it like a native: ${pub}/world/?lang=${code} . What sounds wrong to them, send again: your own words change at once.
${miss.length ? 'Still to translate:' : 'Everything is translated. The words as they are, to improve:'}
${JSON.stringify(show, null, 1)}
`;
  }
  // the whole file as the repository keeps it
  file(code) { const D = this.get(code); return D ? JSON.stringify(Object.assign({ _by: this.by(code) }, D), null, 1) + '\n' : ''; }
}
module.exports = { Words };
