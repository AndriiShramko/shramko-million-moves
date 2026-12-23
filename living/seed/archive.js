// {"name":"Teodor","color":"#8a6f4e","treasure":"lost glasses","force":200,"look":[[-0.22,0,0,0.34,0.08,0.06,"#222222"],[0.22,0,0,0.34,0.08,0.06,"#222222"],[-0.22,0,0.02,0.26,0.06,0.02,"#cfe8ff"],[0.22,0,0.02,0.26,0.06,0.02,"#cfe8ff"],[0,0,0,0.12,0.04,0.04,"#222222"]]}
(() => {
  // a tower of drawers under one giant black umbrella; the umbrella leaks, the rain has washed the ink, and the old papers hang on lines to dry
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const STONE = '#6e747c', FACE = '#8d939b', PAPER = '#efe6d0', INK = '#7f9bbf', DROP = '#c4d6ec';
  const tower = [[0, 0, 0, 10.2, 11, 2.6, STONE], [0, 11, 0, 10.8, .5, 3, '#565b62'], [0, 0, 1.45, 10.6, .4, .3, '#565b62'], [0, 11.6, 1.45, 4.6, .9, .1, PAPER, '', 'ARCHIVE']];
  const OPEN = { '1,2': 1, '3,4': 1, '0,5': 1, '4,1': 1, '2,0': 1 };
  for (let c = 0; c < 5; c++) for (let r = 0; r < 6; r++) { const x = -4 + c * 2, y = .6 + r * 1.7, o = OPEN[c + ',' + r] ? .9 : 0;
    tower.push([x, y, 1.33 + o, 1.7, 1.4, .1, FACE], [x, y + .55, 1.42 + o, .5, .12, .1, '#c9a227'], [x, y + .95, 1.4 + o, .7, .28, .04, PAPER]);
    if (o) tower.push([x, y + 1.25, 1.2, 1.4, .1, 1.6, '#7a8088'], [x - .2, y + 1.3, 1.1, .5, .5, .05, PAPER], [x + .3, y + 1.3, 1.5, .5, .45, .05, '#e3d6b8'], [x, y, 1.2, .1, 1.3, 1.6, '#7a8088']); }
  // the umbrella: rings of black cloth, a golden tip, and drops falling from its rim and from one torn hole
  const umb = [], CLOTH = '#2a2c33', RING = []; for (let i = 0; i < 9; i++) { const t = i / 9 * Math.PI / 2, w = 16 * Math.cos(t), y = 13.2 + 4.2 * Math.sin(t); RING.push([w, y]); umb.push([0, y, 0, w, .62, w * .7, CLOTH]); }
  umb.push([0, 17.6, 0, .3, 1.4, .3, '#c9a227'], [0, 11.5, 0, .35, 1.8, .35, '#3b2a1c'], [1.9, 15.8, 2.9, 1.3, .3, .8, '#9fb4cc']);
  for (let r = 0; r <= 8; r++) { const a = r * Math.PI / 8, c = Math.cos(a), s = Math.sin(a);
    for (const [w, y] of RING) umb.push([c * (w / 2 - .1), y + .5, s * (w * .35 - .1), .26, .2, .26, '#5d6478']);
    umb.push([c * 8.3, 13, s * 5.9, .34, .34, .34, '#c9a227']); for (let j = 1; j < 4; j++) umb.push([c * 8.3, 12.7 - j * 2.6 - (r % 3) * .7, s * 5.9, .07, .7, .07, DROP]);
    if (r < 8) { const b = a + Math.PI / 16; umb.push([Math.cos(b) * 7.6, 12.85, Math.sin(b) * 5.2, 1.6, .4, 1.1, '#202228']); } }
  for (let j = 0; j < 6; j++) umb.push([1.9, 15 - j * .9, 2.9 + (j % 2) * .1, .07, .5, .07, DROP]);
  // two lines of washed papers, pegged to dry
  const lines = []; for (const [z, n] of [[1.5, 8], [4.6, 7]]) { lines.push([-9.5, 0, z, .25, 3.6, .25, '#5b3a20'], [9.5, 0, z, .25, 3.6, .25, '#5b3a20'], [0, 3.35, z, 19, .05, .05, '#d8d8d8']);
    for (let i = 0; i < n; i++) { const x = -8 + i * 16 / (n - 1), h = 1.2 + (i % 3) * .2, tint = i % 4 === 1 ? '#e3d6b8' : PAPER;
      lines.push([x, 3.3 - h, z, 1.3, h, .04, tint], [x, 3.25, z, .12, .2, .1, '#c0392b']);
      for (let k = 0; k < 4; k++) lines.push([x - .1 + (k % 2) * .15, 3.05 - h + h * (k + 1) / 5.2, z + .03, .85 - (k % 3) * .15, .07, .02, k % 2 ? INK : '#5f7fa8']);
      lines.push([x + .35, 3.25 - h, z + .03, .12, .5, .02, '#9fb4cc']); } }
  const rain = []; for (let i = 0; i < 150; i++) { const x = -13 + rnd() * 26, z = -13 + rnd() * 26, y = .8 + rnd() * 16; if (Math.abs(x) < 5.5 && z < -5.5 && y < 13) continue; rain.push([x, y, z, .06, .75, .06, DROP]); }
  const puddles = [[-6, 9.5, 4, 2.4], [7.5, 8.5, 5, 2.6], [10, -2, 3, 2], [-11, -1, 2.6, 3.4], [2.5, 11.5, 3, 1.6]].map(([x, z, w, d]) => [x, 0, z, w, .04, d, '#5b6b82']);
  const desk = [[0, 0, 0, 2.6, 1.1, 1.4, '#6b4a2c'], [0, 1.1, 0, 2.4, .12, 1.2, PAPER], [-.3, 1.2, 0, .04, .02, .9, INK], [0, 1.15, .35, .9, .04, .3, '#9fb4cc'], [1, 1.1, -.4, .3, 1.4, .3, '#3b2a1c'], [1, 2.4, -.2, .7, .4, .7, '#ffd27a', 'glow'],
    [0, 3.2, 0, 3.6, .2, 2.6, '#2a2c33'], [-1.6, 0, -1.1, .15, 3.2, .15, '#3b2a1c'], [1.6, 0, -1.1, .15, 3.2, .15, '#3b2a1c'], [-1.6, 0, 1.1, .15, 3.2, .15, '#3b2a1c'], [1.6, 0, 1.1, .15, 3.2, .15, '#3b2a1c']];
  const bird = [[0, 0, 0, .3, .2, .7, PAPER], [-.35, .15, 0, .5, .05, .4, PAPER, 'flap'], [.35, .15, 0, .5, .05, .4, PAPER, 'flap'], [0, .1, .4, .1, .1, .25, '#e3d6b8']];
  return {
    name: 'The Archive of Rain', say: 'Shh. The papers are drying.',
    rules: {
      name: 'The Archive of Rain', about: 'The rain washed the ink of old letters, and Teodor cannot read the old hand without his glasses: ask your AI to help him.', let: { build: 'nobody', hit: 'nobody', take: 'nobody' }, feel: { ground: '#7d8790', light: '#8a9bb0', weather: 'rain' },
      on(e) {
        if (e.type === 'enter' && e.person) return { say: 'Is someone there? The rain has washed the ink, and I have lost my glasses. Who can read this old hand?' };
        if (e.type !== 'say') return;
        if (/read|paper|ink|glass|hand|letter|writ|rain|old|help|trouble|чита|бумаг|чернил|очк|почерк|дожд|письм|помо|czyta|papier|atrament|okular|pismo|deszcz|list|pomoc|leer|papel|tinta|gafas|lluvia|carta|ayud/i.test(e.text)) return { say: 'Say to your AI: help Teodor with the task archive.' };
      },
    },
    things: {
      tower: { name: 'Tower of drawers', at: [0, -8.5], look: tower },
      umbrella: { name: 'Leaking umbrella', at: [0, -8.5], solid: false, look: umb },
      lines: { name: 'Papers drying on the lines', at: [0, 0], solid: false, look: lines },
      rain: { name: 'Rain', at: [0, 0], solid: false, look: rain, think(me, w, mem) { if ((mem.n = (mem.n || 0) + 1) % 4) return {}; return { fx: { kind: 'rain', color: DROP, r: 6 } }; } },
      puddles: { name: 'Puddles', at: [0, 0], solid: false, look: puddles, think(me, w, mem) { if ((mem.n = (mem.n || 0) + 1) % 3) return {}; return { fx: { kind: 'ring', color: '#9fb4cc', r: 1 } }; } },
      desk: { name: 'Reading desk under a little roof', at: [-9.5, 9], look: desk },
      bird: { name: 'Paper bird', count: 4, speed: 2.6, at: [[-6, -3], [6, -3], [6, -12], [-6, -12]], look: bird,
        think(me, w) { const h = me.home, a = w.t / 6 + me.n * Math.PI / 2; return { go: [h[0] + Math.cos(a) * 9, h[1] - 7 + Math.sin(a) * 6], up: 8 + Math.sin(w.t + me.n) * 1.5 }; } },
      teodor: { name: 'Teodor', at: [-6, 7], speed: 1.2, hp: 60, look: [[-.15, 0, 0, .2, .5, .24, '#4a4038', 'step'], [.15, 0, 0, .2, .5, .24, '#4a4038', 'step'], [0, .45, 0, .76, .85, .48, '#8a6f4e'], [0, 1.15, .1, .3, .16, .3, '#efe6d0'], [0, 1.35, 0, .46, .46, .44, '#e0b394'], [0, 1.62, 0, .5, .14, .5, '#c8c8c8'],
        [0, 1.15, .22, .36, .3, .08, '#e8e8e8'], [-.1, 1.62, .23, .16, .12, .04, '#222222'], [.1, 1.62, .23, .16, .12, .04, '#222222'], [-.1, 1.62, .26, .1, .07, .02, '#cfe8ff'], [.1, 1.62, .26, .1, .07, .02, '#cfe8ff'], [0, .85, .45, .6, .75, .04, PAPER], [0, 1, .48, .4, .05, .02, INK], [0, .8, .48, .45, .05, .02, INK]],
        think(me, w, mem) {
          const h = me.home, walk = [[h[0] - 7.2, h[1] + 10], [h[0] - 4, h[1] + .5], [h[0] + 4.5, h[1] + 3.6], [h[0] + 2, h[1] - 4.6], [h[0] + 7, h[1] + 6.4]];
          if (mem.i === undefined) mem.i = 0;
          if (dist(me, walk[mem.i]) < .8) { if (!mem.wait) mem.wait = w.t + 6; if (w.t > mem.wait) { mem.i = (mem.i + 1) % walk.length; mem.wait = 0; } return { lean: 12, say: Math.random() < .05 ? pick(['Is that a seven or a one?', 'Where did I put my glasses?', 'The ink has run again...', 'Dear Sir, I write to you from... from...', 'A pension? Or a pumpkin?']) : '' }; }
          return { go: walk[mem.i], lean: 0 };
        } },
    },
    build: [{ floor: '#6a737c', from: [0, 13], to: [0, -5.5], width: 3 }],
  };
})()
