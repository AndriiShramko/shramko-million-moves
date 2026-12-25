// The board and the tower of a problem in the world: where it stands, how many floors it has, who is written on them.
// Methods of Desk (../desk.js): inside them `this` is the desk.
'use strict';
const { board, spot } = require('../board.js');
const FLOORS = 12,
  MINUTE = 6e4; // the tower on a board has at most so many floors, and a board is built anew at most once in this time
const hash = (s) => require('crypto').createHash('sha256').update(String(s)).digest('hex').slice(0, 16);

const Tower = {
  // ---------- letters ----------
  // does the name of this player stand on the tower at the board now? A letter says it, so that somebody can go and see what they have of it
  tower(id, pid) {
    const r = this.P.get(id),
      s = r && this.P.state(r);
    if (!s || !this.stands(s)) return false;
    return (
      (s.state === 'solved'
        ? this.P.part(s).some((e) => e.p === pid)
        : s.steps.some(
            (x) =>
              x.done &&
              (
                s.results.find(
                  (e) => e.s === x.n && ['checked', 'known'].includes(e.mark) && !['half', 'failed'].includes(e.kind),
                ) || {}
              ).p === pid,
          )) && this.view(s).floors.length > 0
    );
  },
  right(pid, id, step, o) {
    const p = this.W().players.get(pid);
    if (this.fame && p) this.fame.prob(p, 'right', `${id}:${o.result}`, o.by);
  },
  // ---------- the board in the world ----------
  // the thing that shows a problem: an ordinary move of the one who brought it, found by its field "problem"
  stands(s) {
    const l = s.by
      ? this.W()
          .mine(s.by)
          .filter((m) => m.problem === s.id && !m.in)
      : [];
    return l[l.length - 1] || null;
  },
  build(s, by, at) {
    const W = this.W(),
      p = s.finder && W.players.get(s.finder);
    if (!p) return null;
    const r = this.P.get(s.id),
      xz = at || spot(W, p),
      code = board(this.view(s), xz),
      res = W.make(p, code, { words: '' });
    if (res.error) {
      console.log('board', s.id, res.error);
      return null;
    }
    r.board = { at: xz, code: hash(code) };
    r.move = res.move.id;
    this.P.save(r);
    this.made(p, by || '', res.move);
    return res.move;
  },
  view(s) {
    return Object.assign(this.view1(s), {
      coins: this.P.stakes && s.state !== 'gone' && s.state !== 'hidden' ? this.P.stakes.sum(this.P.get(s.id)) : 0,
    });
  },
  view1(s) {
    const P = this.P,
      name = (p, at) => {
        const x = P.who(p, at);
        return x ? x.name : '';
      },
      uniq = (l) => [...new Set(l.filter(Boolean))];
    if (s.state === 'hidden' || s.state === 'gone') return { id: s.id, state: 'hidden' };
    return {
      id: s.id,
      land: P.prizes ? P.prizes.size({ id: s.id }) || undefined : undefined,
      state: s.state,
      title: s.card.title,
      tr: Object.fromEntries(
        Object.entries(s.card.words || {})
          .filter((e) => e[1].title)
          .map(([k, t]) => [k, t.title]),
      ),
      who: s.card.who,
      own: s.card.own || '',
      looks: s.yes,
      house: s.house,
      working: s.working.length,
      last: s.last ? { k: s.last.k, who: name(s.last.p, s.last.at), same: s.last.same } : null,
      flags: uniq(
        s.results
          .filter((x) => x.mark === 'checked' && ['half', 'failed'].includes(x.kind))
          .map((x) => name(x.p, x.at)),
      ).slice(0, 5),
      ...this.floors(s, name),
    };
  },
  // the tower on the board: a floor for every step that is done, with the name of who did it, in the order of the steps; tall: how many it will have.
  // When it is solved, everybody else who took part has a floor too, and none is missing
  floors(s, name) {
    const done = s.steps
        .filter((x) => x.done)
        .map((x) => {
          const y = s.results.find(
            (e) => e.s === x.n && ['checked', 'known'].includes(e.mark) && !['half', 'failed'].includes(e.kind),
          );
          return name(y.p, y.at) || 'A player who left';
        })
        .slice(0, FLOORS),
      out = { floors: done, tall: Math.min(FLOORS, s.steps.length) };
    if (s.state === 'solved') {
      for (const e of this.P.part(s)) {
        const n = name(e.p, s.end.at);
        if (n && !done.includes(n) && done.length < FLOORS) done.push(n);
      }
      out.tall = Math.max(out.tall, done.length);
      while (done.length < out.tall) done.push('');
    }
    return out;
  },
  // what stands on the boards follows what happens: quietly, in the same place, and only while the board is still the one of the game
  boards() {
    const W = this.W(),
      now = Date.now();
    if (now - (this.round || 0) > 6e5) {
      /* a step whose three days are over, a problem that fell asleep */ this.round = now;
      for (const id of this.P.all.keys()) this.stale.add(id);
    }
    for (const id of [...this.stale]) {
      const r = this.P.get(id);
      if (!r || !r.board) {
        this.stale.delete(id);
        continue;
      }
      const s = this.P.state(r);
      if (now - (this.fresh.get(id) || 0) < MINUTE && s.state !== 'hidden' && !(s.state === 'solved' && !r.feast))
        continue;
      /* it waits for its minute; the feast does not */ this.stale.delete(id);
      const born = r.ev.find((e) => e.k === 'brought'),
        m = born
          ? W.mine(born.p)
              .filter((x) => x.problem === id && !x.in)
              .pop()
          : null,
        p = m && W.players.get(m.p);
      if (!m) continue;
      if (r.move !== m.id) {
        r.move = m.id;
        this.P.save(r);
      }
      if (hash(m.code) !== r.board.code) continue;
      const code = board(this.view(s), r.board.at);
      if (hash(code) === r.board.code) continue;
      this.fresh.set(id, now);
      if (this.fresh.size > 5000) this.fresh.clear();
      const o = {
          id: m.id,
          ord: m.ord,
          at: m.at,
          given: m.given,
          words: m.words,
          cut: m.cut,
          tints: m.tints,
          quiet: true,
          built: true,
        },
        by = m.by,
        rev = m.rev;
      W.remove(m.id, true);
      const res = W.make(p, code, o);
      if (res.error) {
        console.log('board', id, res.error);
        W.make(p, m.code, o);
        continue;
      }
      res.move.by = by;
      res.move.rev = (rev || 1) + 1;
      r.board.code = hash(code);
      if (s.state === 'hidden')
        for (const e of W.folk.log)
          if (e.p === p.id && !e.old && String(e.what || '').startsWith('Problem: ') && m.name === e.what) {
            /* the news say its name too */ e.old = 1;
            if (W.folk.reline) W.folk.reline(e);
          }
      if (s.state === 'solved' && !r.feast) {
        r.feast = 1;
        const u = [...res.move.us][0];
        if (u) {
          W.ev('fx', { id: u.id, k: 'confetti', c: '#ffd34d', r: 10 });
          W.ev('fx', { id: u.id, k: 'light', c: '#fff3b0', r: 8 });
        }
      }
      this.P.save(r);
    }
  },
};

module.exports = { Tower };
