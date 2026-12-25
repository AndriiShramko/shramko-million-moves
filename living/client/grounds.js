// What the ground is made of, for everything that has wheels. peak and slide: how well a usual tyre holds on it, before and after it begins to slide (J. Y. Wong, Theory of
// Ground Vehicles; docs/vehicles.md). roll: which share of the weight a rolling wheel has to push. rough: how high its bumps are, in metres. tone: its two colours on a road
const GROUNDS = {
  asphalt: { peak: 0.85, slide: 0.75, roll: 0.013, rough: 0, tone: null },
  wet: { peak: 0.6, slide: 0.52, roll: 0.016, rough: 0, tone: ['#39424f', '#343c48'] },
  earth: { peak: 0.68, slide: 0.65, roll: 0.05, rough: 0.012, tone: ['#8a6844', '#81603e'] },
  gravel: { peak: 0.6, slide: 0.55, roll: 0.03, rough: 0.008, tone: ['#a39a8a', '#978e7e'] },
  grass: { peak: 0.55, slide: 0.45, roll: 0.06, rough: 0.012, tone: ['#6fae4e', '#66a447'] },
  sand: { peak: 0.6, slide: 0.55, roll: 0.16, rough: 0.02, tone: ['#e6cf94', '#dcc487'] },
  snow: { peak: 0.2, slide: 0.15, roll: 0.03, rough: 0.006, tone: ['#eef4fa', '#e2ebf4'] },
  ice: { peak: 0.1, slide: 0.07, roll: 0.012, rough: 0, tone: ['#bfe6f7', '#afdcf0'] },
};
// other words for the same
const SAME = {
  tarmac: 'asphalt',
  concrete: 'asphalt',
  road: 'asphalt',
  rain: 'wet',
  mud: 'earth',
  dirt: 'earth',
  soil: 'earth',
  rally: 'gravel',
  stones: 'gravel',
  meadow: 'grass',
  field: 'grass',
  beach: 'sand',
  desert: 'sand',
  dunes: 'sand',
  winter: 'snow',
};
// what the laws reckon with: mu against dry asphalt, tail: what is left of it when a tyre slides
const DRY = GROUNDS.asphalt.peak;
for (const [name, g] of Object.entries(GROUNDS))
  Object.assign(g, { name, mu: +(g.peak / DRY).toFixed(3), tail: +(g.slide / g.peak).toFixed(3) });

const word = (s) => {
    s = String(s || '')
      .trim()
      .toLowerCase();
    return Object.hasOwn(GROUNDS, s) ? s : Object.hasOwn(SAME, s) ? SAME[s] : '';
  },
  ground = (s) => GROUNDS[word(s) || 'asphalt'],
  // how much higher or lower the ground is at a place because of its bumps
  bump = (g, x, z) =>
    g.rough ? g.rough * 0.5 * (Math.sin(1.31 * x + 0.47 * z) + Math.sin(1.93 * z - 0.83 * x + 1.7)) : 0;

export { bump, ground, GROUNDS, word };
