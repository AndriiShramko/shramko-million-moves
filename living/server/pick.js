// What the page and the chat of one player tell each other: the thing the person points at, the task they took with one button, and
// whether their chat is at work right now. Nothing of this is in the save of the world: what was taken lies in a small file of its
// own, the rest is forgotten in minutes. Also here: "Report" under a thing of somebody else, a line in a file for the maintainer.
'use strict';
const fs = require('fs'), path = require('path');
const MIN = 60000, POINT = 10 * MIN, BUSY = 20000, KEEP = 60 * 24 * 60 * MIN, WAIT = 7 * 24 * 60 * MIN, MANY = 20000, DONE = .995;
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

class Pick {
  // o: W() the world, gives(p, move) this thing may be offered to the game now, TASKS, limit(name, who, max, seconds), text(s, n) cleans a text, dir where the files lie, now
  constructor(o) {
    this.W = o.W; this.TASKS = o.TASKS; this.limit = o.limit; this.text = o.text; this.dir = o.dir || ''; this.now = o.now || Date.now; this.gives = o.gives || (() => false); this.at = new Map(); this.busy = new Map(); this.taken = new Map();
    if (this.dir) try { for (const [k, v] of Object.entries(JSON.parse(fs.readFileSync(this.file(), 'utf8')))) if (v && has(this.TASKS, String(v.task))) this.taken.set(k, v); } catch (e) { /* the first start: nothing was taken yet */ }
  }
  file() { return path.join(this.dir, 'picks.json'); }
  keep() {
    const now = this.now(); for (const [k, v] of this.taken) if (now - v.at > (k.startsWith('i:') ? WAIT : KEEP)) this.taken.delete(k); while (this.taken.size > MANY) this.taken.delete(this.taken.keys().next().value);
    if (!this.dir) return; const f = this.file(); try { fs.writeFileSync(f + '.new', JSON.stringify(Object.fromEntries(this.taken))); fs.renameSync(f + '.new', f); } catch (e) { console.log('picks', e.message); }
  }
  q(s) { return JSON.stringify(this.text(s, 80)); }
  land(id) { const W = this.W(), p = W.players.get(id), r = p && W.rule(id); return p ? (r && r.name) || p.name : ''; }

  // ---------- "this" ----------
  // b: { id } a thing, { world } the id of an owner, or { x, z } a spot. The names come from the world, never from the page
  point(p, b) {
    if (!p || p.guest) return { error: 'only for a player with a chat', code: 403 }; if (!this.limit('point', p.id, 40, 60)) return { error: 'slow down', code: 429 }; const W = this.W(); let e = null;
    if (b.id !== undefined) {
      const u = W.units.get(Number(b.id)); if (!u) return { error: 'there is no such thing', code: 404 }; const o = W.players.get(u.p), m = u.m && W.moves.get(u.m);
      e = { id: u.id, own: u.p === p.id, words: `${this.q(u.hero ? (o || {}).name : u.T.name)}${u.hero ? ' (the person of a player)' : ` (thing #${u.id}${m ? ', move ' + m.id : ''})`}${u.hero ? '' : u.p === p.id ? ', their own' : ' of ' + this.q((o || {}).name)}`, x: u.x, z: u.z, lv: u.lv };
    } else if (typeof b.world === 'string') { const o = W.players.get(b.world); if (!o || o.plot < 0) return { error: 'there is no such world', code: 404 }; const h = W.home(o); e = { own: o.id === p.id, words: `the whole world ${this.q(this.land(o.id))} (world${o.plot + 1})`, x: h[0], z: h[1], lv: 0, all: 1 }; } else {
      const x = Number(b.x), z = Number(b.z); if (!Number.isFinite(x) || !Number.isFinite(z) || x < 0 || z < 0 || x >= 32768 || z >= 32768) return { error: 'say what: id, world or x and z', code: 400 }; e = { words: 'a free spot', x, z, lv: Math.max(-8, Math.min(8, Math.round(Number(b.level) || 0))) };
    }
    const host = W.ownerAt(e.x, e.z); this.at.set(p.id, Object.assign(e, { at: this.now(), host })); if (this.at.size > MANY) this.at.delete(this.at.keys().next().value);
    const m = e.own && e.id !== undefined ? (W.units.get(e.id) || {}).m : ''; return { ok: true, give: (m && this.gives(p, m)) || undefined, may: { build: W.may(p.id, 'build', host), take: W.may(p.id, 'take', host) } };
  }
  pointed(p) {
    const e = this.at.get(p.id); if (!e) return ''; if (this.now() - e.at > POINT) { this.at.delete(p.id); return ''; } if (e.id !== undefined && !this.W().units.has(e.id)) { this.at.delete(p.id); return ''; }
    const land = e.host && !e.all ? ` in ${e.host === p.id ? 'their own world' : 'the world ' + this.q(this.land(e.host))}` : ''; return `Your person points at: ${e.words}${land}, at ${Math.round(e.x)},${Math.round(e.z)}${e.lv ? ' on level ' + e.lv : ''}. When they say "this", they mean it.`;
  }

  // ---------- the chat is at work ----------
  works(p) { this.busy.set(p.id, this.now()); if (this.busy.size > MANY) this.busy.delete(this.busy.keys().next().value); }
  rests(p) { this.busy.delete(p.id); } // what it built stands there
  // for how many more milliseconds it counts as at work
  working(p) { return Math.max(0, BUSY - (this.now() - (this.busy.get(p.id) || 0))); }

  // ---------- a task taken with one button ----------
  // who: the id of a player, or 'i:' and the hash of an invitation whose chat has not come yet
  take(who, id) { id = String(id || ''); if (!has(this.TASKS, id) || this.TASKS[id].quiet) return { error: 'There is no such task.', code: 404 }; if (!this.limit('pick', who, 20, 60)) return { error: 'slow down', code: 429 }; const v = this.taken.get(who); if (!v || v.task !== id || v.done) this.taken.set(who, { task: id, at: this.now() }); this.keep(); return { ok: true, pick: this.of(who) }; }
  leave(who) { if (this.taken.delete(who)) this.keep(); return { ok: true, pick: null }; }
  // the chat has come: what the page took before belongs to the new player
  move(from, to) { const v = this.taken.get(from); if (!v) return; this.taken.delete(from); if (!this.taken.has(to)) this.taken.set(to, v); this.keep(); }
  of(who) { const v = this.taken.get(who); return v ? { task: v.task, share: v.share || 0, size: v.size, done: !!v.done, record: !!v.record, open: !!v.open } : null; }
  // an answer of this player was counted (r of tasks.solve), or they say what they did on the site of a project (did)
  result(p, id, r) {
    const v = this.taken.get(p.id); if (!v || v.task !== String(id) || !r) return; if (r.did) v.done = 1; else if (r.judge === 'filter') { if (r.candidate) { v.done = 1; v.open = 1; } } else { if ((r.share || 0) >= (v.share || 0)) { v.share = +(r.share || 0).toFixed(6); v.size = r.size; } if (r.record) v.record = 1; if ((r.share || 0) >= DONE) v.done = 1; } this.keep();
  }
  took(p, at) {
    const v = this.taken.get(p.id); if (!v || v.done) return ''; const T = this.TASKS[v.task], out = T.judge === 'door';
    return `YOUR PERSON TOOK: ${this.q(T.title)}, the trouble of ${this.text(T.who, 60)} (task ${v.task}). They pressed "I take it" on the page: that is their yes, do not ask again and do not send them anywhere. Do this now: GET ${at}/task/${v.task}, then ${out ? `do the first step yourself: ${T.first}` : `write the program, run it yourself for one to five minutes, and send the answer with solve/${v.task}`}${v.share ? ` (their best so far: ${(v.share * 100).toFixed(1)} % of the best in the world; go on from there)` : ''}. Tell them in one sentence what you are doing and how long it takes, then the result.`;
  }
  // the lines that stand at the very top of next, look and the first answer of start
  top(p, at) { const l = [this.took(p, at), this.pointed(p)].filter(Boolean); return l.length ? l.join('\n') + '\n\n' : ''; }

  // ---------- "Report" ----------
  report(p, who, b) {
    if (!this.limit('report', who, 6, 3600) || !this.limit('reports', 'all', 300, 3600)) return { error: 'Thank you, that is enough for now.', code: 429 }; const W = this.W(), u = W.units.get(Number(b.id)), m = u && u.m ? W.moves.get(u.m) : null, o = u && W.players.get(u.p); if (!u || !o) return { error: 'there is no such thing', code: 404 };
    const row = { at: new Date(this.now()).toISOString(), by: p ? p.id : 'a visitor', thing: this.text(u.T.name, 60), move: m ? m.id : '', owner: o.id, name: o.name, x: Math.round(u.x), z: Math.round(u.z), level: u.lv }; if (this.dir) fs.appendFileSync(path.join(this.dir, 'reports.jsonl'), JSON.stringify(row) + '\n'); return { ok: true, row };
  }
}
module.exports = { Pick, POINT, BUSY };
