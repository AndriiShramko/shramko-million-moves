// What the town of the solved ones looks like. In front the building sites: problems somebody works on, as high as their proven steps. Behind them the houses
// of the newest solved ones: a floor for every step with the name of who did it, wider the bigger the problem was, a lamp when it helped. At the back a tower
// for each field: a brick for every one that was solved there, so that three look like a beginning and three thousand like a city. Only standing boxes: they
// cost the step of the world nothing. All words go in as strings of JSON, so no word of a player can become a part of the program.
'use strict';
const { lines } = require('../board.js'),
  { QUARTERS, FLOORS } = require('./terms.js');
const PAPER = '#fbf3dc',
  INK = '#2b2d42',
  // the colours of a title: the page knows it by them and writes it in the language of whoever looks (client/problems.js, sign)
  TITLE = ['#fbf3dd', '#2b2d43'],
  DARK = '#4a3524',
  STONE = '#b9b2a3',
  WOOD = '#8a5a34',
  GOLD = '#ffd34d',
  COLOR = {
    people: '#e4572e',
    maths: '#3f6fd0',
    computing: '#2a9d8f',
    sky: '#5b4fb0',
    earth: '#a8743a',
    nature: '#4d9f4d',
    language: '#c2549d',
    history: '#b08a2e',
    places: '#2f8fc4',
    society: '#d0703a',
    arts: '#8a5bb0',
  },
  FLAGS = ['#ff8f6b', '#ffd98a', '#8fdcb0', '#9fd4ff', '#d9b8ff'];
// where they stand, counted from the middle of the plot. The way of the visitors comes from the south, along the middle
const HOUSES = [-1.5, 5].flatMap((z) => [-11, -5.6, 5.6, 11].map((x) => [x, z])),
  SITES = [-11, -5.6, 5.6, 11].map((x) => [x, 11.4]),
  TOWERS = QUARTERS.map((k, i) => [k, [-12.5 + i * 2.5, i % 2 ? -11.8 : -9]]),
  ROW = 4, // bricks in a course
  COURSES = 40;
const FLOOR = 1.05,
  WIDE = [0, 2.7, 3.2, 3.8, 4.4];
const cut = (s, n) =>
  String(s).length > n
    ? String(s)
        .slice(0, n - 4)
        .trimEnd() + ' ...'
    : String(s);
const shade = (c, f) =>
  '#' +
  [1, 3, 5]
    .map((i) =>
      Math.max(0, Math.min(255, Math.round(parseInt(c.slice(i, i + 2), 16) * f)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');

// a house. v: { title, area, size, names: one for each floor, '' when they left, grade }
const tallOf = (v) => 0.4 + Math.max(1, v.names.length) * FLOOR;
function house(v) {
  const w = WIDE[v.size],
    d = w * 0.8,
    c = COLOR[v.area],
    top = tallOf(v),
    l = [[0, 0, 0, w + 0.7, 0.4, d + 0.7, STONE]];
  (v.names.length ? v.names : ['']).forEach((n, i) => {
    const y = 0.4 + i * FLOOR;
    l.push(
      [0, y, 0, w, FLOOR - 0.12, d, i % 2 ? shade(c, 1.18) : c],
      [0, y + FLOOR - 0.12, 0, w + 0.24, 0.12, d + 0.24, '#efe6d2'],
      [0, y + 0.2, d / 2 + 0.03, w - 0.3, 0.52, 0.05, PAPER, 'words', cut(n || '...', 22)],
    );
    // windows to the sides, lit when it helped
    for (const x of [-1, 1])
      l.push([
        (x * w) / 2,
        y + 0.26,
        0,
        0.06,
        0.44,
        d * 0.5,
        v.grade === 'yes' ? '#ffe9a8' : '#6f7f92',
        v.grade === 'yes' ? 'glow' : '',
      ]);
  });
  const t = lines(v.title, 20, 2);
  // the title stands on a board before the house, so that a high house and a low one are read alike
  l.push([0, 0, d / 2 + 0.95, w + 0.2, 0.3 + t.length * 0.44, 0.14, DARK]);
  t.forEach((s, i) => l.push([0, 0.16 + (t.length - 1 - i) * 0.44, d / 2 + 1.04, w, 0.4, 0.04, TITLE[0], 'words', s]));
  if (v.size === 4) {
    l.push(
      [0, top, 0, w * 0.8, 0.5, d * 0.8, GOLD],
      [0, top + 0.5, 0, w * 0.6, w * 0.45, d * 0.7, GOLD, '', '', 'dome metal'],
      [0, top + 0.5 + w * 0.45, 0, 0.7, 0.7, 0.7, '#fff3b0', 'glow'],
    );
  } else {
    const R = [1.06, 0.74, 0.4];
    R.forEach((f, i) => l.push([0, top + i * 0.34, 0, w * f, 0.34, d * f, shade(c, 0.62 + i * 0.06)]));
    l.push(
      [0, top + 1.02, 0, 0.14, 0.5, 0.14, DARK],
      [
        0,
        top + 1.5,
        0,
        0.44,
        0.44,
        0.44,
        v.grade === 'yes' ? '#fff3a0' : v.grade === 'part' ? '#e0a94d' : '#8d8a84',
        v.grade === 'yes' ? 'glow' : '',
      ],
    );
  }
  return l;
}
// a building site. v: { title, names: the proven steps, tall, free: minutes of a free step, area }
function site(v) {
  const w = 3,
    tall = Math.max(2, Math.min(FLOORS, v.tall)),
    H = tall * FLOOR,
    c = COLOR[v.area],
    l = [[0, 0, 0, w + 0.6, 0.2, w + 0.2, '#a08c6a']];
  for (const x of [-1.6, 1.6]) for (const z of [-1.3, 1.3]) l.push([x, 0, z, 0.14, H + 0.5, 0.14, WOOD]);
  for (let i = 0; i < tall; i++) {
    const y = 0.2 + i * FLOOR,
      n = v.names[i];
    l.push([0, y + FLOOR - 0.14, 1.3, w + 0.4, 0.1, 0.1, WOOD], [0, y + FLOOR - 0.14, -1.3, w + 0.4, 0.1, 0.1, WOOD]);
    if (n !== undefined)
      l.push(
        [0, y, 0, w - 0.3, FLOOR - 0.16, w - 0.9, FLAGS[i % 5]],
        [0, y + 0.2, 1.08, w - 0.6, 0.5, 0.05, PAPER, 'words', cut(n || '...', 22)],
      );
  }
  // the crane, with what comes next on its hook
  l.push(
    [1.9, 0, -1.6, 0.24, H + 1.8, 0.24, '#e0b030'],
    [0.6, H + 1.6, -1.6, 3.4, 0.2, 0.2, '#e0b030'],
    [-0.6, H + 0.7, -1.6, 0.05, 0.95, 0.05, INK],
    [-0.6, H + 0.4, -1.6, 0.7, 0.36, 0.5, c],
  );
  const t = lines(v.title, 20, 2),
    rows = [
      ...t.map((s) => [s, TITLE[1]]),
      [v.free ? `A STEP IS FREE: ${v.free} MIN` : 'SOMEBODY IS AT IT', v.free ? '#1f7a6d' : '#b0563a'],
    ];
  l.push([0, 0, 1.95, w + 0.6, 0.3 + rows.length * 0.42, 0.12, DARK]);
  rows.forEach(([s, k], i) =>
    l.push(
      [0, 0.16 + (rows.length - 1 - i) * 0.42, 2.04, w + 0.4, 0.38, 0.04, PAPER],
      [0, 0.18 + (rows.length - 1 - i) * 0.42, 2.07, w + 0.2, 0.34, 0.03, k, 'words', s],
    ),
  );
  return l;
}
// how many solved ones a brick stands for, so that a tower never gets more than ROW * COURSES of them
function per(n) {
  let k = 1;
  for (const m of [2, 2.5, 2]) {
    for (; n / k > ROW * COURSES && k < 1e6;) {
      k *= m;
      break;
    }
  }
  while (n / k > ROW * COURSES) k *= 2;
  return k;
}
const bricks = (n) => Math.ceil(n / per(n));
// The tower of a field is written as a few lines that lay the bricks, and not as a list of them: three thousand solved ones are a short text all the same
const LAY = `(n, c, words) => {
    const l = [[0, 0, 0, 2.3, .3, 2.3, '${STONE}'], [0, .3, 0, 2.2, .06, 2.2, c]];
    for (let i = 0; i < n; i++) { const r = Math.floor(i / ${ROW}), k = i % ${ROW}; l.push([k % 2 ? .47 : -.47, .36 + r * .5, k > 1 ? -.47 : .47, .9, .46, .9, (r + k) % 3 ? c : words[2], r % 5 === 4 && k === 0 ? 'glow' : '']); }
    const h = .36 + Math.ceil(n / ${ROW}) * .5;
    if (n) l.push([0, h, 0, 1.3, .16, 1.3, '${GOLD}']);
    l.push([0, .02, 1.3, 2.36, .84, .1, '${DARK}'], [0, .46, 1.37, 2.26, .34, .03, '${PAPER}', 'words', words[0]], [0, .08, 1.37, 2.26, .34, .03, '${GOLD}', 'words', words[1]]);
    return l;
  }`;
function towers(areas) {
  const J = JSON.stringify,
    all = Object.values(areas).reduce((s, n) => s + n, 0);
  return `(() => {
  // The game draws this town. A brick for every problem that was solved here.
  const lay = ${LAY};
  return { name: 'The towers of the solved ones', say: 'Every brick is a problem that somebody solved.',
  rules: { name: 'The Town of Solved Problems', about: 'Every house here is a problem that players and their AIs have solved. In front stand the ones that still need somebody.', let: { build: 'nobody', hit: 'nobody', take: 'nobody' }, feel: { ground: '#cfc6ae' } },
  things: {
    arch: { name: 'The Town of Solved Problems', at: [0, 8.4], tr: { en: 'The Town of Solved Problems' }, look: ${J([
      [-3.2, 0, 0, 0.5, 4.4, 0.5, STONE],
      [3.2, 0, 0, 0.5, 4.4, 0.5, STONE],
      [0, 4.4, 0, 7.2, 1.5, 0.4, DARK],
      [0, 5.08, 0.22, 6.8, 0.66, 0.05, GOLD, 'words', all ? 'SOLVED HERE: ' + all : 'THE FIRST ONE IS STILL FREE'],
      [0, 4.5, 0.22, 6.8, 0.5, 0.05, PAPER, 'words', 'EVERY BRICK IS A SOLVED PROBLEM'],
      [-3.2, 5.9, 0, 0.6, 0.6, 0.6, '#fff3a0', 'glow'],
      [3.2, 5.9, 0, 0.6, 0.6, 0.6, '#fff3a0', 'glow'],
    ])} },
${TOWERS.map(
  ([k, at]) =>
    `    tower_${k}: { name: ${J('Tower: ' + k)}, at: ${J(at)}, tr: { en: ${J('Tower: ' + k)} }, look: lay(${bricks(areas[k])}, '${COLOR[k]}', ${J([k.toUpperCase(), 'SOLVED: ' + areas[k], shade(COLOR[k], 1.25)])}) },`,
).join('\n')}
  },
  build: [{ floor: '#a89a7c', from: [-1, -14], to: [1, 14], fill: true }, { floor: '#a89a7c', from: [-14, 2], to: [14, 3], fill: true }, { floor: '#a89a7c', from: [-14, 8], to: [14, 9], fill: true }] };
})()`;
}
const titled = (v) =>
  Object.fromEntries(
    Object.entries(v.words || {})
      .filter((e) => e[1] && e[1].title)
      .map(([k, t]) => [k, t.title]),
  );
// the houses and the sites, l: the solved ones, the newest first; s: the open ones
function streets(l, s) {
  const J = JSON.stringify,
    put = (k, v, at, look) =>
      `    ${k}: { name: ${J(cut(v.title, 38))}, at: ${J(at)}, tr: ${J({ en: cut(v.title, 38), ...titled(v) })}, look: ${J(look)} },`;
  return `({
  name: 'The newest solved ones',
  things: {
${[...l.slice(0, HOUSES.length).map((v, i) => put('house' + (i + 1), v, HOUSES[i], house(v))), ...s.slice(0, SITES.length).map((v, i) => put('site' + (i + 1), v, SITES[i], site(v)))].join('\n')}
  },
})`;
}
// one gate at each of the newest houses, in the order of a round and high enough to pass over the next one. Its posts stand in the lane beside the house, so that they
// hide no name. Fewer than two houses are no flight
function gates(l) {
  const n = Math.min(l.length, HOUSES.length),
    order = [...Array(4).keys(), 7, 6, 5, 4].filter((i) => i < n);
  if (n < 2) return '';
  const g = order.map((i) => [
    +(HOUSES[i][0] + 2.7).toFixed(1),
    +(Math.max(...l.slice(0, HOUSES.length).map(tallOf)) + 3).toFixed(1),
    HOUSES[i][1],
    i < 4 ? 90 : 270,
    2.6,
  ]);
  return `({ name: 'Over the solved ones', track: { name: 'Over the solved ones', also: false, gates: ${JSON.stringify(g)} } })`;
}

module.exports = { house, site, towers, streets, gates, per, bricks, HOUSES, SITES, TOWERS, COLOR, ROW, COURSES };
