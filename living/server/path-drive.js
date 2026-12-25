// What next says about driving and racing: a part of the steps in path.js, written the same way
'use strict';
const { guess } = require('./vehicle.js'),
  Track = require('./track.js');
const name = (s) => '"' + String(s || '').replace(/"/g, '') + '"';
// what the things of a player (types) say about it: does one of them drive, and which one looks as if it should
function vehicles(types) {
  const l = types.filter((t) => !t.item);
  if (l.some((t) => t.ride)) return { drives: true, could: null };
  const t = l.find((t) => guess(t));
  return { drives: false, could: t ? { name: t.name, like: guess(t) } : null };
}
// the last race and the last track among their moves (l), each with the link that leads to its start
function courses(l, base) {
  const r = l.filter((m) => m.race && !m.race.draft && m.race.who !== 'nobody').pop(),
    t = l.filter((m) => m.track && !m.track.race).pop();
  return {
    raced: l.some((m) => m.race || m.track),
    run: r ? { id: r.race.id, name: r.race.name, who: r.race.who, link: `${base}/world/?race=${r.race.id}` } : null,
    lap: t ? { id: t.id, name: t.track.name, link: Track.link(base, t) } : null,
  };
}
const DRIVING = [
  // what they built can be driven by themselves (vehicle.js): about the thing that looks like it, or in general to somebody who has flown, once
  {
    id: 'drive',
    likes: ['play', 'dream', 'build'],
    once: 1,
    due: (c) => c.n >= 2 && (!!c.could || c.flew),
    done: (c) => c.drives,
    say: (c) =>
      c.could
        ? `You could sit down in ${name(c.could.name)} and steer it yourself, with keys, fingers or the radio of a drone. Shall I make it so?`
        : 'Whatever you build can be driven: a yacht, a dragon, a flying sofa. You sit down in it and steer it yourself. What would you like to steer?',
    help: (c) =>
      c.could
        ? `ride: '${c.could.like}' in this thing, with make?replace, see "Things people drive" in rules/2. Then tell them: tap it on the page and press "Get in"`
        : '`ride` in a thing, see "Things people drive" in rules/2, or GET library/yacht, dragon, moon-drone to change',
  },
  {
    id: 'race',
    likes: ['play', 'build', 'dream'],
    once: 1,
    due: (c) => c.n >= 3,
    done: (c) => c.raced,
    say: () =>
      'Your world could have a race of its own: boats, cars, space ships, or something only you would think of. You say one sentence, I build the road, and anybody can ride it with you. What should race there?',
    help: () =>
      '`race` in a move, see "A race" in rules/1, or GET library for whole examples to change; the answer of make gives you the link to the start',
  },
  // the same for a track of gates: the pilot who has asked for one wants to fly it now
  {
    id: 'lap',
    likes: ['play', 'build'],
    once: 1,
    fresh: 1,
    boost: () => -9,
    due: (c) => !!c.lap,
    done: () => false,
    key: (c) => c.lap && c.lap.id,
    say: (c) =>
      `${name(c.lap.name)} is ready to be flown. This link puts your drone in front of the first gate, and friends can use it too, without an account: ${c.lap.link} Fly one lap and tell me which gate stands badly.`,
    help: () =>
      'the keys, a gamepad or a radio by USB steer the drone; the gates are changed with make?replace, the link stays the same',
  },
  // a race that stands is there to be ridden with somebody: the link to its start, once for each race
  {
    id: 'ride',
    likes: ['play', 'talk'],
    once: 1,
    fresh: 1,
    boost: () => -9,
    due: (c) => !!c.run,
    done: () => false,
    key: (c) => c.run && c.run.id,
    say: (c) =>
      `${name(c.run.name)} is ready to be ridden. Who would you like to race against? Send them this link, it leads right to the start${c.run.who === 'all' ? ' and needs no account' : ''}: ${c.run.link}`,
    help: (c) =>
      c.run.who === 'all'
        ? 'a fixed hour makes it an event: at: "18:00", zone: "Europe/Warsaw" (every day) or "friday 18:00" in race, with make?replace'
        : 'this race is not open to everybody: whoever is invited has to be a friend first, do {"friend":"their name"}, or stand in who. Offer who: "all" if that is too much trouble',
  },
];
module.exports = { DRIVING, courses, vehicles };
