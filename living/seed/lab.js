// {"name":"Oskar","color":"#5fb3a1","treasure":"notebook of mistakes","force":200,"look":[[0,0,0,0.7,0.12,0.9,"#2f3e5c"],[0,0.12,0,0.64,0.05,0.84,"#f4efe2"],[0.2,0.17,0,0.06,0.02,0.7,"#c0392b"]]}
(() => {
  // a stone bridge over a river, a lab hut on it, glass tubes under it that bubble in colours that have no name
  const STONE = '#9b9188', DARK = '#7d746c', WOOD = '#7a5634', NONAME = ['#7fffd4', '#ff6ec7', '#c8ff3a', '#9b7bff', '#ffb347', '#5ff2ff'];
  const ball = (x, y, z, r, c) => { const o = [], n = 8, h = 2 * r / n; for (let i = 0; i < n; i++) { const m = -r + (i + .5) * h, w = 2 * Math.sqrt(Math.max(.01, r * r - m * m)); o.push([x, y + i * h, z, w, h + .01, w * .62, c], [x, y + i * h, z, w * .62, h + .01, w, c], [x, y + i * h, z, w * .86, h + .01, w * .86, c]); } return o; };
  const arch = []; for (let x = -7.5; x <= 7.5; x += 1) { const u = Math.max(0, 4.3 * (1 - (x / 7.2) * (x / 7.2))); arch.push([x, u, 0, 1.02, 5 - u, 3.4, Math.abs(x) > 6.6 ? DARK : STONE]); }
  for (let k = 0; k < 5; k++) { const x = 8.5 + k, h = 5 - k; arch.push([x, 0, 0, 1, h, 3, STONE], [-x, 0, 0, 1, h, 3, STONE]); }
  const deck = [[0, 5, 0, 17, .5, 3.8, '#8a6a4a']]; for (let x = -8; x <= 8; x += 2) deck.push([x, 5.5, 1.75, .14, .9, .14, WOOD], [x, 5.5, -1.75, .14, .9, .14, WOOD]); deck.push([0, 6.35, 1.75, 16.2, .12, .12, WOOD], [0, 6.35, -1.75, 16.2, .12, .12, WOOD]);
  const hut = [[0, 5.5, 0, 6, 3.4, 3, '#e6dfcf'], [0, 8.9, 0, 6.8, .4, 3.6, '#4b3f63'], [0, 9.3, 0, 5.4, .4, 2.8, '#574a73'], [0, 9.7, 0, 3.8, .4, 2, '#4b3f63'], [0, 10.1, 0, 2.2, .35, 1.2, '#574a73'],
    [0, 5.5, 1.52, 1.1, 2.1, .08, '#5b3a20'], [-1.9, 6.6, 1.52, 1.2, 1.1, .08, '#ffe9a8', 'glow'], [1.9, 6.6, 1.52, 1.2, 1.1, .08, '#ffe9a8', 'glow'], [0, 7.9, 1.55, 3.6, .7, .08, '#2c3e50', '', 'LABORATORY'],
    [2.4, 9, -.6, .5, 1.8, .5, '#6d6158'], [2.4, 10.8, -.6, .6, .5, .6, '#9b7bff', 'blink']];
  const mast = [[-1.6, 10, 0, .16, 9, .16, '#55606b'], [-1.6, 13, 0, 1.4, .1, .1, '#55606b'], [-1.6, 15.5, 0, 1, .1, .1, '#55606b'], [-1.6, 17.6, 0, .6, .1, .1, '#55606b'], [-1.6, 19, 0, .34, .34, .34, '#ff3b30', 'blink'],
    [-1.05, 14, .2, .9, .9, .16, '#c9d2da'], [-.4, 14.2, .3, .1, .5, .1, '#55606b'], [-.2, 17.6, 0, .1, 1.2, 1.2, '#9ff3ff', 'blink'], [.3, 17.2, 0, .1, 2, 2, '#9ff3ff', 'blink']];
  const tubes = [[0, 0, 1.2, 7.6, .25, 1.4, '#6b4a2c']]; for (let i = 0; i < 9; i++) { const x = -3.6 + i * .9, h = 1.6 + (i * 7 % 5) * .4, c = NONAME[i % 6]; tubes.push([x, .25, 1.2, .56, h, .56, c, 'glow'], [x, .25 + h, 1.2, .62, .5, .62, '#eef8ff'], [x, h + 1, 1.2, .18, .18, .18, c, 'bob'], [x + .12, h + 1.5, 1.1, .12, .12, .12, c, 'bob']); }
  for (let i = 0; i < 4; i++) { const x = -3 + i * 2, c = NONAME[(i + 2) % 6]; tubes.push([x, 3.2, -.6, .04, 1.8, .04, '#bbbbbb'], [x, 2.4, -.6, .7, .8, .7, '#e8f6ff'], [x, 2.45, -.6, .56, .55, .56, c, 'glow']); }
  tubes.push([0, 1.2, 1.9, 7, .1, .1, '#e8f6ff'], [-3.6, .25, 1.9, .1, 1, .1, '#e8f6ff'], [3.6, .25, 1.9, .1, 1, .1, '#e8f6ff']);
  const river = [[0, 0, 0, 9, .05, 29, '#3f7fb5'], [-4.6, 0, 0, .5, .5, 29, DARK], [4.6, 0, 0, .5, .5, 29, DARK]]; for (let i = 0; i < 9; i++) river.push([((i * 5) % 7) - 3, .06, -13 + i * 3.2, 1.6 + (i % 3), .02, .12, '#8cc3ea']);
  const stones = []; for (let i = 0; i < 5; i++) stones.push([-3.6 + i * 1.8, 0, 0, 1.1, .3, .9, '#8f8a84']);
  // the metal ball with charges that ran apart, and the jar of cold argon
  const dots = [[0, 1, 1], [.7, .6, .7], [-.7, .6, .7], [0, .3, 1.02], [.95, 0, .3], [-.95, 0, .3], [.5, -.6, .65], [-.5, -.6, .65], [0, -.85, .5]].map((d) => [d[0] * 1.9, 2.1 + d[1] * 1.9, d[2] * 1.9, .3, .3, .3, '#ffd23f', 'glow']);
  const sphere = [[0, 0, 0, 1.4, .3, 1.4, '#3b3f45'], [0, .3, 0, .4, .4, .4, '#3b3f45']].concat(ball(0, .4, 0, 1.9, '#b8c2cc'), dots, [[0, .05, 1.6, 2.6, .5, .12, '#2c3e50', '', 'CHARGES']]);
  const jar = [[0, 0, 0, 2.6, .3, 2.6, '#55606b'], [0, 3.6, 0, 2.7, .3, 2.7, '#55606b'], [-1.2, .3, 1.2, .1, 3.3, .1, '#dff3ff'], [1.2, .3, 1.2, .1, 3.3, .1, '#dff3ff'], [-1.2, .3, -1.2, .1, 3.3, .1, '#dff3ff'], [1.2, .3, -1.2, .1, 3.3, .1, '#dff3ff'], [0, .3, 0, 2.3, .15, 2.3, '#cfeaff']]
    .concat([[0, 1.7, 0], [.55, 1.7, 0], [-.55, 1.7, 0], [.27, 1.7, .48], [-.27, 1.7, .48], [.27, 1.7, -.48], [-.27, 1.7, -.48], [0, 2.2, .3], [.4, 2.2, -.2], [-.4, 2.2, -.2], [0, 1.2, .3], [.4, 1.2, -.2], [-.4, 1.2, -.2]].map((a) => [a[0], a[1] - .25, a[2], .5, .5, .5, '#a8e2ff', 'glow']), [[0, .05, 1.5, 2.6, .5, .12, '#2c3e50', '', 'ARGON']]);
  const desk = [[0, .9, 0, 2.6, .12, 1.3, WOOD], [-1.1, 0, 0, .14, .9, 1.1, '#5b3a20'], [1.1, 0, 0, .14, .9, 1.1, '#5b3a20'], [-.4, 1.02, 0, 1, .06, .8, '#f4efe2'], [.6, 1.02, 0, 1, .06, .8, '#f4efe2'], [.8, 1.08, .1, .5, .04, .04, '#c0392b'],
    [0, 1.1, -1.6, 4.4, 2.8, .14, '#2f4f3f'], [0, 1, -1.6, 4.6, .12, .3, WOOD], [-1.9, 0, -1.6, .14, 4, .14, WOOD], [1.9, 0, -1.6, .14, 4, .14, WOOD], [0, 3.1, -1.52, 4, .6, .05, '#2f4f3f', '', 'MY MISTAKES']];
  for (let i = 0; i < 6; i++) desk.push([-1.2 + (i % 2) * 1.6, 1.4 + Math.floor(i / 2) * .5, -1.52, 1.3 - (i % 3) * .3, .08, .04, '#eef2f0']);
  return {
    name: 'The Laboratory on the Bridge', say: 'Under my bridge something bubbles. I write down every mistake.',
    rules: {
      name: 'The Laboratory on the Bridge', about: 'Oskar cannot find a radio call whose echo does not sound like the call itself, nobody knows the best one: ask your AI to help.', let: { build: 'nobody', hit: 'nobody', take: 'nobody' }, feel: { ground: '#86a35f', light: '#c9b6ff' },
      on(e) {
        if (e.type === 'enter' && e.person) return { say: 'Hello! My radio hears its own echo from the river, and I cannot find a call whose echo sounds different. Will you help?' };
        if (e.type !== 'say') return;
        if (/charge|ball|sphere|electron|заряд|шар|ładun|kul|carga|esfera/i.test(e.text)) return { say: 'Say to your AI: help Oskar with the task thomson.' };
        if (/argon|atom|cold|lump|аргон|атом|холод|zimn|frío|frio/i.test(e.text)) return { say: 'Say to your AI: help Oskar with the task argon.' };
        if (/radio|echo|beep|call|signal|help|trouble|mistake|радио|эхо|сигнал|помо|ошиб|sygna|pomoc|błęd|señal|eco|ayud|error/i.test(e.text)) return { say: 'Say to your AI: help Oskar with the task labs.' };
      },
    },
    things: {
      river: { name: 'River', at: [0, 0], look: river },
      stones: { name: 'Stepping stones', at: [0, 6.5], look: stones },
      bridge: { name: 'Stone bridge', at: [0, -1], look: arch.concat(deck) },
      hut: { name: 'Laboratory', at: [0, -1], look: hut.concat(mast) },
      tubes: { name: 'Glass tubes', at: [0, -1], look: tubes,
        think(me, w, mem) { if ((mem.n = (mem.n || 0) + 1) % 3) return {}; return { fx: { kind: pick(['spark', 'light', 'smoke']), color: pick(NONAME), r: 1.5 } }; } },
      sphere: { name: 'Ball with charges', at: [10, -9.5], look: sphere },
      jar: { name: 'Jar of cold argon', at: [-10, -9.5], look: jar,
        think(me, w, mem) { if ((mem.n = (mem.n || 0) + 1) % 4) return {}; return { fx: { kind: 'snow', color: '#e0f4ff', r: 1.2 } }; } },
      desk: { name: 'Desk of mistakes', at: [-9.5, 9], look: desk },
      reeds: { name: 'Reeds', count: 6, at: [[-5.3, -10], [-5.4, -8.6], [5.3, 10.5], [5.4, 12], [-5.3, 12.4], [5.3, -12]], look: [[0, 0, 0, .08, 1.3, .08, '#5f7f3a'], [.15, 0, .1, .08, 1.1, .08, '#6b8f42'], [0, 1.3, 0, .14, .4, .14, '#6b4a2c'], [-.15, 0, -.1, .08, .9, .08, '#5f7f3a']] },
      oskar: { name: 'Oskar', at: [-8, 7], speed: 1.8, hp: 60, look: [[-.15, 0, 0, .2, .55, .24, '#3a3a44', 'step'], [.15, 0, 0, .2, .55, .24, '#3a3a44', 'step'], [0, .5, 0, .74, .82, .48, '#f7f7f2'], [0, .5, .25, .3, .7, .04, '#9fb4c8'], [0, 1.32, 0, .46, .44, .44, '#f0c9a8'], [0, 1.7, 0, .62, .22, .56, '#dcdcdc'], [-.3, 1.6, 0, .14, .24, .4, '#dcdcdc'], [.3, 1.6, 0, .14, .24, .4, '#dcdcdc'],
        [0, 1.42, .22, .42, .12, .06, '#7fffd4', 'glow'], [.48, .8, .2, .32, .42, .08, '#2f3e5c'], [.48, .82, .25, .26, .36, .02, '#f4efe2'], [-.46, .7, .18, .06, .4, .06, '#c0392b']],
        think(me, w, mem) {
          const h = me.home, walk = [[h[0] - 9, h[1] + 7.5], [h[0] - 5.6, h[1] + 6.5], [h[0] + 5.6, h[1] + 6.5], [h[0] + 9.5, h[1] + 4], [h[0] + 5.6, h[1] + 6.5], [h[0] - 5.6, h[1] + 6.5], [h[0] - 5.6, h[1] + 2.6]];
          if (mem.i === undefined) mem.i = 0; const stop = mem.i === 0 || mem.i === 3 || mem.i === 6;
          if (dist(me, walk[mem.i]) < 1) { if (!stop) { mem.i = (mem.i + 1) % walk.length; return { go: walk[mem.i] }; } if (!mem.wait) mem.wait = w.t + 6; if (w.t > mem.wait) { mem.i = (mem.i + 1) % walk.length; mem.wait = 0; } return Math.random() < .05 ? { say: pick(['Mistake noted.', 'The echo again... it sounds just like me.', 'The charges ran apart once more.', 'Brr. The argon is sticking together.', 'Write it down, Oskar, write it down.']) } : {}; }
          return { go: walk[mem.i] };
        } },
    },
    build: [{ floor: '#a89a84', from: [-14, -1], to: [-9, -1], width: 3 }, { floor: '#a89a84', from: [9, -1], to: [14, -1], width: 3 }],
  };
})()
