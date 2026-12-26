// What a page asks several times a second: "live". Everybody who looks at the same place in the same step gets the same picture, made and packed once
// (view.js:picture, pack.js). What belongs to one person comes beside it and is made for that person alone: their own little person when it stands
// outside of the picture, the news of their things, letters and coins.
//
// WHO IS IN THE AIR AND ON THE TRACK is shared too, but not for a whole step: a drone flies two metres in that time. The list is read again after FRESH
// milliseconds, less than half of what a pilot waits between two messages. Two people of whom one has shut the other out do not see each other fly:
// somebody with such a neighbour gets a list of their own, and it is never kept.
'use strict';
const { limit } = require('../limit.js'),
  { HEAD, send } = require('./answer.js'),
  { Piece, pack } = require('./pack.js'),
  { seen } = require('./hello.js');
const FRESH = 40;
let spaces, entry, stats, fly, race;
const meet = (G) => {
  ({ spaces, entry, stats, fly, race } = G);
};
// what flies and races in a square of the land. me: for one person alone, without those they are parted from
function sky(w, eye, me) {
  const up = fly.byId.size ? fly.shown(eye, me, w.id) : [],
    cars = w.id ? null : race.shown(eye.x, eye.z, eye.r, me);
  return `${up.length ? `"fly":${JSON.stringify(up)},` : ''}${cars ? `"race":${JSON.stringify(cars)},` : ''}`;
}
const parted = (me) => {
  for (const l of [fly.pilots, race.drivers]) for (const o of l.values()) if (fly.apart(o, me)) return true;
  return false;
};
const piece = (o) => o.piece || (o.piece = new Piece(o.text));
// one answer: its parts, texts for this person and pieces for everybody, and the picture it shows
function made(w, v, since, me) {
  const { pic, own, late } = w.shows(v, since, me),
    eyes = me ? { pid: me.id } : null,
    now = Date.now(),
    apart = !!eyes && parted(eyes);
  if (!apart && (!pic.air || now - pic.airAt >= FRESH)) {
    pic.airAt = now;
    pic.air = { text: sky(w, pic.eye, null) };
  }
  const head = `{"run":"${w.run}",${w.id ? `"w":"${w.id}",` : ''}`,
    shared = pic.late.get(late.from) === late,
    l = [head, apart ? sky(w, pic.eye, eyes) : piece(pic.air), piece(pic), own, shared ? piece(late) : late.text];
  // whoever has nothing of their own in it gets the very same bytes as the one before
  return { l, pic, same: !apart && !own && shared ? late : null };
}
const packed = ({ l, pic, same }) => {
  if (!same) return pack(l);
  if (same.air !== pic.air) {
    same.air = pic.air;
    same.whole = pack(l);
  }
  return same.whole;
};
const ROWS = {
  // a page tells where it looks (x, z) and how far it sees (r); it hears what moves there, and the numbers of the plots around: a number that has changed is a plot to ask for anew
  '/api/world/live': ({ req, res, ip, ua, par }) => {
    const me = seen(entry.viewer(req, par.get('k'))),
      w = spaces.at(me),
      v = w.view(par.get('x'), par.get('z'), par.get('r'));
    if (me) {
      w.touch(me, 15);
      stats.page(me, ip, ua, req.headers);
    }
    if (w.seen({ x: v.x, z: v.z, r: 20 }).every((g) => g.on) || limit('rouse', ip, 240, 60)) w.watch(v);
    const a = made(w, v, Number(par.get('since')) || 0, me);
    if (!piece(a.pic).many() || !/\bgzip\b/.test(req.headers['accept-encoding'] || ''))
      return send(res, 200, a.l.map((p) => (p instanceof Piece ? p.text : p)).join(''), 'application/json');
    const b = packed(a);
    res.writeHead(200, {
      ...HEAD,
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Encoding': 'gzip',
      'Content-Length': b.length,
      Vary: 'Accept-Encoding',
    });
    res.end(b);
  },
};
module.exports = { meet, ROWS, made, packed };
