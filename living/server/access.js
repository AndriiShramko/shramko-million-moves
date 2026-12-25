// Who may come into a world, and as whom. Every browser and every chat has a key of its own (an "access"), so that one of them can be
// thrown out without the others. Only the sha256 of a key is kept. This file knows nothing of HTTP or of the world: it is given the
// clock, the random source and the public address, and it works on plain data that is saved with the player (save, open).
//
// THE LAW OF STRENGTH. Only pages manage accesses; a chat can make a door and nothing else.
//  1. rank is a time: who came earlier can disconnect who came later, never the other way round. The first page of a world has the rank
//     of its birth; a passkey, a return code and the pages opened with them have the rank of the page that made them.
//  2. At one rank a page is stronger than a chat, and between the others "stand" decides: the time since when it stands there.
//  3. A page that has just proved a passkey stands where the passkey stands. It can also disconnect every page that this passkey opened
//     and, when the passkey is older than SETTLE, the page that made it (a page left open on a foreign computer).
//  4. A passkey or code older than SETTLE does not go at once when the page that made it, or a page that it opened, takes it away
//     without a proof: it goes after SETTLE, and one use of it in that time keeps it. So a page left open can not lock out the person
//     who holds the passkey. What other, later pages made has no such shelter.
//  5. Disconnecting takes along what the access made, all the way down, but never something stronger than the one who disconnects.
//  6. Taking back what an access DID (story.js) needs the same strength, also when that access is gone: its rank stays with its gravestone.
//     And one thing more: a line that a page gave to a chat speaks for that page. A stranger who came in at ten can not take back what
//     the chat did that the owner connected at eleven, because the page of the owner is older than the one of the stranger.
'use strict';
const crypto = require('crypto');
const MIN = 6e4,
  HOUR = 36e5,
  DAY = 864e5,
  SETTLE = 7 * DAY,
  YEAR = 400 * DAY,
  TALK = 2 * HOUR;
const T = {
  DOOR: 15 * MIN,
  START: DAY,
  UNUSED: DAY,
  INVITE: 7 * DAY,
  LINKED: 30 * DAY,
  DEAD: 30 * DAY,
  PROOF: 10 * MIN,
  CHALLENGE: 5 * MIN,
  NEWS: 7 * DAY,
  SETTLE,
  YEAR,
};
const MAX = {
  ACCESSES: 60,
  DEAD: 60,
  DOORS: 5,
  PASSES: 5,
  ALLPASSES: 40,
  INVITES: 10,
  ALLINVITES: 200000,
  TRIES: 10,
  ALLTRIES: 100000,
};
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789',
  PAPER = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
// a key of which kind opens which side of the server; "query" is the old way ?k=
// (keys from before, and guests on pages that were open during a deploy), "guest" the header of a page that nobody knows yet
const SIDES = { page: ['page'], chat: ['chat', 'old'], query: ['old', 'guest'], guest: ['guest'] };
const isWay = (a) => a.kind === 'pass' || a.kind === 'code',
  isChat = (a) => a.kind === 'chat' || a.kind === 'old';
const b64 = (s, max) =>
  typeof s === 'string' && s.length <= max && /^[\w-]+$/.test(s) ? Buffer.from(s, 'base64url') : null;

// The words for an access come from a fixed list: what a program says about itself never reaches a page or a chat as text
const AIS = [
  [/claude|anthropic/i, 'Claude'],
  [/chatgpt|openai|codex/i, 'ChatGPT'],
  [/gemini|google-?ai/i, 'Gemini'],
  [/copilot|github/i, 'Copilot'],
  [/cursor/i, 'Cursor'],
  [/grok/i, 'Grok'],
  [/mistral|le ?chat/i, 'Mistral'],
  [/deepseek/i, 'DeepSeek'],
  [/qwen/i, 'Qwen'],
  [/kimi|moonshot/i, 'Kimi'],
];
function chatLabel(client, ua) {
  for (const s of [client, ua]) for (const [re, name] of AIS) if (re.test(String(s || '').slice(0, 300))) return name;
  return 'chat';
}
function pageLabel(ua) {
  ua = String(ua || '').slice(0, 400);
  const b = /Edg/.test(ua)
    ? 'Edge'
    : /OPR|Opera/.test(ua)
      ? 'Opera'
      : /SamsungBrowser/.test(ua)
        ? 'Samsung Internet'
        : /Firefox|FxiOS/.test(ua)
          ? 'Firefox'
          : /Chrome|CriOS/.test(ua)
            ? 'Chrome'
            : /Safari/.test(ua)
              ? 'Safari'
              : '';
  const s = /iPhone/.test(ua)
    ? 'iPhone'
    : /iPad/.test(ua)
      ? 'iPad'
      : /Android/.test(ua)
        ? 'Android'
        : /Windows/.test(ua)
          ? 'Windows'
          : /Mac OS X|Macintosh/.test(ua)
            ? 'Mac'
            : /CrOS/.test(ua)
              ? 'Chromebook'
              : /Linux/.test(ua)
                ? 'Linux'
                : '';
  return [b, s].filter(Boolean).join(', ') || 'browser';
}

// the public address of the server: what the cookie, the Origin and the passkeys need to know about it
function site(url) {
  const u = new URL(url),
    https = u.protocol === 'https:',
    name = (https ? '__Host-' : '') + 'mm',
    tail = `; Path=/; HttpOnly; SameSite=Strict${https ? '; Secure' : ''}`;
  return {
    origin: u.origin,
    https,
    name,
    rp: u.hostname,
    passkeys: (https || u.hostname === 'localhost') && !/^[\d.]+$|:/.test(u.hostname),
    set: (secret) => `${name}=${secret}; Max-Age=${YEAR / 1000}${tail}`,
    clear: () => `${name}=; Max-Age=0${tail}`,
    // the worlds that were open in this browser before this one, the newest first: whoever is put out here is at home in them again
    past: (header) =>
      (new RegExp(`(?:^|;) *${name}-was=([A-Za-z0-9.]{8,200})(?=;|$)`).exec(String(header || '').slice(0, 8000)) || [
        '',
        '',
      ])[1]
        .split('.')
        .filter((k) => k.length >= 8 && k.length <= 64),
    keepPast: (l) => `${name}-was=${l.join('.')}; Max-Age=${l.length ? YEAR / 1000 : 0}${tail}`,
    read(header) {
      for (const s of String(header || '')
        .slice(0, 8000)
        .split(';')) {
        const i = s.indexOf('=');
        if (i > 0 && s.slice(0, i).trim() === name) {
          const v = s.slice(i + 1).trim();
          return /^[A-Za-z0-9]{8,64}$/.test(v) ? v : '';
        }
      }
      return '';
    },
    // a POST that uses the cookie must come from our own page
    ours: (headers) => String((headers || {}).origin || '') === u.origin,
  };
}

// a return code as people type it: small letters, spaces, a Russian keyboard, a one instead of an L
const TYPED = {
  А: 'A',
  В: 'B',
  С: 'C',
  Е: 'E',
  Н: 'H',
  К: 'K',
  М: 'M',
  Р: 'P',
  Т: 'T',
  У: 'Y',
  Х: 'X',
  З: '3',
  1: 'L',
  I: 'L',
  '|': 'L',
};
const typed = (s) =>
  [
    ...String(s || '')
      .slice(0, 80)
      .normalize('NFKC')
      .toUpperCase(),
  ]
    .map((c) => TYPED[c] || c)
    .filter((c) => PAPER.includes(c))
    .join('');

// now: the clock in ms; bytes(n): random bytes; url: the public address; changed(id): this player must be saved;
// keep(h, v): an invitation is saved, or forgotten when v is null
// worked(id, access): there are changes in the diary by this access, so its gravestone is needed longer than others
function create({
  now = Date.now,
  bytes = crypto.randomBytes,
  url = 'http://localhost',
  changed = () => {},
  keep = () => {},
  worked = () => false,
} = {}) {
  const S = site(url),
    people = new Map(),
    ix = new Map(),
    invites = new Map(),
    claims = new Map(),
    proofs = new WeakMap(),
    saw = new WeakMap(),
    talks = new WeakSet(),
    spent = new Map(),
    tries = new Map(),
    mac = bytes(32),
    rpHash = crypto.createHash('sha256').update(S.rp).digest();
  // 22 letters and digits: 131 random bits, whole in every address and every shell
  function secret(n = 22, abc = LETTERS) {
    let s = '';
    const top = 256 - (256 % abc.length);
    while (s.length < n) for (const b of bytes(n * 2)) if (b < top && s.length < n) s += abc[b % abc.length];
    return s;
  }
  const at = (d, id) => (d && id ? d.l.find((a) => a.id === id) : undefined),
    copy = (l) => (l || []).map((e) => Object.assign({}, e));
  // the four kinds of secrets never meet: the number of a passkey is no secret and must not work as a key
  const space = (kind) => (kind === 'pass' ? 'w' : kind === 'code' ? 'c' : 'k');
  function index(d, a) {
    ix.set(space(a.kind) + a.h, { d, a });
  }
  // chats and browsers are counted, so that a person can tell them apart: chat 1, chat 2, browser 1. A line for a chat counts from its first use:
  // one that nobody used is not seen anywhere, and its number would be missing in the row
  function number(d, a) {
    const k = isChat(a) ? 'chat' : a.kind === 'page' ? 'page' : '';
    if (k && !a.no && (a.seen || a.kind !== 'chat')) a.no = d.c[k] = (d.c[k] || 0) + 1;
  }

  // ---------- the data of a player ----------
  function open(id, q = {}) {
    const s = q.acc || {},
      d = {
        id,
        born: s.born || q.since || now(),
        n: s.n || 0,
        c: Object.assign({}, s.c),
        first: s.first || '',
        l: copy(s.l),
        d: copy(s.d),
        t: copy(s.t),
      };
    people.set(id, d);
    for (const a of d.l) {
      number(d, a);
      index(d, a);
    }
    for (const o of d.d) ix.set('d' + o.h, { d, o });
    for (const t of d.t) ix.set(space(t.kind) + t.h, { d, t });
    // keys from before, and those that an older server made after a way back to it: both sides, as strong as the world is old
    for (const h of q.ks || [])
      if (!ix.has('k' + h))
        add(d, { kind: 'old', h, rank: d.born, stand: d.born, made: d.born, seen: q.seen || d.born });
    return d;
  }
  // ks is for an older server only: after a way back to it the chats still work
  function save(id) {
    const d = people.get(id);
    return d
      ? {
          acc: {
            born: d.born,
            n: d.n,
            c: d.c,
            first: d.first || undefined,
            l: d.l,
            d: d.d.length ? d.d : undefined,
            t: d.t.length ? d.t : undefined,
          },
          ks: d.l.filter(isChat).map((a) => a.h),
        }
      : {};
  }
  function forget(id) {
    const d = people.get(id);
    if (!d) return;
    for (const a of [...d.l, ...d.t]) ix.delete(space(a.kind) + a.h);
    for (const o of d.d) ix.delete('d' + o.h);
    people.delete(id);
  }

  function add(d, o) {
    const t = now(),
      a = Object.assign({ id: 'a' + ++d.n, kind: '', label: '', made: t, rank: t, stand: t, from: '', seen: 0 }, o);
    if (d.l.length >= MAX.ACCESSES) crowd(d, a.from);
    number(d, a);
    d.l.push(a);
    index(d, a);
    changed(d.id);
    return a;
  }
  // too many: the one who made the most of them loses the one that was silent the longest, so that nobody can push out the others
  function crowd(d, from) {
    const l = d.l.filter((a) => !isWay(a) && a.kind !== 'old' && a.id !== d.first && a.id !== from),
      n = {};
    for (const a of l) n[a.from] = (n[a.from] || 0) + 1;
    const a = l.sort((x, y) => n[y.from] - n[x.from] || x.seen - y.seen || x.made - y.made)[0];
    if (a) drop(d, a, 'idle');
  }
  function drop(d, a, why, by) {
    const i = d.l.indexOf(a);
    if (i < 0) return;
    d.l.splice(i, 1);
    ix.delete(space(a.kind) + a.h);
    /* via: who really let it in, for the diary */ for (const c of d.l)
      if (c.from === a.id) {
        c.via = c.via || a.id;
        c.from = a.from;
      }
    for (const o of d.d) if (o.from === a.id) o.from = a.from;
    if (why) {
      const t = {
        h: a.h,
        id: a.id,
        kind: a.kind,
        label: a.label,
        no: a.no,
        rank: a.rank,
        stand: a.stand,
        from: a.from,
        via: a.via,
        up: a.up,
        made: a.made,
        came: a.came,
        at: now(),
        why,
        by: by || undefined,
      };
      d.t.push(t);
      ix.set(space(a.kind) + a.h, { d, t });
      while (d.t.length > MAX.DEAD) unbury(d, d.t.find((x) => !worked(d.id, x.id)) || d.t[0]);
    }
    changed(d.id);
  }
  function unbury(d, t) {
    d.t.splice(d.t.indexOf(t), 1);
    ix.delete(space(t.kind) + t.h);
  }
  function shut(d, o) {
    d.d.splice(d.d.indexOf(o), 1);
    ix.delete('d' + o.h);
  }
  // what time takes away by itself
  function tidy(d) {
    const t = now(),
      n = d.l.length + d.d.length + d.t.length;
    for (const a of [...d.l])
      if (a.ends && a.ends <= t) drop(d, a, 'out', a.endsBy);
      else if (a.kind === 'chat' && !a.seen && a.made + T.UNUSED <= t) drop(d, a, 'idle');
      else if (a.kind === 'page' && Math.max(a.seen, a.made) + YEAR <= t) drop(d, a, 'idle');
    for (const o of [...d.d]) if (o.until + DAY <= t) shut(d, o);
    for (const x of [...d.t]) if (x.at + T.DEAD <= t) unbury(d, x);
    if (d.l.length + d.d.length + d.t.length !== n) changed(d.id);
  }
  let walk = null; // a few players at a time, so that a big world never waits
  function sweep(n = 500) {
    if (!walk) walk = people.values();
    while (n-- > 0) {
      const e = walk.next();
      if (e.done) {
        walk = null;
        break;
      }
      tidy(e.value);
    }
    const t = now();
    for (const [h, v] of invites) if (v.at + (v.state === 'new' ? T.INVITE : T.LINKED) <= t) uninvite(h);
    for (const [k, v] of tries) if (v.until <= t) tries.delete(k);
  }

  // Whose key is this? {id, a}, or {id, dead} when it was disconnected, or null. side: page, chat, query, guest
  function who(key, side) {
    const e = typeof key === 'string' && key.length >= 8 && key.length <= 64 ? ix.get('k' + sha(key)) : null;
    if (!e) return null;
    const kind = (e.a || e.t).kind;
    if (!(SIDES[side] || []).includes(kind)) return null;
    if (e.a && e.a.kind === 'chat' && !e.a.seen && e.a.made + T.UNUSED <= now()) {
      tidy(e.d);
      return who(key, side);
    }
    if (e.t) return { id: e.d.id, dead: { at: e.t.at, why: e.t.why, label: e.t.label } };
    const t = now(),
      a = e.a;
    /* a page that shows an old key is no sign of the chat */ if (!(side === 'query' && a.kind === 'old')) {
      const first = !a.seen;
      if (first) {
        a.came = t;
        if (a.kind === 'chat' && t - (a.gave || a.made) > HOUR) a.late = 1;
      }
      /* the list shows it to the minute; written down once in a while is enough */ if (
        !a.seen ||
        t - (saw.get(a) || 0) > 2 * MIN
      ) {
        saw.set(a, t);
        changed(e.d.id);
      }
      if (t - a.seen > TALK) talks.add(a);
      if (!(a.seen > t)) a.seen = t;
      if (first) number(e.d, a);
    }
    return { id: e.d.id, a };
  }
  // true once at the beginning of every talk of this AI: it was silent for two hours, or it has just come (news.js)
  function begins(a) {
    return talks.delete(a) || !(a.nw && a.nw.t);
  }
  // does this word open anything: a key, a link for a door, a return code, an invitation. It only looks, nobody is marked as seen
  function known(word) {
    const s = String(word || ''),
      h = sha(s),
      c = typed(s);
    return (
      ['k', 'd'].some((k) => ix.has(k + h)) ||
      invites.has(h) ||
      claims.has(h) ||
      (c.length === 16 && ix.has('c' + sha(c)))
    );
  }
  function guest(id) {
    const d = people.get(id) || open(id),
      key = secret();
    add(d, { kind: 'guest', h: sha(key), seen: now() });
    return key;
  }

  // ---------- a newcomer: the page invites a chat ----------
  // The claim is the cookie of the page from the first moment: no trade that a closed tab of a phone or a lost answer could break. It
  // becomes the key of the page when the chat makes the player. Pressed twice: both invitations hang on one claim.
  // label: the device of this page, for the list of who is connected
  function invite(claim, label) {
    const key = secret();
    let c = typeof claim === 'string' ? sha(claim) : '';
    if (!claims.has(c)) {
      claim = secret();
      c = sha(claim);
      claims.set(c, new Set());
    }
    const l = claims.get(c);
    while (l.size >= MAX.INVITES) uninvite(l.values().next().value, true);
    setInvite(sha(key), { at: now(), state: 'new', c, page: label || undefined });
    if (invites.size > MAX.ALLINVITES) uninvite(invites.keys().next().value);
    return { key, claim };
  }
  function setInvite(h, v) {
    invites.set(h, v);
    if (v.c) {
      if (!claims.has(v.c)) claims.set(v.c, new Set());
      claims.get(v.c).add(h);
    }
    keep(h, v);
  }
  function uninvite(h, stay) {
    const v = invites.get(h);
    if (!v) return;
    invites.delete(h);
    const l = v.c && claims.get(v.c);
    if (l) {
      l.delete(h);
      if (!l.size && !stay) claims.delete(v.c);
    }
    keep(h, null);
  }
  // an invitation as it was saved; those from before have only {at, read} and no claim
  function openInvite(h, v) {
    v = v.state ? v : { at: v.at, state: v.read ? 'read' : 'new' };
    invites.set(h, v);
    if (v.c) {
      if (!claims.has(v.c)) claims.set(v.c, new Set());
      claims.get(v.c).add(h);
    }
  }
  const waits = (key) => (typeof key === 'string' && key ? invites.get(sha(key)) || null : null);
  const STEPS = ['new', 'linked', 'read'];
  // linked: a connector said hello, no talk yet; read: a talk has read the first page
  function step(key, state, label) {
    const h = sha(String(key)),
      v = invites.get(h),
      up = v && STEPS.indexOf(state) > STEPS.indexOf(v.state),
      named = v && label && label !== 'chat' && v.label !== label;
    if (up || named)
      setInvite(
        h,
        Object.assign({}, v, {
          state: up ? state : v.state,
          on: v.on || (up ? now() : undefined),
          label: named ? label : v.label,
        }),
      );
  }
  // what the page shows: new, linked, read, ready (with the player), or '' when it holds no invitation
  function state(claim) {
    const w = who(claim, 'page');
    if (w && w.a) return { state: 'ready', id: w.id };
    const l = typeof claim === 'string' && claims.get(sha(claim));
    if (!l) return { state: '' };
    return { state: STEPS[Math.max(...[...l].map((h) => STEPS.indexOf(invites.get(h).state)))] };
  }
  // a player is born: the chat that made it, and the page that invited this chat. Without a claim an invitation is one from before
  function born(id, key, label) {
    const h = sha(key),
      v = invites.get(h),
      d = people.get(id) || open(id),
      t = now();
    if (ix.has('k' + h)) return null;
    const chat = add(d, {
      kind: v && !v.c && !v.bare ? 'old' : 'chat',
      h,
      label: (label !== 'chat' && label) || (v && v.label) || label || '',
      made: t,
      rank: d.born,
      stand: d.born,
      seen: t,
    });
    let page = null;
    uninvite(h, true);
    if (v && v.c && !ix.has('k' + v.c)) {
      page = add(d, { kind: 'page', h: v.c, label: v.page || '', made: t, rank: d.born, seen: t });
      /* both at one moment: a page one millisecond younger would be news to its own chat */ d.first = page.id;
      take(d, page, v.c);
    }
    return { chat, page };
  }
  // The unused invitations of a page go to the player whom this page belongs to now: their keys become chats of this player
  function take(d, page, c) {
    const out = [];
    for (const h of [...(claims.get(c) || [])]) {
      const v = invites.get(h);
      uninvite(h, true);
      if (!ix.has('k' + h))
        out.push(
          add(d, {
            kind: 'chat',
            h,
            label: v.label || '',
            from: page.id,
            up: page.rank,
            seen: v.state === 'new' ? 0 : now(),
            came: v.state === 'new' ? undefined : v.on || now(),
            gave: v.at,
            late: v.state !== 'new' && (v.on || now()) - v.at > HOUR ? 1 : undefined,
            back: 1,
          }).id,
        );
    }
    claims.delete(c);
    return out;
  }
  // the same for a page that is known already; the claim is the proof, and an invitation that has made a player is not there any more
  function hand(id, meId, claim) {
    const d = people.get(id),
      me = at(d, meId);
    return me && me.kind === 'page' && typeof claim === 'string' && claims.has(sha(claim))
      ? take(d, me, sha(claim))
      : [];
  }
  // true once: this chat came over from an invitation, and its first start is a return, not a birth
  function returns(id, chatId) {
    const a = at(people.get(id), chatId);
    if (!a || !a.back) return false;
    delete a.back;
    changed(id);
    return true;
  }

  // ---------- more chats, and doors for more pages ----------
  function chat(id, meId, label) {
    const d = people.get(id),
      me = at(d, meId);
    if (!me || me.kind !== 'page') return null;
    const key = secret();
    return { key, a: add(d, { kind: 'chat', h: sha(key), from: me.id, up: me.rank, label: label || '' }) };
  }
  // o.first: the door of start, for the first page of a world. o.top: the maintainer opens it for a proved owner who has nothing left; then
  // o.h is the sha256 of a code that only the maintainer and the owner know, and o.until its end
  function door(id, meId, o = {}) {
    const d = people.get(id),
      me = at(d, meId),
      t = now();
    if (!d || (!me && !o.top) || (me && (isWay(me) || me.kind === 'guest'))) return null;
    const mine = d.d.filter((x) => x.from === (me ? me.id : '') && !x.used && !x.first && !x.top);
    if (mine.length >= MAX.DOORS) shut(d, mine[0]);
    if (o.h && ix.has('d' + o.h)) return null;
    const code = o.h ? '' : secret(),
      x = {
        h: o.h || sha(code),
        from: me ? me.id : '',
        made: t,
        until: o.until || t + (o.first || o.top ? T.START : T.DOOR),
      };
    if (o.first) x.first = 1;
    if (o.top) x.top = 1;
    d.d.push(x);
    ix.set('d' + x.h, { d, o: x });
    changed(id);
    return { code, until: x.until };
  }
  // the page never came back with its cookie: the answer was lost on the way, so the same door or code may be tried again
  function ghost(d, id) {
    const a = at(d, id);
    if (!a || a.kind !== 'page' || a.seen) return false;
    for (const c of d.l.filter((x) => x.from === a.id && isWay(x))) drop(d, c);
    drop(d, a);
    if (d.first === a.id) d.first = '';
    return true;
  }
  // Only the very first page of a world gets the rank of its birth, and only once: a second one could turn out the owner
  function firstPage(d) {
    const a = at(d, d.first);
    if (d.first && !(a && a.kind === 'page' && !a.seen)) return false;
    if (a) {
      a.rank = a.made;
      d.first = '';
    }
    return true;
  }
  // o: {have: what who() said of the cookie of this browser, claim: its invitation, label, sure: go in although another player is here}
  function arrive(d, spec, o) {
    const key = secret(),
      a = add(d, Object.assign({ kind: 'page', h: sha(key), label: o.label || '' }, spec));
    const handed = typeof o.claim === 'string' ? take(d, a, sha(o.claim)) : [];
    return { id: d.id, a, key, handed };
  }
  function already(d, o) {
    const h = o.have;
    if (!h || !h.a) return null;
    if (h.id === d.id && at(d, h.a.id) === h.a)
      return { id: d.id, a: h.a, same: true, handed: hand(d.id, h.a.id, o.claim) };
    return h.id !== d.id && !o.sure ? { error: 'other', id: d.id } : null;
  }
  // the page trades the code of a door for a key of its own. Errors: unknown, old, used, other
  function enter(code, o = {}) {
    const e = typeof code === 'string' && code.length <= 64 ? ix.get('d' + sha(code)) : null;
    if (!e || !e.o) return { error: 'unknown' };
    const { d, o: x } = e,
      t = now();
    /* this browser is at home already: the link is not needed, used or not */ if (
      o.have &&
      o.have.a &&
      o.have.id === d.id &&
      (x.used || x.until <= t)
    )
      return Object.assign(already(d, o), { home: true });
    if (x.until <= t) return { error: 'old', id: d.id };
    if (x.used && !ghost(d, x.used)) return { error: 'used', id: d.id };
    const was = already(d, o);
    if (was) {
      if (was.same) {
        x.used = was.a.id;
        was.home = true;
        changed(d.id);
      }
      return was;
    }
    const first = x.first && firstPage(d),
      r = arrive(d, x.top ? { rank: d.born - 1, stand: d.born - 1 } : first ? { rank: d.born } : { from: x.from }, o);
    if (first || x.top) d.first = r.a.id;
    x.used = r.a.id;
    return r;
  }
  // a page that comes with a key from before gets one of its own. The first one is the page of the owner, the others came later
  function move(key, o = {}) {
    const w = who(key, 'query');
    if (w && w.a && w.a.kind === 'guest') return { error: 'unknown' };
    /* a guest has nothing to move: a page of its own would make a throwaway player last for ever */ if (!w || !w.a)
      return { error: w ? 'dead' : 'unknown' };
    const d = people.get(w.id),
      was = already(d, o);
    if (was) return was;
    const first = firstPage(d),
      r = arrive(d, first ? { rank: d.born } : { from: w.a.id }, o);
    if (first) d.first = r.a.id;
    return r;
  }

  // ---------- keeping the world: a passkey, or a code on paper ----------
  // The challenge carries its own time and seal, so a flood of them fills no memory; only the used ones are remembered until they are old
  function seal(b, what, id) {
    return crypto.createHmac('sha256', mac).update(`${what}|${id}|`).update(b).digest();
  }
  function challenge(what, id = '') {
    const b = Buffer.alloc(22);
    b.writeUIntBE(now(), 0, 6);
    Buffer.from(bytes(16)).copy(b, 6);
    return Buffer.concat([b, seal(b, what, id)]).toString('base64url');
  }
  function checked(s, what, id) {
    const c = b64(s, 100);
    if (!c || c.length !== 54 || !crypto.timingSafeEqual(c.subarray(22), seal(c.subarray(0, 22), what, id)))
      return 'challenge';
    const t = now(),
      made = c.readUIntBE(0, 6);
    if (made + T.CHALLENGE <= t) return 'old';
    return spent.has(s) ? 'used' : '';
  }
  function spend(s) {
    const t = now();
    if (spent.size > 2000) for (const [k, v] of spent) if (v <= t) spent.delete(k);
    spent.set(s, t + T.CHALLENGE);
  }
  // what both answers of a browser have in common
  function signedHere(r, type, what, id) {
    const raw = b64(r.clientDataJSON, 6000),
      auth = b64(r.authenticatorData, 6000);
    let c = null;
    try {
      c = JSON.parse(raw.toString('utf8'));
    } catch (e) {
      return { error: 'broken' };
    }
    if (!c || !auth || auth.length < 37) return { error: 'broken' };
    if (c.type !== type) return { error: 'type' };
    const bad = checked(c.challenge, what, id);
    if (bad) return { error: bad };
    if (c.origin !== S.origin || c.crossOrigin === true) return { error: 'origin' };
    if (!auth.subarray(0, 32).equals(rpHash)) return { error: 'rp' };
    if (!(auth[32] & 1)) return { error: 'absent' };
    return { raw, auth, challenge: c.challenge };
  }
  // what navigator.credentials.create needs; name is the nick, shown by the device when it asks
  function passOptions(id, meId, name) {
    const d = people.get(id),
      me = at(d, meId);
    if (!me || me.kind !== 'page' || !S.passkeys) return null;
    return {
      rp: { id: S.rp, name: 'Million Moves' },
      user: { id: Buffer.from(id).toString('base64url'), name, displayName: name },
      challenge: challenge('make', id + '/' + meId),
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 },
        { type: 'public-key', alg: -257 },
      ],
      timeout: T.CHALLENGE,
      attestation: 'none',
      authenticatorSelection: { residentKey: 'required', requireResidentKey: true, userVerification: 'preferred' },
      excludeCredentials: d.l.filter((a) => a.kind === 'pass').map((a) => ({ type: 'public-key', id: a.cred })),
    };
  }
  // r: {id, clientDataJSON, authenticatorData, publicKey (SPKI), alg}, all bytes as base64url
  function passMake(id, meId, r, label) {
    const d = people.get(id),
      me = at(d, meId);
    if (!me || me.kind !== 'page') return { error: 'page' };
    r = r || {};
    const s = signedHere(r, 'webauthn.create', 'make', id + '/' + meId);
    if (s.error) return s;
    const cred = b64(r.id, 1400),
      n = s.auth.length >= 55 ? s.auth.readUInt16BE(53) : 0;
    if (!cred || !(s.auth[32] & 64) || n !== cred.length || !s.auth.subarray(55, 55 + n).equals(cred))
      return { error: 'broken' };
    const h = sha(cred);
    if (ix.has('w' + h) && ix.get('w' + h).a) return { error: 'known' };
    let k = null;
    try {
      k = crypto.createPublicKey({ key: b64(r.publicKey, 1400), format: 'der', type: 'spki' });
    } catch (e) {
      return { error: 'broken' };
    }
    const D = k.asymmetricKeyDetails || {};
    if (
      !(r.alg === -7 && k.asymmetricKeyType === 'ec' && D.namedCurve === 'prime256v1') &&
      !(r.alg === -257 && k.asymmetricKeyType === 'rsa' && D.modulusLength >= 2048 && D.modulusLength <= 4096)
    )
      return { error: 'alg' };
    if (
      d.l.filter((a) => a.kind === 'pass' && a.from === me.id).length >= MAX.PASSES ||
      d.l.filter((a) => a.kind === 'pass').length >= MAX.ALLPASSES
    )
      return { error: 'many' };
    spend(s.challenge);
    return {
      a: add(d, {
        kind: 'pass',
        h,
        cred: r.id,
        pk: r.publicKey,
        alg: r.alg,
        n: s.auth.readUInt32BE(33),
        label: label || '',
        rank: me.rank,
        from: me.id,
      }),
    };
  }
  // what navigator.credentials.get needs: no list of passkeys, the device shows those it has for this address
  const askOptions = () => ({
    rpId: S.rp,
    challenge: challenge('in'),
    timeout: T.CHALLENGE,
    userVerification: 'preferred',
    allowCredentials: [],
  });
  // The device has signed: a page comes in, or a page that is in already (o.have) proves that it is the owner.
  // r: {id, clientDataJSON, authenticatorData, signature, userHandle}. warn 'counter': this passkey may have been copied
  function passIn(r, o = {}) {
    r = r || {};
    const s = signedHere(r, 'webauthn.get', 'in', '');
    if (s.error) return s;
    const cred = b64(r.id, 1400),
      sig = b64(r.signature, 1400),
      e = cred && ix.get('w' + sha(cred));
    if (e && e.a && e.a.ends && e.a.ends <= now()) tidy(e.d);
    const k = e && at(e.d, (e.a || {}).id);
    if (!k || !sig) return { error: 'unknown' };
    const d = e.d;
    if (r.userHandle && r.userHandle !== Buffer.from(d.id).toString('base64url')) return { error: 'unknown' };
    let ok = false;
    try {
      ok = crypto.verify(
        'sha256',
        Buffer.concat([s.auth, crypto.createHash('sha256').update(s.raw).digest()]),
        crypto.createPublicKey({ key: b64(k.pk, 1400), format: 'der', type: 'spki' }),
        sig,
      );
    } catch (x) {
      ok = false;
    }
    if (!ok) return { error: 'signature' };
    spend(s.challenge);
    const n = s.auth.readUInt32BE(33),
      warn = (n || k.n) && n <= k.n ? 'counter' : undefined,
      saved = !!k.ends;
    k.n = Math.max(n, k.n);
    k.seen = now();
    delete k.ends;
    delete k.endsBy;
    changed(d.id);
    let was = already(d, Object.assign({}, o, { sure: true }));
    if (!was) was = arrive(d, { rank: k.rank, stand: k.stand, from: k.id }, o);
    else {
      const me = was.a;
      let up = k;
      while (up && up !== me) up = at(d, up.from);
      if (!up && (k.rank < me.rank || (k.rank === me.rank && k.stand < me.stand))) {
        me.rank = k.rank;
        me.stand = k.stand;
        me.from = k.id;
      }
    }
    proofs.set(was.a, { k: k.id, at: now() });
    return Object.assign(was, { warn, saved });
  }
  // the passkey that this page has proved a moment ago
  function proof(d, me) {
    const p = proofs.get(me);
    return p && p.at + T.PROOF > now() ? at(d, p.k) : undefined;
  }

  // 80 random bits for paper, shown once. The code that this page made before goes, by the law of strength
  function codeMake(id, meId) {
    const d = people.get(id),
      me = at(d, meId);
    if (!me || me.kind !== 'page') return null;
    for (const c of d.l.filter((a) => a.kind === 'code' && a.from === me.id)) cut(id, meId, c.id);
    const s = secret(16, PAPER),
      a = add(d, { kind: 'code', h: sha(s), rank: me.rank, from: me.id });
    return { code: s.match(/.{4}/g).join('-'), a };
  }
  // Only wrong codes count, ten an hour from one address (for IPv6 from one network). The ceiling for all is high on purpose: 80 bits can
  // not be guessed, and with a low one a stranger could keep everybody else from coming back
  function tooMany(ip, wrong) {
    const t = now(),
      net = String(ip || '').includes(':') ? String(ip).split(':').slice(0, 4).join(':') : String(ip || '');
    let no = false;
    for (const [k, max] of [
      ['ip ' + net, MAX.TRIES],
      ['all', MAX.ALLTRIES],
    ]) {
      let v = tries.get(k);
      if (!v || v.until <= t) v = { n: 0, until: t + HOUR };
      if (wrong) {
        v.n++;
        tries.set(k, v);
      } else if (v.n >= max) no = true;
    }
    return no;
  }
  // a code works once; the page gets a new one with the answer (next)
  function codeIn(text, o = {}) {
    if (tooMany(o.ip)) return { error: 'slow' };
    const s = typed(text);
    if (s.length !== 16) return { error: 'short' };
    const e = ix.get('c' + sha(s));
    if (e && e.a && e.a.ends && e.a.ends <= now()) tidy(e.d);
    const c = e && at(e.d, (e.a || {}).id),
      used = e && !c && e.t && e.t.why === 'used' ? e.t : null;
    if (!c && !(used && ghost(e.d, used.used))) {
      tooMany(o.ip, true);
      return used ? { error: 'used', id: e.d.id, at: used.at } : { error: 'unknown' };
    }
    const d = e.d;
    const was = already(d, o);
    if (was) return was;
    const rank = c ? c.rank : used.rank,
      from = c ? c.from : used.from;
    let t = used;
    if (c) {
      drop(d, c, 'used');
      t = d.t[d.t.length - 1];
      t.rank = rank;
      t.from = from;
    }
    const r = arrive(d, { rank, from: at(d, from) ? from : '' }, o);
    t.used = r.a.id;
    return Object.assign(r, { next: codeMake(d.id, r.a.id).code });
  }

  // ---------- who is connected, and who may disconnect whom ----------
  const settled = (a) => a.made + SETTLE <= now(),
    over = (rank, stand, a) =>
      rank !== a.rank ? rank < a.rank : isChat(a) || stand < a.stand || (stand === a.stand && a.kind !== 'page');
  // '' no, 'now', or 'later': it goes after SETTLE when nobody uses it until then
  function may(d, me, a) {
    if (!me || !a || me.kind !== 'page') return '';
    if (me === a) return 'now';
    const k = proof(d, me);
    if (k && (a === k || a.from === k.id || (k.from === a.id && settled(k)))) return 'now';
    const up = k && (k.rank < me.rank || (k.rank === me.rank && k.stand < me.stand)) ? k : me;
    if (!over(up.rank, up.stand, a)) return '';
    return isWay(a) &&
      settled(a) &&
      (a.from === me.id || me.from === a.id || !a.from) &&
      a.rank === up.rank &&
      !(k && over(k.rank, k.stand, a))
      ? 'later'
      : 'now';
  }
  // out: the numbers of what is gone (for "also undo what it did"), later: what goes at the time "when" unless it is used
  function cut(id, meId, aId) {
    const d = people.get(id);
    if (d) tidy(d);
    const me = at(d, meId),
      a = at(d, aId);
    if (!me || me.kind !== 'page') return { error: 'page' };
    if (!a) return { error: 'gone' };
    if (me === a) {
      drop(d, a, 'left', me.id);
      return { out: [a.id], later: [], left: true };
    }
    const k = proof(d, me);
    if (!may(d, me, a)) return { error: 'earlier', when: k && k.from === a.id ? k.made + SETTLE : undefined };
    const gone = [],
      late = [],
      stay = [];
    // first all is looked at, then it happens: with the passkey gone its pages would look like strangers
    const go = (x) => {
      const v = x === me || (x === k && x !== a) ? '' : may(d, me, x);
      (v === 'now' ? gone : v ? late : stay).push(x);
      if (v) for (const c of d.l) if (c.from === x.id) go(c);
    };
    go(a);
    for (const x of gone) {
      for (const o of d.d.filter((q) => q.from === x.id)) shut(d, o);
      drop(d, x, 'out', me.id);
    }
    for (const x of stay) x.from = '';
    for (const x of late) {
      if (x !== a) x.from = '';
      if (!x.ends) {
        x.ends = now() + SETTLE;
        x.endsBy = me.id;
      }
    }
    changed(id);
    return { out: gone.map((x) => x.id), later: late.map((x) => ({ id: x.id, when: x.ends })) };
  }
  // for the panel, pages only. can: now, later or ''; from what time on it can be, when the passkey of this page is still too young
  function list(id, meId) {
    const d = people.get(id);
    if (d) tidy(d);
    const me = at(d, meId);
    if (!me || me.kind !== 'page') return null;
    const k = proof(d, me),
      news = new Set(fresh(id, meId).map((a) => a.id));
    return d.l.map((a) => ({
      id: a.id,
      kind: a.kind,
      no: a.no,
      label: a.label,
      made: a.made,
      seen: a.seen,
      from: a.from,
      me: a === me || undefined,
      first: a.rank <= d.born || undefined,
      can: may(d, me, a),
      when: k && k.from === a.id && !settled(k) ? k.made + SETTLE : undefined,
      ends: a.ends,
      fresh: news.has(a.id) || undefined,
    }));
  }
  // What came into this world and this page or chat should tell its person. It is read from the accesses themselves: a flood of letters
  // can not wash it away. A page that came through the own door is told too: the link may have been read by somebody else. A line for a chat that this page gave out itself is told to it only when it comes to life more than an hour later: then it may have lain somewhere. It is told until a page that could disconnect it says "that was me", or for a week
  function fresh(id, meId) {
    const d = people.get(id),
      me = at(d, meId),
      t = now();
    if (!me) return [];
    return d.l
      .filter(
        (a) =>
          a !== me &&
          !a.ok &&
          (a.seen || isWay(a)) &&
          a.id !== me.from &&
          (a.from !== me.id || a.late || a.kind === 'page') &&
          a.made + T.NEWS > t &&
          (a.made > me.made || me.rank < a.rank || (!!a.late && a.from === me.id)),
      )
      .map((a) => ({ id: a.id, kind: a.kind, no: a.no, label: a.label, at: a.came || a.made, from: a.from }));
  }
  // the same for a chat, every one told only once
  function tell(id, meId) {
    const me = at(people.get(id), meId),
      told = (me && me.told) || [],
      l = fresh(id, meId).filter((a) => !told.includes(a.id));
    if (l.length) {
      me.told = told.concat(l.map((a) => a.id)).slice(-20);
      changed(id);
    }
    return l;
  }
  function mine(id, meId, aId) {
    const d = people.get(id),
      a = at(d, aId);
    if (!may(d, at(d, meId), a)) return false;
    a.ok = 1;
    changed(id);
    return true;
  }
  // is there a passkey or a code; and which ways are left for this person without the access x
  function kept(id) {
    const d = people.get(id);
    return !!d && d.l.some((a) => isWay(a) && !a.ends);
  }
  function ways(id, x) {
    const d = people.get(id),
      l = d ? d.l.filter((a) => a.id !== x && !a.ends) : [];
    return {
      pages: l.filter((a) => a.kind === 'page' && a.seen).length,
      chats: l.filter((a) => isChat(a) && a.seen).length,
      kept: l.some(isWay),
      last: Math.max(0, ...l.filter(isChat).map((a) => a.seen)),
    };
  }
  // may the page meId take back what the access x did, also when x is gone already (law 6)
  function above(id, meId, x) {
    const d = people.get(id),
      me = at(d, meId);
    if (!me || me.kind !== 'page') return false;
    if (x === me.id) return true;
    const k = proof(d, me),
      rank = k ? Math.min(k.rank, me.rank) : me.rank,
      a = at(d, x) || d.t.find((t) => t.id === x);
    // from the time before there were accesses, or so long ago that nobody knows it any more
    if (!a || a.rank === undefined) return rank <= d.born;
    if (!may(d, me, a)) return false;
    return !(isChat(a) && a.up !== undefined && a.from !== me.id && a.up < rank);
  }
  // everybody who is or was here, for the names in the diary: who came when, let in by whom, and who went when
  function hands(id, meId) {
    const d = people.get(id);
    return d
      ? [...d.l, ...d.t]
          .filter((a) => a.kind !== 'guest')
          .map((a) => ({
            id: a.id,
            kind: a.kind,
            no: a.no,
            label: a.label,
            me: a.id === meId || undefined,
            from: a.via || a.from || undefined,
            came: isWay(a) ? a.made : a.came || (a.seen ? a.made : undefined),
            out: a.why ? a.at : undefined,
            why: a.why,
            by: a.by,
          }))
      : [];
  }
  function label(id, aId, text) {
    const a = at(people.get(id), aId);
    if (a && text && text !== 'chat' && a.label !== text) {
      a.label = text;
      changed(id);
    }
  }

  return {
    site: S,
    newKey: () => secret(),
    open,
    save,
    forget,
    sweep,
    who,
    begins,
    known,
    guest,
    invite,
    openInvite,
    waits,
    step,
    state,
    born,
    hand,
    returns,
    chat,
    door,
    enter,
    move,
    passOptions,
    passMake,
    askOptions,
    passIn,
    codeMake,
    codeIn,
    cut,
    list,
    fresh,
    tell,
    mine,
    kept,
    ways,
    above,
    hands,
    label,
    people,
    invites,
  };
}
module.exports = { create, site, chatLabel, pageLabel, typed, sha, T, MAX };
