// A big task on its card: that an AI can work on it alone for hours, and where the ones before have stopped (living/server/works/long.js).
// Everybody sees how many marks there are. Their words come from the server only for whoever wrote them, or when a keeper has read them; they are shown
// as the words of a player, as text and never as markup, and nothing of them goes into a line for an AI.
const BIG = ['evening', 'weekend'];
// what /api/world/job?id= says about it goes in, the card comes out
function road(S, card, j) {
  if (card.over) return card;
  if (BIG.includes(j.time) && !j.sent) card.text.push({ go: 'long', t: S.jLong });
  const m = j.marks,
    last = m && m.last && m.last[0];
  if (m) card.text.push(S.say('jRoad', { n: m.n, m: m.by }));
  if (!last) return card;
  card.quote = [S.say('jRoadLast', { who: last.who }), last.next];
  for (const e of m.last) card.more.push(`${e.who}: ${e.tried}${e.found ? `. ${S.jRoadFound} ${e.found}` : ''}`);
  return card;
}
export { road };
