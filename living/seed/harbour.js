// {"name":"Captain Sol","color":"#1f3a68","treasure":"brass stethoscope","force":200,"look":[[0,0,0,0.12,0.6,0.12,"#b8b8b8"],[0,0.6,0,0.36,0.08,0.36,"#d4af37"],[0,-0.1,0.2,0.1,0.1,0.4,"#b8b8b8"]]}
(() => {
  // a harbour at sunset: white boats bring sealed boxes of papers, and on the quay they are sorted into two piles
  const WOOD = '#8a6a45', WHITE = '#fbfbf7', RIB = '#2e86c1', SEA = '#3f7fb5';
  const box = (x, y, z, s) => [[x, y, z, s, s * .85, s, WHITE], [x, y, z, s + .04, s * .85 + .02, s * .2, RIB], [x, y, z, s * .2, s * .85 + .02, s + .04, RIB]];
  const lh = [[0, 0, 0, 3.6, .8, 3.6, '#8a8478']]; for (let i = 0; i < 7; i++) { const w = 3.2 - i * .14; lh.push([0, .8 + i * 1.5, 0, w, 1.5, w, i % 2 ? '#c0392b' : WHITE]); }
  lh.push([0, 11.3, 0, 3.2, .3, 3.2, '#2b2b2b'], [0, 11.6, 0, 2, 1.6, 2, '#fff3b0', 'glow'], [0, 13.2, 0, 2.6, .5, 2.6, '#c0392b'], [0, 13.7, 0, 1.4, .5, 1.4, '#c0392b'], [0, 14.2, 0, .3, .6, .3, '#2b2b2b'], [0, .8, 1.75, 1, 1.7, .1, '#5b3a20']);
  for (const [x, z] of [[1.5, 1.5], [-1.5, 1.5], [1.5, -1.5], [-1.5, -1.5]]) lh.push([x, 11.6, z, .12, 1.6, .12, '#2b2b2b']);
  // the quay with the two piles and the heap nobody has sorted yet
  const quay = [[0, 0, 0, 27, .3, 4.4, '#9a9384'], [0, .3, 2.15, 27, .25, .25, '#7a756b']];
  const piles = [], pile = (x, n, flag, sign, col) => { let k = 0; for (let y = 0; y < 3; y++) for (let i = 0; i < n - y; i++) piles.push(...box(x - (n - y - 1) * .5 + i, .3 + y * .8, 0 + (k++ % 2) * .1, .9));
    piles.push([x + n * .5 + .4, .3, .8, .14, 3.4, .14, '#5b3a20'], [x + n * .5 + .4, 2.9, .82, 3.4, .8, .1, col, '', sign], [x, .3 + 3 * .8, 0, .08, 1.4, .08, '#5b3a20'], [x + .35, 3.3, 0, .6, .4, .04, flag]); };
  pile(-9, 4, '#27ae60', 'TRIAL', '#1e8449'); pile(-2.2, 4, '#8e8e8e', 'NOT A TRIAL', '#7b241c');
  for (const [x, y, z] of [[5.5, .3, 0], [6.3, .3, .3], [5.9, 1.05, .1], [7.1, .3, -.2], [6.7, 1.05, .2], [6.2, 1.8, 0], [7.8, .3, .4]]) piles.push(...box(x, y, z, .85));
  piles.push([6.4, 3.4, .8, .8, .8, .1, '#203040', '', '?']);
  const crane = [[0, .3, 0, 1.2, 7, 1.2, '#d68910'], [-2.4, 7.3, 0, 6.4, .6, .6, '#d68910'], [.9, 7.3, 0, .8, .8, .8, '#5d6470'], [-5, 5.1, 0, .05, 2.2, .05, '#2b2b2b'], ...box(-5, 4.2, 0, .9)];
  const pier = []; for (let z = -8; z <= 9; z += 2) pier.push([-1.7, -.6, z, .35, 1.4, .35, '#5b3a20'], [1.7, -.6, z, .35, 1.4, .35, '#5b3a20']); for (let z = -8.5; z <= 9; z += .9) pier.push([0, .02, z, 3, .02, .06, '#6b4a2c']);
  pier.push([0, .1, 9.4, 3.6, .5, .4, '#5b3a20'], [1.2, .6, 9.2, .5, .5, .5, '#c9c2b4'], [1.2, .9, 9.2, .3, .3, .3, '#2b2b2b']);
  const waves = []; for (let i = 0; i < 26; i++) { const x = -12 + (i * 7.3) % 24, z = -7 + ((i * 5.1) % 19); if (Math.abs(x) < 2.6) continue; waves.push([x, .02, z, 1.6 + (i % 3) * .6, .04, .14, '#9cc8ec', 'bob']); }
  const boat = [[0, 0, 0, 1.5, .5, 3, WHITE], [0, .5, 0, 1.7, .25, 3.3, WHITE], [0, -.05, 0, 1.4, .1, 2.8, '#2b4a6b'], [0, .75, -1, .12, 4, .12, '#5b3a20'], [0, 1.5, -.85, 1.5, 2.8, .06, '#fff8e8', 'flap'], [0, 4.3, -.85, 1.7, .1, .1, '#5b3a20'], [0, 4.6, -1, .4, .25, .05, RIB], ...box(0, .75, .8, .8)];
  const gull = [[0, 0, 0, .3, .25, .5, '#ffffff'], [-.4, .1, 0, .55, .05, .25, '#e8e8e8', 'flap'], [.4, .1, 0, .55, .05, .25, '#e8e8e8', 'flap'], [0, .05, .3, .1, .08, .15, '#f1c40f']];
  return {
    name: 'The Harbour of Medicine', say: 'Ahoy. Mind the edge of the pier.',
    rules: {
      name: 'The Harbour of Medicine', about: 'White boats bring boxes of medical papers, and Captain Sol must know of each one whether it is a trial with people: ask your AI to help him.', let: { build: 'nobody', hit: 'nobody', take: 'nobody' }, feel: { ground: SEA, light: '#ffcf9a' },
      on(e) {
        if (e.type === 'enter' && e.person) return { say: 'Ahoy! White boats bring me boxes of papers. Of each one I only need to know: is it a trial with people, or not?' };
        if (e.type !== 'say') return;
        if (/box|boat|ship|paper|trial|medic|doctor|sort|help|trouble|ящик|лодк|корабл|бумаг|испытан|медиц|врач|помо|skrzyn|łód|statek|papier|badani|lekarz|medycyn|pomoc|caja|barco|papel|ensayo|médic|ayud/i.test(e.text)) return { say: 'Say to your AI: help Captain Sol with the task trials.' };
      },
    },
    things: {
      quay: { name: 'Quay', at: [0, -11.2], solid: false, look: quay },
      lighthouse: { name: 'Lighthouse', at: [10.8, -10.8], look: lh },
      beam: { name: 'Light of the lighthouse', at: [10.8, -10.8], solid: false, look: [[3.2, 12.1, 0, 5.2, .5, .5, '#fff3b0', 'glow'], [-3.2, 12.1, 0, 5.2, .5, .5, '#fff3b0', 'glow']], think(me, w) { return { face: (w.t * 30) % 360 }; } },
      piles: { name: 'Two piles and a heap', at: [0, -11.6], look: piles },
      crane: { name: 'Crane', at: [3.2, -12.2], look: crane, think(me, w) { return { face: 160 + Math.sin(w.t / 5) * 40 }; } },
      pier: { name: 'Pier', at: [0, 0], solid: false, look: pier },
      waves: { name: 'Waves', at: [0, 0], solid: false, look: waves },
      buoy: { name: 'Buoy', count: 2, at: [[-6, 9], [7, 9.5]], look: [[0, -.2, 0, .9, .9, .9, '#c0392b', 'bob'], [0, .7, 0, .5, .4, .5, WHITE, 'bob'], [0, 1.1, 0, .3, .3, .3, '#ffd27a', 'blink']] },
      boat: { name: 'White boat', count: 3, speed: 1.6, at: [[-7, -4], [-7, 8], [7, 2]], look: boat,
        think(me, w) { const h = me.home, west = me.n < 2, cx = h[0] + (west ? -7.2 : 7.2), a = w.t / 9 + me.n * Math.PI; return { go: [cx + Math.cos(a) * 4, h[1] + 2 + Math.sin(a) * 6] }; } },
      gull: { name: 'Gull', count: 3, speed: 3, at: [[0, -6], [4, 0], [-4, 3]], look: gull, think(me, w) { const h = me.home, a = w.t / 5 + me.n * 2.1; return { go: [h[0] + Math.cos(a) * 8, h[1] - 3 + Math.sin(a) * 5], up: 7 + me.n * 1.5 }; } },
      sol: { name: 'Captain Sol', at: [0, 6], speed: 1.4, hp: 60, look: [[-.15, 0, 0, .22, .55, .26, '#1b2233', 'step'], [.15, 0, 0, .22, .55, .26, '#1b2233', 'step'], [0, .5, 0, .8, .9, .52, '#1f3a68'], [-.15, .85, .27, .08, .08, .02, '#d4af37'], [-.15, .6, .27, .08, .08, .02, '#d4af37'], [.15, .85, .27, .08, .08, .02, '#d4af37'], [.15, .6, .27, .08, .08, .02, '#d4af37'],
        [0, 1.45, 0, .46, .46, .44, '#e8b894'], [0, 1.25, .2, .44, .3, .14, '#f2f2f2'], [0, 1.72, 0, .58, .2, .58, '#fbfbf7'], [0, 1.68, .3, .5, .06, .16, '#1b1b1b'], [0, 1.8, .3, .14, .1, .03, '#d4af37'], [-.26, 1.05, .2, .06, .4, .06, '#9aa0a6'], [.26, 1.05, .2, .06, .4, .06, '#9aa0a6'], [.1, .75, .29, .18, .18, .04, '#c9c9c9'],
        [.5, .55, .25, .16, .5, .16, '#1f3a68'], [.5, .7, .4, .5, .6, .04, WHITE]],
        think(me, w, mem) {
          const h = me.home, walk = [[h[0], h[1] + 8.4], [h[0], h[1] - 7.4], [h[0] + 4.5, h[1] - 9.2], [h[0] - 2, h[1] - 9.2], [h[0] - 8.5, h[1] - 9.2], [h[0] - .2, h[1] - 6]];
          if (mem.i === undefined) mem.i = 0;
          if (dist(me, walk[mem.i]) < .8) { if (!mem.wait) mem.wait = w.t + 5; if (w.t > mem.wait) { mem.i = (mem.i + 1) % walk.length; mem.wait = 0; } return { face: mem.i >= 2 && mem.i <= 4 ? 'north' : null, say: Math.random() < .05 ? pick(['Trial or not a trial? Let me read...', 'Some got the medicine, some did not. A trial!', 'A letter about a cat. Not a trial.', 'Ahoy! Another boat of papers.', 'In my day I read them all myself.']) : '' }; }
          return { go: walk[mem.i], face: null };
        } },
    },
    build: [{ floor: '#8a6a45', from: [0, 9.2], to: [0, -9], width: 3 }],
  };
})()
