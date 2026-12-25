// {"name":"Joiner Ola","color":"#1f7a6d","treasure":"golden folding rule","force":200,"look":[[0,0,0,0.9,0.1,0.16,"#e0b84c","glow"],[0.4,0.1,0,0.1,0.6,0.16,"#e0b84c"],[-0.4,0.1,0,0.1,0.4,0.16,"#c79a5b"]]}
(() => {
  // the server puts the boards here (living/server/workshop.js): what in the game itself, and of the problems of the world, waits for a helper
  const BOARDS = null; const things = BOARDS || { idea: { name: 'What is missing here?', hp: 200, at: [9, -7], look: [[0, 0, 0, 6, 4, .3, '#7a5634']] } };
  return {
    name: 'The workshop of the game', say: 'This game is made by everybody. Take a board!',
    rules: {
      name: 'The Open Workshop', about: 'Here hangs what is still broken or missing in this game. Take one: your AI repairs it with you, and then everybody has it.', let: { build: 'nobody', hit: 'nobody', take: 'nobody' }, feel: { ground: '#b7a68a' },
      on(e) { if (e.type === 'enter' && e.person) return { say: 'This game is made by the people who play it. The easy boards hang in front!' }; if (e.type === 'say' && /repair|broken|board|help|почин|слома|доск|помо/i.test(e.text)) return { say: 'Say to your AI: what can I repair in this game?' }; },
    },
    things: Object.assign({}, things, {
      ola: { name: 'Joiner Ola', from: 'house', speed: 2, hp: 90, sight: 12, look: [[-.16, 0, 0, .22, .5, .26, '#3b4a6b', 'step'], [.16, 0, 0, .22, .5, .26, '#3b4a6b', 'step'], [0, .5, 0, .72, .7, .48, '#1f7a6d'], [0, .5, .25, .56, .62, .06, '#e7dcc6'], [0, 1.2, 0, .46, .44, .44, '#f0c9a8'], [0, 1.56, -.02, .5, .16, .5, '#c0562f'], [0, 1.2, -.26, .4, .5, .12, '#c0562f'], [-.1, 1.4, .22, .06, .07, .02, '#22242e'], [.1, 1.4, .22, .06, .07, .02, '#22242e'], [.46, .6, .1, .14, .56, .18, '#1f7a6d'], [-.46, .6, .1, .14, .56, .18, '#1f7a6d'], [.5, .5, .32, .08, .08, .6, '#8a5a34'], [.5, .44, .62, .34, .2, .16, '#8d99a6']],
        think(me, w, mem) {
          const h = me.home, walk = [[h[0] - 4, h[1] + 9], [h[0] + 4, h[1] + 5], [h[0] - 4, h[1] + 1], [h[0] + 3, h[1] - 3], [h[0], h[1] + 11]]; if (mem.i === undefined) mem.i = 0;
          if (dist(me, walk[mem.i]) < 1) { if (!mem.wait) mem.wait = w.t + 6; if (w.t > mem.wait) { mem.i = (mem.i + 1) % walk.length; mem.wait = 0; } return Math.random() < .03 ? { say: pick(['Somebody can do this one in a quarter of an hour.', 'You do not have to know how to program. Your AI does.', 'What is missing here? Tell it to your AI.']) } : {}; }
          return { go: walk[mem.i] };
        } },
    }),
    build: [{ floor: '#a08c6a', from: [-2, -6], to: [2, 14], fill: true }, { floor: '#a08c6a', from: [-12, 11], to: [12, 12], fill: true }, { floor: '#a08c6a', from: [-12, 3], to: [12, 4], fill: true }, { floor: '#a08c6a', from: [-12, -5], to: [12, -4], fill: true }],
  };
})()
