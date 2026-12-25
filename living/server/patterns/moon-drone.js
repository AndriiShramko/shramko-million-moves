// A drone of one's own look
// ride: 'drone' gives the look of this thing the whole flight model of the game; it flies with the rates, the camera and the radio its pilot has set. Change: look, the buttons, who ('friends' or 'nobody' instead of everybody)
(() => {
  const body = [[0, .5, 0, .8, .35, 1, '#e8ecf5'], [0, .85, .1, .5, .25, .5, '#ffd77a'], [0, .55, .55, .4, .25, .12, '#1d2230'], ...[[1, 1], [-1, 1], [1, -1], [-1, -1]].flatMap(([x, z]) => [[x * .45, .6, z * .45, .5, .08, .5, '#9aa3b5'], [x * .7, .7, z * .7, .8, .05, .8, '#3a4154', 'spin'], [x * .45, 0, z * .45, .1, .55, .1, '#9aa3b5']])];
  return {
    name: 'Moon base',
    things: {
      drone: {
        name: 'Moon drone', at: [0, 8], look: body, poses: { lit: [...body, [0, .45, .75, .3, .3, .2, '#fffbe0', 'glow']] },
        ride: { like: 'drone', who: 'everybody', acts: ['lamp', 'signal'] },
        think(me, w) {
          const d = w.driver, m = me.mem || { lamp: false };
          if (d && d.a % 2) m.lamp = !m.lamp;
          const answer = { mem: m, pose: d && m.lamp ? 'lit' : '' };
          if (d && d.b) { answer.sound = 'g5 c6'; answer.fx = 'light'; }
          return answer;
        },
      },
      pad: { name: 'Landing pad', at: [0, 12], look: [[0, 0, 0, 5, .12, 5, '#5b6273'], [0, .12, 0, 3, .02, 3, '#ffd77a'], [0, .14, 0, 2.4, .02, 2.4, '#5b6273']] },
    },
  };
})()
