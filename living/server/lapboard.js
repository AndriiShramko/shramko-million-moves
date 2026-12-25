// The board for laps through gates: who flies or drives this track right now, and the best times that wait to be beaten. A page asks for nothing, it comes with the answer to a
// pilot who is on a lap or has just finished one
'use strict';
const STAY = 45000, // so long after the last gate somebody still belongs to those who fly here
  EVERY = 900; // ms between two of them for one pilot

// which track somebody is on: { m: move, sig, side: the table it belongs to (fly.js, side) }
const on = (P, t) => {
  if (P.lap) return { m: P.lap.m, sig: P.lap.sig, side: P.lap.side };
  return P.flew && P.flew.w === P.w && t - P.flew.t < STAY ? P.flew : null; // whoever went to another place reads no more of this one
};

// a lap is over: it counts for this pilot, for the board only
function flown(P, m, ms, side, t) {
  const was = P.flew && P.flew.sig === m.track.sig && P.flew.side === side ? P.flew : { laps: 0, best: 0 };
  P.flew = {
    m: m.id,
    w: P.w,
    sig: m.track.sig,
    side,
    t,
    last: ms,
    laps: was.laps + 1,
    best: was.best ? Math.min(was.best, ms) : ms,
  };
}

// for P: [move, [[id, name, number, best ms, last ms, laps, ms since the lap began (-1: on none), gates passed], ...], [[name, best ms], ...]]. null: no track, or too soon
function board(fly, P, t) {
  const T = on(P, t);
  if (!T || (t - (P.told || 0) < EVERY && !P.done)) return null;
  P.told = t;
  const here = [],
    ids = new Set();
  for (const Q of fly.pilots.values()) {
    const q = on(Q, t);
    if (!q || Q.w !== P.w || q.m !== T.m || q.sig !== T.sig || q.side !== T.side || (Q !== P && fly.apart(P, Q)))
      continue;
    const f = Q.flew && Q.flew.sig === T.sig && Q.flew.side === T.side ? Q.flew : { best: 0, last: 0, laps: 0 },
      kept = Q.who ? fly.best(T.sig, T.side, P.w).find((e) => e[0] === Q.who) : null;
    if (Q.who) ids.add(Q.who);
    here.push([
      Q.id,
      Q.name,
      Q.no,
      Math.min(...[f.best, kept ? kept[2] : 0].filter(Boolean).concat(f.best || kept ? [] : [0])),
      f.last,
      f.laps,
      Q.lap ? Math.max(0, t - Q.lap.since) : -1,
      Q.lap ? Q.lap.i : 0,
    ]);
  }
  return [
    T.m,
    here,
    fly
      .best(T.sig, T.side, P.w)
      .filter((e) => !ids.has(e[0]))
      .map((e) => [e[1], e[2]]),
  ];
}
module.exports = { board, flown, STAY };
