// A big task on its card: that an AI can work on it alone for hours, and where the ones before have stopped (living/server/works/long.js).
// The words of a mark are those of a player: they are shown as theirs, as text and never as markup, and nothing of them goes into a line for an AI.
const BIG = ['evening', 'weekend'];
// what /api/world/job?id= says about it goes in, the card comes out
function road(S, card, j) {
  if (card.over) return card;
  if (BIG.includes(j.time) && !j.sent) card.text.push({ go: 'long', t: S.jLong });
  const m = j.marks,
    last = m && m.last && m.last[0];
  if (!last) return card;
  card.text.push(S.say('jRoad', { n: m.n, m: m.by }));
  card.quote = [S.say('jRoadLast', { who: last.who }), last.next];
  for (const e of m.last) card.more.push(`${e.who}: ${e.tried}${e.found ? `. ${S.jRoadFound} ${e.found}` : ''}`);
  return card;
}
export { road };
