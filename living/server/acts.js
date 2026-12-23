// What an access did that is no thing and no nick, so that it stands in the diary (bin.js) beside them and a "take back" (story.js) undoes it too:
//  friend, unfriend   somebody became a friend of the player, or is none any more
//  shut, open         the world was closed to somebody, or opened again
//  letter             words in the name of the player to somebody: a letter, thanks, a sorry, a word to one of their things
//  noted              a note to the keepers of the game (tell.js)
//  paid               coins. They stay where they went: whoever got them has done nothing wrong. The page says so by name
//  sent, came         things that others had built here went into THEIR bin together with the friendship (or the law) that let them build,
//                     or came back, because the "take back" was undone
//  turned             one for every "take back": from which moment on, and whose work, so that the page does not offer the same thing twice
// The rows are notes without code. A server from before them does not know them and leaves them alone; a save from before has none.
//
// THE RULE for friends is the one for things: the last run of changes that is meant goes back to what was before it, and what somebody else changed
// after them stays. What a guest had built here BEFORE they were let in by the stranger stays, and so does all they built elsewhere.
'use strict';
const { Bin } = require('./bin.js'), FACES = ['f', 'c'], uniq = (l) => [...new Set(l)];

class Acts {
  // E: the entry (entry.js) with bin, world(), row, restore, living, withdraw(p, act)
  constructor(E) { this.E = E; }
  // f: is a friend, c: the world is closed to them
  tie(p, id) { return { f: p.friends.includes(id) ? 1 : 0, c: (p.closed || []).includes(id) ? 1 : 0 }; }
  // somebody becomes a friend or none, the world is closed to them or open: to is {f, c}, what is left out stays. false: it was so already
  set(p, by, id, to, u) {
    const W = this.E.world(), e = W.players.get(id), was = this.tie(p, id), now = Object.assign({}, was, to); if (was.f === now.f && was.c === now.c) return false;
    p.friends = p.friends.filter((x) => x !== id); if (now.f) p.friends.push(id); if (now.c || p.closed) p.closed = (p.closed || []).filter((x) => x !== id).concat(now.c ? [id] : []).slice(-100);
    this.E.bin.act(p.id, Object.assign({ by, why: was.c !== now.c ? (now.c ? 'shut' : 'open') : now.f ? 'friend' : 'unfriend', who: id, name: e ? e.name : '', was, now }, u)); W.marked.add(p.id); const r = W.homeOf(p); if (r) W.stir(r); return true;
  }
  // f sends words to somebody: what lands in a box (world.js, inbox) carries the number of this act, so it can be found again
  mail(p, by, words, f) {
    const { bin } = this.E, W = this.E.world(), slip = W.slip = { n: ++bin.n, to: '', type: '' }; let r; try { r = f(); } finally { W.slip = null; }
    if (slip.to) bin.act(p.id, { n: slip.n, by, why: 'letter', who: slip.to, name: (W.players.get(slip.to) || {}).name, text: String(words || '').slice(0, 160), type: slip.type }); return r;
  }
  paid(p, by, to, coins) { const { bin } = this.E, l = bin.acted(p.id), z = l[l.length - 1]; if (z && z.why === 'paid' && z.by === by && z.who === to.id && Date.now() - z.at < 3e5) { z.coins += coins; bin.keepAct(p.id, z); } else bin.act(p.id, { by, why: 'paid', who: to.id, name: to.name, coins }); }
  // f writes a note to the keepers, or changes one: whichever note is new or different afterwards was it
  noted(p, by, f) { const was = new Map((p.ideas || []).map((i) => [i.n, JSON.stringify(i)])), key = (s) => { const i = s ? JSON.parse(s) : {}; return JSON.stringify([i.at, i.title, i.text]); }, r = f(); for (const i of p.ideas || []) { const old = was.get(i.n); if (key(old) !== JSON.stringify([i.at, i.title, i.text])) this.E.bin.act(p.id, { by, why: 'noted', no: i.n, name: i.title, kind: i.kind, text: String(i.text || '').slice(0, 300), old: old ? JSON.parse(old) : undefined }); } return r; }

  // ---------- back to a moment ----------
  // the last run of the changes that are meant; null when somebody else came after them, or there is none
  static run(l, hit) { const k = Bin.fold(l, hit); let i = k.length - 1; if (i < 0 || !hit(k[i])) return null; while (i > 0 && hit(k[i - 1])) i--; return k.slice(i); }
  // who may build here after the "take back" q of the things: a rule like in lands.js, or undefined when the diary does not know (an entry from before)
  law(p, hit, q, living) {
    const W = this.E.world(), off = new Set([...q.drop, ...q.back.map((e) => e.instead)]), now = W.laws.get(p.id), all = new Map(this.E.bin.events(p.id).map((e) => [e.n, e])), l = living.filter((m) => m.p === p.id && !m.in && !off.has(m.id)).map((m) => [m.ord, m.rules ? m.rules.let.build : null]);
    const back = q.back.map((e) => [e.ord, (all.get(e.n) || {}).law]); if (back.some((e) => e[1] === undefined)) return null; const x = l.concat(back).filter((e) => e[1] !== null).sort((a, b) => a[0] - b[0]).pop(), to = x ? x[1] : 'friends', from = now ? now.rules.let.build : 'friends'; if (JSON.stringify(to) === JSON.stringify(from)) return null;
    const ords = new Set(back.filter((e) => e[1] !== null).map((e) => e[0])); if (now && off.has(now.id)) ords.add(now.ord); const at = [...all.values()].filter((e) => ords.has(e.ord) && hit(e)).map((e) => e.at); if (now && ords.has(now.ord) && hit({ n: 0, why: 'made', at: now.at, by: Bin.maker(p.id, now) })) at.push(now.at); return at.length ? { to, at: Math.min(...at) } : null;
  }
  // hit: which changes are meant; q: the plan of the things; living: what stands here now
  plan(p, hit, q, living) {
    const E = this.E, W = E.world(), { bin } = E, l = bin.acted(p.id), by = new Map(), ties = new Map(), since = new Map(), leave = new Map(), come = [], stays = new Set(q.drop); const nick = (a) => (W.players.get(a.who) || {}).name || a.name || '?';
    for (const a of l) if (a.who) { if (!by.has(a.who)) by.set(a.who, []); by.get(a.who).push(a); }
    const go = (m) => { if (!stays.has(m.id)) leave.set(m.id, m); };
    for (const [id, k] of by) {
      for (const f of FACES) {
        const all = Bin.fold(k.filter((a) => a.was && a.was[f] !== a.now[f]), hit), r = Acts.run(all, hit), now = this.tie(p, id)[f], to = r ? r[0].was[f] : now; if (to !== now && W.players.has(id)) ties.set(id, Object.assign(ties.get(id) || {}, { [f]: to }));
        // let in by a change that is meant, and out again now, by this "take back" or by the owner before it: from that moment on nothing of theirs stays
        const out = f === 'f' ? 0 : 1; if (to !== out) continue; let i = all.length - 1; while (i >= 0 && all[i].was[f] !== out) i--; if (i < 0 || !hit(all[i])) continue; while (i > 0 && hit(all[i - 1])) i--; since.set(id, Math.min(all[i].at, since.has(id) ? since.get(id) : Infinity));
      }
      // things that went away with an earlier "take back", or came back when it was undone
      const r = Acts.run(k.filter((a) => a.why === 'sent' || a.why === 'came'), hit); if (r) { if (r[0].why === 'sent') { for (const x of r[0].things) if (bin.get(id, x.n)) come.push({ who: id, n: x.n, name: x.name }); } else for (const x of r[0].things) { const m = living.find((y) => y.p === id && y.ord === x.ord); if (m) go(m); } }
    }
    const law = this.law(p, hit, q, living), may = (id) => { const t = Object.assign(this.tie(p, id), ties.get(id)); if (t.c) return false; return law.to === 'all' ? true : law.to === 'friends' ? !!t.f : Array.isArray(law.to) && law.to.includes(String((W.players.get(id) || {}).name).toLowerCase()); };
    for (const m of living) if (m.p !== p.id && !(W.players.get(m.p) || { npc: 1 }).npc) { let t = since.has(m.p) ? since.get(m.p) : Infinity; if (law && !may(m.p)) t = Math.min(t, law.at); if ((m.at || 0) >= t && !leave.has(m.id)) { const first = bin.events(m.p).find((e) => e.ord === m.ord && e.at >= t); if (first && first.size && first.why === 'replaced') leave.set(m.id, { id: m.id, p: m.p, name: m.name, older: first.n }); else go(m); } }
    const letters = l.filter((a) => a.why === 'letter' && !a.off && hit(a) && ((W.players.get(a.who) || {}).inbox || []).some((e) => e.act === a.n)), notes = l.filter((a) => a.why === 'noted' && !a.off && hit(a)).reverse(), paid = new Map(); for (const a of l) if (a.why === 'paid' && hit(a)) paid.set(a.who, { name: nick(a), coins: ((paid.get(a.who) || {}).coins || 0) + a.coins });
    const pick = (f, v) => [...ties].filter(([, t]) => t[f] === v).map(([id]) => (W.players.get(id) || {}).name), many = new Map(); for (const a of letters) many.set(nick(a), (many.get(nick(a)) || 0) + 1);
    const show = { unfriend: pick('f', 0), friend: pick('f', 1), shut: pick('c', 1), open: pick('c', 0), leave: [...leave.values()].map((m) => ({ name: m.name, who: (W.players.get(m.p) || {}).name })), come: come.map((x) => ({ name: x.name, who: (W.players.get(x.who) || {}).name })), letters: [...many].map(([name, n]) => ({ name, n })), notes: uniq(notes.map((a) => a.no)).map((n) => notes.find((a) => a.no === n).name), paid: [...paid.values()] };
    for (const k of Object.keys(show)) if (!show[k].length) delete show[k];
    return { ties, leave: [...leave.values()], come, letters, notes, show, mark: [[...ties].map(([id, t]) => [id, t.f, t.c]), [...leave.keys()], come.map((x) => x.n), letters.map((a) => a.n), notes.map((a) => a.n)] };
  }
  // the first half goes before the things of the world are built again, the second after them
  before(p, me, a, u) {
    const W = this.E.world(), { bin } = this.E; for (const [id, to] of a.ties) this.set(p, me, id, to, u);
    for (const x of a.letters) { const e = W.players.get(x.who), i = e.inbox.findIndex((y) => y.act === x.n); if (i < 0) continue; if ((e.read || 0) > i) e.read--; e.inbox.splice(i, 1); W.marked.add(e.id); if (x.type === 'sorry' && p.sorry) delete p.sorry[e.id]; x.off = u.b; bin.keepAct(p.id, x); }
    for (const x of a.notes) { this.E.withdraw(p, x); x.off = u.b; bin.keepAct(p.id, x); }
  }
  after(p, me, a, u, left) {
    const E = this.E, W = E.world(), { bin } = E, sent = new Map(), came = new Map(), add = (m, id, x) => { if (!m.has(id)) m.set(id, []); m.get(id).push(x); };
    for (const x of a.leave) {
      const m = W.moves.get(x.id), g = m && W.players.get(m.p); if (!g) continue; const what = { ord: m.ord, name: m.name };
      if (x.older) { const got = bin.get(g.id, x.older), r = got ? E.restore(g, got, '', { host: p.name }) : { error: 1 }; if (r.error) { left.push({ name: m.name, why: 'gone' }); continue; } what.n = bin.last(g.id, m.ord).n; } else { const row = E.row(m); W.remove(m.id, true); const e = bin.put(g.id, { why: 'left', by: '', row, host: p.name }); what.n = e ? e.n : 0; }
      W.marked.add(g.id); add(sent, g.id, what);
    }
    for (const x of a.come) { const g = W.players.get(x.who), got = g && bin.get(g.id, x.n), r = got ? E.restore(g, got, '', { host: p.name }) : { error: 1 }; if (r.error) { left.push({ name: x.name, why: 'gone' }); continue; } add(came, g.id, { ord: r.move.ord, name: r.move.name }); }
    for (const [m, why, type] of [[sent, 'sent', 'left'], [came, 'came', 'came']]) for (const [id, things] of m) { const g = W.players.get(id); bin.act(p.id, Object.assign({ by: me, why, who: id, name: g.name, things }, u)); W.inbox(g, type, { who: p.name, what: things.slice(0, 5).map((t) => t.name).join(', '), n: things.length }); }
  }

  // ---------- what the page shows ----------
  // one act, or several of the same kind, in the words of story.js
  static line(k) { const a = k[k.length - 1], o = { n: k[0].n, at: k[0].at, what: a.why, name: a.name }; if (a.why === 'letter') Object.assign(o, { count: k.length, text: a.text }); if (a.why === 'paid') o.coins = k.reduce((n, x) => n + x.coins, 0); if (a.why === 'sent' || a.why === 'came') o.things = k.flatMap((x) => x.things.map((t) => t.name)).slice(0, 20); if (k.every((x) => x.off)) o.off = 1; return o; }
  static key(a) { return a.why === 'letter' || a.why === 'paid' ? `${a.why} ${a.who} ${a.off ? 1 : 0}` : a.why === 'noted' ? 'noted ' + a.no : 'act ' + a.n; }
  // Which groups of the diary were taken back already: a "take back" that still holds covers what its accesses did from its moment on
  covered(p) {
    const l = this.E.bin.acted(p.id).filter((a) => a.why === 'turned'), holds = (t) => !l.some((x) => x.bu === t.b && holds(x)), k = l.filter((t) => !t.bu && holds(t)); return (g) => !g.b && k.some((t) => g.n >= t.from && g.n < t.n && (!t.only || t.only.includes(g.by)));
  }
}
module.exports = { Acts };
