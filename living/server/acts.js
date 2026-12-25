// What an access did that is no thing and no nick, so that it stands in the diary (bin.js) beside them and a "take back" (story.js) undoes it too:
//  friend, unfriend   somebody became a friend of the player, or is none any more
//  shut, open         the world was closed to somebody, or opened again
//  letter             words in the name of the player to somebody: a letter, thanks, a sorry, a word to one of their things
//  noted              a note to the keepers of the game (tell.js)
//  paid               coins. They stay where they went: whoever got them has done nothing wrong. The page says so by name
//  hid                the treasure was hidden: where it was before (at home, or its old hiding place), and who found it since, if anybody did
//  dug                the own treasure was dug out for its coins: where it lay, and how many
//  wore               the person looks different: what they wore before
//  grown              coins that became strength. They are gone like the paid ones
//  field              one field more (now: 1), or one given back (now: 0), and the coins of it. A field that a stranger took goes again and the coins come back,
//                     unless something stands on it
//  sent, came         things that others had built here went into THEIR bin together with the friendship (or the law) that let them build,
//                     or came back, because the "take back" was undone
//  problem            something for a problem of somebody (problems.js): brought, looked at, taken, sent, checked, called solved
//  probs              which of those a "take back" has taken away, or an undo has brought back
//  turned             one for every "take back": from which moment on, and whose work, so that the page does not offer the same thing twice
// The rows are notes without code. A server from before them does not know them and leaves them alone; a save from before has none.
//
// THE RULE for friends is the one for things: the last run of changes that is meant goes back to what was before it, and what somebody else changed
// after them stays. What an earlier "take back" sent away (things of others, a friend) returns only when that "take back" itself is undone, never
// because a moment before it is chosen. What a guest had built here BEFORE they were let in by the stranger stays, and so does all they built elsewhere.
'use strict';
const { L } = require('./laws.js'),
  { Bin, GAP } = require('./bin.js'),
  LOOKS = 20,
  FACES = ['f', 'c'],
  uniq = (l) => [...new Set(l)];

class Acts {
  // E: the entry (entry.js) with bin, world(), row, restore, living, withdraw(p, act)
  constructor(E) {
    this.E = E;
  }
  // f: is a friend, c: the world is closed to them
  tie(p, id) {
    return { f: p.friends.includes(id) ? 1 : 0, c: (p.closed || []).includes(id) ? 1 : 0 };
  }
  // somebody becomes a friend or none, the world is closed to them or open: to is {f, c}, what is left out stays. false: it was so already
  set(p, by, id, to, u) {
    const W = this.E.world(),
      e = W.players.get(id),
      was = this.tie(p, id),
      now = Object.assign({}, was, to);
    if (was.f === now.f && was.c === now.c) return false;
    p.friends = p.friends.filter((x) => x !== id);
    if (now.f) p.friends.push(id);
    if (now.c || p.closed)
      p.closed = (p.closed || [])
        .filter((x) => x !== id)
        .concat(now.c ? [id] : [])
        .slice(-100);
    this.E.bin.act(
      p.id,
      Object.assign(
        {
          by,
          why: was.c !== now.c ? (now.c ? 'shut' : 'open') : now.f ? 'friend' : 'unfriend',
          who: id,
          name: e ? e.name : '',
          was,
          now,
        },
        u,
      ),
    );
    W.folk.marked.add(p.id);
    const r = W.homeOf(p);
    if (r) W.stir(r);
    return true;
  }
  // f sends words to somebody: what lands in a box (world.js, inbox) carries the number of this act, so it can be found again
  mail(p, by, words, f) {
    const { bin } = this.E,
      W = this.E.world(),
      slip = (W.folk.slip = { n: ++bin.n, to: '', type: '' });
    let r;
    try {
      r = f();
    } finally {
      W.folk.slip = null;
    }
    if (slip.to)
      bin.act(p.id, {
        n: slip.n,
        by,
        why: 'letter',
        who: slip.to,
        name: (W.players.get(slip.to) || {}).name,
        text: String(words || '').slice(0, 160),
        type: slip.type,
      });
    return r;
  }
  // Two such acts are one: one hand in one go. Not when somebody new came in between, because then the same line may be in the hands of somebody else
  same(p, z, by, why) {
    return !!z && z.why === why && z.by === by && !z.b && Date.now() - z.at < GAP && !(this.E.bin.came(p.id) > z.at);
  }
  // THE ONE QUESTION behind every sentence about "somebody else": was this deed (an entry of the diary: by, at, n) done by a stranger? It is not enough that
  // its line was thrown out: the own chat of the player goes too when it was the way in, and what it did before was the player. A deed is the stranger's when
  // its line was thrown out AND the first "take back" after that reaches back to it: that is the moment from which on the player says "that was not me".
  // Later ones, and an undo, change what stands there and not who did it. now: the "take back" that is just being planned {from, only, at, bt}
  strange(p, now) {
    const h = new Map(this.E.A.hands(p.id, '').map((a) => [a.id, a])),
      l = this.E.bin
        .acted(p.id)
        .filter((a) => a.why === 'turned' && !a.bu)
        .concat(now || []),
      memo = new Map();
    // A moment chosen in "What changed" may lie long before the stranger. Then their work begins when they came in: with this line, or with what came in through it when it is a chat
    const came = (a) => {
      const same = [...h.values()].filter((x) => x.why === 'out' && x.by === a.by && Math.abs(x.out - a.out) < 1000),
        kids =
          a.kind === 'chat' || a.kind === 'old' ? same.filter((x) => x.from === a.id && x.came).map((x) => x.came) : [];
      return kids.length ? Math.min(...kids) : a.came || 0;
    };
    const since = (by) => {
      if (!memo.has(by)) {
        const a = h.get(by),
          t = a && a.why === 'out' ? l.find((x) => x.at >= a.out && (!x.only || x.only.includes(by))) : null;
        memo.set(by, t ? { n: t.from, at: Math.max(t.bt || 0, t.only ? 0 : came(a)) } : null);
      }
      return memo.get(by);
    };
    return (e) => {
      const s = since(e.by);
      return !!s && (e.n ? e.n >= s.n : true) && e.at >= s.at;
    };
  }
  // Which things carry the name of the player and are the work of the stranger: stands(m) for a move, lies(e) for an entry of the bin. Nothing of that is offered
  // as the own work. What the player brought back by hand is the player's from then on (entry.js, restore)
  theirs(p) {
    const { bin } = this.E,
      bad = this.strange(p),
      out = new Set(
        this.E.A.hands(p.id, '')
          .filter((a) => a.why === 'out')
          .map((a) => a.id),
      );
    // A thing is there a few milliseconds before the diary writes it down, and the stranger's work begins with a line of the diary: so the time of that line counts. Without
    // it (older than 30 days) the first thing of all would be the player's by these milliseconds
    let made = null;
    const when = (ord, by, at) => {
      if (!made) {
        made = new Map();
        for (const x of bin.events(p.id))
          if ((x.why === 'made' || x.why === 'replaced') && !x.b) made.set(x.ord, (made.get(x.ord) || []).concat(x));
      }
      const x = (made.get(ord) || []).find((y) => y.by === by && y.at >= at && y.at - at < 1e4);
      return x ? x.at : at + 2e3;
    };
    return {
      stands: (m) => m.p === p.id && out.has(m.by) && bad({ by: m.by, at: when(m.ord, m.by, m.at) }),
      lies: (e) => {
        if (!out.has(e.maker)) return false;
        const g = bin.get(p.id, e.n);
        return !!g && bad({ by: e.maker, at: when(e.ord, e.maker, g.row.at) });
      },
    };
  }
  // In the news of the others only the last state of a world that was put back and forth stands: the last line about the newest "take back" that still holds, or the
  // last line of all when none does. The older ones stay written down (old: 1), the owner reads all of them in "What changed"
  tidy(p) {
    const W = this.E.world(),
      l = W.folk.log.filter((e) => e.type === 'turned' && e.p === p.id);
    if (l.length < 2) return;
    const t = this.E.bin.acted(p.id).filter((a) => a.why === 'turned'),
      root = (a) => {
        while (a && a.bu) {
          const u = a.bu;
          a = t.find((x) => x.b === u);
        }
        return a;
      };
    const holds = this.held(p).pop(),
      of = (e) => root(t.filter((a) => Math.abs(a.at - e.at) < 3000).pop()),
      last = (holds && l.filter((e) => of(e) === holds).pop()) || l[l.length - 1];
    for (const e of l)
      if (!!e.old !== (e !== last)) {
        if (e === last) delete e.old;
        else e.old = 1;
        if (this.E.relined) this.E.relined(e);
      }
  }
  // The news that everybody reads, and the boxes of the others, say it too: which line there was a deed of the stranger is found in the diary, and written down for good (not: 1)
  brand(p) {
    const W = this.E.world(),
      { bin } = this.E,
      bad = this.strange(p),
      acts = bin.acted(p.id),
      things = bin.events(p.id),
      near = (l, at) =>
        l
          .filter((x) => Math.abs((x.til || x.at) - at) < 3000 || Math.abs(x.at - at) < 3000)
          .sort((x, y) => Math.abs(x.at - at) - Math.abs(y.at - at))[0],
      before = (l, at) => l.filter((x) => x.at <= at + 1500).pop(),
      of = (why) => acts.filter((x) => x.why === why && !x.b);
    const deed = {
      make: (e) => things.find((x) => x.why === 'made' && x.m === e.m),
      change: (e) =>
        near(
          things.filter((x) => !x.b && x.why === 'replaced' && x.to === e.what),
          e.at,
        ),
      remove: (e) =>
        near(
          things.filter((x) => !x.b && x.why === 'removed' && x.name === e.what),
          e.at,
        ),
      hide: (e) => before(of('hid'), e.at),
      cash: (e) => before(of('dug'), e.at),
      pay: (e) =>
        e.by
          ? null
          : before(
              of('paid').filter((x) => (W.players.get(x.who) || { name: e.to }).name === e.to),
              e.at,
            ),
    };
    for (const e of W.folk.lines())
      if (e.p === p.id && !e.not && deed[e.type]) {
        const d = deed[e.type](e);
        if (d && bad(d)) {
          e.not = 1;
          if (this.E.relined) this.E.relined(e);
        }
      }
    const box = { sent_away: 'removed', trimmed: 'trimmed', painted: 'painted' },
      guests = uniq(
        things
          .map((x) => String(x.maker))
          .filter((s) => s.includes(':'))
          .map((s) => s.slice(0, s.indexOf(':'))),
      )
        .map((id) => W.players.get(id))
        .filter(Boolean);
    for (const g of guests)
      for (const y of g.inbox)
        if (box[y.type] && !y.not && y.who === p.name) {
          const d = near(
            things.filter(
              (x) =>
                !x.b &&
                x.why === box[y.type] &&
                String(x.maker).startsWith(g.id + ':') &&
                (y.what === undefined || x.name === y.what),
            ),
            y.at,
          );
          if (d && bad(d)) {
            y.not = 1;
            W.folk.marked.add(g.id);
          }
        }
  }
  // the "take backs" that still hold: nobody has undone them
  held(p) {
    const l = this.E.bin.acted(p.id).filter((a) => a.why === 'turned'),
      holds = (t) => !l.some((x) => x.bu === t.b && holds(x));
    return l.filter((t) => !t.bu && holds(t));
  }
  static within(t, e) {
    return e.n >= t.from && e.n < t.n && (!t.only || t.only.includes(e.by));
  }
  // takes lines out of the box of e again
  unsay(e, hit) {
    let n = 0;
    for (let i = e.inbox.length - 1; i >= 0; i--)
      if (hit(e.inbox[i])) {
        if ((e.read || 0) > i) e.read--;
        e.inbox.splice(i, 1);
        n++;
      }
    if (n) this.E.world().folk.marked.add(e.id);
    return n;
  }
  // the lines about coins in the box of whoever got them
  coins(p, a) {
    const e = this.E.world().players.get(a.who);
    return e
      ? e.inbox.filter(
          (y) =>
            y.type === 'coins' &&
            (y.act === a.n || (y.act === undefined && y.who === p.name && Math.abs(y.at - a.at) < 2000)),
        )
      : [];
  }
  last(p, why, or) {
    return this.E.bin
      .acted(p.id)
      .filter((a) => a.why === why || a.why === or)
      .pop();
  }
  paid(p, by, to, coins) {
    const { bin } = this.E,
      l = bin.acted(p.id),
      z = l[l.length - 1];
    if (this.same(p, z, by, 'paid') && z.who === to.id) {
      z.coins += coins;
      bin.keepAct(p.id, z);
    } else bin.act(p.id, { by, why: 'paid', who: to.id, name: to.name, coins });
    const y = to.inbox[to.inbox.length - 1],
      a = this.last(p, 'paid');
    if (y && y.type === 'coins' && a) y.act = a.n;
  }
  grown(p, by, coins) {
    const { bin } = this.E,
      z = this.last(p, 'grown');
    if (this.same(p, z, by, 'grown')) {
      z.coins += coins;
      bin.keepAct(p.id, z);
    } else bin.act(p.id, { by, why: 'grown', name: '', coins });
  }
  // where the treasure is, with all that it needs to be there again. A thing that keeps it is known by its place in the order, not by the number of its version
  place(p) {
    const W = this.E.world(),
      T = p.treasure,
      u = T.state === 'hidden' && T.in ? W.units.get(T.in) : null,
      m = u && W.moves.get(u.m);
    return {
      s: T.state,
      x: T.x,
      z: T.z,
      lv: T.lv || 0,
      value: T.value,
      worth: W.worth(T),
      since: T.since,
      nu: T.nu,
      off: T.off,
      in: m ? { p: m.p, ord: m.ord, kind: u.T.kind } : undefined,
      name: T.name,
    };
  }
  // f hides the treasure
  hid(p, by, f) {
    if (!p.treasure) return f();
    const { bin } = this.E,
      was = this.place(p),
      look = JSON.stringify(p.treasure.look || null),
      r = f();
    if (r.error) return r;
    if (JSON.stringify(p.treasure.look || null) !== look) was.look = JSON.parse(look);
    const z = this.last(p, 'hid', 'dug');
    if (this.same(p, z, by, 'hid') && !z.found) {
      if (was.look !== undefined && z.was.look === undefined) z.was.look = was.look;
      z.name = p.treasure.name;
      bin.keepAct(p.id, z);
    } else bin.act(p.id, { by, why: 'hid', name: p.treasure.name, was });
    return r;
  }
  // f digs it out
  dug(p, by, f) {
    if (!p.treasure) return f();
    const was = this.place(p),
      r = f();
    if (!r.error) this.E.bin.act(p.id, { by, why: 'dug', name: p.treasure.name, coins: r.got, was });
    return r;
  }
  land(p, by, f, now, coins, u) {
    this.E.bin.act(
      p.id,
      Object.assign(
        {
          by,
          why: 'field',
          name: String(f.no),
          f: { id: f.id, no: f.no, plot: f.plot, paid: f.paid, gift: f.gift, work: f.work, at: f.at },
          now,
          coins,
        },
        u,
      ),
    );
  }
  // somebody has the treasure of p in the hands, or brought it home (home: the coins are theirs); nobody: it is home again
  luck(p, who, coins, home) {
    const a = this.last(p, 'hid');
    if (!a) return;
    if (who && who.id !== p.id) a.found = { who: who.id, name: who.name, coins, home: home ? 1 : undefined };
    else if (a.found && !a.found.home) delete a.found;
    else return;
    this.E.bin.keepAct(p.id, a);
  }
  // f gives the person another look. Only the last looks are kept: a hand that changes it again and again loses its own middle ones first
  wore(p, by, f, u) {
    const { bin } = this.E,
      was = p.look || null,
      r = f();
    if ((r && r.error) || JSON.stringify(was) === JSON.stringify(p.look || null)) return r;
    if (!u && this.same(p, this.last(p, 'wore'), by, 'wore')) return r;
    bin.act(p.id, Object.assign({ by, why: 'wore', name: '', was }, u));
    const k = bin.acted(p.id).filter((a) => a.why === 'wore' && a.was !== undefined),
      x = k.length > LOOKS ? k.find((a, i) => i && i < k.length - 1 && k[i - 1].by === a.by && !a.b) || k[0] : null;
    if (x) {
      delete x.was;
      bin.keepAct(p.id, x);
    }
    return r;
  }
  // f writes a note to the keepers, or changes one: whichever note is new or different afterwards was it
  noted(p, by, f) {
    const was = new Map((p.ideas || []).map((i) => [i.n, JSON.stringify(i)])),
      key = (s) => {
        const i = s ? JSON.parse(s) : {};
        return JSON.stringify([i.at, i.title, i.text]);
      },
      r = f();
    for (const i of p.ideas || []) {
      const old = was.get(i.n);
      if (key(old) !== JSON.stringify([i.at, i.title, i.text]))
        this.E.bin.act(p.id, {
          by,
          why: 'noted',
          no: i.n,
          /* in the words of the person, if the AI sent them along */ name: i.said || i.title,
          kind: i.kind,
          text: String(i.text || '').slice(0, 300),
          old: old ? JSON.parse(old) : undefined,
        });
    }
    return r;
  }

  // ---------- back to a moment ----------
  // the last run of the changes that are meant; null when somebody else came after them, or there is none
  // undo: true, a "take back" itself is undone. Else what an earlier one did is no reason to bring anything back, and neither is one that was undone and
  // then done again: undo is the test for that (redo)
  static run(l, hit, undo) {
    const k = Bin.fold(l, hit);
    let i = k.length - 1;
    if (i < 0 || !hit(k[i])) return null;
    while (i > 0 && hit(k[i - 1])) i--;
    const r = k.slice(i);
    if (undo !== true) while (r.length && r[0].b && (!r[0].bu || undo(r[0].b))) r.shift();
    return r.length ? r : null;
  }
  redo(p) {
    const t = new Map(
      this.E.bin
        .acted(p.id)
        .filter((a) => a.why === 'turned')
        .map((a) => [a.b, a]),
    );
    return (b) => {
      let a = t.get(b),
        n = 0;
      for (; a && a.bu; a = t.get(a.bu)) n++;
      return n % 2 === 0;
    };
  }
  // who may build here after the "take back" q of the things: a rule like in lands.js, or undefined when the diary does not know (an entry from before)
  law(p, hit, q, living) {
    const { off, now, all, back, then } = this.laws(p, q, living);
    if (!then) return null;
    const to = then.build,
      from = now ? now.rules.let.build : 'friends';
    if (JSON.stringify(to) === JSON.stringify(from)) return null;
    const ords = new Set(back.filter((e) => e[1] !== null).map((e) => e[0]));
    if (now && off.has(now.id)) ords.add(now.ord);
    const at = [...all.values()]
      .filter((e) => ords.has(e.ord) && hit(e))
      .map((e) => ({
        at: e.at,
        by: e.by,
        /* an undo brought the law back: it is still the deed of whoever made it */ deed:
          e.b && now && e.ord === now.ord ? { at: now.at, by: Bin.maker(p.id, now) } : undefined,
      }));
    if (now && ords.has(now.ord) && hit({ n: 0, why: 'made', at: now.at, by: Bin.maker(p.id, now) }))
      at.push({ at: now.at, by: Bin.maker(p.id, now) });
    return at.length ? Object.assign({ to }, at.sort((x, y) => x.at - y.at)[0]) : null;
  }
  // the rules after q: {build, hit, take}, and what they are made of. An entry from before knows only who might build
  laws(p, q, living) {
    const W = this.E.world(),
      off = new Set([...q.drop, ...q.back.map((e) => e.instead)]),
      all = new Map(this.E.bin.events(p.id).map((e) => [e.n, e])),
      l = living
        .filter((m) => m.p === p.id && !m.w && !m.in && !off.has(m.id))
        .map((m) => [m.ord, m.rules ? m.rules.let : null]);
    const back = q.back
        .map((e) => [e.ord, all.get(e.n) || {}])
        .filter(([, e]) => !String(e.maker).includes(':'))
        .map(([ord, e]) => [ord, e.law ? Object.assign({ build: e.law }, e.may) : e.law]),
      x = l
        .concat(back)
        .filter((e) => e[1])
        .sort((a, b) => a[0] - b[0])
        .pop();
    return {
      off,
      now: W.laws.get(p.id),
      all,
      back,
      then: back.some((e) => e[1] === undefined) ? null : x ? x[1] : { build: 'friends', hit: 'all', take: 'all' },
    };
  }
  // Who may do more here afterwards than now: said in plain words before the button, because an undo may let a stranger in again
  rights(p, q, living, ties) {
    const W = this.E.world(),
      { now, then } = this.laws(p, q, living),
      had = now ? now.rules.let : { build: 'friends', hit: 'all', take: 'all' },
      out = [];
    if (!then) return out;
    const f = new Set(p.friends),
      c = new Set(p.closed || []);
    for (const [id, t] of ties)
      for (const [s, v] of [
        [f, t.f],
        [c, t.c],
      ])
        if (v === 1) s.add(id);
        else if (v === 0) s.delete(id);
    for (const act of ['build', 'hit', 'take']) {
      const v = then[act];
      if (v === undefined) continue;
      if (v === 'all' && had[act] !== 'all') {
        out.push({ act, all: 1 });
        continue;
      }
      const l = Array.isArray(v) ? v.map((s) => W.folk.names.get(s)).filter(Boolean) : [],
        who = [...new Set([...f, ...l, ...ties.keys()])]
          .filter(
            (id) =>
              W.players.has(id) &&
              !c.has(id) &&
              (v === 'all' || (v === 'friends' ? f.has(id) : l.includes(id))) &&
              !W.may(id, act, p.id),
          )
          .map((id) => W.players.get(id).name);
      if (who.length) out.push({ act, names: who });
    }
    return out;
  }
  // hit: which changes are meant; q: the plan of the things; living: what stands here now; undo: it is a "take back" that is taken back
  plan(p, hit, q, living, undo, now) {
    const E = this.E,
      W = E.world(),
      { bin } = E,
      l = bin.acted(p.id),
      by = new Map(),
      ties = new Map(),
      since = new Map(),
      leave = new Map(),
      own = new Set(),
      strange = this.strange(p, now),
      again = undo ? true : this.redo(p),
      come = [],
      stays = new Set(q.drop);
    const nick = (a) => (W.players.get(a.who) || {}).name || a.name || '?';
    for (const a of l)
      if (a.who) {
        if (!by.has(a.who)) by.set(a.who, []);
        by.get(a.who).push(a);
      }
    const go = (m) => {
        if (!stays.has(m.id)) leave.set(m.id, m);
      },
      /* an undo that let somebody in again only repeats what was done before: the question who did it goes to that deed */ first =
        (k, f, a) =>
          (a.b &&
            k.filter((x) => !x.b && x.n < a.n && x.was && x.was[f] !== x.now[f] && x.now[f] === a.now[f]).pop()) ||
          a;
    for (const [id, k] of by) {
      for (const f of FACES) {
        const all = Bin.fold(
            k.filter((a) => a.was && a.was[f] !== a.now[f]),
            hit,
          ),
          r = Acts.run(all, hit, again),
          now = this.tie(p, id)[f],
          to = r ? r[0].was[f] : now;
        if (to !== now && W.players.has(id)) ties.set(id, Object.assign(ties.get(id) || {}, { [f]: to }));
        // let in by a change that is meant, and out again now, by this "take back" or by the owner before it: from that moment on nothing of theirs stays
        const out = f === 'f' ? 0 : 1;
        if (to !== out) continue;
        let i = all.length - 1;
        while (i >= 0 && all[i].was[f] !== out) i--;
        if (i < 0 || !hit(all[i])) continue;
        while (i > 0 && hit(all[i - 1])) i--;
        since.set(id, Math.min(all[i].at, since.has(id) ? since.get(id) : Infinity));
        if (!strange(first(k, f, all[i]))) own.add(id);
      }
      // things that went away with an earlier "take back", or came back when it was undone
      const r = Acts.run(
        k.filter((a) => a.why === 'sent' || a.why === 'came'),
        hit,
        again,
      );
      if (r) {
        if (r[0].why === 'sent') {
          for (const x of r[0].things)
            if (bin.get(id, x.n)) come.push({ who: id, n: x.n, name: x.name, own: r[0].own });
        } else
          for (const x of r[0].things) {
            const m = living.find((y) => y.p === id && y.ord === x.ord);
            if (m) {
              go(m);
              if (r[0].own) own.add(id);
            }
          }
      }
    }
    const law = this.law(p, hit, q, living),
      may = (id) => {
        const t = Object.assign(this.tie(p, id), ties.get(id));
        if (t.c) return false;
        return law.to === 'all'
          ? true
          : law.to === 'friends'
            ? !!t.f
            : Array.isArray(law.to) && law.to.includes(String((W.players.get(id) || {}).name).toLowerCase());
      };
    for (const m of living)
      if (m.p !== p.id && !(W.players.get(m.p) || { npc: 1 }).npc) {
        let t = since.has(m.p) ? since.get(m.p) : Infinity;
        if (law && !m.w && !may(m.p)) {
          t = Math.min(t, law.at);
          if (!since.has(m.p) && !strange(law.deed || law)) own.add(m.p);
        }
        if ((m.at || 0) >= t && !leave.has(m.id)) {
          const first = bin.events(m.p).find((e) => e.ord === m.ord && e.at >= t);
          if (first && first.size && first.why === 'replaced')
            leave.set(m.id, { id: m.id, p: m.p, name: m.name, older: first.n });
          else go(m);
        }
      }
    const letters = l.filter(
        (a) =>
          a.why === 'letter' &&
          !a.off &&
          hit(a) &&
          ((W.players.get(a.who) || {}).inbox || []).some((e) => e.act === a.n),
      ),
      notes = l.filter((a) => a.why === 'noted' && !a.off && hit(a)).reverse(),
      paid = new Map();
    for (const a of l)
      if (a.why === 'paid' && hit(a))
        paid.set(a.who, { name: nick(a), coins: ((paid.get(a.who) || {}).coins || 0) + a.coins });
    // the treasure goes back to where it was before the first of these changes, unless somebody has it; then the page says who
    // It may be at home too: because it was dug out, or because an earlier "take back" brought it there. The coins of the digging go off again, as far as they are there; an undo gives them back
    const T = p.treasure,
      hids = l.filter((a) => a.why === 'hid' || a.why === 'dug'),
      held = hids.length ? hids[hids.length - 1] : null,
      home = T && T.state === 'safe' && held && !(held.found && held.found.home) && (held.why === 'dug' || held.b),
      h = T && (T.state === 'hidden' || T.state === 'ground' || home) ? Acts.run(hids, hit, again) : null,
      due = h ? h.reduce((n, a) => n + (a.coins || 0), 0) : 0,
      coins = Math.min(due, p.coins),
      was = h
        ? Object.assign({}, h[0].was, { look: (h.find((a) => a.was.look !== undefined) || h[0]).was.look })
        : null,
      hid = was && home && !due && was.s !== 'hidden' && was.name === T.name && was.look === undefined ? null : was,
      found = hids
        .filter((a) => hit(a) && a.found && (a.found.home || (a === held && T && T.state === 'hand')))
        .map((a) => ({ name: nick(a.found), coins: a.found.coins }));
    // the look, when the diary knows it
    const w = Acts.run(
        l.filter((a) => a.why === 'wore'),
        hit,
        again,
      ),
      look =
        w && w[0].was !== undefined && JSON.stringify(w[0].was) !== JSON.stringify(p.look || null)
          ? w[0].was
          : undefined,
      grown = l.filter((a) => a.why === 'grown' && hit(a)).reduce((n, a) => n + a.coins, 0);
    // fields: what was there before the changes that are meant, and the coins of them
    const plots = [],
      land = new Map();
    for (const a of l)
      if (a.why === 'field') {
        if (!land.has(a.f.id)) land.set(a.f.id, []);
        land.get(a.f.id).push(a);
      }
    for (const [id, k] of land) {
      const r = Acts.run(k, hit, again);
      if (!r) continue;
      const had = W.acres.has(id) ? 1 : 0,
        to = r[0].now ? 0 : 1,
        coins = -r.reduce((n, a) => n + (a.coins || 0), 0);
      if (to !== had || coins) plots.push({ f: r[r.length - 1].f, to, had, coins });
    }
    // a field comes back only for the coins that it brought. Are they spent, it stays away (poor), and the page says so before and after
    {
      let purse = p.coins - coins;
      for (const x of plots)
        if (x.to && !x.had && x.coins < 0 && purse + x.coins < 0) x.poor = 1;
        else if (x.to || !x.had) purse = Math.max(0, purse + x.coins);
    }
    // what was done for problems of people: a "take back" takes it away with everything that rests on it, the undo of that brings exactly this back
    const P = E.problems,
      probs = !P
        ? []
        : undo
          ? l
              .filter((a) => a.why === 'probs' && hit(a))
              .flatMap((a) => a.list.map(([r, e]) => ({ r, e, on: !a.on, b: a.b })))
          : l.filter((a) => a.why === 'problem' && hit(a) && P.stands(p.id, a.r, a.e)).map((a) => ({ r: a.r, e: a.e })),
      which = (on) => uniq(probs.filter((x) => !!x.on === on).map((x) => P.title(P.get(x.r))));
    const pick = (f, v) => [...ties].filter(([, t]) => t[f] === v).map(([id]) => (W.players.get(id) || {}).name),
      many = new Map();
    for (const a of letters) many.set(nick(a), (many.get(nick(a)) || 0) + 1);
    const show = {
      unfriend: pick('f', 0),
      friend: pick('f', 1),
      shut: pick('c', 1),
      open: pick('c', 0),
      leave: [...leave.values()].map((m) => ({ name: m.name, who: (W.players.get(m.p) || {}).name })),
      come: come.map((x) => ({ name: x.name, who: (W.players.get(x.who) || {}).name })),
      letters: [...many].map(([name, n]) => ({ name, n })),
      notes: uniq(notes.map((a) => a.no)).map((n) => notes.find((a) => a.no === n).name),
      probs: which(false),
      probsback: which(true),
      paid: [...paid.values()],
      home: hid && hid.s !== 'hidden' && T.state !== 'safe' ? [hid.name] : [],
      dug: due ? [{ coins, of: due }] : [],
      hide: hid && hid.s === 'hidden' ? [hid.name] : [],
      found,
      wore: look !== undefined ? [''] : [],
      grown: grown ? [{ coins: grown }] : [],
      land: plots.filter((x) => x.to && !x.had && !x.poor).map((x) => ({ name: String(x.f.no) })),
      poor: plots.filter((x) => x.poor).map((x) => ({ name: String(x.f.no), coins: -x.coins })),
      unland: plots.filter((x) => !x.to && x.had).map((x) => ({ name: String(x.f.no) })),
      rights: this.rights(p, q, living, ties),
    };
    for (const k of Object.keys(show)) if (!show[k].length) delete show[k];
    return {
      ties,
      own,
      strange,
      pays: l.filter((a) => a.why === 'paid' && hit(a) && strange(a)),
      leave: [...leave.values()],
      come,
      letters,
      notes,
      probs,
      hid,
      due,
      look,
      plots,
      show,
      mark: [
        [...ties].map(([id, t]) => [id, t.f, t.c]),
        [...leave.keys()],
        come.map((x) => x.n),
        letters.map((a) => a.n),
        notes.map((a) => a.n),
        probs.map((x) => x.r + x.e),
        hid ? [hid.s, hid.x, hid.z, T.x, T.z].concat(due ? coins : []) : 0,
        found,
        look === undefined ? 0 : look,
        grown,
        plots,
      ],
    };
  }
  // the first half goes before the things of the world are built again, the second after them
  before(p, me, a, u) {
    const W = this.E.world(),
      { bin } = this.E;
    for (const [id, to] of a.ties) this.set(p, me, id, to, u);
    // the treasure is home first: the thing that hides it now may go away in a moment
    if (a.hid) {
      const T = p.treasure,
        was = this.place(p),
        o = a.hid;
      if (o.look !== undefined) {
        was.look = T.look || null;
        if (o.look) T.look = o.look;
        else delete T.look;
      }
      const had = p.coins;
      p.coins = Math.max(0, had - a.due);
      bin.act(
        p.id,
        Object.assign(
          {
            by: me,
            why: 'hid',
            name: o.name,
            was,
            coins: p.coins - had || undefined,
            home: o.s === 'hidden' ? undefined : 1,
          },
          u,
        ),
      );
      W.safe(p);
      T.name = o.name;
      T.value = o.s === 'hidden' ? Math.max(0, o.worth - (o.nu ? L.VALUE.start : 0)) : o.value;
      W.folk.marked.add(p.id);
    }
    if (a.look !== undefined) this.wore(p, me, () => this.E.spaces.at(p).dress(p, a.look), u);
    // a field that comes back is there before the things are built on it again; one that goes, goes after them
    for (const x of a.plots)
      if (!x.poor && (x.to || !x.had)) {
        const was = p.coins,
          f = x.to && !x.had ? W.regrow(p, x.f, x.coins) : null;
        if (x.to && !x.had && !f) continue;
        if (!f) p.coins = Math.max(0, was + x.coins);
        this.land(p, me, f || x.f, x.to, p.coins - was, u);
        W.folk.marked.add(p.id);
      }
    for (const x of a.letters) {
      const e = W.players.get(x.who),
        i = e.inbox.findIndex((y) => y.act === x.n);
      if (i < 0) continue;
      if ((e.read || 0) > i) e.read--;
      e.inbox.splice(i, 1);
      W.folk.marked.add(e.id);
      if (x.type === 'sorry' && p.sorry) delete p.sorry[e.id];
      x.off = u.b;
      bin.keepAct(p.id, x);
    }
    for (const x of a.notes) {
      this.E.withdraw(p, x);
      x.off = u.b;
      bin.keepAct(p.id, x);
    }
    for (const on of [false, true]) {
      const l = a.probs.filter((x) => !!x.on === on),
        P = this.E.problems;
      if (!l.length) continue;
      for (const x of l) {
        if (on) P.on(p.id, x.r, x.e, x.b);
        else P.off(p.id, x.r, x.e, u.b);
        const d = bin.acted(p.id).find((y) => y.why === 'problem' && y.r === x.r && y.e === x.e);
        if (d) {
          if (on) delete d.off;
          else d.off = u.b;
          bin.keepAct(p.id, d);
        }
        if (!on)
          for (const id of P.heard(x.r)) {
            const e = W.players.get(id);
            if (e) this.unsay(e, (y) => y.type === 'problem' && y.id === x.r && y.e === x.e);
          }
      }
      bin.act(
        p.id,
        Object.assign({ by: me, why: 'probs', name: '', on: on ? 1 : undefined, list: l.map((x) => [x.r, x.e]) }, u),
      );
    }
  }
  // out: what the page hears; out.left: what could not be done. The nick is the right one again by now, so that is how the others read it
  after(p, me, a, u, out) {
    const { left } = out,
      E = this.E,
      W = E.world(),
      { bin } = E,
      sent = new Map(),
      came = new Map(),
      add = (m, id, x) => {
        if (!m.has(id)) m.set(id, []);
        m.get(id).push(x);
      };
    for (const x of a.plots)
      if (!x.to && x.had) {
        const f = W.acres.get(x.f.id),
          no = String(x.f.no);
        if (!f) continue;
        if (!W.empty(f)) {
          /* something stands there: nobody loses land under a thing */ out.unland = (out.unland || []).filter(
            (e) => e.name !== no,
          );
          if (!out.unland.length) delete out.unland;
          (out.acre = out.acre || []).push({ name: no });
          continue;
        }
        W.shed(p, f);
        p.coins += x.coins;
        this.land(p, me, f, 0, x.coins, u);
        W.folk.marked.add(p.id);
      }
    if (a.hid && a.hid.s === 'hidden') {
      const o = a.hid.in,
        m = o && [...W.book(o.p).moves].find((x) => x.ord === o.ord),
        k = m && [...m.us].find((x) => x.T.kind === o.kind);
      if ((o && !k) || !W.rehide(p, a.hid, k)) {
        /* that place is no more: it stays at home */ delete out.hide;
        out.home = [a.hid.name];
        const z = this.last(p, 'hid');
        z.home = 1;
        bin.keepAct(p.id, z);
      }
    }
    // coins that somebody else paid in the name of the player: no reason for thanks, and an undo changes nothing about that. Who has heard already that it was the player hears it again, right (fix)
    for (const x of a.pays)
      for (const y of this.coins(p, x))
        if (!y.not) {
          y.not = u.b;
          const e = W.players.get(x.who);
          if (e.inbox.indexOf(y) < (e.read || 0) || y.at <= (e.left || 0)) y.fix = 1;
          W.folk.marked.add(e.id);
          if (W.folk.kind) W.folk.kind.unpaid(e, p.id, y.coins);
        }
    // what the "take back" that is undone now had told the others is not true any more
    if (u.bu)
      for (const x of bin.acted(p.id))
        if (x.b === u.bu && (x.why === 'sent' || x.why === 'came')) {
          const g = W.players.get(x.who),
            type = x.why === 'sent' ? 'left' : 'came',
            what = x.things
              .slice(0, 5)
              .map((t) => t.name)
              .join(', ');
          if (g)
            this.unsay(
              g,
              (y) => y.type === type && (y.b === u.bu || (y.b === undefined && y.who === p.name && y.what === what)),
            );
        }
    for (const id of uniq(a.letters.map((x) => x.who)))
      W.folk.inbox(W.players.get(id), 'withdrawn', {
        who: p.name,
        n: a.letters.filter((x) => x.who === id).length,
        own: a.letters.some((x) => x.who === id && a.strange(x)) ? undefined : 1,
      });
    for (const x of a.leave) {
      const m = E.spaces.thing(x.id),
        g = m && W.players.get(m.p);
      if (!g) continue;
      const what = { ord: m.ord, name: m.name };
      if (x.older) {
        const got = bin.get(g.id, x.older),
          r = got ? E.restore(g, got, '', { host: p.name }) : { error: 1 };
        if (r.error) {
          left.push({ name: m.name, why: 'gone' });
          continue;
        }
        what.n = bin.last(g.id, m.ord).n;
      } else {
        const row = E.row(m);
        E.spaces.with(m.id).remove(m.id, true);
        const e = bin.put(g.id, { why: 'left', by: '', row, host: p.name });
        what.n = e ? e.n : 0;
      }
      W.folk.marked.add(g.id);
      add(sent, g.id, what);
    }
    for (const x of a.come) {
      const g = W.players.get(x.who),
        got = g && bin.get(g.id, x.n),
        r = got ? E.restore(g, got, '', { host: p.name }) : { error: 1 };
      if (r.error) {
        left.push({ name: x.name, why: 'gone' });
        continue;
      }
      add(came, g.id, { ord: r.move.ord, name: r.move.name });
      if (x.own) a.own.add(g.id);
      /* it stands again: it is not in the bin as well */ const e = bin.events(g.id).find((y) => y.n === x.n);
      if (e && e.why === 'left') bin.thin(g.id, e);
    }
    for (const [m, why, type] of [
      [sent, 'sent', 'left'],
      [came, 'came', 'came'],
    ])
      for (const [id, things] of m) {
        const g = W.players.get(id);
        bin.act(
          p.id,
          Object.assign({ by: me, why, who: id, name: g.name, things, own: a.own.has(id) ? 1 : undefined }, u),
        );
        W.folk.inbox(g, type, {
          who: p.name,
          what: things
            .slice(0, 5)
            .map((t) => t.name)
            .join(', '),
          n: things.length,
          own: a.own.has(id) ? 1 : undefined,
          b: u.b,
        });
      }
  }

  // ---------- what the page shows ----------
  // one act, or several of the same kind, in the words of story.js
  static line(k) {
    const a = k[k.length - 1],
      o = { n: k[0].n, at: k[0].at, what: a.why, name: a.name };
    if (a.why === 'problem') o.what = a.did === 'brought' ? 'pnew' : 'pwork';
    if (a.why === 'letter') Object.assign(o, { count: k.length, text: a.text });
    if (a.why === 'field') {
      o.what = a.now ? 'field' : 'unfield';
      o.name = a.name;
    }
    if (a.why === 'paid' || a.why === 'grown' || a.why === 'dug') o.coins = k.reduce((n, x) => n + x.coins, 0);
    if (a.why === 'sent' || a.why === 'came') o.things = k.flatMap((x) => x.things.map((t) => t.name)).slice(0, 20);
    if (k.every((x) => x.off)) o.off = 1;
    if (a.home) o.home = 1;
    return o;
  }
  static key(a) {
    return a.why === 'letter' || a.why === 'paid'
      ? `${a.why} ${a.who} ${a.off ? 1 : 0}`
      : a.why === 'noted'
        ? 'noted ' + a.no
        : a.why === 'field'
          ? 'field ' + a.f.id
          : a.why === 'problem'
            ? `problem ${a.r} ${a.did === 'brought' ? 1 : 0} ${a.off ? 1 : 0}`
            : a.why === 'hid' || a.why === 'wore' || a.why === 'grown' || a.why === 'dug'
              ? a.why
              : 'act ' + a.n;
  }
  // Which groups of the diary were taken back already: a "take back" that still holds covers what its accesses did from its moment on
  covered(p) {
    const k = this.held(p);
    return (g) => !g.b && k.some((t) => Acts.within(t, g));
  }
}
module.exports = { Acts };
