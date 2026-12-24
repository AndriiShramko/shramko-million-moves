// The desk of the problems (problems.js): what a chat hears after each of its words, which letters go to whom, what the page of the game asks
// for, and the board in the world of the one who brought a problem (board.js). The laws are in problems.js, here are only the sentences.
'use strict';
const { Problems, HOLD, KIND, JUDGE, day } = require('./problems.js'), { board, spot } = require('./board.js'), { text } = require('./laws.js');
const ACTS = ['list', 'read', 'new', 'change', 'look', 'take', 'drop', 'result', 'check', 'solved', 'step', 'still', 'report', 'give'];
const FLOORS = 12, MINUTE = 6e4; // the tower on a board has at most so many floors, and a board is built anew at most once in this time
const DID = { found: 'found it', looked: 'looked whether it is clear', worked: 'worked on it', sent: 'sent a result', tried: 'found out what does not work', checked: 'tried the results of others' };

class Desk {
  // o: P the problems, W() the world, q, picks (pick.js), base the address of the game, mark(p), made(p, by, move) a new thing for the diary, act(p) this person did something
  constructor(o) { Object.assign(this, { mark: () => {}, made: () => {}, act: () => {}, give: null }, o); this.stale = new Set(); this.fresh = new Map(); }

  // ---------- letters ----------
  letter(pid, o, e) { const p = this.W().players.get(pid); if (!p) return; this.W().inbox(p, 'problem', Object.assign({}, o, { e: e ? e.n : undefined })); this.mark(p); }
  static line(e, q) {
    const it = `the problem ${q(e.title)} (${e.id})`, see = `GET problem/${e.id}`; return ({ looked: () => `${q(e.who)} looked at ${it} and says it is a good one`, open: () => `${q(e.who)} looked at ${it} too: it stands in everybody's list now`, back: () => `${q(e.who)} says what is still missing in ${it}: ${q(e.text)}. Help your person to find the words, then POST problem/${e.id} with what changes`,
      known: () => `${q(e.who)} says that ${it} is solved already, ${see} shows where. That is good news: look at it together. It is the answer? POST problem/${e.id}/solved {"known":true}`, taken: () => `${q(e.who)} works on ${it} now`, result: () => `${q(e.who)} sent something for ${it}, ${KIND[e.kind] || 'a result'}: ${q(e.text)}. ${see} shows all of it`,
      checked: () => `${q(e.who)} tried the result of your person for ${it} and got the same: ${q(e.text)}`, again: () => `${q(e.who)} tried the result of your person for ${it} and got something else: ${q(e.text)}. That helps too: ${see}, look where the difference comes from`, hidden: () => `the card of ${it} rests until a keeper of the game has looked at it, because two players reported it. Say it calmly: nothing is lost`,
      solved: () => `SOLVED: ${it}. ${q(e.who)} says so${e.text ? ` (${q(e.text)})` : ''}. Your person ${(Array.isArray(e.did) ? e.did : []).map((d) => DID[d]).filter(Boolean).join(', ') || 'was there'}. Tell it first, as a feast, in one line` }[e.what] || (() => `something new at ${it}, ${see}`))();
  }

  // ---------- the board in the world ----------
  // the thing that shows a problem: an ordinary move of the one who brought it, found by its field "problem"
  stands(s) { const l = s.by ? this.W().mine(s.by).filter((m) => m.problem === s.id && !m.in) : []; return l[l.length - 1] || null; }
  build(s, by, at) {
    const W = this.W(), p = s.finder && W.players.get(s.finder); if (!p) return null; const r = this.P.get(s.id), xz = at || spot(W, p), code = board(this.view(s), xz), res = W.make(p, code, { words: '' }); if (res.error) { console.log('board', s.id, res.error); return null; } r.board = { at: xz, code: hash(code) }; r.move = res.move.id; this.P.save(r); this.made(p, by || '', res.move); return res.move;
  }
  view(s) { const P = this.P, name = (p, at) => { const x = P.who(p, at); return x ? x.name : ''; }, uniq = (l) => [...new Set(l.filter(Boolean))]; if (s.state === 'hidden' || s.state === 'gone') return { id: s.id, state: 'hidden' }; return { id: s.id, state: s.state, title: s.card.title, who: s.card.who, own: s.card.own || '', looks: s.yes, working: s.working.length, last: s.last ? { k: s.last.k, who: name(s.last.p, s.last.at), same: s.last.same } : null, flags: uniq(s.results.filter((x) => x.mark === 'checked' && ['half', 'failed'].includes(x.kind)).map((x) => name(x.p, x.at))).slice(0, 5), ...this.floors(s, name) }; }
  // the tower on the board: a floor for every step that is done, with the name of who did it, in the order of the steps; tall: how many it will have.
  // When it is solved, everybody else who took part has a floor too, and none is missing
  floors(s, name) {
    const done = s.steps.filter((x) => x.done).map((x) => { const y = s.results.find((e) => e.s === x.n && ['checked', 'known'].includes(e.mark) && !['half', 'failed'].includes(e.kind)); return name(y.p, y.at) || 'A player who left'; }).slice(0, FLOORS), out = { floors: done, tall: Math.min(FLOORS, s.steps.length) };
    if (s.state === 'solved') { for (const e of this.P.part(s)) { const n = name(e.p, s.end.at); if (n && !done.includes(n) && done.length < FLOORS) done.push(n); } out.tall = Math.max(out.tall, done.length); while (done.length < out.tall) done.push(''); } return out;
  }
  // what stands on the boards follows what happens: quietly, in the same place, and only while the board is still the one of the game
  boards() {
    const W = this.W(), now = Date.now(); if (now - (this.round || 0) > 6e5) { /* a step whose three days are over, a problem that fell asleep */ this.round = now; for (const id of this.P.all.keys()) this.stale.add(id); }
    for (const id of [...this.stale]) {
      const r = this.P.get(id); if (!r || !r.board) { this.stale.delete(id); continue; } const s = this.P.state(r); if (now - (this.fresh.get(id) || 0) < MINUTE && s.state !== 'hidden' && !(s.state === 'solved' && !r.feast)) continue; /* it waits for its minute; the feast does not */ this.stale.delete(id); const born = r.ev.find((e) => e.k === 'brought'), m = born ? W.mine(born.p).filter((x) => x.problem === id && !x.in).pop() : null, p = m && W.players.get(m.p); if (!m) continue; if (r.move !== m.id) { r.move = m.id; this.P.save(r); } if (hash(m.code) !== r.board.code) continue;
      const code = board(this.view(s), r.board.at); if (hash(code) === r.board.code) continue; this.fresh.set(id, now); if (this.fresh.size > 5000) this.fresh.clear(); const o = { id: m.id, ord: m.ord, at: m.at, given: m.given, words: m.words, cut: m.cut, tints: m.tints, quiet: true, built: true }, by = m.by, rev = m.rev; W.remove(m.id, true); const res = W.make(p, code, o); if (res.error) { console.log('board', id, res.error); W.make(p, m.code, o); continue; } res.move.by = by; res.move.rev = (rev || 1) + 1; r.board.code = hash(code); if (s.state === 'hidden') for (const e of W.log) if (e.p === p.id && !e.old && String(e.what || '').startsWith('Problem: ') && m.name === e.what) { /* the news say its name too */ e.old = 1; if (W.reline) W.reline(e); } if (s.state === 'solved' && !r.feast) { r.feast = 1; const u = [...res.move.us][0]; if (u) { W.ev('fx', { id: u.id, k: 'confetti', c: '#ffd34d', r: 10 }); W.ev('fx', { id: u.id, k: 'light', c: '#fff3b0', r: 8 }); } } this.P.save(r);
    }
  }

  // ---------- what the page asks for ----------
  // the step this player has now, in the shape of a task that was taken (pick.js, of)
  pick(p) { const h = this.P.held(p.id); if (h) return { task: h.s.id, problem: 1, title: h.s.card.title, step: h.x.n, what: h.x.what, min: h.x.min, till: h.x.taken.at + HOLD, share: 0, done: false }; const w = this.P.wanted(p.id); return w ? { task: w.id, problem: 1, title: w.card.title, share: 0, done: false } : null; }
  // "Take it" on the page: a player with a chat takes the step at once, for a page without one it waits until the chat has come
  choose(who, p, id, by) {
    if (!p) { const r = this.P.want(who, id); return r.error ? r : { ok: true, pick: { task: r.id, problem: 1, title: this.P.state(this.P.get(r.id)).card.title, share: 0, done: false } }; } const r = this.P.take(p, id, undefined, by); if (r.error) { const w = this.P.want(p.id, id); return w.error ? { error: r.error, code: 409 } : { ok: true, note: r.error, pick: this.pick(p) }; } this.P.unwant(p.id); this.picks.leave(p.id); return { ok: true, pick: this.pick(p) };
  }
  // a task was taken instead: one thing at a time
  put(who) { const p = this.W().players.get(who); if (p) this.leave(who, p, ''); else this.P.unwant(who); }
  file() { return null; }
  leave(who, p, by) { const h = p && this.P.held(p.id); if (h) this.P.drop(p, by); this.P.unwant(who); return !!h; }
  list(p) { const l = this.P.sorted(p ? p.id : ''); return { list: l.filter((s) => s.state !== 'solved').slice(0, 200).map((s) => this.P.row(s, p && p.id)), solved: l.filter((s) => s.state === 'solved').slice(0, 20).map((s) => this.P.row(s, p && p.id)) }; }
  card(id, p) { const r = this.P.get(id), s = r && this.P.state(r); if (!s || s.state === 'gone') return null; const m = this.stands(s); return this.P.pub(Object.assign(s, { move: m ? m.id : '' }), p && p.id); }

  // ---------- what stands at the very top of next, look and start ----------
  top(p, at) {
    const h = this.P.held(p.id), w = h ? null : this.P.wanted(p.id); if (h) return `YOUR PERSON HAS TAKEN a step of a problem of somebody here: step ${h.x.n} of ${h.s.id} ${this.q(h.s.card.title)}, theirs until ${day(h.x.taken.at + HOLD)}. That is their yes, do not ask again. Do this now: GET ${at}/problem/${h.s.id}, tell them in two sentences whose trouble it is and what you do now, do the step with your own means, then send what came out, also when it does not work. They want to stop: POST ${at}/problem/${h.s.id}/drop.\n\n`;
    return w ? `YOUR PERSON CAME FOR A PROBLEM: ${w.id} ${this.q(w.card.title)}. Begin with it: GET ${at}/problem/${w.id}, tell them in two sentences whose trouble it is, and offer the one thing they can do there now. What else you wanted to offer waits.\n\n` : '';
  }
  // the chat has come to a page that had chosen a problem: the step is theirs from the first moment on
  came(p, by, at) { const w = this.P.wanted(p.id); if (!w) return ''; const r = this.P.take(p, w.id, undefined, by); if (!r.error) this.P.unwant(p.id); const t = this.top(p, at).trim(); return t ? `${t}\nThey came to the game because of it. So the first message below is only half of yours: greet them in one sentence, then speak of this problem, and leave the other offers for later.\n\n` : ''; }

  // ---------- the words of a chat ----------
  // id: r12, act: one of ACTS, n: the number of a result, b: the object that was sent, by: the access, ip: where it comes from
  say(p, at, id, act, n, b, by, ip) {
    const P = this.P, q = this.q, no = (r) => 'NOT DONE. ' + r.error; if (!act) act = id ? 'read' : 'list'; if (!ACTS.includes(act)) return `NOT DONE. There is no ${q(text(act, 20))} here. A problem knows: ${ACTS.slice(3).join(', ')}.`; if (act === 'list') return P.list(p, at); if (act === 'read') return this.read(p, at, id);
    if (act === 'give') return this.give ? this.give(p, at, id, n, b, by) : 'NOT DONE.'; if (['new', 'change', 'look', 'result', 'check', 'step', 'still'].includes(act) && (!b || typeof b !== 'object')) return 'NOT DONE. The body must be JSON. GET ' + at + '/problem' + (id ? '/' + id : '') + ' shows how it looks.'; b = b && typeof b === 'object' ? b : {}; this.act(p);
    if (act === 'new') {
      const r = P.bring(p, b, by, ip); if (r.error) return no(r); let s = P.state(r.r); const a = Array.isArray(b.at) ? [Number(b.at[0]), Number(b.at[1])] : null, m = this.build(s, by, a && a.every((x) => Number.isFinite(x) && Math.abs(x) <= 13) ? a : null), u = m && [...m.us][0]; s = P.state(r.r);
      return [`DONE. ${s.id} is there: ${q(s.card.title)}. ${u ? `A board with a person beside it stands in the world of your person now, at ${Math.round(u.x)},${Math.round(u.z)} (move ${m.id}); it is an ordinary thing of theirs, make?replace changes it.` : 'The board found no room in their world, the card stands all the same.'}`, '- Say in one or two sentences what stands there, and that everybody who plays here can help from this moment on, each one with their own AI. The first who comes also looks whether it is clear and new.', `- Then ask ONCE, it helps more than anything else: "Do you know somebody who knows about this? Here is a link for them: ${P.link(s.id)}" They open it without an account.`,
        r.like.length ? `- Others brought something that sounds like it: ${r.like.map((x) => `${x.id} ${q(x.card.title)}`).join(', ')}. Look whether it is the same trouble; then tell your person, two heads are better.` : '', `- They want to begin themselves? POST ${at}/problem/${s.id}/take. What others send, next tells you.`].filter(Boolean).join('\n');
    }
    if (act === 'drop') { const r = P.drop(p, by); P.unwant(p.id); return r.error ? no(r) : `DONE. Step ${r.x.n} of ${r.s.id} is free for others again. Nothing is lost; if they found out anything, even half of it, it can still be sent. Do not ask why.`; }
    if (!id) return `NOT DONE. Say which problem: ${at}/problem/r12/${act}. GET ${at}/problem lists them.`; const url = `${at}/problem/${text(id, 12)}`;
    if (act === 'change') { const r = P.change(p, id, b, by); return r.error ? no(r) : `DONE. The card of ${r.r.id} is changed.${P.state(r.r).state === 'new' ? ' Somebody else looks at it anew; it can be worked on meanwhile.' : ''}`; }
    if (act === 'look') { const r = P.look(p, id, b, by); if (r.error) return no(r); const f = P.free(r.s, p); return `DONE. ${r.e.link ? 'The one who brought it hears where it is solved. That is worth as much as an answer.' : r.e.ok ? (r.s.state === 'open' ? `${r.r.id} stands in everybody's list now, because of them too.` : 'One more yes and it stands in the list of everybody.') : 'The one who brought it hears in one sentence what is missing.'} Say it in one sentence.${r.e.ok && f ? ` They want to go on? Step ${f.n}, about ${f.min} minutes: ${q(f.what)}. POST ${url}/take.` : ''}`; }
    if (act === 'take') { const r = P.take(p, id, b.step === undefined || b.step === null ? n : b.step, by); if (r.error) return no(r); P.unwant(p.id); this.picks.leave(p.id); return `DONE. Step ${r.x.n} of ${r.s.id} is theirs until ${day((r.x.taken || r.e).at + HOLD)}${r.again ? ' (it was already)' : r.left ? `, instead of the one of ${r.left.id}: one at a time` : ''}. Begin now: ${r.x.n === 0 ? 'search the web and the links of the card yourself: is it solved somewhere, and what exactly is meant? Two or three sentences are a result.' : 'do it with your own means and tell them in one sentence what you are doing.'}\n\n` + this.read(p, at, r.r.id); }
    if (act === 'result') { const r = P.result(p, id, b, by); if (r.error) return no(r); const mine = r.s.finder === p.id; return `DONE. This is result ${r.e.n} of ${r.r.id} (${KIND[r.e.kind]}). ${r.e.kind === 'failed' ? 'Nobody has to walk this way again: that is worth a lot, say so.' : 'Now somebody else tries it, and your person hears what came out.'} ${mine ? '' : 'The one who brought it hears it when they come back. '}Say it in one sentence and let it be.${P.free(r.s, p) ? ` They want to go on? POST ${url}/take gives the next step.` : ''} A long result, a table or a program can go into the folder of this problem: GET ${url}/give/${r.e.n}.`; }
    if (act === 'check') { const r = P.check(p, id, n === undefined ? b.result : n, b, by); if (r.error) return no(r); const can = r.s.state !== 'solved' && !P.lacks(r.s, r.x, { p: p.id, link: 1 }) && r.x.kind === 'whole'; return `DONE. Result ${r.x.n} of ${r.r.id} counts as ${{ checked: 'checked now', wrong: 'wrong now, its step is free again', known: 'checked: it is known already', '': 'not checked yet, the players do not agree' }[r.x.mark]}. Whoever sent it hears how it was tried.${can ? ` Does it solve the whole problem ("solved when" on the card)? Then POST ${url}/solved {"result":${r.x.n}}.` : ''}`; }
    if (act === 'solved') { const r = P.solved(p, id, b, by); if (r.error) return no(r); if (r.e.known) return `DONE. ${r.r.id} is known already, the link stands on its card. A good end: thank the one who found it, if your person likes to.`; const l = P.part(r.s).map((e) => { const x = P.who(e.p, r.e.at); return `${x ? q(x.name) : 'a player who left'} ${e.did.map((d) => DID[d]).join(', ')}`; }); return `DONE. SOLVED: ${q(r.s.card.title)}. The board in the world shows it for good, and everybody who took part hears it once: ${l.join('; ')}. Tell it as a feast, in one or two sentences, with the names. Then nothing else in this message.`; }
    if (act === 'step') { const r = P.step(p, id, b, by); return r.error ? no(r) : `DONE. Step ${r.n} stands on the card of ${r.r.id}, anybody can take it.`; }
    if (act === 'still') { const r = P.still(p, id, b, by); return r.error ? no(r) : `DONE. ${{ yes: 'It stays in the list. Smaller first steps bring helpers: POST ' + url + '/step {"what":"","by":"","min":10,"out":""}.', rest: 'It sleeps now. Anything new wakes it up, and nothing of it is lost.', lead: 'Others who take part may lead it now. Your person hears of everything all the same.', close: 'It is closed. What was found out stays readable.' }[r.e.a]}`; }
    if (act === 'report') { const r = P.report(p, id, b, by, ip); return r.error ? no(r) : r.again ? 'It was written down before. Thank you.' : `DONE. Written down for the keepers of the game${r.s.state === 'hidden' ? '; until one of them has looked at it, nobody sees the card' : ''}.`; } return 'NOT DONE.';
  }
  read(p, at, id) { const r = this.P.get(id), s = r && this.P.state(r), t = this.P.page(id, p, at); if (t.startsWith('NOT')) return t; return s.finder === p.id && !this.stands(s) && s.state !== 'hidden' ? t + `\n- Its board does not stand in their world now; the problem stays all the same. GET ${at}/bin shows whether it can be brought back.` : t; }
}
const hash = (s) => require('crypto').createHash('sha256').update(String(s)).digest('hex').slice(0, 16);
module.exports = { Desk, Problems, ACTS, JUDGE };
