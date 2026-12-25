// The word `ride` of a thing: how it moves when somebody sits down in it. What is too much is made to fit, what the game does not know is left out and said.
// Who sits in it and where it goes is ride.js, how it drives is client/roam.js.
'use strict';
const Rides = require('../client/rides.js'),
  Roam = require('../client/roam.js');
// the body that drives. A castle twenty steps wide looks like one, but goes through a street like a lorry
const BODY = [4, 5, 8],
  LONG = 8, // steps: as long and wide a driven thing may be in the world of somebody else (lands.js), what is bigger is drawn smaller there
  TALL = 12,
  WHO = ['everybody', 'friends', 'nobody'],
  SHARES = ['top', 'acc', 'brake', 'grip', 'turn'],
  HOW =
    'ride says how a thing moves when somebody sits down in it: ride: "boat", or ride: { like: "boat", top: 1.4, grip: .6, who: "friends", acts: ["anchor", "horn"] }. like: ' +
    Object.keys(Rides.RIDES).join(', ') +
    ' or drone; top, acc, brake, grip, turn: shares of the usual one, 1 is as usual; who: everybody, friends or nobody; acts: the names of two buttons for its program.';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  clean = (s, n) =>
    String(s)
      .replace(/[\u0000-\u001f<>]/g, '')
      .trim()
      .slice(0, n);

// how wide, high and long the boxes of a look are, brought to a size that can drive
function body(look, most = BODY) {
  let x = 0,
    y = 0,
    z = 0;
  for (const b of Array.isArray(look) ? look : []) {
    x = Math.max(x, Math.abs(b[0]) + b[3] / 2);
    y = Math.max(y, b[1] + b[4]);
    z = Math.max(z, Math.abs(b[2]) + b[5] / 2);
  }
  return [x * 2, y, z * 2].map((v, i) => +clamp(v || 1, 0.6, most[i]).toFixed(2));
}

// the word `ride` of a thing. t: the thing as laws.js brought it into its limits (name, look, flies). Gives { ride, notes }, or null when it has none.
// Nothing is refused: what the game does not know is left out and said
function read(o, t = {}) {
  if (o === true) o = {};
  if (typeof o === 'string') o = o.trim() && { like: o };
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  const notes = [],
    name = `"${t.name || 'a thing'}"`,
    asked = o.like === undefined ? o.kind : o.like;
  let like = asked === undefined ? '' : Rides.kind(asked);
  if (!like) {
    like = t.flies ? 'ship' : 'car';
    if (asked !== undefined)
      notes.push(`${name}: the game does not know "${clean(asked, 24)}" in ride, it drives like a ${like} now. ${HOW}`);
  }
  const ride = { like },
    odd = Object.keys(o).filter((k) => !['like', 'kind', 'who', 'acts', 'speed', ...SHARES].includes(k)),
    shares = Object.fromEntries(
      [...SHARES, 'speed'].filter((k) => o[k] !== undefined).map((k) => [k === 'speed' ? 'top' : k, o[k]]),
    );
  // a drone flies with what its pilot has set, so nobody else can change that
  const T = like === 'drone' ? null : Rides.tune({ like, ...shares });
  if (T) {
    if (T.cut.length) notes.push(`${name}: too much for ride, brought to the limit: ${T.cut.join(', ')}`);
    odd.push(...T.odd);
    for (const k of SHARES) {
      const base = Rides.RIDES[like][k];
      if (T.V[k] !== base) ride[k] = +(T.V[k] / base).toFixed(3);
    }
  } else if (Object.keys(shares).length)
    notes.push(`${name}: ${Object.keys(shares).join(', ')} left out, a drone flies with the settings of its pilot`);
  if (odd.length)
    notes.push(
      `${name}: the game does not know ${odd
        .slice(0, 6)
        .map((k) => `"${clean(k, 20)}"`)
        .join(', ')} in ride, nothing came of it. ${HOW}`,
    );
  ride.who = WHO.includes(o.who) ? o.who : 'everybody';
  if (o.who !== undefined && ride.who !== o.who)
    notes.push(`${name}: who in ride is everybody, friends or nobody. Everybody may drive it now`);
  const acts = (Array.isArray(o.acts) ? o.acts : typeof o.acts === 'string' ? [o.acts] : [])
    .map((a) => clean(a, 24))
    .filter(Boolean);
  if (acts.length > 2)
    notes.push(`${name}: a vehicle has two buttons, "${acts[2]}" and what comes after it was left out`);
  if (acts.length) ride.acts = acts.slice(0, 2);
  ride.size = body(t.look);
  const [w, h, l] = body(t.look, [1e3, 1e3, 1e3]);
  if (Math.max(w, l) > LONG || h > TALL)
    notes.push(
      `${name} is ${Math.max(w, l)} steps long and ${h} high: in the worlds of others it is drawn smaller while somebody drives it there, up to ${LONG} by ${LONG} steps and ${TALL} high it keeps its size`,
    );
  return { ride, notes };
}
// the fastest such a thing can ever be, in metres in a second. null: the server believes what it believes a drone
const most = (ride) => (ride && ride.like !== 'drone' ? Roam.make(ride).most : null);

// what the answer to a move says about driving: that it can be driven, what was changed, or, for what looks like a vehicle, the one word that makes it drive
const WAY = 'they tap it on the page and press Get in (or key F beside it): keyboard, phone, or their own radio';
function told(types) {
  const l = types.filter((t) => t.ride).slice(0, 6),
    notes = types.flatMap((t) => t.rideNotes || []).slice(0, 8),
    one = l.find((t) => t.ride.who !== 'nobody') || l[0];
  if (l.length)
    return (
      `\nDRIVE: ${l.map((t) => `"${clean(t.name, 40)}" drives like a ${t.ride.like}, ${WHOM[t.ride.who]}`).join('; ')}. Tell your player: ${WAY}. It comes home by itself some minutes after the last one got out.` +
      (one.ride.acts
        ? ` ${one.ride.acts.map((a, i) => `Its button "${a}" (on the screen, key ${i + 1}, or a switch of a radio) reaches think as w.driver.${'ab'[i]}.`).join(' ')}`
        : '') +
      (notes.length ? `\nNOTE: ${notes.join('. ')}` : '')
    );
  for (const t of types) {
    const like = t.item || t.ride ? '' : guess(t);
    if (like)
      return `\nOFFER, one sentence: your player could drive "${t.name}" with keyboard, phone or their own radio. ride: '${like}' in the thing is all it takes.`;
  }
  return '';
}
const WHOM = { everybody: 'everybody may', friends: 'only its owner and their friends', nobody: 'only its owner' };
// a word in the name or the kind of a thing that says it is a vehicle
function guess(t) {
  for (const w of `${t.name} ${t.kind}`.toLowerCase().split(/[^a-z-]+/)) {
    const like = w && Rides.kind(w);
    if (like) return like;
  }
  return '';
}

module.exports = { read, told, guess, most, body, LONG, HOW };
