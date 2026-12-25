// The word `elsewhere` of a move, and every address on another server that a player gives (docs/beyond.md). Here an address is only read and checked: this
// server never opens one, only the browser of a visitor does. What is read here is hostile until it has passed host().
'use strict';
const { PUBLIC, REPO } = require('./where.js'),
  { text } = require('./laws.js'),
  HOSTS = require('./hosts.json');
const LONG = 300, // signs of an address
  // names that never lead to a public server, and services whose names stand for any number one writes into them
  INSIDE =
    /(^|\.)(localhost|local|localdomain|internal|intranet|private|corp|home|lan|test|example|invalid|onion|alt|arpa|nip\.io|sslip\.io|xip\.io|localtest\.me|lvh\.me)$/,
  NAME = /^(?=.{4,253}$)(?:[a-z0-9_](?:[a-z0-9_-]{0,61}[a-z0-9_])?\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]{1,59})$/;
// the site this page belongs to. A page on any name of it counts as "the same site" for a browser, so the names beside ours are refused as well
const site = (url) => {
    const n = new URL(url).hostname;
    return NAME.test(n) ? n.split('.').slice(-2).join('.') : n;
  },
  OURS = [...HOSTS.ours, site(PUBLIC)],
  below = (name, top) => name === top || name.endsWith('.' + top);
const listed = (name, kind) =>
  HOSTS[kind].some((h) =>
    h.startsWith('*.') ? name.split('.').slice(1).join('.') === h.slice(2) : name === h.toLowerCase(),
  );

// Is this an address that the browser of a visitor may open? kind: the list of hosts.json that counts, `models` or `worlds`.
// { ok: true, why: '', host, known, url, origin }, or { ok: false, why } with a sentence for the AI. url is the address as a browser reads it: only this
// one is kept and handed on, never the text that came in, because the two can mean different servers
function host(url, kind = 'models') {
  const no = (why) => ({ ok: false, why, host: '', known: false });
  if (typeof url !== 'string' || !url)
    return no('The address is missing: give url, like "https://name.github.io/my-city/".');
  if (url.length > LONG) return no(`The address is longer than ${LONG} signs: use a shorter one.`);
  // a browser drops tabs and line breaks and takes \ for /, so an address with one of them reads differently than it looks
  if (/[\s\\\p{C}]/u.test(url))
    return no('The address has a space, a line break, a \\ or an invisible sign in it: write it without.');
  if (!/^https:\/\/[^/?#]/i.test(url))
    return no('Only an address that begins with https:// works: every free static host gives one.');
  let u;
  try {
    u = new URL(url);
  } catch {
    return no('This can not be read as an address. It looks like "https://name.github.io/my-city/".');
  }
  if (u.username || u.password || /^https:\/\/[^/?#]*@/i.test(url))
    return no(
      'There is a user or a password in the address, and every visitor would read it: give the address without.',
    );
  if (u.port) return no('Only the usual port of https works: put the page behind a name without a :number.');
  const name = u.hostname;
  if (name.startsWith('[') || /^[\d.]+$/.test(name))
    return no('The address is a number, and only a real name works: a free static host or a tunnel gives one.');
  if (INSIDE.test(name.replace(/\.$/, '')) || !name.includes('.'))
    return no(
      'This name does not lead to a public server, so no visitor could reach it: a free static host or a tunnel gives a public name.',
    );
  if (name.endsWith('.')) return no('The name ends with a dot: write it without.');
  if (!NAME.test(name))
    return no('This is not a real name of a server: letters, numbers and dots, like "name.github.io".');
  if (OURS.some((o) => below(name, o)))
    return no('This is the site of the game itself, and nothing of a player may stand there: use a host of your own.');
  u.hash = '';
  if (u.href.length > LONG)
    return no(`The address is longer than ${LONG} signs once a browser has read it: use a shorter one.`);
  return { ok: true, why: '', host: name, known: listed(name, kind), url: u.href, origin: u.origin };
}

// ---------- the word of a move ----------
const HOW =
    "elsewhere: { url: 'https://name.github.io/my-city/', name: 'Night city', kind: 'web' or 'stream', mb: 180 (what a visitor downloads), seats: 0 (how many at once, 0 is no limit) }",
  MOST = { mb: 20000, seats: 1000 };
const whole = (v, most) => Math.min(most, Math.max(0, Math.round(Number(v)) || 0));
// o: the word as the player wrote it. Gives { elsewhere, notes }; elsewhere is null when it can not stand, and the first note says why
function read(o) {
  const no = (why) => ({ elsewhere: null, notes: [`elsewhere was left out: ${why}`] });
  if (o === undefined || o === null) return { elsewhere: null, notes: [] };
  if (typeof o !== 'object' || Array.isArray(o)) return no(`it is written like this: ${HOW}`);
  const h = host(o.url, 'worlds'),
    kind = o.kind === undefined ? 'web' : o.kind,
    mb = whole(o.mb, MOST.mb),
    seats = whole(o.seats, MOST.seats),
    notes = [];
  if (!h.ok) return no(h.why);
  if (kind !== 'web' && kind !== 'stream')
    return no(
      "kind is 'web' (it runs in the browser of the visitor) or 'stream' (a video from a graphics card of the owner).",
    );
  if (kind === 'stream' && !seats)
    return no(
      'a stream needs seats, how many may be in at once: every seat costs its owner money. Say for example seats: 2.',
    );
  if (kind === 'web' && !mb)
    notes.push(
      'elsewhere: say in mb how many megabytes a visitor downloads; until then they read that nobody has said it',
    );
  return {
    elsewhere: {
      url: h.url,
      origin: h.origin,
      host: h.host,
      known: h.known,
      name: text(o.name, 60).trim() || h.host,
      kind,
      mb,
      seats,
    },
    notes,
  };
}
// the move that says where this inner world runs: the newest one that has the word
function of(world) {
  let best = null;
  for (const m of world.moves.values())
    if (m.elsewhere && (!best || m.at > best.at || (m.at === best.at && m.ord > best.ord))) best = m;
  return best;
}
// may this player be shown the frame: the owner and their friends always, a stranger only when a keeper has looked at the host. Whether they may be in
// the world at all is asked before, in spaces.js
const sight = (world, p, m) => !!p && (m.elsewhere.known || p.id === world.id || world.folk.friendly(p.id, world.id));
// what changes when the page behind the frame is another one: a visitor who is in it has to be asked anew then
const sign = (m) => `${m.id}.${m.rev || 1}`;
// what the page of this player gets with the place. A stranger who may not see the frame reads the name and the host, and gets no address
function shown(world, p) {
  const m = of(world);
  if (!m) return undefined;
  const { url, origin, host: at, name, kind, mb, seats } = m.elsewhere,
    all = { sig: sign(m), name, host: at };
  return sight(world, p, m) ? { ...all, url, origin, kind, mb, seats: seats || undefined } : { ...all, shut: true };
}

// ---------- what an AI reads ----------
const LIST = `${REPO}/blob/main/living/server/hosts.json`;
const strangers = (e) =>
  e.known
    ? `The host ${e.host} is on the list of the game, so strangers see it too when the world is open to all.`
    : `The host ${e.host} is not on the list of the game: your person and their friends see it, a stranger reads one sentence instead, also when the world is open to all. A keeper looks at a host and puts it on the list by pull request: ${LIST}`;
// for whoever is in the world. q puts words of players into quotes
function line(world, p, q) {
  const m = of(world);
  if (!m) return '';
  const e = m.elsewhere,
    mine = world.id === p.id;
  if (!sight(world, p, m))
    return `THIS WORLD RUNS ELSEWHERE: ${q(e.name)} on ${e.host}, a server that nobody of the game has looked at. Your person sees a sentence instead of it, because they are no friend of the owner. What is named here is all that they can see.`;
  return `THIS WORLD RUNS ELSEWHERE: ${q(e.name)} on ${e.host}, ${e.kind === 'stream' ? 'a video from a graphics card there' : `a program in the browser${e.mb ? `, about ${e.mb} MB` : ''}`}${e.seats ? `, for ${e.seats} at once` : ''} (move ${m.id}). Your person walks in it on their page; you can not see into it, and look, photo and around show only what stands here with us. It is no page of the game: it never needs a key or a password.${mine ? ' ' + strangers(e) : ''}`;
}
// after the owner has made it
const told = (m) =>
  m.elsewhere
    ? `\nELSEWHERE: this inner world opens ${m.elsewhere.url} in a frame now, with a bar of the game above it. Our server has not opened the address, so nobody has tried it: ask your person to go in and look. That page has to allow a frame (no X-Frame-Options, no frame-ancestors against it), and it may load only once. ${strangers(m.elsewhere)}`
    : '';

module.exports = { host, read, of, sight, sign, shown, line, told, strangers, HOW };
