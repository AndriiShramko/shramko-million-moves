// Space ships between the stars
// Four laps up and down through rings in the sky, past a planet. Change: road (heights up to 96, it may climb one step for every step it goes), the look of the ship, laps
({
  name: 'Star road',
  things: {
    ship: { name: 'Comet', count: 0, look: [[0, .3, 0, .8, .6, 2.4, '#e8ecf5'], [0, .45, -1.5, .5, .4, .8, '#d8412f'], [0, .9, -.3, .5, .4, .8, '#6fc3ff'], [-1, .3, .5, 1.3, .12, 1, '#d8412f'], [1, .3, .5, 1.3, .12, 1, '#d8412f'], [0, .9, 1, .14, .9, .7, '#d8412f']] },
    planet: { name: 'Planet', at: [0, -2], up: 13, look: [[0, -2, 0, 4, 4, 4, '#8a6fd8'], [0, -2.4, 0, 3, 4.8, 3, '#9b82e2'], [0, -1.5, 0, 4.8, 3, 3, '#9b82e2'], [0, -1.5, 0, 3, 3, 4.8, '#9b82e2'], [0, -.1, 0, 8, .2, 8, '#ffd77a']] },
  },
  race: {
    name: 'Star road', laps: 4, robots: 4,
    // a vehicle of one's own: one of the game with other numbers (1 is the usual one) and another look, here the kind "ship" of this move
    ride: { like: 'ship', look: 'ship', speed: 1.1, turn: 1.1 },
    road: [[-10, 5, 10], [-12, 9, 0], [-9, 15, -9], [0, 20, -12], [10, 24, -8], [12, 20, 2], [9, 14, 10], [1, 9, 12]],
  },
})
