// One place decides which words may stand over the world, and where. No page in here and no drawing: candidates go in, the few that
// are shown come out. The rules: never one text on another nor under a button; few at a time; the important ones first; from far away
// only the names of worlds; and calm, a text that has come stays a moment and keeps its place while the camera moves.
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.TEXTS = make();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  // what counts most: an answer to my person, the thing I tapped, words said to me, my person, real players (first when they speak),
  // names of worlds, who needs help, characters that speak, names of characters, places inside a world, labels on things
  const RANK = {
    answer: 100,
    tap: 90,
    tome: 80,
    me: 70,
    talk: 61,
    player: 60,
    world: 50,
    help: 40,
    say: 30,
    who: 20,
    zone: 12,
    label: 10,
  };
  // from how far a kind is seen: 0 only near, 1 also from the middle distance, 2 always
  const REACH = {
    answer: 2,
    tap: 2,
    tome: 2,
    world: 2,
    me: 1,
    talk: 1,
    player: 1,
    help: 1,
    say: 0,
    who: 0,
    zone: 0,
    label: 0,
  };
  const MOST = { say: 2, help: 3 }; // of one kind at the same time
  const TOP = 70,
    AIR = 6,
    COME = 10,
    STAY = 700,
    REST = 400,
    FADE = 170,
    NEAR = 52,
    MID = 85,
    WIDE = 8,
    PHONE = 5;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  // near, middle or far, by the distance of the camera; the border gives way a little, so that it does not switch to and fro
  const band = (dist, was) =>
    dist <= NEAR * (was === 0 ? 1.07 : 1) ? 0 : dist <= MID * (was === 0 || was === 1 ? 1.07 : 1) ? 1 : 2;
  const memory = () => ({ on: new Map(), off: new Map(), fade: new Map() });
  const hits = (a, b, air) =>
    a.x < b.x + b.w + air && b.x < a.x + a.w + air && a.y < b.y + b.h + air && b.y < a.y + a.h + air;
  // the three places of a text: over its thing, one line higher, under it
  const spots = (c, w, h) => [c.y - h, c.y - 2 * h - 12, c.y + 12];

  // cands: { id, kind, x, y, w, h, k, group, hidden }: x and y are the point on the screen the text belongs to, w and h its size, k how
  // near its thing is (1: as far as the middle of the picture, less: farther), group: one text for a group, the most important one.
  // view: { w, h, phone, band, blocks: [{x, y, w, h}] }. mem: what memory() gave, kept by the caller. now: milliseconds
  function layout(cands, view, mem, now) {
    const most = view.phone ? PHONE : WIDE,
      blocks = view.blocks || [],
      best = new Map(),
      list = [],
      placed = [],
      count = {};
    for (const c of cands) {
      const rank = RANK[c.kind] || 0;
      if (c.hidden || !(c.w > 0) || (REACH[c.kind] || 0) < (view.band || 0)) continue;
      if (c.x < 0 || c.x > view.w || c.y < 0 || c.y > view.h + 8) continue;
      const on = mem.on.get(c.id),
        off = mem.off.get(c.id);
      if (!on && rank < TOP && off !== undefined && now - off < REST) continue;
      const e = {
        c,
        on,
        rank,
        tier: rank >= TOP ? 0 : on && now - on.since < STAY ? 1 : 2,
        mid: Math.hypot(c.x - view.w / 2, c.y - view.h / 2) / Math.max(view.w, view.h) - (on ? 0.12 : 0),
      };
      if (c.group !== undefined) {
        const b = best.get(c.group);
        if (b && b.rank >= rank) continue;
        best.set(c.group, e);
      }
      list.push(e);
    }
    list.sort((a, b) => a.tier - b.tier || b.rank - a.rank || a.mid - b.mid || (a.c.id < b.c.id ? -1 : 1));
    for (const e of list) {
      if (placed.length >= most) break;
      const c = e.c;
      if (c.group !== undefined && best.get(c.group) !== e) continue;
      if (MOST[c.kind] && (count[c.kind] || 0) >= MOST[c.kind]) continue;
      const k = c.k === undefined ? 1 : c.k,
        s = e.rank >= TOP ? 1 : Math.round(clamp(0.5 + 0.5 * k, 0.8, 1.06) * 50) / 50,
        w = c.w * s,
        h = c.h * s,
        air = e.on ? AIR : COME,
        edge = e.on ? 0 : 4,
        x = clamp(c.x - w / 2, edge, view.w - w - edge),
        ys = spots(c, w, h);
      if (Math.abs(x - (c.x - w / 2)) > w / 2 + 8 || w > view.w) continue;
      let r = null;
      for (const n of e.on ? [e.on.slot, ...[0, 1, 2].filter((i) => i !== e.on.slot)] : [0, 1, 2]) {
        const q = { x, y: ys[n], w, h };
        if (q.y < edge || q.y + h > view.h - edge) continue;
        if (blocks.some((b) => hits(q, b, air)) || placed.some((b) => hits(q, b, air))) continue;
        if (!e.on) {
          let busy = false;
          for (const [id, f] of mem.fade) if (id !== c.id && now < f.until && hits(q, f, 0)) busy = true;
          if (busy) continue;
        }
        r = Object.assign(q, {
          id: c.id,
          kind: c.kind,
          slot: n,
          s,
          a: e.rank >= TOP ? 1 : +clamp(k * 1.2 - 0.15, 0.62, 1).toFixed(2),
          k,
        });
        break;
      }
      if (r) {
        placed.push(r);
        count[c.kind] = (count[c.kind] || 0) + 1;
      }
    }
    const shown = new Set(placed.map((r) => r.id));
    for (const [id, e] of mem.on)
      if (!shown.has(id)) {
        mem.on.delete(id);
        mem.off.set(id, now);
        mem.fade.set(id, { x: e.x, y: e.y, w: e.w, h: e.h, until: now + FADE });
      }
    for (const r of placed) {
      const e = mem.on.get(r.id);
      mem.on.set(r.id, { since: e ? e.since : now, slot: r.slot, x: r.x, y: r.y, w: r.w, h: r.h });
      mem.fade.delete(r.id);
    }
    for (const [id, f] of mem.fade) if (now >= f.until) mem.fade.delete(id);
    if (mem.off.size > 300) for (const [id, at] of mem.off) if (now - at > REST) mem.off.delete(id);
    return placed;
  }

  // what may be said aloud: not the same line of the same speaker again within a minute and a half, nor the same line of a whole
  // choir; a guard is heard only by the one it shouts at. e: { id, p, text, guard, mine (it is meant for me) }
  const AGAIN = 90000;
  function voices() {
    const said = new Map();
    return (e, now) => {
      if (e.guard && !e.mine) return false;
      const keys = [e.id + '|' + e.text, (e.p || '') + '||' + e.text];
      if (said.size > 500) for (const [k, at] of said) if (now - at > AGAIN) said.delete(k);
      if (keys.some((k) => said.has(k) && now - said.get(k) < AGAIN)) return false;
      for (const k of keys) said.set(k, now);
      return true;
    };
  }

  // does something solid stand between the eye and a point? a, b: [x, y, z]; boxes: [x0, y0, z0, x1, y1, z1, id]; the thing with the id own does not hide itself
  function behind(a, b, boxes, own) {
    for (const q of boxes) {
      if (own !== undefined && q[6] === own) continue;
      let lo = 0,
        hi = 0.985,
        ok = true;
      for (let i = 0; i < 3 && ok; i++) {
        const d = b[i] - a[i];
        if (Math.abs(d) < 1e-9) {
          if (a[i] < q[i] || a[i] > q[i + 3]) ok = false;
          continue;
        }
        let t = (q[i] - a[i]) / d,
          u = (q[i + 3] - a[i]) / d;
        if (t > u) {
          const v = t;
          t = u;
          u = v;
        }
        if (t > lo) lo = t;
        if (u < hi) hi = u;
        if (lo >= hi) ok = false;
      }
      if (ok) return true;
    }
    return false;
  }
  return { layout, memory, band, voices, behind, hits, RANK, REACH, MOST, WIDE, PHONE, AIR, STAY, AGAIN };
});
