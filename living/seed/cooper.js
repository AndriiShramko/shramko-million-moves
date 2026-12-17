// {"name":"Cooper Bartek","color":"#b5651d","treasure":"silver hoop","force":200,"look":[[0,0,0,0.6,0.14,0.6,"#cfd6dc"],[0,0.14,0,0.4,0.1,0.4,"#eef3f6","glow"]]}
(() => {
  // the server puts here the best placement the players have found so far: middles of barrels in a cellar with the side 1
  const BARRELS = null; const S = 11.6, b = BARRELS || [[.25, .25], [.75, .25], [.25, .75], [.75, .75]], wood = ['#a9743f', '#9a6636', '#b5804a', '#8f5d30'];
  const r = S * Math.min(...b.map((p) => Math.min(p[0], p[1], 1 - p[0], 1 - p[1])));
  const barrel = (p, i) => { const x = +(p[0] * S - S / 2).toFixed(2), z = +(p[1] * S - S / 2).toFixed(2), c = wood[i % 4], h = +(Math.min(1.1, r * 1.5)).toFixed(2); return [[x, .1, z, r * 1.94, h, r * .8, c], [x, .1, z, r * .8, h, r * 1.94, c], [x, .1, z, r * 1.42, h + .05, r * 1.42, c], [x, h + .1, z, r * 1.05, .08, r * 1.05, '#d9b27c']]; };
  const rim = [[0, 0, 0, S + .6, .1, S + .6, '#6d5a44'], [0, 0, -S / 2 - .18, S + .7, .7, .34, '#8d8a84'], [0, 0, S / 2 + .18, S + .7, .45, .34, '#8d8a84'], [-S / 2 - .18, 0, 0, .34, .6, S, '#8d8a84'], [S / 2 + .18, 0, 0, .34, .6, S, '#8d8a84']];
  const all = b.flatMap(barrel), things = { cellar: { name: 'The smallest cellar', hp: 400, at: [0, -7.6], look: rim.concat(all.slice(0, 152)) } };
  // more than 38 barrels do not fit into one thing: the rest stand on the same spot as a second, a third and a fourth one
  for (let k = 1; k * 152 < all.length; k++) things['barrels' + k] = { name: 'Barrels', hp: 400, solid: false, at: [0, -7.6], look: all.slice(k * 152, k * 152 + 152) };
  return {
    name: 'The smallest cellar', say: 'Who can fit my barrels better?',
    rules: {
      name: 'Cellar of Cooper Bartek', about: 'Help me to fit round barrels into the smallest square cellar. Nobody on Earth knows the best way. Ask your AI to count.', let: { build: 'nobody', hit: 'nobody', take: 'nobody' }, feel: { ground: '#b9a077' },
      on(e) { if (e.type === 'enter' && e.person) return { say: 'Round barrels, one small cellar, and nobody on Earth knows the best way. Ask your AI to help!' }; if (e.type === 'say' && /barrel|cellar|help|боч|погреб|помо/i.test(e.text)) return { say: 'Say to your AI: help the cooper with his cellar.' }; },
    },
    things: Object.assign(things, {
      house: { name: 'House of the cooper', hp: 300, at: [-9, 8], look: [[0, 0, 0, 5, 2.6, 4, '#c8a06a'], [0, 2.6, 0, 5.6, .5, 4.6, '#7a4a2a'], [0, 3.1, 0, 4, .5, 3.2, '#8a5632'], [0, 3.6, 0, 2.2, .4, 1.8, '#7a4a2a'], [0, 0, 2.05, 1.1, 1.8, .1, '#5b3a20'], [-1.6, 1, 2.05, .9, .9, .1, '#ffe2a0', 'glow'], [1.6, 1, 2.05, .9, .9, .1, '#ffe2a0', 'glow']] },
      pile: { name: 'New barrels', hp: 60, at: [8, 8], look: [[-.7, 0, 0, 1.2, 1.1, 1.2, wood[0]], [.7, 0, 0, 1.2, 1.1, 1.2, wood[1]], [0, 1.1, 0, 1.2, 1.1, 1.2, wood[2]], [-.7, .3, 0, 1.26, .1, 1.26, '#4b4f55'], [.7, .3, 0, 1.26, .1, 1.26, '#4b4f55'], [0, 1.5, 0, 1.26, .1, 1.26, '#4b4f55']] },
      cooper: { name: 'Cooper Bartek', from: 'house', speed: 2.2, hp: 90, sight: 12, look: [[-.16, 0, 0, .22, .5, .26, '#4a3a2a', 'step'], [.16, 0, 0, .22, .5, .26, '#4a3a2a', 'step'], [0, .5, 0, .74, .7, .5, '#b5651d'], [0, .55, .26, .6, .6, .06, '#e7dcc6'], [0, 1.2, 0, .46, .44, .44, '#e6b48c'], [0, 1.2, .2, .4, .2, .12, '#7a5230'], [0, 1.6, 0, .5, .14, .5, '#5b3a20'], [.5, .5, .15, .1, .5, .1, '#8a5a2b'], [.5, 1, .15, .34, .18, .18, '#9aa0a6']],
        think(me, w, mem) {
          const h = me.home, walk = [[h[0] - 7, h[1] + .5], [h[0] + 7, h[1] + .5], [h[0] + 7, h[1] + 5], [h[0] - 4, h[1] + 4]]; if (mem.i === undefined) mem.i = 0; if (dist(me, walk[mem.i]) < 1) { if (!mem.wait) mem.wait = w.t + 5; if (w.t > mem.wait) { mem.i = (mem.i + 1) % 4; mem.wait = 0; } return Math.random() < .04 ? { say: pick(['One more barrel...', 'If I turn this row a little...', 'My grandfather did not know either.']) } : {}; }
          return { go: walk[mem.i] };
        } },
    }),
    build: [{ floor: '#a58f6c', from: [-8, 0], to: [8, 1], fill: true }, { floor: '#a58f6c', from: [-1, 1], to: [1, 14], fill: true }],
  };
})()
