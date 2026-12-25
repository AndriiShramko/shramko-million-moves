// A tower to climb
// From the ground to the top on a road that winds upwards, once, against the clock: line means from the first point to the last one. Change: turns and rise in the first lines, ride
(() => {
  const turns = 4, rise = 6, road = [];
  // the road leaves its circle at the bottom with a straight start, then winds up; it gets a little narrower to the top
  for (let i = 0; i <= turns * 9; i++) { const a = i / 9 * Math.PI * 2, r = 12.4 - i * .09; road.push([+(Math.cos(a) * r).toFixed(1), +(.4 + i / 9 * rise).toFixed(1), +(Math.sin(a) * r).toFixed(1), 2.6]); }
  const high = turns * rise, top = high + .7;
  // at the top it leaves the circle and ends on the roof
  road.push([8.3, top, 3.6, 2.6], [5.4, top, 5.2, 2.6], [2.6, top, 3.6, 2.8], [1.8, top, .4, 3]);
  return {
    name: 'Tower climb',
    things: { tower: { name: 'Tower', at: [0, 0], look: [...Array.from({ length: turns }, (_, k) => [0, k * rise, 0, 9 - k, rise, 9 - k, k % 2 ? '#c9a26a' : '#b88a52']), [0, high, 0, 10.4, .4, 10.4, '#6b4a2b'], [-3.6, high + .4, -3.6, .2, 5, .2, '#eeeeee'], [-2.3, high + 3.8, -3.6, 2.4, 1.4, .1, '#d8412f']] } },
    race: { name: 'Tower climb', ride: 'offroad', line: true, robots: 4, coins: 20, road },
  };
})()
