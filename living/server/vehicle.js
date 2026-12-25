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
  SHOWS = ['shots', 'boom', 'smoke'],
  HOW =
    'ride says how a thing moves when somebody sits down in it: ride: "boat", or ride: { like: "boat", top: 1.4, grip: .6, who: "friends", acts: ["anchor", "horn"] }. like: ' +
    Object.keys(Rides.RIDES).join(', ') +
    ` or drone. Shares of the usual one, 1 is as usual: with wheels ${Rides.words('car')}, and drive: front, rear or all; with a hull ${Rides.words('boat')}; in space and under water ${Rides.words('ship')}. who: everybody, friends or nobody; acts: the names of two buttons for its program.`;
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
    odd = [],
    { kind: _, who, acts: names, view, show, ...shares } = o;
  // a drone flies with what its pilot has set, so nobody else can change that
  const T = like === 'drone' ? null : Rides.tune({ ...shares, like });
  if (T) {
    if (T.cut.length) notes.push(`${name}: too much for ride, brought to the limit: ${T.cut.join(', ')}`);
    odd.push(...T.odd);
    for (const k of Object.keys(T.taken)) if (T.taken[k] !== 1) ride[k] = T.taken[k];
  } else {
    const l = Object.keys(shares).filter((k) => k !== 'like' && Object.hasOwn(o, k));
    if (l.length)
      notes.push(
        `${name}: ${l
          .slice(0, 6)
          .map((k) => clean(k, 20))
          .join(', ')} left out, a drone flies with the settings of its pilot`,
      );
  }
  if (odd.length)
    notes.push(
      `${name}: the game does not know ${odd
        .slice(0, 6)
        .map((k) => `"${clean(k, 20)}"`)
        .join(', ')} in ride, nothing came of it. ${HOW}`,
    );
  ride.who = WHO.includes(who) ? who : 'everybody';
  if (who !== undefined && ride.who !== who)
    notes.push(`${name}: who in ride is everybody, friends or nobody. Everybody may drive it now`);
  const acts = (Array.isArray(names) ? names : typeof names === 'string' ? [names] : [])
    .map((a) => clean(a, 24))
    .filter(Boolean);
  if (acts.length > 2)
    notes.push(`${name}: a vehicle has two buttons, "${acts[2]}" and what comes after it was left out`);
  if (acts.length) ride.acts = acts.slice(0, 2);
  // where its driver looks from at first, and what the page shows at once when one of the two buttons is pressed, before any program has heard of it
  if (view === 'inside') ride.view = view;
  const shown = (Array.isArray(show) ? show : [show]).slice(0, 2).map((s) => (SHOWS.includes(s) ? s : ''));
  if (shown.some(Boolean)) ride.show = shown;
  ride.size = body(t.look);
  const [w, h, l] = body(t.look, [1e3, 1e3, 1e3]);
  if (Math.max(w, l) > LONG || h > TALL)
    notes.push(
      `${name} is ${Math.max(w, l)} steps long and ${h} high: in the worlds of others it is drawn smaller while somebody drives it there, up to ${LONG} by ${LONG} steps and ${TALL} high it keeps its size`,
    );
  return { ride, notes };
}
// which other vehicles may come on the road or through the gates of a player. like: the one of the maker, also: the word of the maker. Without a word everything
// that can move there, false: only that of the maker. Gives nothing for all of them
function others(like, also, note) {
  const all = Rides.guests(like);
  if (also === undefined || also === true) return undefined;
  const l = also === false ? [] : (Array.isArray(also) ? also : [also]).map((k) => Rides.kind(k || '-')),
    ok = all.filter((k) => l.includes(k));
  if (l.some((k) => k !== like && !all.includes(k)))
    note(`also says which other vehicles may come: of ${all.join(', ')}, or false for none`);
  return ok.length === all.length ? undefined : ok;
}
// the same as a sentence for the maker
function besides(like, also) {
  const l = also || Rides.guests(like);
  if (!l.length) return `Nobody else may come than ${like}, as it is written (also).`;
  return `Others may come too, each kind with best times of its own: ${l.join(', ')}${like === 'drone' ? '; what drives or swims passes under the gates' : ''} (also: false keeps them away).`;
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

module.exports = { read, told, guess, most, others, besides, body, LONG, HOW };
