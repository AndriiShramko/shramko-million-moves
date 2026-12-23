// {"name":"The Snail","color":"#c98b3a","treasure":"dew pearl","force":200,"look":[[0,0,0,0.5,0.5,0.5,"#cfefff","glow"],[0.1,0.35,0.1,0.14,0.14,0.14,"#ffffff","glow"]]}
(() => {
  // everybody is as small as an ant here, so the grass is a forest and a bead is as big as a stone
  const G = ['#4f8f3a', '#5fa346', '#6db54f', '#467f33', '#7cc35a'];
  const blade = (x, z, h, k, bend) => { const o = [], n = 4; for (let i = 0; i < n; i++) o.push([x + bend * i * i / 3, i * h / n, z, .7 - i * .12, h / n + .05, .3, G[(k + i) % 5]]); return o; };
  const tuft = (cx, cz, n, hi, lo, seed) => { const o = []; for (let i = 0; i < n; i++) { const a = (i * 137.5 + seed) * Math.PI / 180, r = (i % 4) * .9 + .3; o.push(...blade(cx + Math.cos(a) * r, cz + Math.sin(a) * r, lo + ((i * 7 + seed) % 5) / 4 * (hi - lo), i + seed, ((i * 3 + seed) % 3 - 1) * .25)); } return o; };
  const bead = (x, y, z, r, c) => [[x, y, z, 2 * r, 2 * r * .8, 2 * r * .62, c], [x, y, z, 2 * r * .62, 2 * r * .8, 2 * r, c], [x, y + .2 * r, z, 2 * r * .85, 2 * r * .5, 2 * r * .85, c], [x - r * .3, y + 1.3 * r, z + r * .3, r * .4, r * .25, r * .4, '#ffffff']];
  // the chain of beads: orange ones hate water and hide inside, blue ones like it
  const path = [[0, 0], [1, 0], [2, 0], [3, 0], [3, 1], [2, 1], [1, 1], [0, 1], [0, 2], [1, 2], [2, 2], [3, 2], [3, 3], [2, 3], [1, 3], [0, 3], [-1, 3], [-2, 3], [-2, 4], [-3, 4]];
  const H = new Set([5, 6, 9, 10, 1, 13]), S = 1.25, chain = [];
  path.forEach((p, i) => { const x = (p[0] - 1.5) * S, z = (p[1] - 1.5) * S; chain.push(...bead(x, 0, z, .48, H.has(i) ? '#f39c34' : '#4fa3e0')); if (i) { const q = path[i - 1], mx = ((p[0] + q[0]) / 2 - 1.5) * S, mz = ((p[1] + q[1]) / 2 - 1.5) * S; chain.push([mx, .35, mz, p[0] !== q[0] ? S : .14, .14, p[1] !== q[1] ? S : .14, '#8a8f96']); } });
  // the snake on the corners of a cube that has more sides than it shows
  const E = (x, y, z, w, h, d, c) => [x, y, z, w, h, d, c || '#d9dde2'], cube = [], s = 4, t = 2;
  for (const a of [-1, 1]) for (const b of [-1, 1]) { cube.push(E(0, (b + 1) / 2 * s, a * s / 2, s, .12, .12), E(a * s / 2, 0, b * s / 2, .12, s, .12), E(a * s / 2, (b + 1) / 2 * s, 0, .12, .12, s)); cube.push(E(0, 1 + (b + 1) / 2 * t, a * t / 2, t, .1, .1, '#b9c2cc'), E(a * t / 2, 1, b * t / 2, .1, t, .1, '#b9c2cc'), E(a * t / 2, 1 + (b + 1) / 2 * t, 0, .1, .1, t, '#b9c2cc')); }
  for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) for (let k = 1; k < 4; k++) { const f = k / 4, x = a * (t / 2 + (s - t) / 2 * f), y = (c > 0 ? 1 + t : 1) + ((c > 0 ? s : 0) - (c > 0 ? 1 + t : 1)) * f, z = b * (t / 2 + (s - t) / 2 * f); cube.push([x, y, z, .12, .12, .12, '#b9c2cc']); }
  const SN = '#3fae49'; cube.push([0, -.05, s / 2, s, .3, .3, SN], [-s / 2, 0, s / 2, .3, s, .3, SN], [-s / 2, s - .1, 0, .3, .3, s, SN], [0, s - .1, -s / 2, s * .7, .3, .3, SN], [s * .35, s - .15, -s / 2, .45, .4, .45, '#2f8f3a'], [s * .35 + .3, s - .05, -s / 2, .3, .06, .06, '#e74c3c'], [s * .35 + .05, s + .1, -s / 2 + .18, .08, .08, .04, '#111111']);
  const daisy = [[0, 0, 0, .5, 13, .5, '#4f8f3a'], [.9, 4, 0, 1.8, .2, .7, '#5fa346'], [-.8, 7, 0, 1.6, .2, .6, '#5fa346']]; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; daisy.push([Math.cos(a) * 2.3, 13.3 + Math.sin(a) * 2.3, .1, 1.3, 1.3, .3, '#fbfbf4']); } daisy.push([0, 12.9, .2, 2.4, 2.4, .5, '#f4c430'], [.3, 13.5, .45, .6, .6, .1, '#e0a91a']);
  const poppy = [[0, 0, 0, .4, 10, .4, '#467f33']]; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; poppy.push([Math.cos(a) * 1.5, 10.2 + Math.sin(a) * 1.5, .1, 1.5, 1.5, .3, i % 2 ? '#e8402a' : '#d6301d']); } poppy.push([0, 9.9, .2, 1.4, 1.4, .4, '#2b1d17']);
  const drop = [[0, 0, 0, 3.4, .15, 1.6, '#5fa346'], [1.5, 0, 0, .6, .4, .2, '#4f8f3a']].concat(bead(-.2, .15, 0, .75, '#cfefff').map((b, i) => (i < 3 ? b.concat('glow') : b)));
  const mush = [[0, 0, 0, .8, 2.2, .8, '#f1e6d0'], [0, 2.1, 0, 3.2, .7, 3.2, '#d13b2a'], [0, 2.8, 0, 2.2, .4, 2.2, '#d13b2a'], [-.7, 2.9, .6, .4, .2, .4, '#ffffff'], [.8, 2.7, -.3, .4, .2, .4, '#ffffff'], [.2, 3.2, .1, .3, .1, .3, '#ffffff']];
  const trail = []; for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12; trail.push([Math.cos(a) * 6.5, .02, Math.sin(a) * 4.5, 1, .02, 1, '#dbe8ef']); }
  return {
    name: 'The Meadow of Small Things', say: 'Here you are as small as an ant. Mind the bees.',
    rules: {
      name: 'The Meadow of Small Things', about: 'The Snail found a chain of beads that wants to fold, and nobody knows its best fold: ask your AI to help.', let: { build: 'nobody', hit: 'nobody', take: 'nobody' }, feel: { size: .4, ground: '#6fae4a', light: '#fff0b0' },
      on(e) {
        if (e.type === 'enter' && e.person) return { say: 'Oh, a new small one! I found a chain of beads in the grass, and it wants to fold so that some beads hide from the water. How?' };
        if (e.type !== 'say') return;
        if (/snake|cube|змей|змея|куб|wąż|węż|sześcian|kostk|serpiente|cubo/i.test(e.text)) return { say: 'Say to your AI: help the Snail with the task snake.' };
        if (/bee|hum|count|insect|пчел|пчёл|сосчит|насеком|pszcz|polic|owad|abeja|contar|insect/i.test(e.text)) return { say: 'Say to your AI: help the Snail with the task bees.' };
        if (/bead|chain|fold|protein|help|trouble|бус|цеп|сверн|бел|помо|korali|łańcuch|złoż|białk|pomoc|cuenta|cadena|pleg|proteín|ayud/i.test(e.text)) return { say: 'Say to your AI: help the Snail with the task fold.' };
      },
    },
    things: {
      grassBack: { name: 'Grass forest', at: [0, -11.5], look: tuft(-9.5, 0, 14, 16, 8, 3).concat(tuft(-3, .5, 10, 18, 9, 11), tuft(3.5, 0, 10, 15, 8, 5), tuft(9.5, .5, 12, 17, 8, 7)) },
      grassWest: { name: 'Grass forest', at: [-12.5, 0], look: tuft(0, -6, 9, 10, 5, 2).concat(tuft(.5, 2, 8, 8, 4, 9), tuft(0, 9, 6, 5, 3, 4)) },
      grassEast: { name: 'Grass forest', at: [12.5, 0], look: tuft(0, -6, 9, 11, 5, 6).concat(tuft(-.5, 2, 8, 8, 4, 1), tuft(0, 9, 6, 5, 3, 8)) },
      grassFront: { name: 'Grass', at: [0, 13], look: tuft(-8, 0, 6, 2.6, 1.2, 5).concat(tuft(0, .3, 5, 2.2, 1, 2), tuft(8, 0, 6, 2.8, 1.2, 9)) },
      daisy: { name: 'Daisy as tall as a tree', at: [-6, -8], look: daisy },
      poppy: { name: 'Poppy', at: [7, -9], look: poppy },
      beads: { name: 'Chain of beads', at: [-7.5, 7], look: chain },
      puddle: { name: 'Puddle', at: [-11.5, 3.5], look: [[0, 0, 0, 3.5, .06, 2.6, '#7fb8e0'], [.4, .06, .3, 1.4, .02, .5, '#bfe0f5']] },
      cube: { name: 'Snake on a cube', at: [9.5, 6.5], look: cube },
      drop: { name: 'Dew drop', at: [-9.5, -3], look: drop },
      mushroom: { name: 'Mushroom', at: [10.5, -3], look: mush },
      trail: { name: 'Shiny trail', at: [0, 1], solid: false, look: trail },
      bee: { name: 'Bee', count: 4, crowd: 3, speed: 3, flies: true, at: [[-6, -8], [7, -9], [-5, -6], [6, -7]], look: [[0, 0, 0, 1.2, 1.2, 2.2, '#f4c430'], [0, .02, -.3, 1.24, 1.16, .4, '#2b2b2b'], [0, .02, .5, 1.24, 1.16, .4, '#2b2b2b'], [0, .1, 1.2, .9, .9, .6, '#2b2b2b'], [.9, 1.1, 0, 1.4, .1, .9, '#e8f4ff', 'flap'], [-.9, 1.1, 0, 1.4, .1, .9, '#e8f4ff', 'flap'], [0, .4, -1.25, .2, .2, .4, '#2b2b2b']],
        think(me, w, mem) { mem.a = (mem.a === undefined ? me.n * 1.6 : mem.a) + .35; const c = me.n % 2 ? [-6, -8] : [7, -9]; return { go: [me.home[0] + c[0] + Math.cos(mem.a) * 4, me.home[1] + c[1] + 3 + Math.sin(mem.a) * 3], up: 6 + Math.sin(mem.a * 1.7) * 3 }; } },
      // drawn at the size of this world (.4), so she is made big: among the small visitors she is a hill with eyes
      snail: { name: 'The Snail', at: [6.5, 1], speed: .6, hp: 60, look: [[0, 0, .4, 1.6, .9, 4.2, '#a7b59a'], [0, .9, 1.9, .9, 1.3, .9, '#b4c2a6'], [.25, 2.2, 2.1, .14, 1, .14, '#9aa88d'], [-.25, 2.2, 2.1, .14, 1, .14, '#9aa88d'], [.25, 3.1, 2.1, .3, .3, .3, '#2b2b2b'], [-.25, 3.1, 2.1, .3, .3, .3, '#2b2b2b'],
        [0, .7, -.5, 1.3, 3, 3, '#c98b3a'], [0, 1.2, -.45, 1.36, 2, 2, '#e0a65a'], [0, 1.6, -.4, 1.42, 1.2, 1.2, '#c98b3a'], [0, 1.9, -.35, 1.48, .5, .5, '#8a5a24'], [0, 3.7, -.5, 1, .2, 1.8, '#b07530']].map((b) => [b[0] * 2.2, b[1] * 2.2, b[2] * 2.2, b[3] * 2.2, b[4] * 2.2, b[5] * 2.2, b[6]]),
        think(me, w, mem) {
          mem.a = (mem.a === undefined ? 0 : mem.a); const h = me.home, to = [h[0] + Math.cos(mem.a) * 6.5, h[1] + 1 + Math.sin(mem.a) * 4.5]; if (dist(me, to) < 1) mem.a += Math.PI / 12;
          return { go: to, say: Math.random() < .03 ? pick(['I have been everywhere. Twice.', 'These beads... how do they fold?', 'A snake that never touches itself. Hm.', 'Bzz, bzz. How many of you are there?', 'Slowly is also a speed.']) : '' };
        } },
    },
  };
})()
