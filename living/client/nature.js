// The nature of a place: gravity, air and wind (docs/cockpit.md, section 3; the limits: docs/inner-worlds.md, section 7). One function reads it on the
// server and once more on the page, before the flight model sees it: a gravity of 1e9 stops the program of the page.
const HOME = { gravity: 9.81, air: 1, wind: 0, from: 0, gust: 0 },
  LEAST = 0.001; // the model divides by the air

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null),
  into = (v, a, b) => Math.min(b, Math.max(a, v));

// o: { gravity, air, wind, from, gust }, each or all missing. Gives { nature, cut }: only what is named and a number, inside the limits, and the
// names of what was too much; nature is null when nothing is left of it
function read(o) {
  const n = {},
    cut = [],
    take = (k, a, b) => {
      if (!o || o[k] === undefined || o[k] === null) return;
      const v = num(o[k]);
      if (v === null) {
        cut.push(k);
        return;
      }
      n[k] = into(v, a, b);
      if (n[k] !== v) cut.push(k);
    };
  take('gravity', 1.6, 25);
  take('air', 0, 5);
  const g = n.gravity === undefined ? HOME.gravity : n.gravity,
    air = n.air === undefined ? HOME.air : n.air;
  // what is light, or flies in thick air, is carried away sooner
  take('wind', 0, 8 * Math.sqrt(Math.min(1, g / HOME.gravity / Math.max(air, 1))));
  if (n.wind) {
    n.from = num(o.from) === null ? 0 : ((o.from % 360) + 360) % 360;
    if (o.gust === undefined || o.gust === null) n.gust = n.wind / 2;
    take('gust', 0, n.wind / 2);
  }
  return { nature: Object.keys(n).length ? n : null, cut };
}

// the numbers of a pilot (pilot.js: overrides) with the nature of the place on top. Never written back: at home everything is as before
function over(own, nature) {
  const n = read(nature).nature;
  if (!n) return own;
  const o = { ...own };
  if (n.gravity !== undefined) o.gravity = n.gravity;
  if (n.wind !== undefined)
    o.wind = n.wind ? { fromDeg: n.from, speed: n.wind, gust: n.gust, compassDeg: 0, seed: 7, groundM: 0 } : undefined;
  return o;
}
// the density of the air is no setting of a pilot, so it is put into the finished numbers of the model
function thin(par, nature) {
  const n = read(nature).nature;
  if (n && n.air !== undefined) par.rho = 1.225 * Math.max(LEAST, n.air);
  return par;
}

export { HOME, over, read, thin };
