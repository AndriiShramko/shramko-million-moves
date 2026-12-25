// What the looks at a card decide (Problems.state). Two say yes, or one keeper of the game, and it stands with the others.
// v: { yes, no, told } the looks that count, told are those with a link to where it is solved; boss(e) is it the look of a keeper.
// Both give { state: 'open', 'back' or '', link: where it is solved, or null }
'use strict';
const last = (l) => (l.length ? l[l.length - 1].link : null);

// the trouble of somebody who plays

function votes({ yes, no, told, boss }) {
  const good = yes.some(boss) || (yes.length > 1 && yes.length > no.length);
  const back = no.some(boss) || (no.length > 1 && no.length >= yes.length);
  return { state: good ? 'open' : back ? 'back' : '', link: told.length > 1 || told.some(boss) ? last(told) : null };
}

// A find brings coins and goes into the open collection, so two people who mean no good must not be able to throw it out, or to hold it up:
//   both sides count: a no or a link to an answer weighs only when more people say it than say yes
//   once: whoever sent it back already does not send it back again alone; with the new words somebody else has to say it too
//   word: when a keeper said "open" about the words that stand there now (0: never), what was said before that is over
//   main: it is in the main line: only a keeper changes that
// old: the looks that sent it back before its words were changed; same(a, b) are these two players one house
function finds({ yes, no, told, boss, old = [], same = (a, b) => a === b, word = 0, main = false }) {
  const holds = (e) => (!word || e.at > word) && (!main || boss(e));
  const nays = no.filter(holds),
    links = told.filter(holds),
    once = (e) => old.some((x) => same(x.p, e.p));
  const good = !!word || !!main || yes.some(boss) || (yes.length > 1 && yes.length >= nays.length);
  const back = nays.some(boss) || (nays.length > 1 && nays.length > yes.length && !nays.every(once));
  const known = links.some(boss) || (links.length > 1 && links.length > yes.length);
  return { state: good && !(main && back) ? 'open' : back ? 'back' : '', link: known ? last(links) : null };
}

module.exports = { votes, finds };
