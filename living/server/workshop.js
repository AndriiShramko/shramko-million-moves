// The boards of the workshop (living/seed/workshop.js): what waits for a helper in the game itself and the problems of the world its keepers have found,
// as boards one can walk up to. The easiest stand in front, each says how long it takes and whether somebody is at it. Only what a keeper wrote into
// the lists (known.json, jobs.json) stands here, never the words of a player. The boards are drawn anew when the list changes.
'use strict';
const { lines } = require('./board.js');
const WOOD = '#7a5634',
  DARK = '#4a3524',
  PAPER = '#fdf8ea',
  INK = '#2b2d42',
  BRASS = '#e0b84c',
  HEAD = { game: '#1f7a6d', world: '#1d4fa0', check: '#6b5b7a' },
  LAMP = { easy: '#8be08b', middle: '#ffd34d', hard: '#ff9a5b' };
// where they stand, counted from the middle of the yard: two rows along the way to the house, the easiest at the gate
const SPOTS = [
    [-9, 9],
    [9, 9],
    [-9, 1],
    [9, 1],
    [-9, -7],
  ],
  IDEA = [9, -7],
  MANY = SPOTS.length,
  WORLDS = 2,
  NAMES = 4,
  WAIT = 60000;
// l: the open ones, the easiest first (works.js, sorted), without those that are never over: they lead to a page, not to a piece of work.
// At most two of them are problems of the world, so that the game itself has room, and the other way round
function pick(l) {
  l = l.filter((j) => /^(?:known|job)\//.test(j.ref) && !j.go);
  const world = l.filter((j) => j.kind !== 'game'),
    game = l.filter((j) => j.kind === 'game'),
    n = Math.min(world.length, Math.max(WORLDS, MANY - game.length)),
    put = new Set([...game.slice(0, MANY - n), ...world.slice(0, n)]);
  return l.filter((j) => put.has(j));
}
const frame = (head, words) => [
  [-3.3, 0, 0, 0.3, 4.9, 0.3, DARK],
  [3.3, 0, 0, 0.3, 4.9, 0.3, DARK],
  [0, 1.1, 0, 6.9, 3.8, 0.22, WOOD],
  [0, 4.9, 0, 7.5, 0.26, 1, DARK],
  [0, 5.16, 0, 6.5, 0.2, 0.7, WOOD],
  [0, 1.35, 0.13, 6.4, 2.45, 0.05, PAPER],
  [0, 3.95, 0.14, 6.4, 0.8, 0.08, head],
  [0, 4.05, 0.2, 6, 0.58, 0.04, '#ffffff', 'words', words],
];
function board(j) {
  const t = lines(j.title, 26, 3),
    l = frame(HEAD[j.kind] || HEAD.game, `ABOUT ${j.minutes} MINUTES`);
  t.forEach((s, i) => l.push([0, 3.1 - i * 0.62 - (3 - t.length) * 0.05, 0.18, 6, 0.54, 0.03, INK, 'words', s]));
  l.push(
    [
      0,
      1.42,
      0.18,
      5.8,
      0.34,
      0.03,
      j.hands ? '#c0392b' : '#7a5634',
      'words',
      j.hands ? `${j.hands} AT WORK ON IT NOW` : 'YOUR AI CAN HELP HERE',
    ],
    [2.7, 5.36, 0, 0.5, 0.5, 0.5, LAMP[j.hard] || LAMP.middle, 'glow'],
  );
  // a hammer for the game itself, a little globe for the world outside
  if (j.kind === 'game') l.push([-2.7, 5.36, 0, 0.16, 0.9, 0.16, WOOD], [-2.7, 6.1, 0, 0.9, 0.34, 0.34, '#8d99a6']);
  else
    l.push(
      [-2.7, 5.36, 0, 0.16, 0.3, 0.16, DARK],
      [-2.7, 5.66, 0, 0.8, 0.8, 0.8, '#4aa3df', 'spin'],
      [-2.7, 5.86, 0, 0.84, 0.3, 0.84, '#4dc98f', 'spin'],
    );
  return l;
}
const idea = () => [
  ...frame('#b0563a', 'WHAT IS MISSING HERE?'),
  [0, 2.95, 0.18, 6, 0.54, 0.03, INK, 'words', 'TELL IT TO YOUR AI'],
  [0, 2.3, 0.18, 6, 0.54, 0.03, INK, 'words', 'IN YOUR OWN WORDS'],
  [-2.2, 1.45, 0.2, 0.5, 0.5, 0.04, '#ffd34d'],
  [0, 1.45, 0.2, 0.5, 0.5, 0.04, '#5bb8ff'],
  [2.2, 1.45, 0.2, 0.5, 0.5, 0.04, '#ff9ecb'],
  [0, 5.36, 0, 0.6, 0.6, 0.6, '#fff3a0', 'glow'],
];
// the house at the end of the way, open in front, with the names of those whose work is in the game for everybody
function house(names) {
  const l = [
    [-4.3, 0, 0, 0.5, 4.2, 5, '#a9743f'],
    [4.3, 0, 0, 0.5, 4.2, 5, '#a9743f'],
    [0, 0, -2.3, 8.6, 4.2, 0.4, '#b5804a'],
    [0, 4.2, 0, 10, 0.4, 6, '#7a4a2a'],
    [0, 4.6, 0, 8, 0.5, 4.8, '#8a5632'],
    [0, 5.1, 0, 5.4, 0.5, 3.4, '#7a4a2a'],
    [0, 5.6, 0, 2.6, 0.4, 2, '#8a5632'],
    [3, 5, -1, 0.8, 1.8, 0.8, '#8d8a84'],
    [0, 0, -1.2, 5.6, 0.9, 1.3, '#8a5a34'],
    [0, 0.9, -1.2, 5.8, 0.14, 1.5, '#c79a5b'],
    [-1.6, 1.04, -1.1, 0.9, 0.24, 0.3, '#8d99a6'],
    [0.4, 1.04, -1.3, 0.24, 0.5, 0.24, '#c0392b'],
    [1.6, 1.04, -1.1, 0.7, 0.34, 0.5, BRASS],
    [-2.9, 2.6, -2, 0.12, 1, 0.1, '#8d99a6'],
    [-2.3, 2.6, -2, 0.12, 0.8, 0.1, '#8d99a6'],
    [2.4, 2.4, -2, 1, 1, 0.1, BRASS, 'spin'],
    [-3.7, 3.2, 2.3, 0.4, 0.5, 0.4, '#ffe2a0', 'glow'],
    [3.7, 3.2, 2.3, 0.4, 0.5, 0.4, '#ffe2a0', 'glow'],
  ];
  if (names.length) {
    l.push(
      [0, 4.7, 2.75, 8.4, 0.5 + names.length * 0.55, 0.16, WOOD],
      [0, 4.7 + names.length * 0.55, 2.85, 8, 0.44, 0.04, '#fff3a0', 'words', 'THEY MADE THE GAME BETTER'],
    );
    names.forEach((n, i) =>
      l.push([0, 4.74 + (names.length - 1 - i) * 0.55, 2.85, 7.6, 0.48, 0.04, '#ffffff', 'words', n]),
    );
  }
  return l;
}
// the things of the workshop. v: { list, names }; what the program of the seed gets as JSON
function things(v) {
  const o = {
    house: { name: 'House of the workshop', hp: 300, at: [0, -9], tr: {}, look: house(v.names) },
    idea: { name: 'What is missing here?', hp: 200, at: IDEA, tr: {}, look: idea() },
  };
  v.list.forEach((j, i) => {
    o['job' + (i + 1)] = {
      name: String(j.title).slice(0, 40),
      hp: 200,
      at: SPOTS[i],
      tr: Object.fromEntries(
        Object.entries(j.said || {})
          .filter((e) => e[1].title)
          .map(([k, t]) => [k, t.title]),
      ),
      look: board(j),
    };
  });
  return o;
}

class Shop {
  // o: W() the world, works (works.js), code(things as JSON) the text of the seed with them
  constructor(o) {
    this.o = o;
    this.sum = '';
    this.at = 0;
    this.now = o.now || Date.now;
    this.refs = [];
  }
  view() {
    const w = this.o.works();
    return {
      list: pick(w.sorted()).map((j) => ({
        ref: j.ref,
        kind: j.kind,
        title: j.title,
        said: j.said,
        minutes: j.minutes,
        hard: j.hard,
        hands: w.hands(j.ref).length,
      })),
      names: [
        ...new Set(
          w
            .finished()
            .map((j) => j.by)
            .filter(Boolean),
        ),
      ]
        .slice(0, NAMES)
        .map((n) => String(n).slice(0, 34)),
    };
  }
  // the JSON for the seed; from now on this is what stands there
  json() {
    const v = this.view();
    this.sum = JSON.stringify(v);
    this.at = this.now();
    this.refs = v.list.map((j) => j.ref);
    return JSON.stringify(things(v));
  }
  // called every few seconds: something has changed, the boards are made anew, at most once a minute
  sweep() {
    if (this.now() - this.at < WAIT) return false;
    const W = this.o.W(),
      p = W.players.get('npc-workshop');
    this.at = this.now();
    if (!p || JSON.stringify(this.view()) === this.sum) return false;
    const old = W.mine(p.id)[0],
      r = W.make(p, this.o.code(), { quiet: true, id: 's-workshop-' + this.now(), replace: old && old.id });
    if (r.error) console.log('seed workshop', r.error);
    return !r.error;
  }
}
module.exports = { Shop, pick, things, MANY };
