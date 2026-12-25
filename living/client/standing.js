// Who is where in a race, at this moment. No picture here: the page draws it (board.js), the checks read it.
// Everybody is one row: { key, far: metres since the line, fin: ms of the whole race once it is over, coins, ... }

// two who drive side by side change places only when one is so many metres ahead: otherwise the rows would dance
const AHEAD = 0.4;

// when somebody came past which metre. Only a new farthest point counts: who turns round has not been there earlier
class Trail {
  constructor() {
    this.far = [];
    this.t = [];
  }
  put(far, t) {
    const n = this.far.length;
    if (n && far <= this.far[n - 1]) return;
    // points that lie close together tell nothing new: the last one moves on
    if (n > 1 && far - this.far[n - 2] < 4) {
      this.far[n - 1] = far;
      this.t[n - 1] = t;
    } else {
      this.far.push(far);
      this.t.push(t);
    }
  }
  // the second at which it came past this metre; null: it was not seen there
  when(far) {
    const { far: F, t } = this,
      n = F.length;
    if (!n || far < F[0] || far > F[n - 1]) return null;
    let a = 0,
      b = n - 1;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (F[m] <= far) a = m;
      else b = m;
    }
    return b === a ? t[a] : t[a] + ((t[b] - t[a]) * (far - F[a])) / Math.max(1e-9, F[b] - F[a]);
  }
}

// is a before b? by: 'way' (who comes first; without laps who came farthest) or 'coins' (who has the most). The same rule as results() of the judge
function before(a, b, by, limit) {
  if (by === 'coins' && (a.coins || 0) !== (b.coins || 0)) return (a.coins || 0) > (b.coins || 0);
  if (!limit && (a.fin || b.fin)) return !b.fin || (!!a.fin && a.fin < b.fin);
  return a.far > b.far + (by === 'coins' ? 0 : AHEAD);
}

// the rows in their order. last: the order of a moment ago, as a list of keys: whoever has not really passed somebody stays behind
function order(rows, { by = 'way', limit = 0 } = {}, last = []) {
  const at = new Map(last.map((k, i) => [k, i])),
    l = rows.slice().sort((a, b) => (at.get(a.key) ?? 1e9) - (at.get(b.key) ?? 1e9) || b.far - a.far);
  // everybody moves up past those they are really ahead of
  for (let i = 1; i < l.length; i++)
    for (let j = i; j > 0 && before(l[j], l[j - 1], by, limit); j--) [l[j], l[j - 1]] = [l[j - 1], l[j]];
  return l;
}

// how many seconds a row is behind the first one: now less the moment at which the first one was at the same point. null: nobody knows
function gap(row, first, now) {
  if (row === first) return 0;
  if (row.fin && first.fin) return (row.fin - first.fin) / 1000;
  const t = first.when(row.far);
  return t === null ? null : Math.max(0, now - t);
}

export { Trail, order, gap, AHEAD };
