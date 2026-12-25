// A dragon to fly on
// It climbs and dives like a space ship, but it is a dragon: like says how it moves, look what it is. A broom, a whale or a flying house work the same way. Change: look, turn (how tight its bends are), what its buttons do
({
  name: 'Dragon nest',
  things: {
    dragon: {
      name: 'Red dragon', at: [-8, 0],
      look: [[0, .7, 0, 1.1, 1, 2.6, '#c0392b'], [0, 1.4, 1.5, .5, .5, .9, '#c0392b'], [0, 1.6, 2.2, .8, .7, .9, '#e2553f'], [0, 1.6, 2.8, .5, .35, .5, '#e2553f'], [.25, 2.1, 2.4, .16, .16, .16, '#ffe27a', 'glow'], [-.25, 2.1, 2.4, .16, .16, .16, '#ffe27a', 'glow'], [1.6, 1.4, .2, 2.2, .1, 1.5, '#8e2a20', 'flap'], [-1.6, 1.4, .2, 2.2, .1, 1.5, '#8e2a20', 'flap'], [0, .8, -1.8, .5, .5, 1.4, '#a93226'], [0, .9, -2.8, .3, .3, 1, '#a93226'], [0, 1.7, -.2, .15, .4, 1.6, '#ffb347'], [.4, 0, .8, .3, .7, .3, '#7b241c'], [-.4, 0, .8, .3, .7, .3, '#7b241c'], [.4, 0, -.8, .3, .7, .3, '#7b241c'], [-.4, 0, -.8, .3, .7, .3, '#7b241c']],
      ride: { like: 'ship', top: .8, turn: 1.2, acts: ['fire', 'roar'] },
      think(me, w) {
        const d = w.driver;
        if (!d) return {};
        if (d.a) return { fx: 'spark', say: 'Fire!' };
        if (d.b) return { sound: 'c2 d#2 c2:2', say: 'RRROAR!' };
        return {};
      },
    },
    nest: { name: 'Nest', at: [-8, -6], look: [[0, 0, 0, 4, .5, 4, '#8a6238'], [0, .5, 0, 3, .1, 3, '#d8b878'], [.6, .5, .3, .7, .9, .7, '#7fd0a8'], [-.6, .5, -.2, .7, .9, .7, '#ffd77a']] },
  },
})
