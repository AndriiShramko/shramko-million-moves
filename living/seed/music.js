// {"name":"The Frog Choir","color":"#4f9a3c","treasure":"the lost note","force":200,"look":[[0,0,0,0.55,0.42,0.12,"#1b1b1b"],[0.24,0,0,0.08,1.2,0.08,"#1b1b1b"],[0.4,0.95,0,0.32,0.14,0.08,"#1b1b1b"]]}
(() => {
  // a tower whose walls are great music sheets, nearly empty; the wind plays only what is written there, through the pipes on top
  const PAPER = '#efe3c4', INKC = '#2b2118', WOOD = '#5b3a20', LILY = '#3f8f3a';
  const tower = [[0, 0, 0, 6, 12, 5, PAPER], [0, 12, 0, 6.6, .5, 5.6, WOOD], [0, 0, 0, 6.4, .8, 5.4, WOOD]];
  for (const [x, z] of [[-3, -2.5], [3, -2.5], [-3, 2.5], [3, 2.5]]) tower.push([x, 0, z, .5, 12.2, .5, WOOD]);
  for (const s of [3.2, 6.4, 9.6]) for (let l = 0; l < 5; l++) { const y = s + l * .36; tower.push([0, y, 2.52, 5.4, .06, .02, INKC], [3.02, y, 0, .02, .06, 4.4, INKC], [-3.02, y, 0, .02, .06, 4.4, INKC]); }
  const note = (x, y, z) => tower.push([x, y, z, .5, .36, .05, INKC], [x + .22, y, z, .07, 1.2, .05, INKC]);
  note(-1.8, 3.2, 2.56); note(-.6, 3.56, 2.56); note(.8, 3.92, 2.56); note(-.4, 6.76, 2.56); tower.push([2.1, 3.2, 2.56, .08, 1.44, .05, INKC], [2.4, 3.2, 2.56, .2, 1.44, .05, INKC], [-2.4, 3.2, 2.56, .14, 1.6, .05, INKC]);
  for (let i = 0; i < 9; i++) { const h = 1.2 + (4 - Math.abs(i - 4)) * .75, x = -2.4 + i * .6; tower.push([x, 12.5, 0, .5, h, .5, '#c8ccd2'], [x, 12.5 + h * .3, .26, .3, .2, .02, '#2b2b2b']); }
  const ribbons = []; for (const [x, z, c, dx] of [[-3.2, 2.7, '#e74c3c', -1], [3.2, 2.7, '#f1c40f', 1], [-3.2, -2.7, '#3498db', -1], [3.2, -2.7, '#9b59b6', 1]]) for (let k = 0; k < 4; k++) ribbons.push([x + dx * (.6 + k * 1.1), 12 - k * .45, z, 1.1, .28, .06, c, 'flap']);
  for (const [x, y] of [[-4.5, 17.5], [-1.5, 18.6], [2, 17.8], [5, 18.8]]) ribbons.push([x, y, 0, .5, .36, .1, INKC, 'bob'], [x + .22, y, 0, .07, 1.1, .1, INKC, 'bob']);
  for (const [x, y, w] of [[-5, 15.5, 2.6], [4.4, 15, 2.2], [0, 19.6, 3]]) ribbons.push([x, y, 0, w, .1, .1, '#eaf4ff', 'bob'], [x + w * .45, y + .25, 0, .1, .5, .1, '#eaf4ff', 'bob']);
  // a keyboard laid on the grass in front of the tower
  const keys = []; for (let i = 0; i < 14; i++) keys.push([-6.3 + i * .97, 0, 0, .9, .14, 3, '#fbfbf7']); for (let i = 0; i < 13; i++) if (i % 7 !== 2 && i % 7 !== 6) keys.push([-6.3 + i * .97 + .485, .14, -.55, .55, .14, 1.9, '#1b1b1b']);
  const pond = []; for (let i = 0; i < 7; i++) { const t = (i - 3) / 3.5, w = 14 * Math.sqrt(1 - t * t); pond.push([0, 0, t * 4.2, w, .05, 1.25, '#3f8fa0']); } pond.push([0, .02, 0, 9, .04, 6, '#4aa0b0']);
  const PADS = [[-4, 0], [-1.6, 2], [1.4, -1.2], [4, .8], [0, .2]]; for (const [x, z] of PADS) pond.push([x, .06, z, 1.6, .05, 1.3, LILY], [x + .3, .07, z + .3, .5, .05, .5, '#4aa0b0']);
  pond.push([-5.5, .08, -2.2, .4, .6, .4, '#f5b7c8'], [5.8, .08, 2.5, .4, .5, .4, '#fbfbf7']); for (let k = 0; k < 6; k++) pond.push([-7.3 + k * .3, 0, 1.5 + (k % 2) * .5, .1, 1.4 + (k % 3) * .4, .1, '#6b8f3a']);
  const easel = [[-.9, 0, .3, .15, 4, .15, WOOD], [.9, 0, .3, .15, 4, .15, WOOD], [0, 0, -.6, .15, 4.2, .15, WOOD], [0, 1.4, .35, 3.4, 2.7, .12, WOOD], [0, 1.55, .42, 3.1, 2.4, .02, '#c9a96e']];
  for (const s of [3.3, 2.4]) for (let l = 0; l < 5; l++) easel.push([0, s + l * .12, .44, 2.7, .03, .01, '#8a6a45']); easel.push([-.6, 2.4, .45, .18, .13, .01, '#6b4a2c'], [.3, 3.45, .45, .18, .13, .01, '#6b4a2c'], [.8, 2.55, .45, .18, .13, .01, '#6b4a2c']);
  const frog = [[0, 0, 0, .7, .4, .8, '#4f9a3c'], [0, .35, .2, .6, .35, .5, '#5fb04a'], [-.18, .66, .3, .18, .18, .18, '#ffffff'], [.18, .66, .3, .18, .18, .18, '#ffffff'], [-.18, .7, .38, .08, .08, .04, '#1b1b1b'], [.18, .7, .38, .08, .08, .04, '#1b1b1b'], [0, .4, .46, .34, .14, .04, '#e86b8a'], [-.4, 0, -.2, .3, .2, .5, '#3f8530'], [.4, 0, -.2, .3, .2, .5, '#3f8530'], [0, .38, .3, .4, .05, .3, '#e8f0c0']];
  return {
    name: 'The Tower of Music', say: 'Hush... the choir is warming up.',
    rules: {
      name: 'The Tower of Music', about: 'The wind plays only what is written on the walls, and the walls are nearly empty, because old music exists only as pictures: ask your AI to help the frogs.', let: { build: 'nobody', hit: 'nobody', take: 'nobody' },
      feel: { ground: '#7fae5a', light: '#ffd6e8', tune: 'c4 e4 g4 c5:2 - g4 e4 c4:2 - d4 f4 a4 d5:2 - a4 f4 d4:2', tempo: 100, wave: 'triangle' },
      on(e) {
        if (e.type === 'enter' && e.person) return { say: 'Croak! Welcome! Our wind plays only what is written on the walls, and the walls are nearly empty. Old music lives only in pictures.' };
        if (e.type !== 'say') return;
        if (/music|note|song|score|sheet|wall|wind|frog|sing|choir|help|trouble|музык|нот|песн|стен|ветер|лягуш|хор|помо|muzyk|nut|piosen|ścian|scian|wiatr|żab|zab|chór|pomoc|música|musica|nota|canción|cancion|pared|viento|rana|coro|ayud/i.test(e.text)) return { say: 'Say to your AI: help the frogs and their conductor with the task music.' };
      },
    },
    things: {
      tower: { name: 'Tower of Music', at: [0, -9.5], look: tower },
      ribbons: { name: 'Ribbons and notes in the wind', at: [0, -9.5], solid: false, look: ribbons },
      keys: { name: 'Keyboard in the grass', at: [0, -4], solid: false, look: keys },
      pond: { name: 'Pond', at: [0, 4.5], solid: false, look: pond },
      easel: { name: 'Old music, only a picture', at: [-10.5, -8.5], look: easel },
      stump: { name: 'Podium', at: [0, 10.2], solid: false, look: [[0, 0, 0, 1.4, .8, 1.4, '#7a5634'], [0, .8, 0, 1.2, .04, 1.2, '#c9a96e']] },
      frog: { name: 'Singing frog', count: 3, speed: 2.4, at: [[-4, 4.5], [1.4, 3.3], [4, 5.3]], look: frog,
        think(me, w, mem) { const h = me.home; if (mem.k === undefined) mem.k = [0, 2, 3][me.n]; const p = PADS[mem.k], to = [h[0] + p[0], h[1] + 4.5 + p[1]];
          if (dist(me, to) < .4) { if (!mem.wait) mem.wait = w.t + 3 + me.n * 2; if (w.t > mem.wait) { mem.k = (mem.k + 1 + me.n) % PADS.length; mem.wait = 0; } return { face: 'south', up: .12 + Math.abs(Math.sin(w.t * 4 + me.n)) * .15, fx: Math.random() < .04 ? { kind: 'hearts', color: '#ffffff', r: .6 } : null }; }
          return { go: to, up: .12 + Math.abs(Math.sin(w.t * 6)) * 1.1 }; } },
      conductor: { name: 'The Conductor', at: [0, 10.2], speed: 1.3, hp: 60, look: [[-.16, 0, 0, .22, .5, .26, '#1b1b1b', 'step'], [.16, 0, 0, .22, .5, .26, '#1b1b1b', 'step'], [0, .45, 0, .8, .85, .5, '#1b1b1b'], [0, .5, -.3, .6, .6, .2, '#1b1b1b'], [0, .7, .26, .3, .6, .02, '#fbfbf7'], [0, 1.18, .27, .3, .12, .04, '#c0392b'],
        [0, 1.35, 0, .62, .46, .56, '#8a8a3a'], [-.2, 1.66, .16, .2, .18, .2, '#c9c96a'], [.2, 1.66, .16, .2, .18, .2, '#c9c96a'], [-.2, 1.7, .26, .08, .08, .04, '#1b1b1b'], [.2, 1.7, .26, .08, .08, .04, '#1b1b1b'], [0, 1.4, .29, .4, .05, .02, '#5a5a20'], [.5, 1.1, .2, .14, .5, .14, '#1b1b1b'], [.55, 1.6, .3, .05, .8, .05, '#fbfbf7']],
        think(me, w, mem) {
          const h = me.home, walk = [[h[0], h[1] + 10.2], [h[0] - 8.5, h[1] + 6], [h[0] - 7.2, h[1] - 1.5], [h[0] + 7.2, h[1] - 1.5], [h[0] + 8.5, h[1] + 6]];
          if (mem.i === undefined) mem.i = 0;
          if (dist(me, walk[mem.i]) < .6) { if (!mem.wait) mem.wait = w.t + (mem.i ? 4 : 10); if (w.t > mem.wait) { mem.i = (mem.i + 1) % walk.length; mem.wait = 0; }
            if (!mem.i) return { up: .84, face: 'north', roll: Math.sin(w.t * 3) * 10, say: Math.random() < .05 ? pick(['And... one, two!', 'Lovely. But what comes next?', 'The wind has nothing more to read.', 'Sing it again, my dears. It is all we have.']) : '' };
            return { roll: 0, up: 0, say: Math.random() < .04 ? pick(['So much paper, so few notes.', 'Old music, only pictures...']) : '' }; }
          return { go: walk[mem.i], roll: 0, up: 0, face: null };
        } },
    },
    build: [{ floor: '#a5865a', from: [0, 13], to: [0, 11.2], width: 2 }],
  };
})()
