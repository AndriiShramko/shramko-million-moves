// A yacht to sail, with an anchor
// Whoever taps it and presses Get in sails it with keys, thumbs or a radio. ride says how it moves, look is only its picture. Change: look, top (how fast, 1 is the usual one), acts (the names of its two buttons) and what think does with them
(() => {
  const hull = [[0, 0, 0, 2.2, .7, 5, '#ffffff'], [0, .1, 2.9, 1.2, .6, 1, '#ffffff'], [0, .5, 0, 2.3, .12, 5.1, '#1d4f8c'], [0, .7, -.8, 1.5, .8, 2, '#f4efe4'], [0, .95, -.8, 1.56, .3, 2.06, '#2b3a4a'], [0, .7, .9, .12, 4.4, .12, '#8a5a3c'], [0, 1.6, -.5, .1, .1, 2.8, '#8a5a3c'], [0, 1.7, -.3, .06, 2.8, 1.9, '#fff8e6'], [0, 4.9, .6, .05, .35, .7, '#d8412f']];
  const anchor = [[1.2, -.6, 1.8, .08, 1.4, .08, '#5a6470'], [1.2, -.7, 1.8, .5, .12, .12, '#5a6470']];
  return {
    name: 'My yacht',
    things: {
      yacht: {
        name: 'White yacht', at: [8, 0], look: hull, poses: { anchored: [...hull, ...anchor] },
        ride: { like: 'boat', top: 1.1, acts: ['anchor', 'horn'] },
        // w.driver is there while somebody sits in it: a and b say how often its buttons were pressed since the last thought. mem is its own memory,
        // hold keeps it where it is
        think(me, w, mem) {
          const d = w.driver;
          if (d && d.a % 2) mem.down = !mem.down;
          if (!d) mem.down = false;
          const answer = { hold: mem.down, pose: mem.down ? 'anchored' : '' };
          if (d && d.a) answer.say = mem.down ? 'Anchor down!' : 'Anchor up, off we go!';
          if (d && d.b) { answer.sound = 'c3:3'; answer.say = 'Tooot!'; }
          return answer;
        },
      },
    },
  };
})()
