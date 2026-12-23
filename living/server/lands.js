// Every yard is a world of its own. Its owner decides who may build, fight or take things there, how it feels inside,
// and writes a small program, rules.on(event), that answers to what visitors do: greets, pays, opens, moves them.
// These are methods of World (world.js); the program itself runs in the owner's cage like every other text of a player.
'use strict';
const { L, clamp, num, color, lev, text } = require('./laws.js');
const COLS = L.W / L.PLOT, HALF = L.YARD + .5, FX = ['spark', 'smoke', 'rain', 'hearts', 'light', 'snow', 'confetti', 'ring'], SKY = ['rain', 'snow', 'hearts', 'confetti', 'light'];
const DEF = { build: 'friends', hit: 'all', take: 'all' }, MOVED = 6, f1 = (v) => +v.toFixed(1), obj = (o) => (o && typeof o === 'object' ? o : {});
const who = (v, d) => (v === true || v === 'all' || v === 'everybody' ? 'all' : v === false || v === 'nobody' || v === 'none' ? 'nobody' : v === 'friends' ? 'friends' : Array.isArray(v) ? v.slice(0, 20).map((s) => text(s, 24).toLowerCase()).filter(Boolean) : d);

// what a player wrote under "rules", as plain finite data
function rules(r, on) {
  if (!r || typeof r !== 'object') return null; const a = obj(r.let), f = obj(r.feel), zones = [];
  for (const k of Object.keys(obj(r.zones)).slice(0, 24)) { const z = r.zones[k], n = (v) => clamp(num(v, 0), -L.YARD, L.YARD), l = Array.isArray(z) ? z : [obj(z).x, obj(z).z, obj(z).r, obj(z).level]; if (Number.isFinite(num(l[0], NaN)) && Number.isFinite(num(l[1], NaN))) zones.push({ name: text(k, 24), x: n(l[0]), z: n(l[1]), r: clamp(num(l[2], 1.5), .8, 6), lv: lev(l[3], 0) }); }
  return { name: text(r.name, 40), about: text(r.about, 240), let: { build: who(a.build, DEF.build), hit: who(a.hit, DEF.hit), take: who(a.take, DEF.take) }, feel: { speed: clamp(num(f.speed, 1), .4, 1.8), size: clamp(num(f.size, 1), .4, 2.2), ground: color(f.ground, ''), light: color(f.light, ''), weather: SKY.includes(f.weather) ? f.weather : '' }, zones, on: !!on };
}

const Lands = {
  // whose world is at this point ('' on the roads and on free land)
  ownerAt(x, z) { const q = this.plots[Math.floor(z / L.PLOT) * COLS + Math.floor(x / L.PLOT)]; return q && q.owner && Math.abs(x - q.x - .5) <= HALF && Math.abs(z - q.z - .5) <= HALF ? q.owner : ''; },
  // the middle of the yard where a move stands: the author's own, or the world that let the author build
  ground(m) { return this.home(this.players.get((m && m.in) || (m && m.p))); },
  relaw() { this.laws = new Map(); for (const m of this.moves.values()) if (m.rules && !m.in) this.laws.set(m.p, m); },
  rule(host) { const m = this.laws.get(host); return m ? m.rules : null; },
  may(pid, act, host) { if (!host || host === pid) return true; const r = this.rule(host), w = r ? r.let[act] : DEF[act]; if (w === 'all') return true; if (w === 'nobody') return false; if (w === 'friends') return this.friendly(pid, host); const p = this.players.get(pid); return !!p && w.includes(p.name.toLowerCase()); },
  // peace works both ways: who may not hit in a world can not be hit there either, so nobody shoots from behind a rule
  fight(u, e) { const h = e.land; return !h || (this.may(u.p, 'hit', h) && this.may(e.p, 'hit', h)); },
  // the road in front of a world: where visitors arrive
  front(p) { const h = this.home(p); return [h[0] + .5 + (this.rand() - .5) * 3, Math.min(L.H - 2, h[1] + 16.5), 0]; },
  tempo(u) { if (!u.land || u.carry === -1) return 1; const r = this.rule(u.land); return r ? r.feel.speed : 1; },
  jump(u, at) { this.ev('jump', { id: u.id, x: f1(u.x), z: f1(u.z), X: f1(at[0]), Z: f1(at[1]) }); [u.x, u.z] = at; if (at[2] !== undefined) u.lv = at[2]; u.rise = 0; u.path = null; u.blocked = null; u.busy = 0; if (u.queue) u.queue = []; u.zone = ''; },

  // who came, who left, who stepped on a marked place
  cross(us) {
    for (const u of us) {
      if (u.out || u.T.item || !(u.T.speed > 0)) continue; const h = this.ownerAt(u.x, u.z); if (h !== u.land) { if (u.land) this.event(u.land, 'leave', u); u.land = h; u.zone = ''; if (h) this.event(h, 'enter', u); } if (!h) continue;
      const r = this.rule(h); if (!r || !r.zones.length) continue; const o = this.home(this.players.get(h)), z = r.zones.find((q) => q.lv === u.lv && Math.hypot(u.x - o[0] - .5 - q.x, u.z - o[1] - .5 - q.z) < q.r), n = z ? z.name : ''; if (n !== u.zone) { u.zone = n; if (n) this.event(h, 'zone', u, { zone: n }); }
    }
  },
  event(host, type, u, more) {
    const m = host && u && this.laws.get(host); if (!m || !m.rules.on || (u.p === host && !u.hero)) return; let q = this.calls.get(host); if (!q) this.calls.set(host, q = []); if (q.length >= 16) return;
    const h = this.home(this.players.get(host)), o = this.players.get(u.p); q.push({ u: u.id, e: Object.assign({ type, who: o ? o.name : '', id: u.id, thing: u.T.name, person: !!u.hero, friend: this.friendly(u.p, host), own: u.p === host, carrying: u.carry === -1, x: f1(u.x - h[0] - .5), z: f1(u.z - h[1] - .5), level: u.lv }, more) });
  },
  // all that waits is told to the owner's program in one call
  answer() {
    for (const [host, q] of this.calls) {
      this.calls.delete(host); const m = this.laws.get(host), p = this.players.get(host); if (!m || !p || !q.length) continue; const c = this.cage(host); if (c.rest && this.t < c.rest) continue; const h = this.home(p), here = [];
      for (const u of this.units.values()) if (u.hero && u.land === host && !u.out) here.push({ who: (this.players.get(u.p) || {}).name, id: u.id, x: f1(u.x - h[0] - .5), z: f1(u.z - h[1] - .5), level: u.lv }); let r;
      try { r = JSON.parse(c.call('__think', JSON.stringify({ world: { t: f1(this.t), night: this.night, coins: p.coins, here: here.slice(0, 24) }, things: [], calls: q.map((e) => ({ m: m.id, k: '@on', i: '@' + host, r: Math.floor(this.rand() * 4e9), w: {}, s: [], me: e.e })) }), 40 + q.length * 3)); } catch (e) { this.stumble(c, p, e); continue; }
      if (Array.isArray(r)) r.forEach((a, i) => { if (!a || !q[i]) return; if (a.error) { const s = text(a.error, 160); if (m.err !== s) { m.err = s; this.inbox(p, 'error', { what: 'rules.on', text: s, m: m.id }); } return; } for (const o of (Array.isArray(a) ? a : [a]).slice(0, 6)) if (o && typeof o === 'object') this.obey(p, m, q[i], o); });
    }
  },
  obey(p, m, q, a) {
    const u = this.units.get(q.u), h = this.home(p), v = u && this.players.get(u.p);
    if (a.say && u) { const s = text(a.say, 140); u.voices = (u.voices || []).filter((t) => this.t - t < 5); if (s && u.voices.length < 3) { u.voices.push(this.t); this.ev('voice', { id: u.id, p: p.id, text: s, x: f1(u.x), z: f1(u.z) }); if (u.hero && v) { if (u.report) u.report.push({ voice: s, who: p.name }); if (v !== p) this.inbox(v, 'voice', { who: p.name, text: s }); } } }
    if (a.pay !== undefined) { const b = a.pay && typeof a.pay === 'object' ? a.pay : null, to = b && b.to !== undefined ? this.who(b.to) : v, n = Math.floor(num(b ? b.coins : a.pay, 0)), k = p.id + '>' + (to || {}).id; if (to && to !== p && !to.guest && n > 0 && p.coins >= n && this.t - (this.gave.get(k) || -99) > 10) { if (this.gave.size > 4000) this.gave.clear(); this.gave.set(k, this.t); this.pay(p, to, n, 'the rules of this world'); } }
    // moving a visitor is the answer to a step or a word of that visitor and works rarely, so it can not keep searchers out; who carries a treasure is not moved
    if (a.put !== undefined && u && !u.out && u.carry !== -1 && !u.busy && (q.e.type === 'zone' || q.e.type === 'say') && this.t - (u.putAt || -99) > MOVED) { let at = null; if (typeof a.put === 'string') { const o = this.who(a.put); if (o && o.plot >= 0) at = this.front(o); } else { const k = Array.isArray(a.put) ? a.put : [obj(a.put).x, obj(a.put).z, obj(a.put).level], x = num(k[0], NaN), z = num(k[1], NaN); if (Number.isFinite(x) && Number.isFinite(z)) at = [h[0] + .5 + clamp(x, -L.YARD, L.YARD), h[1] + .5 + clamp(z, -L.YARD, L.YARD), lev(k[2], u.lv)]; } if (at && ((u.T.flies && at[2] >= 0) || this.free(at[0], at[1], at[2]))) { u.putAt = this.t; this.jump(u, at); } }
    if (a.order && typeof a.order === 'object') for (const k of Object.keys(a.order).slice(0, 6)) for (const t of this.units.values()) if (t.p === p.id && t.m && t.T.kind === k) t.order = text(a.order[k], 120);
    if (a.fx && u && this.t - (u.fxAt || -9) > 1) { const f = typeof a.fx === 'object' ? a.fx : { kind: a.fx }; u.fxAt = this.t; this.ev('fx', { id: u.id, k: FX.includes(f.kind) ? f.kind : 'spark', c: color(f.color, '#ffe08a'), r: clamp(num(f.r, 2), .5, 10) }); }
    if ((a.let || a.feel) && this.t - (m.lawAt || -99) > 10) { m.lawAt = this.t; const r = m.rules, n = rules({ let: Object.assign({}, r.let, obj(a.let)), feel: Object.assign({}, r.feel, obj(a.feel)) }); r.let = n.let; r.feel = n.feel; this.mv++; }
  },
  // what others may know about a world
  worlds() { return [...this.laws.values()].map((m) => { const r = m.rules, h = this.home(this.players.get(m.p)); return { p: m.p, m: m.id, name: r.name || m.name, about: r.about, let: r.let, feel: r.feel, zones: r.zones.map((z) => ({ name: z.name, x: f1(h[0] + .5 + z.x), z: f1(h[1] + .5 + z.z), r: z.r, level: z.lv })) }; }); },
};
module.exports = { Lands, rules, DEF };
