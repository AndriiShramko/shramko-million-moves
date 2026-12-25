// What strangers see of a link beside the page itself: the picture of it, /api/world/card/<kind>-<number>.png. What may be shown says links.js, the drawing is postcard.js.
'use strict';
const fs = require('fs');
const { PUBLIC } = require('../where.js'),
  { limit } = require('../limit.js'),
  { HEAD, send } = require('./answer.js');
// the parts of the game that this file works with; server.js hands them in when the world stands
let links, cards;
const meet = (G) => {
  ({ links, cards } = G);
};
const CARD = /^\/api\/world\/card\/(world|inner|track|race|thing)-([a-z0-9-]{1,40})\.png$/;
// Only a kind and a number that are there; whatever else stands in the address changes nothing. The page names the picture with its sign behind ?v=, so a
// changed place has another address, and a reader of previews that keeps pictures asks anew
async function card({ res, P, ip }) {
  if (!limit('card', ip, 600, 60)) return send(res, 429, 'Too many requests. Wait a minute.');
  const [, kind, id] = CARD.exec(P) || [],
    find = () => (kind ? links.card(kind, id) : null),
    e = find();
  if (!e || e.empty) return send(res, 404, 'There is no such picture.');
  const f = await cards.get(e),
    // it may have been closed or reported while the picture was drawn
    png = f && find() ? await fs.promises.readFile(f).catch(() => null) : null;
  if (png) {
    res.writeHead(200, {
      ...HEAD,
      'Content-Type': 'image/png',
      'Content-Length': png.length,
      'Cache-Control': 'public, max-age=3600',
    });
    return res.end(png);
  }
  // too many new ones at once: the picture of the whole game for now, and nobody keeps it
  res.writeHead(302, { ...HEAD, Location: `${PUBLIC}/og.png` });
  return res.end();
}
const ROWS = { '/api/world/card/': { get: card } };
module.exports = { meet, ROWS };
