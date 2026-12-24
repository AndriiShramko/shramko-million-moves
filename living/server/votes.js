// What the looks at a card decide (Problems.state). Two say yes, or one keeper of the game, and it stands with the others.
// v: { yes, no, told } the looks that count, told are those with a link to where it is solved; boss(e) is it the look of a keeper.
// Gives { state: 'open', 'back' or '', link: where it is solved, or null }
'use strict';
const last = (l) => (l.length ? l[l.length - 1].link : null);

function votes({ yes, no, told, boss }) {
  const good = yes.some(boss) || (yes.length > 1 && yes.length > no.length);
  const back = no.some(boss) || (no.length > 1 && no.length >= yes.length);
  return { state: good ? 'open' : back ? 'back' : '', link: told.length > 1 || told.some(boss) ? last(told) : null };
}

module.exports = { votes };
