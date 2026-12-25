// The word `sky` of the laws of an inner world (rules.feel.sky): the hour and the air as numbers, so that a sunset, a morning in fog or a red planet
// need no programme. The server only looks the numbers over; the light is made by the page of whoever looks (client/heaven.js).
'use strict';
const { clamp, color, num } = require('./laws.js');
const TONES = ['top', 'low', 'haze', 'sun'],
  // name: least, most
  SPANS = { high: [1, 90], from: [0, 360], bright: [0, 2], fog: [15, 4000] },
  HOW =
    "sky: { top: '#2b2d6b', low: '#ff9a5a' (the sky above and at the edge), haze: '#d98a6a' (what is far away), fog: 300 (steps until all is haze, 15 to 4000), sun: '#ffb070', high: 8 (degrees of the sun above the land, 1 to 90), from: 270 (where it stands: 0 north, 90 east, 270 west), bright: 1 (0 to 2), stars: true }";

// gives { sky, notes }: only what was said and can be read, or null
function read(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o))
    return { sky: null, notes: o ? [`the sky was left out. ${HOW}`] : [] };
  const s = {},
    cut = [];
  for (const k of Object.keys(o).slice(0, 20)) {
    if (TONES.includes(k) && color(o[k], '')) s[k] = color(o[k], '');
    else if (SPANS[k] && Number.isFinite(num(o[k], NaN))) {
      s[k] = +clamp(num(o[k], 0), ...SPANS[k]).toFixed(2);
      if (Math.abs(s[k] - num(o[k], 0)) > 0.01) cut.push(`${k} became ${s[k]}`);
    } else if (k === 'stars') {
      if (o.stars) s.stars = 1;
    } else cut.push(`"${k.replace(/[^\w-]/g, '').slice(0, 20)}" could not be read`);
  }
  return {
    sky: Object.keys(s).length ? s : null,
    notes: cut.length ? [`sky: ${cut.join(', ')}. ${HOW}`] : [],
  };
}
module.exports = { read, HOW };
