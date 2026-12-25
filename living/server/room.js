// How much room there is on a plot for what walks and drives over it: a map m is 32 x 32 cells, 1 where something stands.
'use strict';
const d2 = Math.hypot,
  has = (m, x, z) => x < 0 || z < 0 || x >= 32 || z >= 32 || m[Math.floor(z) * 32 + Math.floor(x)] === 1;

// how far an animal reaches from its middle, however it turns
const reach = (K) => {
  const most = (f) => Math.max(...K.look.filter((b) => b[7] !== 'line').map(f));
  return (
    (K.size || 1) *
    d2(
      most((b) => Math.abs(b[0]) + b[3] / 2),
      most((b) => Math.abs(b[2]) + b[5] / 2),
    )
  );
};
// the full cells of a plot as few boxes: [x0, z0, x1, z1]
function blocks(m) {
  const o = [];
  let above = new Map();
  for (let z = 0; z < 32; z++) {
    const row = new Map();
    for (let x = 0; x < 32; x++) {
      if (!m[z * 32 + x]) continue;
      const from = x;
      while (x < 31 && m[z * 32 + x + 1]) x++;
      const k = from * 32 + x,
        b = above.get(k) || [from, z, x + 1, z];
      if (!above.has(k)) o.push(b);
      b[3] = z + 1;
      row.set(k, b);
    }
    above = row;
  }
  return o;
}
// the same map with every full cell one wider on all sides, the corners too
function grown(m) {
  const o = m.slice();
  for (let z = 0; z < 32; z++)
    for (let x = 0; x < 32; x++)
      if (m[z * 32 + x])
        for (let k = 0; k < 9; k++) {
          const a = x - 1 + (k % 3),
            b = z - 1 + Math.floor(k / 3);
          if (a >= 0 && b >= 0 && a < 32 && b < 32) o[b * 32 + a] = 1;
        }
  return o;
}
// is the straight way from a to b free
const line = (m) => (a, b) => {
  const n = Math.ceil(d2(b[0] - a[0], b[1] - a[1]) * 2);
  for (let k = 0; k <= n; k++) if (has(m, a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n)) return false;
  return true;
};

module.exports = { blocks, reach, grown, line };
