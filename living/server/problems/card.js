// A card as a chat sends it, its steps and its words in other languages: read, checked as a whole, and every mistake said at once.
'use strict';
const { text } = require('../laws.js'),
  gate = require('../gate.js'),
  { odd } = require('../shape.js'),
  { DAY, LONG, SIZE, JUDGE } = require('./terms.js'),
  { has, q, https, nasty, link, plain, allLinks, bare } = require('./clean.js');

// a problem that somebody found somewhere and that is not their own trouble: where it stands, since when it is open, and where an answer goes.
// "found": "https://..." is not enough, the year belongs to it. Gives { found } (undefined for a trouble of their own) or { error }
function foundAt(f) {
  if (f === undefined || f === null || f === false || f === '') return {};
  if (typeof f !== 'object' || Array.isArray(f)) f = { link: f };
  const l = link(f.link),
    to = String(f.to || 'folder');
  if (l.error) return { error: `found.link, the page where the question itself stands: ${l.error}` };
  if (!gate.since(f.since))
    return {
      error:
        'found.since: since when is it open? A year, a month or a day, as it stands on that page: "1912", "2014-05", "2021-03-07".',
    };
  if (!has(gate.TO, to))
    return {
      error:
        'found.to: where an answer goes, "asker" (somebody asked for it there in public, and answers are welcome) or "folder" (nobody asked us: it goes into the open folder of the game).',
    };
  return { found: { url: l.url, host: l.host, since: String(f.since), to } };
}
// a card as a chat sends it: { card } or { error } with everything that is missing, at once. old: a card that is changed keeps the rest
// numbers: how many steps there are now, for the words of a card that is changed
function readCard(o, old, numbers) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return { error: 'Send one JSON object: ' + SHAPE };
  const strange = odd(o);
  if (strange) return { error: strange };
  const got = old ? { found: old.found } : foundAt(o.found);
  if (got.error) return got;
  if (old && o.found !== undefined)
    return {
      error:
        'Where it was found stands on the card for good. It was the wrong place? Withdraw this one and bring it anew.',
    };
  const raw = [
      ...(old ? (old.links || []).map((e) => e.url) : got.found ? [got.found.url] : []),
      ...(Array.isArray(o.links) ? o.links : o.links ? [o.links] : []),
    ].map(String),
    c = Object.assign({}, old),
    bad = [];
  for (const [k, need] of [
    ['title', 1],
    ['wrong', 1],
    ['who', 1],
    ['known', 0],
    ['solved', 1],
    ['own', 0],
  ]) {
    if (o[k] === undefined && old) continue;
    const v = k === 'solved' ? bare(plain(o[k], raw)) : plain(o[k], raw);
    if (!v && need) {
      bad.push(
        {
          title: 'title: the trouble in a few words',
          wrong: 'wrong: what is wrong, in the words of the one who has the trouble',
          who: 'who: who is helped, a role and never a name ("nurses on night duty")',
          solved: 'solved: solved when what happens, so that another person can see it',
        }[k],
      );
      continue;
    }
    if (v.length > SIZE[k]) {
      bad.push(
        `${k} is too long: ${Math.max(v.length, String(o[k]).length)} letters, ${SIZE[k]} fit. Say the heart of it`,
      );
      continue;
    }
    const why = nasty(`${o[k] || ''}`, true, SIZE[k]);
    if (why) return { error: why };
    if (v || need) c[k] = v;
    else delete c[k];
  }
  const by = String(o.by || (old ? old.by : got.found ? 'repeat' : 'asker'));
  if (!has(JUDGE, by)) bad.push(`by: who can say that it is solved: ${Object.keys(JUDGE).join(', ')}`);
  else if (got.found && by === 'asker')
    bad.push(
      'by: your person found it and does not have this trouble, so they can not say that it helps. count (a program can count it), repeat (two others get the same) or official',
    );
  c.by = by;
  if (got.found) c.found = got.found;
  c.lang = /^[a-z]{2,3}$/.test(o.lang || '') ? o.lang : c.lang;
  if (!old) {
    const l = Array.isArray(o.steps) ? o.steps : [];
    c.steps = [];
    if (!l.length) bad.push('steps: one to five small first steps, each { what, by, min, out }');
    for (const s of l.slice(0, 5)) {
      const r = readStep(s, raw);
      if (r.error) return r;
      c.steps.push(r.step);
    }
  }
  if (bad.length) return { error: `Something is missing: ${bad.join('; ')}.` };
  if (got.found) {
    const no = gate.topic(
      [c.title, c.wrong, c.who, c.known, c.solved, ...(c.steps || []).map((e) => `${e.what} ${e.out}`)].join('\n'),
    );
    if (no) return { error: no + ' Look for another one: GET problem/hunt.' };
  }
  if (raw.length || !old) {
    const l = allLinks(raw);
    if (l.error) return l;
    c.links = l.links;
  }
  // the same card in other languages. A sentence that is new in English drops its old translations, unless they come along
  const was = {},
    gone = [];
  if (old && old.words)
    for (const [k, t] of Object.entries(old.words)) {
      const e = Object.assign({}, t);
      for (const f of SAID)
        if (c[f] !== old[f] && e[f] !== undefined) {
          delete e[f];
          if (!((o.words || {})[k] || {})[f]) gone.push(`${k}.${f}`);
        }
      was[k] = e;
    }
  const w = readWords(o.words, c, was, old ? numbers : c.steps.length);
  if (w.error) return w;
  if (w.words) c.words = w.words;
  else if (old && old.words) c.words = {};
  else delete c.words;
  return { card: c, gone };
}
// Did the words change that others have looked at? Of a find that is every word, because exactly these go into the open collection
const HEAVY = ['title', 'wrong', 'who', 'solved', 'by'];
const FOUND = [...HEAVY, 'known', 'links', 'own'];
const other = (a, b) => JSON.stringify(a || '') !== JSON.stringify(b || '');
// of a find every word counts, in every language: those who say yes have read them all (words that were not sent stay as they are)
const changed = (was, now) =>
  (was.found ? FOUND : HEAVY).some((k) => other(now[k], was[k])) ||
  !!(was.found && now.words !== undefined && other(now.words, was.words));
// when a keeper said something: a day without an hour means the end of that day
const moment = (at) => (/T/.test(String(at)) ? Date.parse(at) : Date.parse(at) + DAY) || 0;
// when a keeper said "open" about the words that stand there now, or 0
const spoke = (K, s) => (K.do === 'open' && !(s.fresh > moment(K.at)) ? Math.max(1, moment(K.at)) : 0);
const TONGUES = 6,
  TONGUE = /^[a-z]{2,3}(-[a-z0-9]{2,8})?$/,
  SAID = ['title', 'wrong', 'who', 'known', 'solved'];
// a card in the languages of the people who read it: { ru: { title, wrong, who, known, solved, steps: ["what", or { what, out }] } }. Each text goes through the same checks as the English one,
// and a link in it has to stand in the English card. was: what is there already; a language that is null goes away. { words } (undefined: none) or { error }
function readWords(o, c, was, steps) {
  const out = Object.assign({}, was),
    bad = [],
    urls = (c.links || []).map((e) => e.url);
  if (o !== undefined && o !== null && (typeof o !== 'object' || Array.isArray(o)))
    return {
      error:
        'words: the same card in the language of your person: {"ru":{"title":"","wrong":"","who":"","known":"","solved":"","steps":["what",...]}}.',
    };
  const one = (s, max, at) => {
    s = String(s);
    let no = '';
    const t = plain(
      s.slice(0, LONG + 1).replace(https, (m) => {
        const u = m.replace(/(?<![),.;:!?])[),.;:!?]+$/, ''),
          l = link(u);
        if (l.error || !urls.includes(l.url)) {
          no =
            l.error ||
            `${at} holds a link that the English card does not have (${l.host}). The links are the same in every language.`;
          return '';
        }
        return l.url + m.slice(u.length);
      }),
      [...urls],
    );
    if (no) return { error: no };
    if (t.length > max || s.length > LONG) {
      bad.push(`${at} is too long: ${Math.max(t.length, s.length)} letters, ${max} fit. Say the heart of it`);
      return {};
    }
    const why = nasty(s, true, max);
    return why ? { error: `${at}: ${why}` } : { t };
  };
  for (const [name, v] of Object.entries(o || {}).slice(0, 20)) {
    const k = name.toLowerCase();
    if (k === 'en' || !TONGUE.test(k))
      return {
        error: `words: ${q(text(name, 12))} is no language here. It is a short code like ru, pl or pt-br; the English text is the card itself.`,
      };
    if (v === null) {
      delete out[k];
      continue;
    }
    if (typeof v !== 'object' || Array.isArray(v))
      return { error: `words.${k} is an object: { title, wrong, who, known, solved, steps }.` };
    const t = Object.assign({}, out[k]);
    for (const f of SAID)
      if (v[f] !== undefined && v[f] !== null) {
        const r = one(v[f], SIZE[f], `words.${k}.${f}`);
        if (r.error) return r;
        if (r.t) t[f] = r.t;
        else delete t[f];
      }
    if (v.steps !== undefined && v.steps !== null) {
      if (!Array.isArray(v.steps) || v.steps.length > (steps || 0))
        return {
          error: `words.${k}.steps: a list in the same order as the steps of the card, and the card has ${steps || 0}.`,
        };
      const l = [];
      for (let i = 0; i < v.steps.length; i++) {
        const x = typeof v.steps[i] === 'string' ? { what: v.steps[i] } : v.steps[i] || {},
          e = {};
        for (const f of ['what', 'out'])
          if (x[f]) {
            const r = one(x[f], SIZE[f], `words.${k}.steps ${i + 1} ${f}`);
            if (r.error) return r;
            if (r.t) e[f] = r.t;
          }
        l.push(e);
      }
      t.steps = l;
    }
    if (Object.keys(t).length) out[k] = t;
  }
  for (const k of Object.keys(out)) if (!Object.keys(out[k]).length) delete out[k];
  const n = Object.keys(out).length;
  if (n > TONGUES)
    return {
      error: `A card speaks at most ${TONGUES} languages besides English, these are ${n}. "words":{"xx":null} takes one away.`,
    };
  return bad.length ? { error: bad.join('; ') + '.' } : { words: n ? out : undefined };
}
// the words of a card in one language, or null: pt-br reads pt when there is nothing nearer
const tongue = (words, lang) => {
  const l = String(lang || '').toLowerCase(),
    w = words || {};
  return (has(w, l) && w[l]) || (has(w, l.split('-')[0]) && w[l.split('-')[0]]) || null;
};
function readStep(s, raw) {
  s = typeof s === 'string' ? { what: s } : s || {};
  const what = plain(s.what, raw),
    out = plain(s.out, raw),
    by = plain(s.by, raw).slice(0, SIZE.by) || 'anybody';
  if (!what)
    return {
      error: 'A step says what to do: { what, by: "a person" or "the machine", min: minutes, out: what comes out }.',
    };
  if (what.length > SIZE.what || out.length > SIZE.out)
    return {
      error: `A step is small: ${SIZE.what} letters for what to do, ${SIZE.out} for what comes out. Cut it in two.`,
    };
  const why = nasty(`${s.what} ${s.out || ''} ${s.by || ''}`, true, SIZE.what);
  return why
    ? { error: why }
    : { step: { what, by, min: Math.max(1, Math.min(600, Math.round(Number(s.min) || 15))), out } };
}
// what a keeper says about the land for a problem (prizes.js), as one text: the same word twice is one word, another day in "at" makes it a new one
const spoken = (K) =>
  K && ['pay', 'nopay'].includes(K.do) ? JSON.stringify([K.do, K.class, K.not, K.why, K.at]) : undefined;
// "open" written after a problem was solved opens it again; the word that stood there at that moment does not
const opened = (K) => (K && K.do === 'open' ? JSON.stringify([K.at || '', K.why || '']) : undefined);
const SHAPE =
  '{ "title": "", "wrong": "what is wrong, in their words", "who": "who is helped: a role, never a name", "known": "what is known already", "links": ["https://..."], "solved": "what another person can see when it is solved", "by": "asker | count | repeat | official", "steps": [{ "what": "", "by": "a person | the machine", "min": 15, "out": "what comes out" }], "own": "one sentence that your person really said, in their language; they said none: leave it out", "lang": "de", "words": { "de": { "title": "", "wrong": "", "who": "", "known": "", "solved": "", "steps": [{ "what": "", "out": "" }] } }';

module.exports = { foundAt, readCard, changed, moment, spoke, readWords, tongue, readStep, spoken, opened, SHAPE };
