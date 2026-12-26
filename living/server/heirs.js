// A move that is made anew gets a new number (m12 becomes m15), and the links that people have sent hold the old one. So every move knows the numbers it had
// before (was), and an old number leads to the move that has taken its place. The first number of a track stays in its link for ever.
'use strict';
const MOST = 40; // numbers of one move: the first one and the newest

const shorter = (l) => (l.length > MOST ? [l[0], ...l.slice(1 - MOST)] : l);
// the numbers that a move had before, when it takes the place of old and gets the number id
const after = (old, id) => shorter([...new Set([...(old.was || []), old.id])].filter((n) => n !== id));
// the same out of the bin, for what was made anew before the moves knew it themselves. notes: what lies there of one player
const before = (notes, ord, id) =>
  shorter(
    [
      ...new Set(notes.filter((e) => (e.why === 'replaced' || e.why === 'undone') && e.ord === ord).map((e) => e.m)),
    ].filter((n) => n !== id),
  );

// W.heirs: an old number -> the number of today
const enter = (W, m) => {
  for (const n of m.was || []) if (!W.moves.has(n)) W.heirs.set(n, m.id);
};
const leave = (W, m) => {
  for (const n of m.was || []) if (W.heirs.get(n) === m.id) W.heirs.delete(n);
};
// the move with this number, or the one in its place
const find = (W, id) => W.moves.get(id) || W.moves.get(W.heirs.get(id)) || null;
// once after the start: every move that was made anew within the time of the bin
function seed(W, bin) {
  for (const m of W.moves.values()) {
    const had = m.was || [],
      l = shorter([...new Set([...before(bin.all.get(m.p) || [], m.ord, m.id), ...had])]);
    if (l.length === had.length) continue;
    m.was = l;
    enter(W, m);
    if (W.keep) W.keep(m); // the bin forgets it after a month
  }
}
// the number that stands in the links to it
const known = (m) => (m.was && m.was[0]) || m.id;

module.exports = { after, before, enter, leave, find, seed, known };
