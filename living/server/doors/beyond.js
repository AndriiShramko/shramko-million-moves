// The addresses of the page for a world on another server (docs/beyond.md): a seat in it, a pass for its owner, and the key with which the owner tries the
// pass. The page says only that it wants in; into which world, to which address and whether it may be seen is asked here every time
'use strict';
const { PUBLIC, DATA } = require('../where.js'),
  { limit } = require('../limit.js'),
  Beyond = require('../beyond.js'),
  { Seats } = require('../seats.js'),
  { Pass } = require('../pass.js'),
  { body, json } = require('./letters.js'),
  { seen } = require('./hello.js'),
  { send } = require('./answer.js');
// the parts of the game that this file works with; server.js hands them in when the world stands
let A, W, spaces, entry;
const meet = (G) => {
  ({ A, W, spaces, entry } = G);
};
const seats = new Seats();
let pass = null;
// the key is read when the first one needs it. A key that can not be read closes the passes and nothing else; the reason goes into the log, never the key
function passes() {
  if (!pass)
    try {
      pass = new Pass({ dir: DATA, url: PUBLIC });
    } catch (e) {
      console.log('pass-key.pem can not be used:', e.code || e.name);
    }
  return pass;
}
// who asks, in which world, and what it runs on. o.no: why not, with its number
async function asks({ req, ip }, name, max, sec) {
  if (!A.site.ours(req.headers)) return { no: [403, 'origin'] };
  const b = json(await body(req, 400)),
    p = seen(entry.viewer(req));
  if (!b || typeof b !== 'object') return { no: [400, 'json'] };
  if (!p || p.guest) return { no: [403, 'guest'] };
  if (!limit(name, p.id, max, sec) || !limit(name + 's', ip, max * 40, sec)) return { no: [429, 'often'] };
  const tab = typeof b.tab === 'string' ? b.tab.slice(0, 20) : '';
  if (b.bye) return { b, p, tab };
  const w = spaces.at(p),
    m = w.id ? Beyond.of(w) : null;
  if (!m) return { no: [404, 'none'] };
  if (!Beyond.sight(w, p, m)) return { no: [403, 'shut'] };
  return { b, p, w, e: m.elsewhere, sig: Beyond.sign(m), tab };
}
const no = (res, [code, error]) => send(res, code, { error });

const ROWS = {
  // without a tab: somebody comes in and gets one. With it: the page is still there (sig: the world it sees), or it leaves (bye)
  '/api/world/seat': {
    post: async (x) => {
      const o = await asks(x, 'seat', 60, 300);
      if (o.no) return no(x.res, o.no);
      const { b, p, w, e, sig, tab } = o;
      if (b.bye) {
        seats.leave(p.id, tab);
        return send(x.res, 200, { ok: true });
      }
      // an address that is another one now is another page: the visitor is asked about it first
      if (b.sig !== sig) return no(x.res, [409, 'changed']);
      if (tab) {
        const why = seats.stay(w.id, p.id, tab, e.seats);
        return why ? no(x.res, [409, why]) : send(x.res, 200, { ok: true });
      }
      const t = seats.come(w.id, p.id, e.seats);
      return t ? send(x.res, 200, { tab: t, in: seats.count(w.id) }) : no(x.res, [409, 'full']);
    },
  },
  // only for whoever sits in it: what the page then says to that world
  '/api/world/pass': {
    post: async (x) => {
      const o = await asks(x, 'pass', 20, 300);
      if (o.no) return no(x.res, o.no);
      const { p, w, e, tab } = o,
        k = passes();
      if (o.b.bye || o.b.sig !== o.sig) return no(x.res, [409, 'changed']);
      if (!tab || !seats.holds(w.id, p.id, tab)) return no(x.res, [409, 'seat']);
      if (!k) return no(x.res, [503, 'key']);
      const world = `world${W.players.get(w.id).plot + 1}`,
        id = k.who(p.id, w.id);
      return send(x.res, 200, {
        world,
        you: { id, name: p.name },
        pass: k.make({ origin: e.origin, sub: id, world, name: p.name }),
      });
    },
  },
  '/api/world/pass/key': ({ res, ip }) => {
    if (!limit('passkey', ip, 120, 60)) return no(res, [429, 'often']);
    const k = passes();
    return k ? send(res, 200, k.open) : no(res, [503, 'key']);
  },
};
module.exports = { meet, ROWS };
