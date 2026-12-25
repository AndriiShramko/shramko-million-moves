// What the picture of a plot of ground is made of: a sheet of 32 by 32 steps, the grass and the roads, floors and circles.
import { TAU } from './state.js';
import { THREE as T } from './three.js';

const PX = 10; // points of a sheet for one step
const hash = (x, z) => {
  let h = (x * 374761393 + z * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
// grass and roads: four pictures are enough for all empty plots, the fifth is the wild land outside
const sheet = () => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 32 * PX;
    return cv;
  },
  matOf = (cv) => {
    const t = new T.CanvasTexture(cv);
    t.encoding = T.sRGBEncoding;
    t.anisotropy = 4;
    return new T.MeshLambertMaterial({ map: t });
  },
  tile = new T.PlaneGeometry(32, 32),
  sand = (h) => 'rgb(' + [205 - h * 14, 184 - h * 12, 142 - h * 12].map(Math.round) + ')';
const TURF = [0, 1, 2, 3, 4].map((n) => {
  const cv = sheet(),
    c = cv.getContext('2d');
  for (let z = 0; z < 32; z++)
    for (let x = 0; x < 32; x++) {
      const X = x + n * 32,
        h = hash(X, z),
        road = n < 4 && (x < 2 || x > 29 || z < 2 || z > 29);
      c.fillStyle = road
        ? sand(h)
        : 'rgb(' +
          [126 + h * 14 + hash(X >> 2, z >> 2) * 10, 166 + h * 12 + hash(X >> 2, z >> 2) * 8, 88 + h * 12].map(
            Math.round,
          ) +
          ')';
      c.fillRect(x * PX, z * PX, PX, PX);
      if (!road && h > 0.93) {
        c.fillStyle = h > 0.975 ? '#f3e7a0' : '#8fbf58';
        c.fillRect(x * PX + 4, z * PX + 3, 3, 3);
      }
    }
  return { cv, mat: matOf(cv) };
});
// a list of cells is told as places inside the plot: a start and a length, again and again
const each = (runs, f) => {
    for (let i = 0; i < runs.length; i += 2) for (let k = runs[i], e = k + runs[i + 1]; k < e; k++) f(k & 31, k >> 5);
  },
  many1 = (runs) => {
    let n = 0;
    for (let i = 1; i < runs.length; i += 2) n += runs[i];
    return n;
  };
// the floors that lie on the ground, and the circles of a world on it. g2 paints in the numbers of the world
function floors(g2, ch) {
  for (const f of ch.d ? ch.d.floor : [])
    if (!f[0])
      each(f[2], (a, b) => {
        const x = ch.ox + a,
          z = ch.oz + b;
        g2.fillStyle = f[1];
        g2.fillRect(x * PX, z * PX, PX, PX);
        g2.fillStyle = hash(x, z) > 0.5 ? '#ffffff14' : '#00000010';
        g2.fillRect(x * PX, z * PX, PX, PX);
      });
}
function circles(g2, zones, colour) {
  for (const z of zones) {
    if (z.level) continue;
    g2.beginPath();
    g2.arc(z.x * PX, z.z * PX, z.r * PX, 0, TAU);
    g2.fillStyle = colour + '40';
    g2.fill();
    g2.lineWidth = 4;
    g2.strokeStyle = colour;
    g2.setLineDash([10, 7]);
    g2.stroke();
    g2.setLineDash([]);
  }
}

export { circles, each, floors, hash, many1, matOf, PX, sand, sheet, tile, TURF };
