// A boat race round an island
// Two laps in small boats, robots take the free places, a lighthouse in the middle. Change: road (the way), ride (car, offroad, ship, submarine or a vehicle of your own), laps, every (a start for everybody each so many minutes), who
({
  name: 'Lighthouse regatta',
  things: {
    lighthouse: { name: 'Lighthouse', at: [-2, -4], look: [[0, 0, 0, 5, .5, 5, '#d8c48c'], [0, .5, 0, 2.2, 3, 2.2, '#f6f3ec'], [0, 3.5, 0, 2, 2, 2, '#d8412f'], [0, 5.5, 0, 1.8, 2, 1.8, '#f6f3ec'], [0, 7.5, 0, 2.6, .3, 2.6, '#3a3f4a'], [0, 7.8, 0, 1.2, 1.2, 1.2, '#ffe27a', 'glow'], [0, 9, 0, 1.8, .5, 1.8, '#d8412f']] },
    palm: { name: 'Palm', at: [[-6, -5], [1, -7], [-5, 1]], look: [[0, 0, 0, .4, 3, .4, '#8a6238'], [0, 3, 0, 2.6, .3, .8, '#3d9b4a'], [0, 3.1, 0, .8, .3, 2.6, '#48ad55']] },
  },
  race: {
    name: 'Lighthouse regatta', ride: 'boat', laps: 2, robots: 5, coins: 14,
    // [x, height, z, width], steps from the middle of the land, in the order one drives; the first point is the start
    road: [[-9, .3, 9, 3.6], [-12, .3, 1], [-10.5, .3, -8.5], [-3, .3, -12, 3.4], [7, .3, -11], [11.5, .3, -5.5], [8.5, .3, 0], [7, .3, 5], [7, .3, 10], [2, .3, 12.5], [-4, .3, 12.3, 3.6]],
  },
})
