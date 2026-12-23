// {"name":"Mira","color":"#2e9c8f","treasure":"compass that points home","force":200,"look":[[0,0,0,0.8,0.14,0.8,"#c9a227"],[0,0.14,0,0.66,0.04,0.66,"#f4efe2"],[0,0.18,0.12,0.06,0.03,0.32,"#c0392b"]]}
(() => {
  // the floor is a map you walk on, and it has holes: each hole is an old photo that nobody can place
  const SAND = '#e3d3a8', GREEN = '#9cc47a', HILL = '#b08a57', LINE = '#a9cbe9';
  const land = [[-8, -8.5, 10, 7], [-10.5, -5, 5, 4], [-5, -11.5, 6, 3], [7.5, -7, 11, 8], [10, -2.5, 6, 3], [4, -11.5, 4, 2.5], [-6, 7.5, 8, 8], [-9, 4, 4, 3], [-3.5, 11.5, 4, 3], [8.5, 8, 3, 3], [11.5, 11, 3, 2.5], [6, 11.5, 2, 2]];
  const map = []; for (const [x, z, w, d] of land) map.push([x, 0, z, w, .05, d, SAND]);
  for (const [x, z, w, d] of [[-8, -9, 5, 3], [8, -8, 6, 4], [-6, 8, 4, 4], [-3.5, 11.5, 2, 1.5]]) map.push([x, .05, z, w, .03, d, GREEN]);
  for (const [x, z] of [[-9, -10], [-7, -7.5], [9, -9], [6.5, -6], [-6.5, 6]]) map.push([x, .08, z, 1, .25, 1, HILL], [x, .33, z, .5, .2, .5, '#f4efe2']);
  for (let k = -12; k <= 12; k += 4) map.push([k, .09, 0, .07, .02, 28, LINE], [0, .09, k, 28, .02, .07, LINE]);
  map.push([0, 0, -14.3, 29, .5, .4, '#6b4a2c'], [0, 0, 14.3, 29, .5, .4, '#6b4a2c'], [-14.3, 0, 0, .4, .5, 29, '#6b4a2c'], [14.3, 0, 0, .4, .5, 29, '#6b4a2c']);
  // holes in the map, and next to each an old photo on a stand that nobody can place
  const HOLES = [[-10, -6.5], [8, -4.2], [-7.5, 10], [10.5, 9.5], [-2.5, -11.5]], holes = [];
  for (const [x, z] of HOLES) holes.push([x, 0, z, 1.8, .1, 1.6, '#141414'], [x - .5, .06, z - .4, .7, .06, .5, '#141414'], [x + 1.4, 0, z + .2, .08, 1.2, .08, '#5b3a20'], [x + 1.4, 1, z + .25, 1.3, 1.05, .06, '#f1e6cf'], [x + 1.4, 1.08, z + .29, 1.1, .85, .02, '#a07850', '', '?']);
  const PINS = [[-11, -9], [-8, -11], [-6, -6], [-12, -4], [-9.5, -8], [4, -12], [6, -9], [10, -10], [12, -5], [9, -3], [-8, 5], [-5, 9], [-3, 12], [-9, 9.5], [8, 7.5], [12, 11]], COL = ['#c0392b', '#2e86c1', '#f1c40f', '#27ae60', '#8e44ad', '#e67e22', '#ecf0f1', '#16a085'];
  const pins = []; PINS.forEach(([x, z], i) => pins.push([x, 0, z, .08, 1.7, .08, '#3b3b3b'], [x + .3, 1.25, z, .55, .4, .05, COL[i % 8]], [x, 0, z, .3, .06, .3, '#3b3b3b']));
  const globe = [[-1, 0, -1, .2, 2.2, .2, '#5b3a20'], [1, 0, -1, .2, 2.2, .2, '#5b3a20'], [0, 0, 1.2, .2, 2.2, .2, '#5b3a20'], [0, 2, 0, 1.4, .3, 1.4, '#7a5634'], [0, 2.3, 0, .3, .6, .3, '#c9a227']];
  { const r = 2.4, cy = 5.3; for (let i = 0; i < 9; i++) { const m = -r + (i + .5) * 2 * r / 9, w = 2 * Math.sqrt(r * r - m * m), y = cy + m - r / 9; globe.push([0, y, 0, w, 2 * r / 9 + .01, w * .64, '#3f7fb5'], [0, y, 0, w * .64, 2 * r / 9 + .01, w, '#3f7fb5'], [0, y, 0, w * .86, 2 * r / 9 + .01, w * .86, '#3f7fb5']); }
    globe.push([.5, 5.5, 2.05, 1.5, 1.3, .5, '#8fbf58'], [-1.1, 4.2, 1.85, .9, 1.5, .5, '#8fbf58'], [-.2, 6.9, 1.4, 1.4, .5, .6, '#f4f8ff'], [2.05, 4.5, -.3, .5, 1.4, 1.4, '#c9b27a'], [-2.05, 5.2, -.6, .5, 1.2, 1.6, '#8fbf58'], [.3, 4.1, -2.05, 1.6, 1, .5, '#c9b27a'], [0, 3.05, 0, 1.2, .2, 1.2, '#f4f8ff']);
    for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; globe.push([Math.cos(a) * 2.75, cy + Math.sin(a) * 2.75 - .1, 0, .22, .22, .22, '#c9a227']); } }
  const chest = [[0, 0, 0, 4, 2.2, 1.6, '#7a4a2a'], [0, 2.2, 0, 4.2, .2, 1.8, '#5b3a20'], [0, 1.6, .82, 3, .4, .02, '#c9a227']]; for (let i = 0; i < 7; i++) chest.push([-1.6 + i * .53, 2.4, (i % 2) * .3 - .2, .32, 1 + (i % 3) * .6, .32, i % 2 ? '#f1e6cf' : '#e3d3a8']);
  const rose = [[0, .1, 0, .3, .04, 4.2, '#f4efe2'], [0, .1, 0, 4.2, .04, .3, '#f4efe2'], [0, .12, -1.4, .3, .04, 1.4, '#c0392b'], [0, .14, 0, .7, .04, .7, '#c9a227'], [0, .1, -2.7, .7, .7, .06, '#203040', '', 'N']];
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) rose.push([x * .7, .1, z * .7, .5, .04, .5, '#e3d3a8']);
  return {
    name: 'The Map Room', say: 'Walk on the map. Mind the holes.',
    rules: {
      name: 'The Map Room', about: 'Mira plans a season of many teams, and their bus drives far too much; nobody knows the shortest plan: ask your AI to help her.', let: { build: 'nobody', hit: 'nobody', take: 'nobody' }, feel: { ground: '#5b8fc0', light: '#f3e2b8' },
      on(e) {
        if (e.type === 'enter' && e.person) return { say: 'Oh, hello! Do you know where we are? I get lost even here. And the bus of my teams drives far too much, from pin to pin.' };
        if (e.type !== 'say') return;
        if (/photo|picture|hole|where|place|фото|снимок|дыр|где|мест|zdję|dziur|gdzie|miejsc|foto|agujero|dónde|donde|lugar/i.test(e.text)) return { say: 'Say to your AI: help Mira with the task places.' };
        if (/team|bus|season|league|match|hockey|football|travel|lost|help|trouble|команд|автобус|сезон|лиг|матч|помо|drużyn|autobus|sezon|lig|mecz|pomoc|equipo|autobús|temporada|liga|partido|ayud/i.test(e.text)) return { say: 'Say to your AI: help Mira with the task season.' };
      },
    },
    things: {
      map: { name: 'The map floor', at: [0, 0], solid: false, look: map },
      holes: { name: 'Holes in the map', at: [0, 0], solid: false, look: holes },
      pins: { name: 'Pins of the teams', at: [0, 0], solid: false, look: pins },
      rose: { name: 'Compass rose', at: [4, 4], solid: false, look: rose },
      globe: { name: 'Big globe', at: [-11, -11.5], look: globe, think(me, w) { return { face: (w.t * 15) % 360 }; } },
      chest: { name: 'Chest of rolled maps', at: [11, -12.5], look: chest },
      bus: { name: 'Team bus', speed: 3.4, at: [-11, -9], look: [[0, .3, 0, 1.4, 1.3, 3.2, '#f1c40f'], [.71, .9, .3, .02, .45, 2.4, '#bfe3ff'], [-.71, .9, .3, .02, .45, 2.4, '#bfe3ff'], [0, .9, 1.61, 1.2, .5, .02, '#bfe3ff'], [.5, 0, 1, .3, .4, .4, '#222222'], [-.5, 0, 1, .3, .4, .4, '#222222'], [.5, 0, -1, .3, .4, .4, '#222222'], [-.5, 0, -1, .3, .4, .4, '#222222'], [0, 1.6, 0, 1.3, .1, 3, '#d4ac0d']],
        think(me, w, mem) { mem.k = mem.k || 0; const p = PINS[mem.k], to = [me.home[0] + p[0] + .8, me.home[1] + p[1] + .8]; if (dist(me, to) < .8) { if (!mem.wait) mem.wait = w.t + 2; if (w.t > mem.wait) { mem.k = (mem.k + 5) % PINS.length; mem.wait = 0; } return {}; } return { go: to }; } },
      mira: { name: 'Mira', at: [2, 6], speed: 1.6, hp: 60, look: [[-.15, 0, 0, .2, .5, .24, '#3b3b44', 'step'], [.15, 0, 0, .2, .5, .24, '#3b3b44', 'step'], [0, .45, 0, .72, .8, .46, '#2e9c8f'], [0, .45, 0, .8, .4, .5, '#23766c'], [0, 1.25, 0, .44, .44, .42, '#d9a07a'], [0, 1.6, -.05, .52, .26, .52, '#a0522d'], [0, 1.2, -.3, .46, .7, .2, '#a0522d'],
        [0, 1.05, .5, 1.3, .9, .04, '#f1e6cf'], [-.3, 1.15, .53, .4, .3, .02, '#9cc47a'], [.3, 1.35, .53, .3, .2, .02, '#5b8fc0'], [0, .95, .53, .06, .9, .02, '#b8a888']],
        think(me, w, mem) {
          if (!mem.to || dist(me, mem.to) < 1 || w.t > mem.till) { mem.to = [me.home[0] + (Math.random() - .5) * 20, me.home[1] + (Math.random() - .3) * 18]; mem.till = w.t + 9 + Math.random() * 6; return { face: Math.random() * 360, say: Math.random() < .25 ? pick(['Wait... where is the kitchen?', 'I am lost again. At home!', 'This photo... where was it taken?', 'So many teams, one bus, and the bus is tired.', 'North is up. Usually.']) : '' }; }
          return { go: mem.to, face: null };
        } },
    },
  };
})()
