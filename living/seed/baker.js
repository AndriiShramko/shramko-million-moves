// {"name":"Granny Zosia","color":"#e07a5f","treasure":"apple pie","force":200,"look":[[0,0,0,0.9,0.2,0.9,"#b9722e"],[0,0.2,0,0.8,0.12,0.8,"#f0b84c"],[0,0.32,0,0.5,0.06,0.5,"#d9482b","glow"]]}
(() => {
  const house = (w, d, wall, roof) => { const o = [[0, 0, 0, w, 2.6, d, wall], [0, 0, d / 2 + .02, 1, 1.8, .1, '#6b4226'], [-w / 3.4, 1.1, d / 2 + .02, .9, .9, .1, '#ffd98a', 'glow'], [w / 3.4, 1.1, d / 2 + .02, .9, .9, .1, '#ffd98a', 'glow'], [w / 3, 3, -d / 5, .6, 1.8, .6, '#8a5a44']]; for (let i = 0; i < 5; i++) o.push([0, 2.6 + i * .36, 0, w + .8 - i * (w + .8) / 5.2, .38, d + .8, roof]); return o; };
  const table = [[0, .7, 0, 2.2, .12, 1, '#a9743f'], [-.9, 0, 0, .14, .7, .8, '#7c5128'], [.9, 0, 0, .14, .7, .8, '#7c5128']];
  return {
    name: 'The bakery', say: 'Fresh pies! Do not let the raccoon in.',
    things: {
      bakery: { name: 'Bakery', hp: 300, at: [-5, -8], look: house(7, 5, '#f1e0c5', '#c4552d'), makes: { kind: 'pie', every: 14, max: 5 } },
      home: { name: 'House of Zosia', hp: 300, at: [8, -8], look: house(5.4, 4.6, '#dfe8d8', '#56724a') },
      pie: { name: 'Hot pie', item: true, count: 0, look: [[0, 0, 0, .6, .16, .6, '#b9722e'], [0, .16, 0, .52, .08, .52, '#f0b84c']], tags: ['food'] },
      table: { name: 'Table', hp: 40, at: [[-4, 1], [5, 2]], count: 2, look: table },
      lamp: { name: 'Lamp', hp: 30, count: 4, at: [[-12, -12], [12, -12], [-12, 12], [12, 12]], look: [[0, 0, 0, .16, 2.2, .16, '#4a4038'], [0, 2.2, 0, .44, .44, .44, '#ffd27a', 'glow']] },
      tree: { name: 'Apple tree', hp: 60, count: 3, at: [[-11, 4], [11, 6], [0, 12]], look: [[0, 0, 0, .5, 1.6, .5, '#7a5230'], [0, 1.5, 0, 2.4, 1.5, 2.4, '#4f8f3a'], [0, 2.9, 0, 1.5, .9, 1.5, '#5fa346'], [.9, 1.9, .9, .25, .25, .25, '#d9382b'], [-.8, 2.3, .95, .25, .25, .25, '#d9382b'], [.3, 2.6, -1.1, .25, .25, .25, '#d9382b']] },
      granny: { name: 'Granny Zosia', speed: 2.2, hp: 80, count: 1, at: [0, 5], hit: { power: 9, every: 1.5 }, look: [[0, 0, 0, .8, .9, .7, '#7d4f9e'], [0, .9, 0, .7, .5, .5, '#b58acb'], [0, 1.4, 0, .44, .44, .44, '#f0c9a8'], [0, 1.72, -.06, .54, .3, .54, '#e9e6e1'], [0, .3, .37, .5, .6, .06, '#ffffff'], [.5, .5, .2, .08, .7, .08, '#8a5a2b'], [.5, 1.1, .2, .3, .1, .3, '#5d5d66']],
        think(me, w, mem) {
          const r = w.things.find((t) => t.tags.includes('raccoon')); if (r && dist(me, r) < 14) return { go: r, hit: r, say: pick(['Shoo! My pies!', 'Out, bandit!', 'I have a frying pan!']) };
          const h = w.heard.find((q) => /pie|пирог|ciast/i.test(q.text)); if (h) return { say: 'Pies are by the bakery, take one!' };
          if (!mem.to || dist(me, mem.to) < 1 || w.t > mem.till) { mem.to = [me.home[0] + (Math.random() - .5) * 22, me.home[1] + (Math.random() - .2) * 16]; mem.till = w.t + 14; }
          return { go: mem.to, speed: 1.3, say: Math.random() < .03 ? pick(['Somebody hid something near the well...', 'In my youth we hid pies in boots.', 'Are you looking for a treasure too, dear?']) : '' };
        } },
    },
    build: [{ floor: '#a8957a', from: [-9, -5], to: [10, -1], fill: true }, { floor: '#a8957a', from: [0, -1], to: [14, 14], width: 2 }, { wall: 'wood', from: [-14, -14], to: [14, -14], h: 1 }, { wall: 'wood', from: [-14, -14], to: [-14, 8], h: 1 }],
  };
})()
