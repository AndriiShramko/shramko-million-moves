// The door for a chat with connectors: /mcp/<key>, one JSON message in, one out. What a word does stands in words.js
'use strict';
const { text } = require('../laws.js'),
  { PUBLIC } = require('../where.js'),
  { limit } = require('../limit.js'),
  { asks, sha } = require('../access.js'),
  { Entry } = require('../entry.js'),
  { told } = require('../save.js'),
  { HELLO, TOOLS } = require('./tools.js'),
  { about } = require('./card.js'),
  { chapter, guide, aware, waits, start, seen } = require('./hello.js');
// the parts of the game that this file works with; server.js hands them in when the world stands
let W, spaces, A, NEWS, ROWS, entry, way, picks, tell;
const meet = (G) => {
  ({ W, spaces, A, NEWS, ROWS, entry, way, picks, tell } = G);
};
// one word of an AI that comes through a connector: its row stands in doors/words.js
async function tool(c, name, a) {
  const row = ROWS[name] || {};
  await spaces.rouse(c.p, c.ip);
  if (!W.players.has(c.p.id)) return 'NOT DONE. This player has left the game.';
  spaces.at(c.p).touch(c.p);
  if (row.wakes)
    await spaces.awaken(c.p, row.wakes(String(a.move || a.replace || JSON.stringify(a.orders || '')), c, a));
  way.touch(c.p);
  if (!row.tool && !row.does) return 'There is no such tool.';
  if (!row.quiet) picks.works(c.p);
  return row.tool ? row.tool(c, a) : row.does(c, a) || 'NOT DONE. ' + row.none(c, a);
}
// key is the one in the address; a connector without a key carries it in the arguments of every call.
// the chats of thousands of people come through the few addresses of the company that runs the chat, so this door lets more of them in
async function call(key, name, a, ip, as) {
  a = a && typeof a === 'object' ? a : {};
  const open = !key;
  if (open) key = String(a.key || '').slice(0, 40);
  if (name === 'start') {
    if (open && !key) {
      if (!limit('door', ip, 1500, 3600)) return 'NOT DONE. Too many new players from here. Wait an hour.';
      key = A.newKey();
      A.openInvite(sha(key), { at: Date.now(), state: 'read', bare: 1 });
    }
    const t = start(key, a.name, as, open ? 'open' : 'mcp');
    return open && !t.startsWith('NOT')
      ? `KEY of this player: ${key} . Pass it as "key" in every next call, keep it for other talks with the same player and show it to nobody else.\nHas your person played before, did they say continue, back, my world? Then this is a second player, by mistake: send nothing of what follows. ${Entry.again(PUBLIC).replace(/^This would make[^.]*\. Do not do it\. /, '')}\n\n` +
          t
      : t;
  }
  const w = A.who(key, 'chat'),
    p = seen(w, as);
  if (w && w.dead) return entry.dead(w.dead);
  if (p) {
    let t = await tool({ p, key, base: `${PUBLIC}/w/${key}`, by: w.a.id, ip, w }, name, a);
    if (ROWS[name] && ROWS[name].news === 'after') t = await told(t);
    tell.heard(p, name, t);
    return !ROWS[name] || (ROWS[name].file && ROWS[name].file(a)) ? t : aware(key, name, t);
  }
  if (name === 'rules') return chapter(key, a.part, guide(key && waits(key) ? key : '', !!(key && waits(key))));
  return (
    'NOT DONE. ' +
    (!key || waits(key)
      ? 'A new player who wants in? First call start: it needs no name and gives you the first message for the player. Somebody who has played before? ' +
        Entry.again(PUBLIC)
      : 'This key is not known.')
  );
}
async function mcp(key, m, ip, head) {
  const as = asks(head, m);
  // a connector says hello long before anybody talks: the page shows the difference
  if (key) {
    const label = m.method === 'initialize' ? as.label : '',
      w = label && A.who(key, 'chat');
    A.step(key, m.method === 'tools/call' ? 'read' : 'linked', as.label);
    if (w && w.a) A.label(w.id, w.a.id, label);
  }
  const ok = (result) => ({ jsonrpc: '2.0', id: m.id, result });
  if (m.method === 'initialize')
    return ok({
      protocolVersion: String((m.params || {}).protocolVersion || '2025-06-18').slice(0, 20),
      capabilities: { tools: {} },
      serverInfo: about(NEWS.version),
      instructions: HELLO + ' ' + NEWS.head(),
    });
  if (m.method === 'ping') return ok({});
  if (m.method === 'tools/list')
    return ok({
      tools: key
        ? TOOLS
        : TOOLS.map((t) =>
            Object.assign({}, t, {
              inputSchema: Object.assign({}, t.inputSchema, {
                properties: Object.assign(
                  { key: { type: 'string', description: 'The key of the player that start gave you.' } },
                  t.inputSchema.properties,
                ),
              }),
            }),
          ),
    });
  if (m.method === 'tools/call') {
    let t;
    try {
      t = await call(key, String((m.params || {}).name), (m.params || {}).arguments, ip, as);
    } catch (e) {
      t = 'NOT DONE. ' + text(e.message, 160);
    }
    if (t && t.png)
      return ok({
        content: [
          { type: 'image', data: t.png.toString('base64'), mimeType: 'image/png' },
          { type: 'text', text: t.text },
        ],
      });
    return ok({ content: [{ type: 'text', text: t }], isError: t.startsWith('NOT DONE') });
  }
  if (m.id === undefined) return null;
  return { jsonrpc: '2.0', id: m.id, error: { code: -32601, message: 'no such method' } };
}
module.exports = { meet, mcp };
