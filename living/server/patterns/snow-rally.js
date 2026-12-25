// A rally on snow with a car of your own
// Two laps on snow, also for cars, boats and drones of others, each kind with best times of its own. Change: ground (snow, ice, sand, gravel, earth, grass, wet, asphalt), the numbers in ride (drive, mass, power, grip, springs, height), also: false keeps it for this car alone
(() => {
  const fir = (h) => [[0, 0, 0, .5, 1, .5, '#6b4a2b'], ...[0, 1, 2].map((k) => [0, 1 + k * h, 0, 2.6 - k * .7, h, 2.6 - k * .7, k % 2 ? '#dfeee6' : '#2f6d4a'])];
  return {
    name: 'Snow rally',
    things: {
      fir: { name: 'Fir', at: [[-3, -2], [3, 3], [-1, 6]], look: fir(1.3) },
      small: { name: 'Small fir', at: [[2, -4], [-5, 3], [5, 0]], look: fir(.8) },
    },
    race: {
      name: 'Snow rally', laps: 2, robots: 5, coins: 12, ground: 'snow',
      // a light car that pulls with all four wheels, on soft springs and a little higher than usual
      ride: { like: 'offroad', drive: 'all', mass: .8, power: 1.2, springs: .9, height: 1.1 },
      // [x, height, z, width], steps from the middle of the land, in the order one drives; the first point is the start
      road: [[-10.5, .3, 9, 3.4], [-12.5, .3, 2], [-11.5, .3, -6], [-6, .3, -11.5], [2, .3, -12.5], [9, .3, -10], [12, .3, -4], [8.5, .3, 1.5], [9.5, .3, 7.5], [5, .3, 12], [-3, .3, 12.5, 3.4]],
    },
  };
})()
