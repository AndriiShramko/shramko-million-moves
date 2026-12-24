// What the page and the chat of one player tell each other: the thing the person points at, the task they took, and whether their chat is
// at work right now. Nothing of this is in the save of the world: what was taken lies in a small file of its own, the rest is
// forgotten in minutes. Also here: "Report" under a thing of somebody else, a line in a file for the maintainer.
// The life of a task: taken, on the page or in words -> an answer was counted: their part is over (done) -> "Good" closes it, or once
// more (again). One at a time. An answer to a task that nobody took looks the same. What was ever answered is known by tasks.js.
'use strict';
const fs = require('fs'), path = require('path'), shelf = require('./shelf.js');
const MIN = 60000, POINT = 10 * MIN, BUSY = 20000, KEEP = 60 * 24 * 60 * MIN, WAIT = 7 * 24 * 60 * MIN, SHOWN = 24 * 60 * MIN, MANY = 20000;
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k), pc = (x) => (Math.floor((x || 0) * 1000) / 10).toFixed(1) + ' %', cap = (s) => s[0].toUpperCase() + s.slice(1);

class Pick {
  // o: W() the world, gives(p, move) this thing may be offered to the game now, TASKS, did(id of a player, task) what tasks.js knows of
  // their answer, aside(id of a player, task) do not offer it again, other(who) a step of a problem is put down when a task is taken, easier(p) a light task, home(task) the id of the one who asks, limit(name, who, max, seconds), text(s, n) cleans a text, dir where the files lie, now
  constructor(o) {
    this.W = o.W; this.TASKS = o.TASKS; this.limit = o.limit; this.text = o.text; this.dir = o.dir || ''; this.now = o.now || Date.now; this.gives = o.gives || (() => false); this.did = o.did || (() => null); this.aside = o.aside || (() => {}); this.light = o.easier || (() => null); this.home = o.home || (() => ''); this.other = o.other || (() => {}); this.at = new Map(); this.busy = new Map(); this.taken = new Map();
    if (this.dir) try { for (const [k, v] of Object.entries(JSON.parse(fs.readFileSync(this.file(), 'utf8')))) if (v && has(this.TASKS, String(v.task)) && !(/^p\d+$/.test(k) && !this.W().players.has(k))) this.taken.set(k, v.share && !v.again && !v.done ? Object.assign(v, { done: 1, told: 1 }) : v); } catch (e) { /* the first start: nothing was taken yet */ } // a player whom a crash has lost: the next newcomer gets that number and must not get the task; an answer counted by an older version is over too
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
    if (!p || p.guest) return { error: 'only for a player with an AI', code: 403 }; if (!this.limit('point', p.id, 40, 60)) return { error: 'slow down', code: 429 }; const W = this.W(); let e = null;
    if (b.id !== undefined) {
      const u = W.units.get(Number(b.id)); if (!u) return { error: 'there is no such thing', code: 404 }; const o = W.players.get(u.p), m = u.m && W.moves.get(u.m);
      e = { id: u.id, own: u.p === p.id, words: `${this.q(u.hero ? (o || {}).name : u.T.name)}${u.hero ? ' (the person of a player)' : ` (thing #${u.id}${m ? ', move ' + m.id : ''})`}${u.hero ? '' : u.p === p.id ? ', their own' : ' of ' + this.q((o || {}).name)}`, x: u.x, z: u.z, lv: u.lv };
    } else if (typeof b.world === 'string') { const o = W.players.get(b.world); if (!o || o.plot < 0) return { error: 'there is no such world', code: 404 }; const h = W.home(o); e = { own: o.id === p.id, words: `the whole world ${this.q(this.land(o.id))} (world${o.plot + 1})`, x: h[0], z: h[1], lv: 0, all: 1 }; } else {
      const x = Number(b.x), z = Number(b.z); if (!Number.isFinite(x) || !Number.isFinite(z) || x < 0 || z < 0 || x >= 32768 || z >= 32768) return { error: 'say what: id, world or x and z', code: 400 }; e = { words: 'a free spot', x, z, lv: Math.max(-8, Math.min(8, Math.round(Number(b.level) || 0))) };
    }
    const host = W.ownerAt(e.x, e.z); this.at.set(p.id, Object.assign(e, { at: this.now(), host })); if (this.at.size > MANY) this.at.delete(this.at.keys().next().value);
    const m = e.own && e.id !== undefined ? (W.units.get(e.id) || {}).m : ''; return { ok: true, give: (m && this.gives(p, m)) || undefined, may: { build: W.may(p.id, 'build', host), take: W.may(p.id, 'take', host) } };
  }
  pointed(p, at) {
    const e = this.at.get(p.id); if (!e) return ''; if (this.now() - e.at > POINT) { this.at.delete(p.id); return ''; } if (e.id !== undefined && !this.W().units.has(e.id)) { this.at.delete(p.id); return ''; }
    const land = e.host && !e.all ? ` in ${e.host === p.id ? 'their own world' : 'the world ' + this.q(this.land(e.host))}` : ''; return `Your person points at: ${e.words}${land}, at ${Math.round(e.x)},${Math.round(e.z)}${e.lv ? ' on level ' + e.lv : ''}. When they say "this", they mean it.${at ? this.asks(e.host, at) : ''}`;
  }
  // they point at somebody who asks for help, or at their world: which task that is, so that "help this one" is one call
  asks(host, at) { const l = host ? Object.entries(this.TASKS).filter(([id, T]) => !T.quiet && this.home(id) === host).sort((a, b) => (a[1].judge === 'door') - (b[1].judge === 'door')) : []; return l.length ? ` Here somebody asks for help: ${l.slice(0, 4).map(([id, T]) => `${id} (${this.q(T.title)})`).join(', ')}. They want to help: POST ${at}/task/ID.` : ''; }

  // ---------- the chat is at work ----------
  works(p) { this.busy.set(p.id, this.now()); if (this.busy.size > MANY) this.busy.delete(this.busy.keys().next().value); }
  rests(p) { this.busy.delete(p.id); } // what it built stands there
  // for how many more milliseconds it counts as at work
  working(p) { return Math.max(0, BUSY - (this.now() - (this.busy.get(p.id) || 0))); }

  // ---------- a task taken with one button, or in words ----------
  // who: the id of a player, or 'i:' and the hash of an invitation whose chat has not come yet. again: it was answered before, they want
  // to do better; share is always the best they ever had
  take(who, id) { id = String(id || ''); if (!has(this.TASKS, id) || this.TASKS[id].quiet) return { error: 'There is no such task.', code: 404 }; if (!this.limit('pick', who, 20, 60)) return { error: 'slow down', code: 429 }; const v = this.taken.get(who), same = v && v.task === id ? v : null; if (!same || v.done) { const d = this.did(who, id), best = Math.max((same && same.share) || 0, (d && d.share) || 0); if (v && !v.done && !same) this.aside(who, v.task); this.taken.set(who, { task: id, at: this.now(), share: best || undefined, size: d && d.size, more: d && d.more, again: d || same ? 1 : undefined }); } this.other(who); this.keep(); return { ok: true, pick: this.of(who) }; }
  // one thing at a time, also when it is a step of a problem of somebody (desk.js, other)
  leave(who) { const v = this.taken.get(who); if (v) { this.taken.delete(who); if (!v.done) this.aside(who, v.task); this.keep(); } return { ok: true, pick: null }; }
  // the chat has come: what the page took before belongs to the new player
  move(from, to) { const v = this.taken.get(from); if (!v) return; this.taken.delete(from); if (!this.taken.has(to)) this.taken.set(to, v); this.keep(); }
  // for the page. share: their best; last: what this try gave when it was not better; tried: checked, and it settles nothing yet. What is
  // over is shown for a day, or until they close it
  of(who) { const v = this.taken.get(who); return v && !(v.done && this.now() - v.at > SHOWN) ? { task: v.task, share: v.share || 0, size: v.size, done: !!v.done, again: !!v.again || undefined, last: v.last, other: v.other, tried: v.tried, record: !!v.record, open: !!v.open, coins: v.coins, at: v.done ? v.at : undefined } : null; }
  // an answer of this player was counted (r of tasks.solve), or they say what they did on the site of a project (did): whatever was taken
  // before, this is what they do now, and their part of it is over
  result(p, id, r) {
    id = String(id); if (!r || !has(this.TASKS, id)) return; const o = this.taken.get(p.id), same = o && o.task === id ? o : null, best = Math.max((same && same.share) || 0, r.best || 0), x = r.judge === 'filter' ? 0 : +(r.share || 0).toFixed(6), v = { task: id, at: this.now(), done: 1 };
    if (r.candidate) v.open = 1; else if (!r.did && !(x > 0) && !best) v.tried = 1; if (x > best) { v.share = x; v.size = r.size; } else if (best) { v.share = best; v.size = r.bestSize || (same && same.size); if (!r.did && x < best) { v.last = x; if (v.size !== undefined && String(v.size) !== String(r.size)) v.other = r.size; } } if (r.record || (same && same.record)) v.record = 1; if (r.coins) v.coins = r.coins; this.taken.set(p.id, v); this.keep();
  }
  took(p, at) {
    const v = this.taken.get(p.id); if (!v || v.done) return ''; const T = this.TASKS[v.task], out = T.judge === 'door', best = v.again && v.share ? pc(v.share) : '', top = best && v.share >= .9999;
    return `YOUR PERSON TOOK: ${this.q(T.title)}, the trouble of ${this.text(T.who, 60)} (task ${v.task})${top ? ` once more. Size ${v.size} is done, their answer equals the best one known: ${v.more ? 'so take a harder size from the list, one they have not finished' : 'only a new record would be better, and that is rare. Say so honestly'}` : best ? ` once more: they want to beat their own ${best}` : ''}. That is their yes, do not ask again. Do this now: GET ${at}/task/${v.task}, then ${out ? `say in one sentence that it takes ${T.time} and that they must be able to ${T.need}, and do the first step yourself: ${T.first.replace(/\.$/, "")}` : `write the program, run it yourself for one to five minutes, and send the answer with solve/${v.task}${best && !top ? ' (start from your best answer, let it run longer or start elsewhere; only the best one counts, a worse one takes nothing away)' : ''}`}. Tell them in one sentence what you are doing and how long it takes, then the result. Offer nothing else before that. They want to stop, or another one: POST ${at}/task/${v.task}/drop.`;
  }
  // what next says once after an answer: what they achieved, and one offer
  fin(p, at, again) {
    const v = this.taken.get(p.id); if (!v || !v.done || (v.told && !again)) return null; v.told = 1; this.keep(); const T = this.TASKS[v.task], who = cap(this.text(T.who.split(',')[0], 60)), door = T.judge === 'door', top = v.share >= .9999;
    const what = v.record ? `their answer to ${this.q(T.title)} is better than the best one known in the world; the builders of the game check it by hand and send it on with their name` : v.open ? `their answer to ${this.q(T.title)} may be the one, and a person of the game reads it now` : v.tried ? `their answer to ${this.q(T.title)} was checked and does not settle it yet, which is how it goes most of the time` : door ? `they did ${this.q(T.title)} on the site of that project; its people look at it and answer there` : T.judge === 'claim' ? `they checked the claim ${this.q(T.title)} themselves, and it holds` : `${who} has their answer to ${this.q(T.title)}: ${pc(v.share)} of the best one known in the world${v.last ? (v.other !== undefined ? `, and now ${pc(v.last)} for another size, ${v.other}` : ` (this try gave ${pc(v.last)}, the better one stays)`) : ''}`;
    const more = !door && !v.open && T.judge !== 'claim' && !top; return ['THEIR PART IS DONE. The page says so too.', `- Say in ONE sentence what they achieved: ${what}${v.coins ? `, and it brought ${v.coins} coin${v.coins === 1 ? '' : 's'}` : ''}.`, `- Then offer ONCE, in the same message: ${more ? `"Shall I try to make it better, or shall we do something else?"` : '"Would you like another one, or shall we do something else?"'}`, `  how (for you): ${more ? `better: POST ${at}/task/${v.task}, and you do it, a longer run or another start; ` : ''}another one: GET ${at}/task/easier or GET ${at}/task; no, or no answer: leave it, it is not asked again. next goes on with the rest.`];
  }
  // the chat does in words what the page does with buttons: POST task/ID, POST task/ID/drop, GET task/easier, and act of the tool "task"
  order(p, id, act, at) {
    const o = this.taken.get(p.id), old = o && !o.done ? o.task : ''; id = String(id || old || ''); if (id && !has(this.TASKS, id)) return 'NOT DONE. There is no such task. GET task lists them all.';
    if (act === 'drop') { if (!id) return `Nothing was taken, so there is nothing to put aside.\n${this.easier(p, at)}`; if (o && o.task === id) this.leave(p.id); else this.aside(p.id, id); return `DONE. ${this.q(this.TASKS[id].title)} is put aside, on their page too. Nothing is lost, they can come back to it at any time: say that in half a sentence, without asking why.\n${this.easier(p, at)}`; }
    if (!id) return 'NOT DONE. Say which one: POST task/ID. GET task lists them all.'; const r = this.take(p.id, id); if (r.error) return 'NOT DONE. ' + r.error; return `DONE. Their page shows it now${old && old !== id ? `, instead of ${this.q(this.TASKS[old].title)}: one at a time` : ''}.\n${this.took(p, at)}`;
  }
  easier(p, at) { const T = this.light(p); return T ? `THEY WANT ANOTHER ONE, AN EASY ONE? This one the machine does alone in a minute or two: ${cap(this.text(T.who, 60))}, in ${T.world}: ${this.q2(T.asks)} (task ${T.id}). ${T.easy} Say in two sentences who asks and what you will do, that it takes a minute or two, and that they only say yes. A yes: POST ${at}/task/${T.id}, then do it.` : `The light ones are all done. GET ${at}/task lists the rest: the first two groups you do alone.`; }
  q2(s) { return JSON.stringify(this.text(s, 300)); }
  // the lines that stand at the very top of next, look and the first answer of start
  top(p, at) { const l = [this.took(p, at), this.pointed(p, at)].filter(Boolean); return l.length ? l.join('\n') + '\n\n' : ''; }

  // ---------- "Report" ----------
  report(p, who, b) {
    if (!this.limit('report', who, 6, 3600) || !this.limit('reports', 'all', 300, 3600)) return { error: 'Thank you, that is enough for now.', code: 429 }; const W = this.W(), u = W.units.get(Number(b.id)), m = u && u.m ? W.moves.get(u.m) : null, o = u && W.players.get(u.p); if (!u || !o) return { error: 'there is no such thing', code: 404 };
    const row = { at: new Date(this.now()).toISOString(), why: ['rude', 'broken', 'way'].includes(b.why) ? b.why : undefined, by: p ? p.id : 'a visitor', thing: this.text(u.T.name, 60), move: m ? m.id : '', owner: o.id, name: o.name, x: Math.round(u.x), z: Math.round(u.z), level: u.lv }; if (this.dir) shelf.add(path.join(this.dir, 'reports.jsonl'), row); return { ok: true, row };
  }
}
module.exports = { Pick, POINT, BUSY };
