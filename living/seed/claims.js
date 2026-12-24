// {"name":"Inspector Ina","color":"#3a6fb0","treasure":"stamp of truth","force":200,"look":[[0,0,0,0.6,0.2,0.4,"#2e8b57"],[0,0.2,0,0.3,0.3,0.2,"#3b3f45"],[0,0.5,0,0.4,0.16,0.3,"#7a5634"]]}
(() => {
  // a workshop where claims come in on a belt, every crate says "an AI says", and three stamps wait over the belt
  const WOOD = '#c8a06a', IRON = '#4a4f57', BELT = 3.5, STAMPS = [[-6, 'TRUE', '#2e8b57'], [0, 'NOBODY KNOWS', '#8d8f94'], [6, 'FALSE', '#c0392b']];
  const belt = [[0, .9, 0, 25, .2, 1.8, '#2b2d31'], [0, .75, 0, 25.2, .15, 2, IRON]]; for (let x = -12; x <= 12; x += 3) belt.push([x, 0, -.8, .2, .8, .2, IRON], [x, 0, .8, .2, .8, .2, IRON]); for (let x = -12; x <= 12; x += 1) belt.push([x, .82, .98, .3, .2, .04, '#6b7078']);
  const gantry = [[-11.5, 0, 0, .5, 9, .5, IRON], [11.5, 0, 0, .5, 9, .5, IRON], [0, 9, 0, 23.5, .5, .6, IRON]];
  for (const [x, word, c] of STAMPS) { const wd = word.length > 6 ? 4.4 : 3; gantry.push([x, 7.6, 0, .08, 1.4, .08, '#9aa0a6'], [x, 7, 0, .5, .6, .5, '#7a5634'], [x, 6.5, 0, .3, .5, .3, '#3b3f45'], [x, 5, 0, wd, 1.5, 1.6, '#3b3f45'], [x, 4.6, 0, wd + .2, .5, 1.8, c], [x, 5.15, .82, wd - .3, 1.1, .05, c, 'words', word]); }
  const hall = [[0, 0, 0, 28, 7.5, .6, '#9c5a3c'], [0, 7.5, 0, 28.4, .4, .9, '#6d3f2a'], [0, 5.2, .32, 9, 1.4, .05, '#f4efe2', 'words', 'EVERY CLAIM IS CHECKED']];
  for (let x = -12; x <= 12; x += 4) if (Math.abs(x) > 4) hall.push([x, 4.4, .32, 2.2, 2.4, .05, '#bfe3ff', 'glow'], [x, 5.55, .34, 2.2, .1, .05, '#6d3f2a'], [x, 4.4, .34, .1, 2.4, .05, '#6d3f2a']);
  const shelf = []; [[-8, '#2e8b57', 'TRUE'], [0, '#8d8f94', 'NOBODY KNOWS'], [8, '#c0392b', 'FALSE']].forEach(([x, c, word], k) => {
    shelf.push([x, 0, 0, 7, .15, 1.6, '#7a5634'], [x, 1.6, 0, 7, .15, 1.6, '#7a5634'], [x, 3.2, 0, 7, .15, 1.6, '#7a5634'], [x - 3.4, 0, 0, .2, 4.4, 1.6, '#5b3a20'], [x + 3.4, 0, 0, .2, 4.4, 1.6, '#5b3a20'], [x, 4.4, .2, 5, .8, .1, c, '', word]);
    for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - ((r + k) % 2); i++) { const cx = x - 2.4 + i * 1.6, cy = .15 + r * 1.6; shelf.push([cx, cy, 0, 1.2, 1, 1.1, WOOD], [cx, cy + .3, .56, .9, .35, .02, c]); }
  });
  const desk = [[0, 1, 0, 3, .15, 1.4, '#7a5634'], [-1.3, 0, 0, .15, 1, 1.2, '#5b3a20'], [1.3, 0, 0, .15, 1, 1.2, '#5b3a20'], [-.6, 1.15, 0, .9, .4, .6, '#2b2d31'], [.6, 1.15, .1, .9, .05, .7, '#f4efe2'], [.9, 1.2, 0, .3, .2, .3, '#3a6fb0'], [-.2, 1.15, .4, .4, .12, .3, '#1b2a4a']];
  return {
    name: 'The Workshop of Claims', say: 'Every crate says "an AI says". Nothing goes on the shelf unchecked.',
    rules: {
      name: 'The Workshop of Claims', about: 'Ina gets crates stamped "an AI says" and none may go on her shelf before somebody checks it: ask your AI to help her check one.', let: { build: 'nobody', hit: 'nobody', take: 'nobody' }, feel: { ground: '#a9a59c', light: '#ffd9a0' },
      on(e) {
        if (e.type === 'enter' && e.person) return { say: 'Mind the belt! Every crate here says "an AI found it". I may not shelve one before somebody checks it. Will you?' };
        if (e.type !== 'say') return;
        const t = e.text, ask = (id) => ({ say: 'Say to your AI: help Ina with the task ' + id + '.' });
        if (/erd[oőö]s|эрд/i.test(t)) return ask('erdos');
        if (/\blean\b|proof|written|доказ|dowód|dowod|prueba|demostr/i.test(t)) return ask('lean');
        if (/hadamard|matri|table|адамар|матриц|таблиц|macierz|tabel|matriz|tabla/i.test(t)) return ask('hadamard');
        if (/ramsey|party|stranger|friend|рамсе|вечерин|незнаком|impreza|obcy|fiesta|extrañ/i.test(t)) return ask('ramsey');
        if (/kiss|ball|touch|sphere|dimension|поцел|шар|касан|kul|cału|esfera|bola|beso/i.test(t)) return ask('kissing');
        if (/counter|false|break|wrong|famous|контрпр|ложн|fałsz|kontrprzyk|falso|contraej/i.test(t)) return ask('counter');
        if (/enigma|message|cipher|crate|stamp|claim|check|help|trouble|энигм|ящик|штамп|провер|помо|skrzyn|piecz|sprawd|pomoc|caja|sello|compro|ayud/i.test(t)) return ask('enigma-claim');
      },
    },
    things: {
      hall: { name: 'Back wall of the workshop', at: [0, -12.5], look: hall },
      shelves: { name: 'Shelves of checked claims', at: [0, -10.5], look: shelf },
      belt: { name: 'Conveyor belt', at: [0, BELT], look: belt },
      gantry: { name: 'Three stamps', at: [0, BELT], look: gantry },
      desk: { name: 'Desk of the inspector', at: [-10, 9], look: desk },
      crate: { name: 'Crate: an AI says', count: 6, speed: 1.4, at: [[-11, BELT], [-6.6, BELT], [-2.2, BELT], [2.2, BELT], [6.6, BELT], [11, BELT]],
        look: [[0, 0, 0, 2.4, 1.5, 1.4, WOOD], [0, .02, 0, 2.46, .16, 1.46, '#a9743f'], [0, 1.34, 0, 2.46, .16, 1.46, '#a9743f'], [0, .3, .71, 2.2, .9, .03, '#f4efe2', '', 'AN AI SAYS']],
        think(me, w) { const h = me.home; if (me.x > h[0] + 11.6) return { to: [h[0] - 11.6, h[1] + BELT], up: 1.1, face: 'south' }; return { go: [h[0] + 12, h[1] + BELT], up: 1.1, face: 'south' }; } },
      ina: { name: 'Inspector Ina', at: [-9, 6], speed: 1.8, hp: 60, look: [[-.15, 0, 0, .2, .5, .24, '#2b2d31', 'step'], [.15, 0, 0, .2, .5, .24, '#2b2d31', 'step'], [0, .45, 0, .76, .95, .5, '#6e7f8f'], [0, 1.4, 0, .44, .44, .42, '#f0c9a8'], [0, 1.8, -.05, .5, .22, .5, '#3b2a1c'], [0, 1.6, -.3, .3, .5, .2, '#3b2a1c'],
        [0, 1.5, .22, .4, .1, .04, '#1b1b1b'], [-.48, .65, .15, .18, .18, .18, '#1d4fa0'], [.48, .65, .15, .18, .18, .18, '#1d4fa0'], [.5, .9, .3, .5, .5, .06, '#bfe3ff', 'glow'], [.5, .6, .3, .08, .4, .08, '#7a5634'], [-.5, .8, .3, .4, .5, .04, '#f4efe2']],
        think(me, w, mem) {
          const h = me.home, walk = [[h[0] - 9, h[1] + 6], [h[0] - 6, h[1] + 5.6], [h[0], h[1] + 5.6], [h[0] + 6, h[1] + 5.6], [h[0] + 12.8, h[1] + 2], [h[0] + 8, h[1] - 7.5], [h[0], h[1] - 7.5], [h[0] - 8, h[1] - 7.5], [h[0] - 12.8, h[1] + 2]];
          if (mem.i === undefined) mem.i = 0;
          // a visitor is here: she takes the shorter way along her round (the belt stands in the middle) to the front and waits there, so that whoever wants to help finds her
          if (w.things.some((t) => t.person && t.in === me.owner)) { mem.wait = 0; if (dist(me, walk[mem.i]) < 1) { if (mem.i === 2) return { face: 'south' }; mem.i = mem.i > 2 && mem.i < 7 ? mem.i - 1 : (mem.i + 1) % walk.length; } return { go: walk[mem.i], speed: 3 }; }
          if (dist(me, walk[mem.i]) < 1) { if (!mem.wait) mem.wait = w.t + (mem.i % 4 === 1 || mem.i === 6 ? 5 : 0); if (w.t >= mem.wait) { mem.i = (mem.i + 1) % walk.length; mem.wait = 0; } return Math.random() < .05 ? { say: pick(['An AI says... but does the data say so?', 'Where are the coordinates? I cannot open air.', 'True, false, or nobody knows. Nothing else.', 'Ink again. Always ink.', 'Solved long ago in an old paper, perhaps?']) } : {}; }
          return { go: walk[mem.i] };
        } },
    },
    build: [{ floor: '#8f8b83', from: [-13, 6], to: [13, 6], width: 1 }, { floor: '#8f8b83', from: [-13, 1], to: [13, 1], width: 1 }],
  };
})()
