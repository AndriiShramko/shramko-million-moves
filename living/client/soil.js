// The ground of an inner world: one calm colour as far as one can see, without plots, roads and borders. The law of that world may choose the
// colour. Floors that somebody lays and the circles of the world lie on it like everywhere else.
import { here, P } from './state.js';
import { circles, floors, hash, matOf, PX, sheet } from './turf.js';

const colour = () => ((here.place.world || {}).feel || {}).ground || here.place.soil;
// one picture for every bare plot: the colour, a little lighter and darker here and there, so that a pilot sees how fast the ground goes by
let bare = null,
  shown = '';
function sheets(c) {
  if (!bare) {
    bare = { cv: sheet() };
    bare.mat = matOf(bare.cv);
  }
  if (c === shown) return bare;
  shown = c;
  const g2 = bare.cv.getContext('2d');
  for (let z = 0; z < 32; z++)
    for (let x = 0; x < 32; x++) {
      const tone = (hash(x >> 2, z >> 2) - 0.5) * 0.09 + (hash(x, z) - 0.5) * 0.05;
      g2.fillStyle = c;
      g2.fillRect(x * PX, z * PX, PX, PX);
      g2.fillStyle = `rgba(${tone > 0 ? '255,255,255' : '0,0,0'},${Math.abs(tone).toFixed(3)})`;
      g2.fillRect(x * PX, z * PX, PX, PX);
    }
  bare.mat.map.needsUpdate = true;
  return bare;
}
// does a circle of the world lie on this plot
const under = (z, ch) => !z.level && Math.abs(z.x - ch.x) < z.r + 16 && Math.abs(z.z - ch.z) < z.r + 16;

function soil(ch) {
  const c = colour(),
    d = ch.d,
    zones = ((here.place.world || {}).zones || []).filter((z) => under(z, ch)),
    own = zones.length || (d && d.floor.some((f) => !f[0])),
    key = JSON.stringify([c, own && [d && d.cv, zones]]);
  if (ch.painted === key) return;
  ch.painted = key;
  const s = sheets(c);
  if (!own) {
    ch.ground.material = s.mat;
    return;
  }
  if (!ch.own) {
    ch.own = sheet();
    ch.mat = matOf(ch.own);
  }
  ch.ground.material = ch.mat;
  const g2 = ch.own.getContext('2d');
  g2.setTransform(1, 0, 0, 1, 0, 0);
  g2.drawImage(s.cv, 0, 0);
  g2.setTransform(1, 0, 0, 1, -ch.ox * PX, -ch.oz * PX);
  floors(g2, ch);
  circles(g2, zones, (P.get(here.place.id) || {}).color || '#ffffff');
  ch.mat.map.needsUpdate = true;
}

export { colour, soil };
