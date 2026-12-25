// The board of a problem as it stands in the world of the one who brought it: a notice board with a lamp, and beside it the one who has the trouble.
// It is an ordinary move, written here instead of by an AI, with the field "problem" that says which card it shows. What is on it follows what
// happens: nobody has looked yet, how many are at work, what came last, and the tower on top of it, that grows with the work: a floor with a
// name for every step that is done, bars on the mast for those that are missing, so that one sees from afar how far it is. A solved one has all
// its floors, with the names of all who took part, and the lamp shines, for good. The words were cleaned in problems.js and go in as
// strings of JSON, so no word of a player can become a part of the program.
'use strict';
const WOOD = '#8a5a34',
  DARK = '#5d3a20',
  PAPER = '#fbf3dc',
  INK = '#2b2d42',
  COATS = ['#3a6fb0', '#b0563a', '#3a8f6b', '#8a5bb0', '#b08a2e', '#b03a6b'],
  FLAGS = ['#ff6b6b', '#ffd34d', '#4dc98f', '#5bb8ff', '#c78bff'],
  SKIN = ['#f0c9a8', '#d9a47a', '#8d5a3b'];
const HEAD = {
    back: 'LOOKING FOR THE RIGHT WORDS',
    sleeping: 'RESTING. WHO WAKES IT UP?',
    known: 'KNOWN ALREADY',
    solved: 'SOLVED!',
    closed: 'CLOSED',
    hidden: 'THIS BOARD RESTS',
    open: 'WHO HELPS?',
  },
  LAMP = { new: '#9fb4c8', open: '#ffd34d', solved: '#fff3a0' };
// a title in at most three lines, cut between words
function lines(s, n, max) {
  const out = [''];
  for (const w of String(s || '').split(' ')) {
    const l = out[out.length - 1];
    if (!l || l.length + 1 + w.length <= n) out[out.length - 1] = (l ? l + ' ' : '') + w.slice(0, 38);
    else out.push(w.slice(0, 38));
  }
  if (out.length > max) {
    out.length = max;
    out[max - 1] = out[max - 1].slice(0, 34) + ' ...';
  }
  return out;
}
const cut = (s, n) =>
  String(s).length > n
    ? String(s)
        .slice(0, n - 4)
        .trimEnd() + ' ...'
    : String(s);
function look(v) {
  const l = [
    [-3.3, 0, 0, 0.3, 5.2, 0.3, DARK],
    [3.3, 0, 0, 0.3, 5.2, 0.3, DARK],
    [0, 1.1, 0, 6.9, 3.9, 0.22, WOOD],
    [0, 5.05, 0, 7.4, 0.28, 0.9, DARK],
    [0, 1.35, 0.13, 6.4, 2.45, 0.05, PAPER],
  ];
  const head =
      v.state === 'new'
        ? v.looks
          ? 'ONE HAS LOOKED AT IT. WHO ELSE?'
          : v.house
            ? 'WHO LOOKS FROM ANOTHER HOUSE?'
            : 'NOBODY HAS LOOKED AT IT YET'
        : HEAD[v.state] || 'WHO HELPS?',
    green = v.state === 'solved',
    rest = v.state === 'hidden';
  l.push(
    [0, 4, 0.14, 6.4, 0.85, 0.08, green ? '#2e8b57' : v.state === 'open' ? '#1d4fa0' : '#6b5b7a'],
    [0, 4.12, 0.2, 6, 0.6, 0.04, '#ffffff', 'words', head],
  );
  if (v.state !== 'hidden') {
    const t = lines(v.title, 26, 3),
      h = 0.6;
    t.forEach((s, i) => l.push([0, 3.1 - i * 0.62 - (3 - t.length) * 0.05, 0.18, 6, h - 0.06, 0.03, INK, 'words', s]));
    const who = v.last && v.last.who ? v.last.who : 'Somebody',
      did = v.last
        ? {
            result: ' sent a result',
            step: ' added a step',
            solved: ' said: it helps',
            check: v.last.same ? ' tried it: the same' : ' tried it: not the same',
          }[v.last.k]
        : '',
      foot = v.working
        ? `${v.working} AT WORK ON IT NOW`
        : did
          ? cut(who, 38 - did.length) + did
          : 'YOUR AI CAN HELP HERE',
      own = { closed: 'WHO BROUGHT IT TOOK IT BACK', known: 'THE ANSWER STANDS ON ITS CARD' }[v.state];
    if (!green && v.state !== 'back')
      l.push([0, 1.42, 0.18, 5.8, 0.34, 0.03, v.working ? '#c0392b' : '#7a5634', 'words', own || cut(foot, 40)]);
  }
  // a pinned note at each corner, so that it looks like a board that somebody uses
  l.push([-2.95, 3.55, 0.18, 0.14, 0.14, 0.08, '#ff6b6b'], [2.95, 3.55, 0.18, 0.14, 0.14, 0.08, '#5bb8ff']);
  const lamp = LAMP[v.state] || '#c8c2b0';
  const tall = rest ? 0 : v.tall || 0,
    F = 0.82,
    top = 5.33 + tall * F,
    on = ['new', 'open', 'solved'].includes(v.state) ? 'glow' : '';
  if (tall) l.push([0, 5.33, -0.1, 0.16, tall * F, 0.16, DARK]);
  for (let i = 0; i < tall; i++) {
    const y = 5.33 + i * F,
      w = 3.9 - i * 0.1,
      n = (v.floors || [])[i];
    if (n === undefined) l.push([0, y + F - 0.1, -0.1, 1.5, 0.08, 0.1, DARK]);
    else {
      l.push([0, y, -0.1, w, F - 0.06, 1, green && !n ? '#ffd34d' : FLAGS[i % FLAGS.length], green ? 'glow' : '']);
      if (n) l.push([0, y + 0.11, 0.42, w - 0.3, 0.54, 0.04, PAPER, 'words', cut(n, 24)]);
    }
  }
  // the coins that lie on it, as a small pile with their number
  if (v.coins && !green && !rest) {
    const n = Math.min(9, Math.ceil(v.coins / 10));
    l.push(
      [-1.9, 0, 1, 1.9, 0.6, 0.9, DARK],
      [-1.9, 0.1, 1.46, 1.8, 0.44, 0.03, '#ffd34d', 'words', v.coins + (v.coins === 1 ? ' COIN' : ' COINS')],
    );
    for (let i = 0; i < n; i++)
      l.push([
        -2.3 + (i % 3) * 0.4,
        0.6 + Math.floor(i / 3) * 0.14,
        1 + (i % 2) * 0.08,
        0.34,
        0.12,
        0.34,
        i % 2 ? '#ffd34d' : '#f2b92e',
      ]);
  }
  l.push([0, top, -0.1, green ? 0.8 : 0.5, green ? 0.8 : 0.5, green ? 0.8 : 0.5, lamp, on]);
  // a small flag for everybody who found out what does not work, or half of the way
  const names = rest ? [] : v.flags || [];
  names.slice(0, 8).forEach((n, i) => {
    const k = names.length,
      x = k > 1 ? -3.1 + (6.2 * i) / (k - 1) : 1.6,
      y = 5.33 + (i % 2) * 0.55,
      c = FLAGS[i % FLAGS.length];
    l.push(
      [x, 5.3, -0.2, 0.07, y - 4.2, 0.07, DARK],
      [x + 0.02, y + 0.5, -0.2, 1.45, 0.5, 0.05, c, 'flap', cut(n, 24)],
    );
  });
  if (green) {
    for (let i = 0; i < 9; i++)
      l.push([
        -3.2 + i * 0.8,
        5.12 - Math.abs(Math.sin(i * 1.3)) * 0.12,
        0.5,
        0.18,
        0.18,
        0.18,
        FLAGS[i % 5],
        i % 2 ? 'blink' : 'glow',
      ]);
    l.push(
      [-3.3, 0, 0.9, 0.7, 0.5, 0.7, '#4dc98f'],
      [-3.3, 0.5, 0.9, 0.4, 0.5, 0.4, '#ff9ecb'],
      [3.3, 0, 0.9, 0.7, 0.5, 0.7, '#4dc98f'],
      [3.3, 0.5, 0.9, 0.4, 0.5, 0.4, '#ffd34d'],
      [0, 1.4, 0.2, 5.6, 0.5, 0.03, '#2e8b57', 'words', 'THANK YOU, ALL OF YOU'],
    );
  }
  return l;
}
function person(v) {
  const n = Number(String(v.id).slice(1)) || 0,
    coat = COATS[n % COATS.length],
    skin = SKIN[n % 3],
    hair = ['#3b2a1c', '#c9973c', '#8a8f98', '#1f1f24'][n % 4],
    l = [
      [-0.15, 0, 0, 0.2, 0.5, 0.24, '#2b2d42', 'step'],
      [0.15, 0, 0, 0.2, 0.5, 0.24, '#2b2d42', 'step'],
      [0, 0.45, 0, 0.72, 0.9, 0.46, coat],
      [0, 1.35, 0, 0.44, 0.44, 0.42, skin],
      [0, 1.72, -0.03, 0.5, 0.2, 0.48, hair],
      [0, 1.45, -0.22, 0.48, 0.4, 0.1, hair],
      [-0.1, 1.55, 0.22, 0.06, 0.07, 0.02, '#22242e'],
      [0.1, 1.55, 0.22, 0.06, 0.07, 0.02, '#22242e'],
      [-0.46, 0.62, 0.06, 0.16, 0.62, 0.2, coat],
    ];
  if (v.state === 'solved')
    l.push(
      [0.46, 1.1, 0.06, 0.16, 0.7, 0.2, coat],
      [0.46, 1.75, 0.06, 0.18, 0.18, 0.18, skin],
      [0, 2.25, 0, 0.3, 0.3, 0.3, '#ff6b8b', 'bob'],
    );
  else l.push([0.46, 0.62, 0.16, 0.16, 0.3, 0.5, coat], [0.46, 0.72, 0.5, 0.42, 0.52, 0.05, PAPER]);
  if (['new', 'open', 'back'].includes(v.state)) l.push([0, 2.1, 0, 0.8, 0.8, 0.1, '#ffd34d', 'words', '?']);
  return l;
}
// v: what the desk knows about it now; at: where it stands, counted from the middle of the world
function board(v, at) {
  const J = JSON.stringify,
    title = v.state === 'hidden' ? 'A board that rests' : cut(v.title, 52),
    rests = v.state === 'hidden',
    say = rests
      ? ''
      : {
          solved: 'It is solved. Thank you!',
          known: 'It is solved already. The card says where the answer stands.',
          closed: 'Thank you, I do not need help with this any more.',
        }[v.state] || cut(v.own || 'Can somebody help me with this?', 140);
  return `({
  // The board of the problem ${v.id}. The game keeps it up to date as long as nobody changes it by hand.
  name: ${J(rests ? title : 'Problem: ' + cut(v.title, 46))}, problem: ${J(v.id)},
  things: {
    board: { name: ${J(title)}, at: ${J([at[0], at[1]])}, tr: ${J(rests ? {} : v.tr || {})}, look: ${J(look(v))} },${
      rests
        ? ''
        : `
    asker: { name: ${J(cut(v.who, 38))}, at: ${J([at[0] + (at[0] > 6 ? -4.4 : 4.4), at[1] + 1.2])}, speed: 1, look: ${J(person(v))},
      think(me, w, mem) {
        const near = w.things.find((t) => t.person && dist(me, t) < 7);
        if (near && !(mem.next > w.t)) { mem.next = w.t + 45; return { say: ${J(say)} }; }
        return dist(me, { x: me.base[0], z: me.base[1] }) > .4 ? { go: me.base } : { face: 'south' };
      } },`
    }
  },
})`;
}
// a free place for it in the world of p: in front if there is room, nothing is pushed aside and nothing that stands there is covered, solid or not
function spot(W, p) {
  const h = W.home(p),
    big = (T, k) => Math.max(0.5, Math.min(T[k] || T.ext || 0.5, 10)),
    there = [...W.units.values()].filter(
      (u) => !u.hero && !u.lv && !u.T.person && Math.abs(u.x - h[0]) < 17 && Math.abs(u.z - h[1]) < 17,
    );
  const clear = (x, z) =>
    !there.some(
      (u) =>
        Math.abs(u.x - h[0] - x) < 3.2 + big(u.T, 'ex') &&
        Math.abs(u.z - h[1] - z) < ((W.moves.get(u.m) || {}).problem ? 5 : 1 + big(u.T, 'ez')),
    ); // one board never hides the words of another
  const ok = (x, z, soft) => {
    if (!soft && !clear(x, z)) return false;
    for (let a = -4; a <= 5; a++)
      for (let b = -1; b <= 2; b++) {
        const X = x + (x > 6 ? -a : a),
          Z = z + b;
        if (
          Math.abs(X) > 14 ||
          Math.abs(Z) > 14 ||
          (Math.abs(X) < 3 && Math.abs(Z) < 3) ||
          !W.free(h[0] + X, h[1] + Z, 0)
        )
          return false;
      }
    return true;
  };
  for (const soft of [0, 1])
    for (const z of [8, 6, 10, 4, 11, -5, -8, -11, 2, 0, -2])
      for (const x of [-7, 7, 0, -9, 9, 4, -4]) if (ok(x, z, soft)) return [x, z];
  return [-7, 8]; // a full world: better over a small thing than nowhere
}
module.exports = { board, spot, lines };
