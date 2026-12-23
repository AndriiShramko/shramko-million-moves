// {"name":"Vera","color":"#3b4f9a","treasure":"a piece of a comet","force":200,"look":[[0,0,0,0.5,0.5,0.5,"#dfe8ff","glow"],[0,0.1,-0.5,0.36,0.3,0.6,"#9fc8ff","glow"],[0,0.15,-1.1,0.24,0.2,0.6,"#5f8fd0"]]}
(() => {
  // the dome has lost its roof: only the ribs stand against the stars, and a great telescope looks out through them
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const STONE = '#b9b2a4', RIB = '#8d96a6', C = [0, -3];
  const wall = []; for (let i = 0; i < 28; i++) { const a = i * Math.PI / 14, s = Math.sin(a); if (s > .96) continue; const h = 1.2 + Math.max(0, -s) * 4.6;
    wall.push([Math.cos(a) * 8, 0, s * 8, 2, h, 2, STONE], [Math.cos(a) * 8, h, s * 8, 2.1, .3, 2.1, '#9a9384']); if (s < -.3 && i % 2) wall.push([Math.cos(a) * 8.05, h - 2.2, s * 8.05, .7, 1, 2.05, '#ffd27a', 'glow']); }
  const ribs = []; for (const q of [0, 1, 2, 3]) { const a = q * Math.PI / 4, ca = Math.cos(a), sa = Math.sin(a); for (let k = 1; k < 18; k++) { const t = k * Math.PI / 18, r = Math.cos(t) * 8, y = 5.4 + Math.sin(t) * 6.6; if (q === 2 && Math.cos(t) > .3) continue; ribs.push([ca * r, y, sa * r, .45, .45, .45, RIB]); } }
  ribs.push([0, 11.9, 0, 1.4, .3, 1.4, RIB]);
  const tube = [[0, 0, 0, 1.8, 9, 1.2, '#f2f2f2'], [0, 0, 0, 1.2, 9, 1.8, '#f2f2f2'], [0, 1, 0, 2, .4, 2, '#3b4f9a'], [0, 5, 0, 2, .4, 2, '#3b4f9a'], [0, 8.6, 0, 2.1, .6, 2.1, '#3b4f9a'], [0, 9.2, 0, 1.3, .1, 1.3, '#9fd0ff', 'glow'], [.9, 6.4, 0, .5, 2.4, .5, '#cfcfcf'], [0, -.6, 0, .7, .6, .7, '#2b2b2b']];
  const mount = [[0, 0, 0, 2.6, 1, 2.6, '#6b6f78'], [0, 1, 0, 1.4, 1.8, 1.4, '#565a62'], [-1.1, 2.6, 0, .3, 1.4, 1, '#3b4f9a'], [1.1, 2.6, 0, .3, 1.4, 1, '#3b4f9a'], [0, 0, 2.6, 2.4, .7, 1.4, '#6b6f78'], [0, .7, 2.6, 1, .2, .6, '#ffd27a', 'glow']];
  // the picture of the sun telescope: the bright sun hidden behind a black disk, and somewhere in the glare a tiny comet
  const board = [[-2.4, 0, 0, .3, 6, .3, '#5b3a20'], [2.4, 0, 0, .3, 6, .3, '#5b3a20'], [0, 1.2, 0, 5.4, 5, .2, '#0b0b14']];
  for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12, r = 1.75 + (i % 3) * .35; board.push([Math.cos(a) * r, 3.7 + Math.sin(a) * r, .12, .5 + (i % 2) * .3, .5, .04, i % 2 ? '#ff9a3c' : '#ffd27a', 'glow']); }
  board.push([0, 3.7 - 1.25, .14, 2.5, 2.5, .04, '#141414'], [0, 3.7 - .25, .16, .5, .5, .03, '#ffffff', 'glow'], [1.9, 5.2, .16, .3, .3, .03, '#ffffff', 'glow'], [1.55, 5.38, .16, .5, .12, .03, '#cfe0ff'], [1.15, 5.55, .16, .45, .08, .03, '#8fa8d0'], [0, 6.35, .12, 4.8, .55, .04, '#203040', '', 'WHERE IS THE COMET?']);
  const sky = []; for (let i = 0; i < 80; i++) { const x = -13 + rnd() * 26, z = -13 + rnd() * 26, y = 13 + rnd() * 10, s = .16 + rnd() * .3; sky.push([x, y, z, s, s, s, rnd() < .2 ? '#ffe9a8' : rnd() < .3 ? '#bcd4ff' : '#ffffff', rnd() < .35 ? 'blink' : 'glow']); }
  sky.push([-9, 21, -12, 2.2, 2.2, .4, '#f4f1d0', 'glow'], [-8.4, 21.4, -11.8, 1.6, 1.8, .4, '#0b0e22']);
  const hill = [[0, 0, 0, 6, 1.2, 4.5, '#e8eef5'], [.3, 1.2, -.3, 4.2, 1.1, 3.2, '#f4f8ff'], [.6, 2.3, -.5, 2.2, .8, 1.8, '#ffffff'], [-1.5, 6, .5, 3.6, .3, 2.2, '#c9d3e0'], [1.2, 6.4, 0, 3, .25, 2, '#c9d3e0'], [0, 6.2, .4, 1.6, .2, 1.4, '#dde5f0']];
  const cot = [[0, 0, 0, 2.6, .6, 1.2, '#5b3a20'], [0, .6, 0, 2.5, .25, 1.1, '#7a8fc8'], [-1, .85, 0, .6, .25, .9, '#f4efe2'], [.5, .85, 0, 1.4, .1, 1.1, '#3b4f9a'], [1.6, 0, .9, .7, .9, .5, '#c0392b'], [1.6, .9, .9, .5, .5, .1, '#f4efe2', '', 'Z']];
  return {
    name: 'The Observatory without a Roof', say: 'Quiet, please. Somebody is counting comets.',
    rules: {
      name: 'The Observatory without a Roof', about: 'The sun hides small comets in its glare, and nobody has looked at all the pictures of it: ask your AI to help Vera.', let: { build: 'nobody', hit: 'nobody', take: 'nobody' }, feel: { time: 'night', ground: '#3f4a3c', light: '#1d2652' },
      on(e) {
        if (e.type === 'enter' && e.person) return { say: 'Good evening! Shh. The sun hides small comets in its glare, and there are so many pictures to look at. Will you look too?' };
        if (e.type !== 'say') return;
        if (/cloud|snow|satellite|weather|облак|снег|спутник|погод|chmur|śnieg|snieg|satelit|pogod|nube|nieve|satélite|tiempo/i.test(e.text)) return { say: 'Say to your AI: help Vera with the task clouds.' };
        if (/comet|sun|glare|telescope|star|sky|picture|help|trouble|комет|солн|телескоп|звезд|неб|помо|komet|słońc|slonc|teleskop|gwiazd|niebo|pomoc|cometa|sol|telescopio|estrella|cielo|ayud/i.test(e.text)) return { say: 'Say to your AI: help Vera with the task comets.' };
      },
    },
    things: {
      wall: { name: 'Round wall', at: C, look: wall },
      ribs: { name: 'Ribs of the lost roof', at: C, solid: false, look: ribs },
      mount: { name: 'Telescope pier', at: C, look: mount },
      tube: { name: 'Great telescope', at: C, solid: false, look: tube, think(me, w) { return { up: 3.4, roll: 28 + Math.sin(w.t / 9) * 10, lean: -22, face: 'south' }; } },
      board: { name: 'Picture of the sun', at: [-10.6, -9.5], look: board },
      sky: { name: 'Stars', at: [0, 0], solid: false, look: sky },
      hill: { name: 'Snow and a thin cloud', at: [10.4, -9], look: hill },
      cot: { name: 'Camp bed', at: [-10.5, 8.5], look: cot },
      comet: { name: 'Comet', speed: 4, at: [-12, -11], look: [[0, 0, 0, .9, .9, .9, '#f4f8ff', 'glow'], [0, .1, -1, .7, .6, 1.2, '#bfe0ff', 'glow'], [0, .15, -2.2, .5, .45, 1.3, '#8fc0f0', 'glow'], [0, .2, -3.5, .35, .3, 1.4, '#5f8fd0', 'glow'], [0, .22, -4.8, .2, .2, 1.2, '#3f5f9a']],
        think(me, w) { const h = me.home, z = h[1] - 11; if (me.x > h[0] + 11.5) return { to: [h[0] - 12, z], up: 16 }; return { go: [h[0] + 12, z], up: 16 }; } },
      satellite: { name: 'Satellite', speed: 2.6, at: [10, 0], look: [[0, 0, 0, .7, .6, .7, '#d4af37'], [-1, .15, 0, 1.2, .08, .6, '#2e5aa8'], [1, .15, 0, 1.2, .08, .6, '#2e5aa8'], [0, .6, 0, .08, .5, .08, '#cccccc'], [0, -.1, .4, .2, .2, .1, '#ff5050', 'blink']],
        think(me, w) { const h = me.home, a = w.t / 10; return { go: [h[0] + Math.cos(a) * 10, h[1] - 2 + Math.sin(a) * 9], up: 13 }; } },
      vera: { name: 'Vera', at: [-3, 4.5], speed: 1.4, hp: 60, look: [[-.15, 0, 0, .2, .5, .24, '#22273a', 'step'], [.15, 0, 0, .2, .5, .24, '#22273a', 'step'], [0, .45, 0, .78, .9, .5, '#3b4f9a'], [-.2, .9, .26, .1, .1, .02, '#ffe9a8', 'glow'], [.2, .6, .26, .1, .1, .02, '#ffe9a8', 'glow'], [0, 1.2, .05, .6, .16, .52, '#e67e22'],
        [0, 1.4, 0, .44, .44, .42, '#f0c8a8'], [0, 1.78, 0, .48, .2, .46, '#3b4f9a'], [.18, 1.98, -.1, .2, .26, .2, '#3b4f9a'], [.3, 2.15, -.2, .16, .16, .16, '#f4efe2'], [.45, .8, .25, .2, .26, .2, '#f4efe2'], [-.1, 1.42, .22, .08, .02, .02, '#2b2b2b'], [.1, 1.42, .22, .08, .02, .02, '#2b2b2b']],
        think(me, w, mem) {
          const h = me.home, walk = [[h[0] + 1.6, h[1] + 1.4], [h[0] - 8.5, h[1] - 6.2], [h[0] - 9, h[1] + 7], [h[0] + 7.8, h[1] - 5.6], [h[0] + 3, h[1] + 7]];
          if (mem.i === undefined) mem.i = 0;
          if (dist(me, walk[mem.i]) < .8) { if (!mem.wait) mem.wait = w.t + (mem.i === 2 ? 9 : 5); if (w.t > mem.wait) { mem.i = (mem.i + 1) % walk.length; mem.wait = 0; } return { face: mem.i === 0 || mem.i === 3 ? 'north' : null, say: Math.random() < .05 ? pick(['Yawn... is it morning already?', 'The sun hides them. Right at its edge.', 'Thin cloud, or snow? The satellite cannot tell.', 'I sleep when the sun is up. The comets do not.', 'One more picture. Just one more.']) : '' }; }
          return { go: walk[mem.i], face: null };
        } },
    },
    build: [{ floor: '#5a5f66', from: [0, 13], to: [0, 5.5], width: 2 }],
  };
})()
