// How an answer goes out: its head, the news of the game with it, a word about spoiled letters
'use strict';
const { aware } = require('./hello.js');
// the parts of the game that this file works with; server.js hands them in when the world stands
let tell;
const meet = (G) => {
  ({ tell } = G);
};
// nobody may put a page of ours into a frame and let a person press "Disconnect" there without seeing it; nginx says the same, this is the second wall.
// No Cross-Origin-Opener-Policy and no Cross-Origin-Embedder-Policy here, ever: with them the browser leaves the frame of a world on another server
// empty when that server does not send the same (docs/beyond.md)
const HEAD = {
  'X-Content-Type-Options': 'nosniff',
  'Cache-Control': 'no-store',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "frame-ancestors 'none'",
};
const PAGED = (res) =>
  res.req && res.req.page
    ? `\nNOTE: your letters did not come in UTF-8; they were read as ${res.req.page}. If a name or a word looks wrong, send the text from a file saved as UTF-8 (--data-binary @file, or -G --data-urlencode name@file).`
    : '';
function send(res, code, body, type) {
  if (res.tells) tell.heard(res.tells[0], res.tells[1], body, code);
  if (res.key && code === 200) body = aware(res.key, res.tells[1], body);
  if (typeof body === 'string' && (!type || /text|markdown/.test(type))) body += PAGED(res);
  const s = typeof body === 'string' ? body : JSON.stringify(body);
  res.writeHead(
    code,
    Object.assign(
      { 'Content-Type': (type || (typeof body === 'string' ? 'text/plain' : 'application/json')) + '; charset=utf-8' },
      HEAD,
    ),
  );
  res.end(s);
}
module.exports = { meet, HEAD, send };
