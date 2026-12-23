// {"name":"Kesh","color":"#e67e22","treasure":"golden wrench","force":200,"look":[[0,0,0,0.9,0.14,0.2,"#d4af37"],[0.45,0,0,0.24,0.14,0.36,"#d4af37"],[-0.45,0,0,0.24,0.14,0.36,"#d4af37"]]}
(() => {
  // the room under the whole world: a great wheel turns, numbers run in glass pipes, machines multiply tables and sort
  const IRON = '#5d6470', DARK = '#2b2f36', AMBER = '#ffb347', CYAN = '#5ff2ff';
  const gear = []; for (let i = 0; i < 28; i++) { const a = i * Math.PI / 14; gear.push([Math.cos(a) * 5.4, Math.sin(a) * 5.4 - .6, 0, 1.3, 1.3, 1, '#8a6a3a']); } for (let i = 0; i < 14; i++) { const a = (i + .5) * Math.PI / 7; gear.push([Math.cos(a) * 6.3, Math.sin(a) * 6.3 - .45, 0, .9, .9, .8, '#a9843f']); }
  gear.push([0, -.5, 0, 10.4, .8, .6, '#7a5c30'], [0, -5.2, 0, .8, 10.4, .6, '#7a5c30']); for (let k = -3; k <= 3; k++) if (k) gear.push([k * 1.1, k * 1.1 - .4, 0, .8, .8, .6, '#7a5c30'], [k * 1.1, -k * 1.1 - .4, 0, .8, .8, .6, '#7a5c30']); gear.push([0, -1.3, .1, 2, 2, .9, '#d4af37'], [0, -.6, .6, .6, .6, .1, DARK]);
  const stand = [[-1.2, 0, -.8, .6, 7, .6, IRON], [1.2, 0, -.8, .6, 7, .6, IRON], [0, 6.6, -.8, 3, .6, .7, IRON], [0, 0, -.8, 4, .4, 2, DARK]];
  // two glass pipes, joined by risers at both ends that go up into the dark; the numbers ride inside
  const pipes = [], pipe = (z, y) => pipes.push([0, y - .55, z - .35, 25.4, 1.3, .15, '#1b2a3a'], [0, y + .55, z, 25.4, .22, .8, IRON], [0, y - .62, z, 25.4, .22, .8, IRON]);
  pipe(5, 1.4); pipe(-2.2, 1.4); for (const x of [-12.8, 12.8]) pipes.push([x, 0, 1.4, 1.1, 2.2, 7.8, IRON], [x, 0, 1.4, .9, 11, .9, IRON], [x, 11, 1.4, 1.3, .4, 1.3, '#c0392b'], [x, 5, 1.92, .1, 1, 1, '#f4efe2'], [x + (x > 0 ? -.06 : .06), 5.3, 2.45, .05, .5, .08, '#c0392b']);
  for (let x = -10; x <= 10; x += 5) pipes.push([x, 0, 5, .3, .78, .3, IRON], [x, 0, -2.2, .3, .78, .3, IRON]);
  // the machine that multiplies tables: two tables of numbers go in, a press counts every multiplication
  const mat = [[0, 0, 0, 7.4, 4.6, 1.4, DARK], [0, 4.6, 0, 7.8, .3, 1.6, IRON], [0, 3.85, .72, 6, .6, .04, '#f4efe2', 'words', 'MULTIPLY FEWER']], A = '273614958', B = '815372649';
  for (let i = 0; i < 9; i++) { const r = Math.floor(i / 3), c = i % 3; mat.push([-2.4 + (c - 1) * .8, 2.6 - r * .8, .72, .7, .7, .04, '#203040', '', A[i]], [2.4 + (c - 1) * .8, 2.6 - r * .8, .72, .7, .7, .04, '#203040', '', B[i]]); }
  mat.push([0, 1.4, .72, .9, .9, .04, AMBER, 'glow', '×'], [0, 4.9, 0, 1.2, 1.6, 1.2, IRON], [0, 6.5, 0, .4, 1.4, .4, '#9aa0a6', 'bob'], [0, 0, 1.4, 3, .6, 1.2, IRON], [0, .6, 1.4, 2.4, .1, 1, AMBER, 'glow']);
  // the wall of switches that sort: six wires, and a little bridge "swap if wrong" between two of them
  const net = [[0, 0, 0, 7.6, 6.6, .4, DARK], [0, 6.6, 0, 8, .3, .6, IRON]], IN = '529173', OUT = '123579', PAIRS = [[0, 1], [2, 3], [4, 5], [0, 2], [1, 4], [3, 5], [1, 2], [3, 4], [2, 3]];
  for (let k = 0; k < 6; k++) { const y = 5.6 - k * .95; net.push([0, y, .22, 5.6, .08, .04, CYAN, 'glow'], [-3.3, y - .3, .22, .55, .6, .04, '#203040', '', IN[k]], [3.3, y - .3, .22, .55, .6, .04, '#203040', '', OUT[k]]); }
  PAIRS.forEach(([a, b], i) => { const x = -2.4 + i * .6, ya = 5.6 - a * .95, yb = 5.6 - b * .95; net.push([x, yb, .24, .1, ya - yb, .04, AMBER, 'glow'], [x, ya - .1, .25, .24, .24, .04, AMBER], [x, yb - .1, .25, .24, .24, .04, AMBER]); });
  const DIG = {}; for (let d = 0; d < 10; d++) DIG[String(d)] = [[0, 0, 0, .9, .9, .5, AMBER, 'glow'], [0, .08, .27, .7, .74, .02, '#2b1a08', 'words', String(d)]];
  const stripes = []; for (let i = 0; i < 9; i++) stripes.push({ floor: i % 2 ? '#2b2b2b' : '#e0b020', from: [-6 + i * 1.5, -5.6], to: [-5 + i * 1.5, -5.6] });
  return {
    name: 'The Engine Room', say: 'Under the whole world the wheel turns. Do not touch the hot pipe.',
    rules: {
      name: 'The Engine Room', about: 'Every picture of this world multiplies tables of numbers, and nobody knows how few multiplications are enough: ask your AI to help Kesh.', let: { build: 'nobody', hit: 'nobody', take: 'nobody' }, feel: { ground: '#4a4e55', light: '#ff9a4a' },
      on(e) {
        if (e.type === 'enter' && e.person) return { say: 'Mind your sleeves! The whole world runs on this room. It multiplies tables all day, and every multiplication saved makes it faster.' };
        if (e.type !== 'say') return;
        if (/sort|switch|swap|network|order|сортир|переключ|порядк|sortow|przełącz|kolejn|orden|interruptor/i.test(e.text)) return { say: 'Say to your AI: help Kesh with the task sorting.' };
        if (/multipl|table|matri|recipe|fast|engine|help|trouble|умнож|таблиц|матриц|быстр|помо|mnoż|tabel|macierz|szybk|pomoc|multiplic|tabla|matriz|rápid|ayud/i.test(e.text)) return { say: 'Say to your AI: help Kesh with the task recipe.' };
      },
    },
    things: {
      gear: { name: 'The great wheel', at: [0, -10], look: gear, think(me, w) { return { roll: (w.t * 9) % 360, up: 7.2, face: 'south' }; } },
      stand: { name: 'Axle of the wheel', at: [0, -10], look: stand },
      pipes: { name: 'Glass pipes with numbers', at: [0, 0], look: pipes },
      matrix: { name: 'Machine that multiplies tables', at: [-8.3, -6.5], look: mat },
      network: { name: 'Wall of switches that sort', at: [8.3, -6.5], look: net },
      valve: { name: 'Hot valve', at: [-12.8, 8], look: [[0, 0, 0, 1, 2, 1, IRON], [0, 2, 0, 1.6, .2, .2, '#c0392b'], [0, 2, 0, .2, .2, 1.6, '#c0392b']], think(me, w, mem) { if ((mem.n = (mem.n || 0) + 1) % 3) return {}; return { fx: { kind: 'smoke', color: '#dddddd', r: 1.2 } }; } },
      number: { name: 'Number', count: 12, speed: 3.2, at: [-11, -7, -3, 1, 5, 9, 11, 7, 3, -1, -5, -9].map((x, i) => [x, i < 6 ? 5 : -2.2]), look: DIG['0'], poses: DIG,
        think(me, w) { const h = me.home, low = me.n < 6, z = h[1] + (low ? 5 : -2.2), end = h[0] + (low ? 12 : -12), d = String((me.n * 7 + Math.floor(w.t / 2)) % 10);
          if (low ? me.x > end - .4 : me.x < end + .4) return { to: [h[0] + (low ? -12 : 12), z], up: 1.05, pose: d, face: 'south' }; return { go: [end, z], up: 1.05, pose: d, face: 'south' }; } },
      kesh: { name: 'Kesh', at: [-6, 1.5], speed: 2, hp: 60, look: [[-.15, 0, 0, .22, .55, .26, '#2b2f36', 'step'], [.15, 0, 0, .22, .55, .26, '#2b2f36', 'step'], [0, .5, 0, .76, .85, .5, '#e67e22'], [0, .6, .26, .5, .5, .04, '#d35400'], [0, .55, 0, .8, .14, .54, '#3b2a1c'], [0, 1.35, 0, .44, .44, .44, '#8d5a3b'], [0, 1.75, 0, .48, .14, .48, '#2b2f36'], [0, 1.62, .2, .4, .12, .08, CYAN, 'glow'],
        [.5, .7, .2, .12, .5, .12, '#9aa0a6'], [.5, 1.15, .2, .36, .14, .14, '#9aa0a6'], [-.45, .55, .1, .2, .3, .2, '#3b2a1c']],
        think(me, w, mem) {
          const h = me.home, walk = [[h[0] - 8.5, h[1] + 1.2], [h[0] - 2, h[1] + 1.4], [h[0] + 8.5, h[1] + 1.2], [h[0] + 8, h[1] + 9], [h[0] - 11, h[1] + 8.6]];
          if (mem.i === undefined) mem.i = 0;
          if (dist(me, walk[mem.i]) < 1) { if (!mem.wait) mem.wait = w.t + 5; if (w.t > mem.wait) { mem.i = (mem.i + 1) % walk.length; mem.wait = 0; } return { fx: Math.random() < .3 ? { kind: 'spark', color: AMBER, r: .8 } : null, say: Math.random() < .05 ? pick(['Still running. Good.', 'Fewer multiplications... is it possible?', 'Swap if wrong, swap if wrong...', 'Hot! Do not touch that pipe.', 'Repaired while it runs. As always.']) : '' }; }
          return { go: walk[mem.i] };
        } },
    },
    build: [{ floor: '#5d6470', from: [-13, 2], to: [13, 2], width: 1 }, { floor: '#5d6470', from: [0, 2], to: [0, 13], width: 3 }].concat(stripes),
  };
})()
