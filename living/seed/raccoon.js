// {"name":"Raccoon gang","color":"#6c757d","treasure":"shiny bottle cap","force":200,"look":[[0,0,0,0.5,0.1,0.5,"#d8dde3","glow"],[0,0.1,0,0.36,0.08,0.36,"#b04a4a"]]}
({
  name: 'The old barn', say: 'We were never here.',
  things: {
    barn: { name: 'Old barn', hp: 300, at: [6, -7], look: [[0, 0, 0, 8, 3, 6, '#9b3d2e'], [0, 0, 3.03, 2.6, 2.4, .1, '#5b2018'], [0, 1, 3.08, 2.6, .16, .1, '#e8dccb'], [0, 3, 0, 8.6, .5, 5.2, '#5a4a42'], [0, 3.5, 0, 8.6, .5, 3.6, '#5a4a42'], [0, 4, 0, 8.6, .5, 1.8, '#5a4a42'], [0, 2.5, 3.06, .9, .9, .1, '#ffcf70', 'glow']] },
    raccoon: { name: 'Raccoon', tags: ['raccoon'], from: 'barn', speed: 4.4, hp: 40, hide: .35, count: 2, carries: true, sight: 22, look: [[0, .15, 0, .6, .6, .8, '#7d7f86'], [0, .55, .45, .6, .5, .45, '#9a9ca3'], [0, .68, .68, .56, .16, .06, '#26262b'], [.14, .72, .72, .1, .1, .04, '#ffffff'], [-.14, .72, .72, .1, .1, .04, '#ffffff'], [.22, 1.04, .4, .14, .16, .12, '#4b4c52'], [-.22, 1.04, .4, .14, .16, .12, '#4b4c52'], [0, .35, -.6, .2, .2, .5, '#4b4c52'], [0, .35, -.9, .24, .24, .2, '#c9cad0']],
      think(me, w, mem) {
        const foe = w.things.find((t) => !t.friend && t.speed > 0 && dist(me, t) < 4); if (me.carries > 0) { if (dist(me, me.base) < 3) { mem.n = (mem.n || 0) + 1; return { eat: true, say: pick(['Om nom nom', 'Pie number ' + mem.n, 'Burp']) }; } return { go: me.base }; }
        if (foe) return { go: away(me, foe, 8), say: pick(['Run!', 'Not me!', '']) }; const pie = w.things.find((t) => t.item && t.tags.includes('food') && !t.held); if (pie) return { go: pie, take: pie };
        if (!mem.to || dist(me, mem.to) < 1.5 || w.t > mem.till) { mem.to = [66 + Math.random() * 40, 66 + Math.random() * 46]; mem.till = w.t + 18; } return { go: mem.to, speed: 2.6 };
      } },
    stump: { name: 'Stump', hp: 60, count: 4, at: [[-10, -10], [-8, 8], [4, 9], [-11, 1]], look: [[0, 0, 0, 1, .7, 1, '#7a5230'], [0, .7, 0, .8, .04, .8, '#d8b98a']] },
    pine: { name: 'Pine', hp: 60, count: 6, at: [[-12, -5], [-5, -12], [-12, 12], [11, 11], [12, 2], [-3, 12]], look: [[0, 0, 0, .5, 1.2, .5, '#6b4a2c'], [0, 1, 0, 2.6, 1, 2.6, '#2f6b45'], [0, 2, 0, 1.9, 1, 1.9, '#37794f'], [0, 3, 0, 1.1, 1, 1.1, '#42885b']] },
  },
  build: [{ floor: '#8f8163', from: [2, -3], to: [-14, 14], width: 2 }, { floor: '#8f8163', from: [2, -4], to: [10, -1], fill: true }],
})
