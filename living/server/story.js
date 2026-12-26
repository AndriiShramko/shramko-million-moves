// "What changed": the diary of a world as the page of its player shows it, and the way back to any moment of the last 30 days. bin.js keeps
// the entries and finds out what has to happen (plan), entry.js builds the things again (restore), access.js knows who may decide.
//
// THE RULE. A page takes back only what accesses did that it could disconnect, and what it did itself (access.js, law 6). So the page of a
// stranger can not turn the world back behind the work of the owner, and it can hide nothing: a "take back" is an entry of its own, it can
// be taken back in the same way, and emptying the bin leaves the notes. What somebody did whom this page may not decide about stays as it
// is, and the page names it before anything happens.
'use strict';
const crypto = require('crypto'),
  { Bin, soft, GAP } = require('./bin.js'),
  { Acts } = require('./acts.js');
const CHAIN = 6 * GAP,
  PAGE = 40,
  LINES = 40,
  fresh = (e) => e.why === 'made' || e.why === 'back',
  thing = (e) => e.ord !== undefined,
  hurts = (e) => thing(e) && !fresh(e);

class Story {
  // E: the entry (entry.js) with A, bin, world(), restore, living, rename
  constructor(E) {
    this.E = E;
    this.acts = new Acts(E);
  }

  // all changes of the things, of the nick and what else was done (acts.js), oldest first
  all(p) {
    const { bin } = this.E;
    return [
      ...bin.events(p.id),
      ...bin.nicks(p.id, p.name),
      ...bin.acted(p.id).filter((a) => a.why !== 'turned' && a.why !== 'probs'),
    ].sort((a, b) => a.n - b.n);
  }

  // What one hand did in one go (never five minutes of silence) is one group. A new one begins when that hand takes away what it has just
  // brought back, or changes the nick again: then the same line may be in the hands of somebody else. A "take back" is a group by itself, and
  // so is what came home from the world of somebody else (host)
  // came: when new accesses came in. The same line before and after that moment are two groups: the second one may be somebody else
  groups(l, came = []) {
    const out = [];
    let g = null;
    for (const e of l) {
      if (
        !g ||
        e.host !== g.host ||
        (e.b || g.b
          ? e.b !== g.b
          : e.by !== g.by ||
            e.at - g.til >= GAP ||
            came.some((t) => t > g.til && t <= e.at) ||
            (hurts(e) && g.again.has(e.ord)) ||
            (e.why === 'name' && g.nick))
      )
        out.push(
          (g = {
            n: e.n,
            at: e.at,
            by: e.by,
            b: e.b,
            bt: e.bt,
            bu: e.bu,
            host: e.host,
            l: [],
            again: new Set(),
            nick: false,
          }),
        );
      g.l.push(e);
      g.til = e.til || e.at;
      if (e.why === 'back') g.again.add(e.ord);
      if (e.why === 'name') g.nick = true;
    }
    return out;
  }
  // The changes of a group in short: what became of every thing between its beginning and its end. hand: every line says whose it was, the last one of them
  // not(e): the thing of this entry is the work of a stranger, the line says so
  lines(l, hand, not) {
    const by = new Map(),
      out = [];
    let idle = null;
    for (const e of l) {
      const k = e.why === 'name' ? 'name' : thing(e) ? e.ord : Acts.key(e);
      if (by.has(k)) by.get(k).push(e);
      else by.set(k, [e]);
    }
    for (const q of by.values()) {
      const a = q[0],
        z = q[q.length - 1],
        o = { n: a.n, at: a.at };
      if (hand) o.by = z.by;
      if (not && thing(a) && not(a)) o.not = 1;
      if (a.why !== 'name' && !thing(a)) {
        out.push(Object.assign(o, Acts.line(q)));
        continue;
      }
      if (a.why === 'name') {
        out.push(Object.assign(o, { what: 'name', name: a.was, to: z.to }));
        continue;
      }
      const was = !fresh(a),
        is = fresh(z) || soft(z.why) || !!z.to,
        to = fresh(z) ? z.name : z.to;
      if (!was && !is && z.why === 'removed') {
        out.push(Object.assign(o, { what: 'short', name: z.name, til: z.at, e: z.n }));
        continue;
      }
      if (!was && !is) {
        idle = idle || Object.assign(o, { what: 'tried', name: a.name });
        continue;
      }
      out.push(
        Object.assign(o, {
          what: !was ? a.why : !is ? 'removed' : q.every((e) => e.why === 'painted') ? 'painted' : 'changed',
          name: was ? a.name : to,
          to: was && is && to !== a.name ? to : undefined,
          e: !is && z.why === 'removed' ? z.n : undefined,
        }),
      );
    }
    return out.length || !idle ? out : [idle];
  }
  // for the page: groups and who came and went, the newest first; skip: how many of them it has already
  page(p, me, skip = 0) {
    const { A } = this.E,
      l = this.all(p),
      hands = A.hands(p.id, me),
      H = {},
      newest = this.newest(p),
      loose = this.loose(p, me),
      bad = this.acts.strange(p),
      theirs = new Set(l.filter((e) => e.why === 'made' && !e.b && bad(e)).map((e) => e.ord)),
      /* an undo, or the "take back" once more */ again = (g) => {
        const { r, odd } = g.bu ? this.root(p, g.bu) : { odd: true };
        return odd ? undefined : { re: 1, bt: (r && r.bt) || undefined };
      },
      out = this.groups(
        l,
        hands.map((h) => h.came || 0),
      ).map((g) => ({
        n: g.n,
        at: g.at,
        til: g.til,
        by: g.by,
        b: g.b,
        bt: g.bt,
        bu: g.bu,
        host: g.host,
        can: (!g.host && (!g.b || newest.has(g.b)) && A.above(p.id, me, g.by)) || undefined,
        past: (g.b && !g.host && !newest.has(g.b)) || undefined,
        ...again(g),
        lines: this.lines(g.l, false, bad(g.l[0]) ? null : (e) => theirs.has(e.ord)),
      }));
    const after = (at) => (l.find((e) => e.at >= at) || {}).n;
    for (const h of hands) {
      if (h.came)
        out.push({
          n: after(h.came),
          at: h.came,
          by: h.id,
          came: 1,
          from: h.from,
          can: (!!h.from && h.kind !== 'pass' && h.kind !== 'code' && A.above(p.id, me, h.id)) || undefined,
          lines: [],
        });
      if (h.out && h.why !== 'used' && h.why !== 'idle') out.push({ at: h.out, by: h.id, gone: h.by || 1, lines: [] });
    }
    // what was taken back already is not offered again
    const over = this.acts.covered(p);
    for (const g of out)
      if (g.can && over(g)) {
        g.can = undefined;
        g.over = 1;
      }
    const t = Date.now() - 30 * 864e5,
      list = out.filter((g) => g.at > t).sort((a, b) => b.at - a.at || (b.n || 0) - (a.n || 0)),
      part = list.slice(skip, skip + PAGE);
    for (const g of part) {
      /* what is taken back already has no button of its own any more: a thing that did not come back with it has one */ for (const x of g.lines)
        if (x.e && !((x.what === 'short' || g.over) && loose(x.e))) x.e = undefined;
      if (g.lines.length > LINES) {
        g.more = g.lines.length - LINES;
        g.lines.length = LINES;
      }
      for (const id of [g.by, g.from, g.gone])
        if (typeof id === 'string' && !H[id]) {
          const h = hands.find((x) => x.id === id);
          if (h) H[id] = { kind: h.kind, no: h.no, label: h.label, me: h.me };
        }
    }
    return { groups: part, hands: H, more: list.length > skip + PAGE };
  }
  // the last thing that each access did
  latest(p) {
    const o = {};
    for (const e of this.all(p)) o[e.by] = e;
    for (const k of Object.keys(o)) {
      const e = o[k];
      o[k] = this.lines([e])[0];
    }
    return o;
  }

  // Only the newest "take back" can be undone. An older one would bring back what a newer one took away behind its back: the laws and the friends of a
  // stranger. An undo is an entry like the others: after it the undo is the newest, and no older one gets a button because of that. The page shows one button;
  // a "take back" that left nothing to see in the history (a letter was withdrawn) hides the button of nobody. The numbers that may be undone
  newest(p) {
    const top = (l) => l.reduce((n, e) => (e.b && !e.host ? Math.max(n, e.b) : n), 0);
    return new Set([top(this.all(p)), top(this.E.bin.acted(p.id))].filter(Boolean));
  }
  // What a stranger did (acts.js, strange) and the undo of b brings back, line by line; nothing when another "take back" keeps it away, or somebody changed it since. A "take back" of a "take back" of ... : every second one brings it back
  root(p, b) {
    const t = new Map(
      this.E.bin
        .acted(p.id)
        .filter((x) => x.why === 'turned')
        .map((x) => [x.b, x]),
    );
    let r = t.get(b),
      odd = true;
    while (r && r.bu) {
      r = t.get(r.bu);
      odd = !odd;
    }
    return { r, odd };
  }
  foul(p, b, q, a, nick) {
    const { r, odd } = this.root(p, b);
    if (!r || !odd) return undefined;
    const W = this.E.world(),
      bad = this.acts.strange(p),
      away = this.acts.held(p).filter((x) => x.b !== r.b && x.n < r.n),
      ords = new Set([...q.back.map((e) => e.ord), ...q.drop.map((id) => (W.moves.get(id) || {}).ord)]),
      tie = ['friend', 'unfriend', 'shut', 'open'];
    const l = this.lines(
      this.all(p).filter(
        (e) =>
          !e.b &&
          Acts.within(r, e) &&
          bad(e) &&
          !away.some((x) => Acts.within(x, e)) &&
          (thing(e)
            ? ords.has(e.ord)
            : e.why === 'name'
              ? !!nick
              : tie.includes(e.why)
                ? a.ties.has(e.who)
                : e.why === 'hid' || e.why === 'dug'
                  ? !!a.hid
                  : e.why === 'wore' && a.look !== undefined),
      ),
    ).filter((x) => x.what !== 'short' && x.what !== 'tried');
    return l.length ? l.slice(0, 60) : undefined;
  }
  // what an undo of b does not bring back: whoever was thrown out stays out (out), and letters that were withdrawn stay withdrawn (letters)
  still(p, b) {
    const { r, odd } = this.root(p, b);
    if (!r || !odd) return undefined;
    const l = this.E.bin.acted(p.id),
      out = this.E.A.hands(p.id, '').some(
        (h) =>
          h.why === 'out' &&
          (r.only ? r.only.includes(h.id) : this.all(p).some((e) => e.by === h.id && Acts.within(r, e))),
      ),
      letters = l.some((a) => a.why === 'letter' && a.off === r.b);
    return out || letters ? { out: out ? 1 : undefined, letters: letters ? 1 : undefined } : undefined;
  }
  // may this page bring back the thing of the entry n alone? It was built and taken away in one go, so a "take back" leaves it out: whose hand was which nobody knows
  loose(p, me) {
    const { A, bin } = this.E,
      l = new Map(bin.events(p.id).map((e) => [e.n, e])),
      here = new Set(this.E.spaces.notes(p).map((m) => m.ord));
    return (n) => {
      const e = l.get(n);
      return !!e && !!e.size && e.why === 'removed' && !here.has(e.ord) && A.above(p.id, me, e.by);
    };
  }

  // since: from this moment on, all that they did. It is when the first access came in that the person calls "not me": what the same line did before
  // that is the work of the person (entry.js, did). Without it:
  // The last work of somebody who was just disconnected: back to the last silence of half an hour. When that work begins with building or
  // repairing, and the same hand then destroyed that, the beginning was the owner with the same line: it is left out
  stretch(p, ids, since) {
    const D = new Set(ids),
      l = this.all(p).filter((e) => D.has(e.by) && (!since || e.at >= since)),
      end = (g) => ({
        n: g[0].n,
        at: g[0].at,
        since,
        who: [...new Set(l.map((e) => e.by))],
        /* all of them together: what one hand built and another one took away is one line */ lines: this.lines(
          g.flatMap((q) => q.l),
          true,
        ).slice(-LINES),
      });
    if (!l.length) return null;
    if (since) return end(this.groups(l));
    let i = l.length - 1;
    while (i > 0 && l[i].at - (l[i - 1].til || l[i - 1].at) < CHAIN) i--;
    const g = this.groups(l.slice(i)),
      good = (q) => {
        const own = new Set();
        let back = false;
        for (const e of q.l) {
          if (e.why === 'back') back = true;
          if (fresh(e)) own.add(e.ord);
        }
        return (
          back ||
          q.l.every(
            (e) =>
              fresh(e) ||
              own.has(e.ord) ||
              (!thing(e) && e.why !== 'name') ||
              (e.why === 'name' && /^newcomer \d+$/i.test(e.was)),
          )
        );
      };
    let from = 0;
    for (let k = 0; k < g.length - 1 && good(g[k]); k++) {
      const own = new Set(g.slice(0, k + 1).flatMap((q) => q.l.filter(fresh).map((e) => e.ord)));
      if (g.slice(k + 1).some((q) => q.l.some((e) => hurts(e) && own.has(e.ord)))) from = k + 1;
    }
    return end(g.slice(from));
  }

  // ---------- back to a moment ----------
  // o: {n: the first change that is taken back, with all after it, who: only what these accesses did} or {b: the number of a "take back" that is
  // undone}. Answer: what will happen, by names, and "mark": the page sends it back, so that what happens is what it has shown
  plan(p, me, o) {
    const E = this.E,
      { A, bin } = E,
      l = this.all(p),
      can = new Map(),
      /* what a guest built is never the work of an access of this player */ ok = (id) => {
        if (!can.has(id)) can.set(id, !String(id).includes(':') && A.above(p.id, me, id));
        return can.get(id);
      },
      only = Array.isArray(o.who) ? new Set(o.who.slice(0, 200).map(String)) : null,
      b = Number(o.b) || 0,
      n = b ? 0 : Number(o.n) || 0;
    if (b && !this.newest(p).has(b)) return { passed: 1 };
    const first = l.find((e) => (b ? e.b === b : e.n >= n)),
      at = n && first ? first.at : 0,
      hit = b
        ? (e) => e.b === b && ok(e.by)
        : (e) => (e.n ? e.n >= n : e.at >= at) && (!only || only.has(e.by)) && ok(e.by);
    const living = E.living(p),
      W = E.world(),
      name = (id) => (E.spaces.thing(id) || {}).name,
      q = bin.plan(
        p.id,
        hit,
        living.map((m) => ({ id: m.id, ord: m.ord, rev: m.rev || 1, by: Bin.maker(p.id, m), at: m.at, name: m.name })),
        b || only ? 0 : n || 1,
      );
    // a thing of a guest goes only together with the friendship or the law that let them build (acts.js): never because of a moment
    q.drop = q.drop.filter((id) => {
      const m = E.spaces.thing(id);
      if (!m || m.p === p.id) return true;
      q.left.push({ m: id, name: m.name, by: '' });
      return false;
    });
    // a thing that stands there exactly like that needs nothing
    q.back = q.back.filter((e) => {
      const m = e.instead && living.find((x) => x.id === e.instead),
        got = m && bin.get(p.id, e.n),
        key = (r) => JSON.stringify([r.code, r.in || '', r.cut || [], r.tints || []]);
      return !(got && key(got.row) === key(E.row(m)));
    });
    const nick = q.name && q.name !== p.name ? q.name : undefined,
      a = this.acts.plan(
        p,
        hit,
        q,
        living,
        !!b,
        b ? null : { from: n, only: only ? [...only] : undefined, at: Date.now(), bt: at },
      ),
      loose = this.loose(p, me),
      show = {
        back: q.back.filter((e) => !e.instead || name(e.instead) !== e.name).map((e) => e.name),
        same: q.back.filter((e) => e.instead && name(e.instead) === e.name).map((e) => e.name),
        gone: [
          ...q.drop.map(name),
          ...q.back.filter((e) => e.instead && name(e.instead) !== e.name).map((e) => name(e.instead)),
        ],
        name: nick,
        left: q.left.map((e) => ({ name: e.name, by: e.by, lost: e.lost })),
        short: q.brief.length ? q.brief.filter((e) => loose(e.e)) : undefined,
      };
    return {
      q,
      hit,
      nick,
      a,
      show: Object.assign(show, a.show, {
        at: first ? first.at : undefined,
        undo: b || undefined,
        foul: b ? this.foul(p, b, q, a, nick) : undefined,
        still: b ? this.still(p, b) : undefined,
        mark: crypto
          .createHash('sha256')
          .update(JSON.stringify([q.back.map((e) => [e.n, e.instead]), q.drop, nick, a.mark]))
          .digest('hex')
          .slice(0, 16),
      }),
    };
  }
  // the places that this would touch, so that they are awake before it begins (entry.js, awake)
  places(p, me, o) {
    const E = this.E,
      { q, a } = this.plan(p, me, o),
      rows = q
        ? [
            ...q.back.map((e) => [p.id, e.n]),
            ...a.leave.map((x) => [(E.spaces.thing(x.id) || {}).p, x.older]),
            ...a.come.map((x) => [x.who, x.n]),
          ]
        : [];
    return [
      ...(E.spaces.folk.books.get(p.id) || []),
      ...(a ? a.leave.map((x) => E.spaces.folk.stands.get(x.id)) : []),
      ...rows
        .map(([id, n]) => id && n && this.E.bin.get(id, n))
        .filter(Boolean)
        .flatMap((got) => E.spots(got)),
    ];
  }
  // Does it, all in one go. With a mark that does not fit any more nothing happens: {changed: the new plan}
  take(p, me, o) {
    const E = this.E,
      { bin } = E,
      W = E.world(),
      { q, hit, nick, a, show, passed } = this.plan(p, me, o);
    if (passed) return { passed };
    if (o.mark !== undefined && o.mark !== show.mark) return { changed: show };
    const b = ++bin.n,
      u = o.b ? { b, bu: Number(o.b) } : { b, bt: show.at || 0 },
      out = { b, at: show.at, undo: show.undo, back: [], same: [], gone: [], left: show.left, short: show.short },
      ords = new Set(),
      /* the names that everybody may read: only of what stood, or stands again, on the common land. What is in an inner world is nobody's news outside */
      told = { gone: [], came: [], inside: 0 },
      tell = (k, name, at) => (at === W ? told[k].push(name) : told.inside++),
      leave = a.leave.map((x) => [x.name, E.spaces.with(x.id)]),
      come = a.come.map((x) => [x.name, E.spaces.of(((bin.get(x.who, x.n) || {}).row || {}).w)]);
    for (const k of Object.keys(a.show)) out[k] = a.show[k];
    this.acts.before(p, me, a, u);
    for (const id of q.drop) {
      const m = E.spaces.thing(id);
      if (!m) continue;
      E.after(p, me, 'undone', E.row(m), u);
      tell('gone', m.name, E.spaces.with(id));
      E.spaces.with(id).remove(id, true);
      out.gone.push(m.name);
    }
    // first what stands there in another version, then what is not there: in the order in which it was built
    for (const e of q.back.sort((x, y) => !x.instead - !y.instead || x.ord - y.ord)) {
      const old = e.instead && (E.spaces.thing(e.instead) || {}).name,
        from = e.instead && E.spaces.with(e.instead),
        got = bin.get(p.id, e.n),
        r = got ? E.restore(p, got, me, u) : { error: 'gone' };
      if (r.error) {
        out.left.push({ name: e.name, why: r.error });
        continue;
      }
      ords.add(e.ord);
      const to = E.spaces.with(r.move.id);
      tell('came', e.name, to);
      if (old && (old !== e.name || from !== to)) tell('gone', old, from);
      if (old === e.name) out.same.push(e.name);
      else {
        out.back.push(e.name);
        if (old) out.gone.push(old);
      }
    }
    if (nick) {
      if (W.folk.names.taken(nick, p.id)) out.left.push({ name: nick, why: 'taken' });
      else {
        bin.named(p.id, me, p.name, u);
        E.rename(p, nick);
        out.name = nick;
      }
    }
    this.acts.after(p, me, a, u, out);
    bin.act(
      p.id,
      Object.assign(
        {
          by: me,
          why: 'turned',
          from: Number(o.n) || 0,
          only: Array.isArray(o.who) ? o.who.slice(0, 200).map(String) : undefined,
        },
        u,
      ),
    );
    bin.done(p.id, hit, ords);
    const at = (x) => {
      const i = show.back.indexOf(x);
      return i < 0 ? 1e9 : i;
    };
    out.back.sort((x, y) => at(x) - at(y));
    told.came.sort((x, y) => at(x) - at(y));
    const r = W.homeOf(p);
    if (r) W.wake(r);
    W.folk.marked.add(p.id);
    // Everybody who read what happened here reads how it ended: which things are gone, and which stand there again
    const names = (l) => {
        const k = [...new Set(l)];
        return k.length ? k.slice(0, 6).join(', ') + (k.length > 6 ? ', ...' : '') : undefined;
      },
      lost = new Set(out.left.map((x) => x.name));
    for (const [name, w] of leave) if (!lost.has(name)) tell('gone', name, w);
    for (const [name, w] of come) if (!lost.has(name)) tell('came', name, w);
    this.acts.brand(p);
    const { r: first, odd } = u.bu ? this.root(p, u.bu) : { r: { bt: show.at }, odd: false };
    if (!told.inside || told.gone.length || told.came.length)
      W.news('turned', {
        p: p.id,
        who: p.name,
        undo: odd ? 1 : undefined,
        back: odd ? undefined : (first && first.bt) || undefined,
        gone: names(told.gone),
        came: names(told.came),
      });
    this.acts.tidy(p);
    return out;
  }
}
module.exports = { Story, CHAIN };
