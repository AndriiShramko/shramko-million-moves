// Every address of the page, /api/world/<what>, and the card of the connector: one row for each. A row is a function for all who ask, or one for GET and one for POST;
// a way of asking that has none finds nothing. An address that ends in / answers for everything below it.
// x, what a row gets: { req, res, P, ip, ua, par, post } the request, the answer, the address, who asks from where and with what program,
// what stands behind the question mark, whether it is a POST. A row answers with send
'use strict';
const { L, num, text } = require('../laws.js'),
  { PUBLIC } = require('../where.js'),
  { limit, WAVE, GUESTS } = require('../limit.js'),
  { lost, LOST, named } = require('../say.js'),
  { TASKS } = require('../tasks.js'),
  { asks, pageLabel, sha } = require('../access.js'),
  { official, notOurs } = require('../bin.js'),
  { mine } = require('../look.js'),
  { make, doit } = require('../deeds.js'),
  { go, allow } = require('../inside.js'),
  { FAR, SOIL } = require('../open.js'),
  { asker } = require('../solving.js'),
  { give } = require('../giving.js'),
  { TIMES, meant } = require('../works/time.js'),
  { mark } = require('../save.js'),
  { body, json } = require('./letters.js'),
  { FULL, waits, newcomer, settle, seen } = require('./hello.js'),
  { HEAD, send } = require('./answer.js'),
  Town = require('../town.js'),
  Splat = require('../splat.js'),
  Beyond = require('../beyond.js'),
  frames = require('./beyond.js'),
  shown = require('./shown.js'),
  Models = require('../models.js'),
  { show } = require('./card.js'),
  Public = require('../public.js');
// the parts of the game that this file works with; server.js hands them in when the world stands
let W, spaces, A, NEWS, db, entry, way, stats, picks, desk, fame, tell, tasks, words, fly, race, pilots;
let pulse, works;
const meet = (G) => {
  ({ W, spaces, A, NEWS, db, entry, way, stats, picks, desk, fame, tell, tasks, words, fly, race, pilots } = G);
  ({ pulse, works } = G);
};
// who looks, and the place where they are: a page shows that place and no other. Whoever has no player sees the common land
const eye = (req, k) => {
  const me = seen(entry.viewer(req, k));
  return [spaces.at(me), me];
};
// The open list: the moves of players that stand in the world now, by their place in the order. What a player takes away is gone from here at once, and what
// they said to their AI is not in it (inner-worlds.md, section 4)
function open(from, max) {
  const l = [];
  for (const m of W.moves.values()) {
    const p = W.players.get(m.p);
    if (m.ord >= from && p && !p.npc && !p.guest) l.push([m, p]);
  }
  return l
    .sort((a, b) => a[0].ord - b[0].ord)
    .slice(0, max)
    .map(([m, p]) => ({
      n: m.ord,
      id: m.id,
      p: p.id,
      by: p.name,
      github: p.github || '',
      in: m.in || undefined,
      field: m.fd && W.acres.has(m.fd) ? W.acres.get(m.fd).no : undefined,
      name: m.name,
      say: m.say,
      cost: Math.round(m.cost),
      use: m.use,
      at: new Date(m.at).toISOString(),
      code: m.code,
    }));
}
// the slowest step since this was asked the last time
const late = () => {
  const m = Math.round(W.cost.late || 0);
  W.cost.late = 0;
  return m;
};
// a page was opened (the site and the world say so, without a name), and the first steps of this player that Google Analytics was not told yet: asked for only by a page whose person said yes
const cameOrStep = async ({ req, res, P, ip, ua }) => {
  if (!A.site.ours(req.headers)) return send(res, 403, { error: 'origin' });
  if (!limit('came', ip, 3000, 3600)) return send(res, 429, { error: 'slow down' });
  const w = entry.viewer(req),
    b = json(await body(req, 500)) || {};
  if (P.endsWith('step')) return send(res, 200, stats.tell(w && w.a ? W.players.get(w.id) : null));
  stats.came(ip, ua, req.headers, !!(w && w.a && w.a.kind === 'page'), b);
  return send(res, 200, { ok: true });
};
// a page of the site is in front of somebody: how many seconds since it said so the last time (stats/site.js)
const here = async ({ req, res, ip, ua }) => {
  if (!A.site.ours(req.headers)) return send(res, 403, { error: 'origin' });
  if (!limit('here', ip, 20000, 3600)) return send(res, 429, { error: 'slow down' });
  const w = entry.viewer(req),
    b = json(await body(req, 200)) || {};
  stats.here(w && w.a && w.a.kind === 'page' ? W.players.get(w.id) : null, ip, ua, req.headers, b);
  return send(res, 200, { ok: true });
};
const joinOrGuest = async ({ req, res, P, ip }) => {
  const guest = P.endsWith('guest'),
    b = json(await body(req, 4000));
  if (!b) return send(res, 400, 'The body must be JSON: {"name":"..."}');
  if (lost(b.name)) return send(res, 400, LOST);
  if (official(text(b.name, 24))) {
    if (!guest) return send(res, 400, notOurs(text(b.name, 24)));
    b.name = '';
  }
  if (!limit(guest ? 'guest' : 'join', ip, 200, 3600) || !limit(guest ? 'guests' : 'joins', 'all', WAVE, 3600))
    return send(res, 429, 'Too many new players from here. Wait an hour.');
  if (guest && [...W.players.values()].filter((p) => p.guest).length >= GUESTS)
    return send(res, 503, 'The village is full of guests now. You can still watch.');
  const p = guest
    ? W.join({ name: b.name || 'Guest', color: b.color, guest })
    : newcomer(text(b.name, 24).trim(), b.color);
  if (!p) return send(res, 503, FULL);
  const as = asks(req.headers),
    key = guest ? A.guest(p.id) : A.newKey(),
    link = guest ? undefined : entry.link(p, settle(p, key, as.label).chat.id, { first: true });
  if (!guest) {
    way.touch(p);
    stats.born(p, 'api', as.kind, as.test);
  }
  return send(res, 200, {
    key,
    id: p.id,
    first: guest ? undefined : way.hello(p, key, link),
    name: p.name,
    hero: (W.body(p) || {}).id,
    yard: W.home(p),
    guest,
    watch: link,
    play: `${PUBLIC}/play/${key}`,
    mcp: `${PUBLIC}/mcp/${key}`,
  });
};
// the page tells what the person points at, which task they took, and what they want to report
const pointOrPickOrReport = async ({ req, res, P, ip }) => {
  // only our own page, known by its cookie. A page whose chat has not come yet has no player: what it takes hangs on the claim in its cookie
  if (!A.site.ours(req.headers)) return send(res, 403, { error: 'origin' });
  const b = json(await body(req, 2000)) || {},
    w = entry.viewer(req, b.key),
    p = seen(w),
    out = (r) => send(res, r.code || 200, r);
  if (P.endsWith('report')) {
    const at = spaces.at(p),
      u = at.units.get(Number(b.id)),
      m = u && at.moves.get(u.m),
      id = String(b.problem || (m && m.problem) || '');
    if (id && p && !p.guest) {
      const r = desk.P.report(
        p,
        id,
        { why: ['rude', 'private', 'untrue', 'broken', 'way'].includes(b.why) ? b.why : '' },
        w.a.id,
        ip,
      );
      if (b.problem || !r.error)
        return out(
          r.error ? { error: r.error, code: 409 } : { ok: true, problem: 1, hidden: r.s.state === 'hidden' ? 1 : 0 },
        );
    }
    if (b.problem) return out({ error: 'only for a player with an AI', code: 403 });
    return out(picks.report(p, ip, b));
  }
  if (P.endsWith('point')) return p ? out(picks.point(p, b)) : send(res, 404, { error: 'unknown key' });
  const claim = entry.cookie(req),
    who = p && !p.guest ? p.id : A.state(claim).state ? 'i:' + sha(claim) : '';
  if (!who) return send(res, 404, { error: 'unknown key' });
  const by = p ? w.a.id : '';
  if (b.job)
    return out(
      limit('pick', who, 20, 60)
        ? works.choose(who, p && !p.guest ? p : null, String(b.job), b.leave)
        : { error: 'slow down', code: 429 },
    );
  if (b.problem) return out(desk.choose(who, p && !p.guest ? p : null, String(b.problem), by));
  const put = b.leave && desk.leave(who, p && !p.guest ? p : null, by);
  return out(b.leave ? (put ? { ok: true, pick: null } : picks.leave(who)) : picks.take(who, b.task));
};
const PAGES = {
  ...frames.ROWS,
  ...shown.ROWS,
  '/api/world/health': ({ res }) =>
    send(res, 200, {
      ok: true,
      t: Math.round(W.t),
      players: W.folk.people[0],
      guests: W.folk.people[1],
      things: W.units.size,
      moving: [...W.awake].reduce((n, r) => n + r.act.size, 0),
      moves: W.moves.size,
      worlds: W.laws.size,
      awake: W.awake.size,
      inner: spaces.health(),
      errors: pulse().errors,
      msPerTick: +(W.cost.step / Math.max(1, W.tick)).toFixed(3),
      msMax: Math.round(W.cost.max || 0),
      msLate: late(),
      tick: W.tick,
      stepMs: Math.round(W.cost.step),
      save: Object.assign({ at: pulse().savedAt, file: db.end }, db.last),
      rss: Math.round(process.memoryUsage().rss / 1048576),
    }),
  // a page tells where it looks (x, z) and how far it sees (r); it hears what moves there, and the numbers of the plots around: a number that has changed is a plot to ask for anew
  '/api/world/live': ({ req, res, ip, ua, par }) => {
    const [w, me] = eye(req, par.get('k')),
      v = w.view(par.get('x'), par.get('z'), par.get('r'));
    if (me) {
      w.touch(me, 15);
      stats.page(me, ip, ua, req.headers);
    }
    if (w.seen({ x: v.x, z: v.z, r: 20 }).every((g) => g.on) || limit('rouse', ip, 240, 60)) w.watch(v);
    const eyes = me ? { pid: me.id } : null,
      up = fly.byId.size ? fly.shown(v, eyes, w.id) : [],
      cars = w.id ? null : race.shown(v.x, v.z, v.r, eyes);
    return send(
      res,
      200,
      `{"run":"${w.run}",${w.id ? `"w":"${w.id}",` : ''}${up.length ? `"fly":${JSON.stringify(up)},` : ''}${cars ? `"race":${JSON.stringify(cars)},` : ''}` +
        w.frame(v, Number(par.get('since')) || 0, me).slice(1),
      'application/json',
    );
  },
  // the settings of a pilot, for the pilot alone
  '/api/world/pilot': async ({ req, res, post }) => {
    const p = seen(entry.viewer(req)),
      can = { ours: () => A.site.ours(req.headers), limit, read: async (max) => json(await body(req, max)) };
    return send(res, ...(await pilots.answer(p && !p.guest ? p.id : '', post, can)));
  },
  // people who fly drones: a GET is the list of tracks and of who is in the air; a POST with go begins a flight, the others say where the drone was
  '/api/world/fly': async ({ req, res, ip, par, post }) => {
    if (!post) {
      if (!limit('flylist', ip, 600, 60)) return send(res, 429, { error: 'slow down' });
      const [w, me] = eye(req, par.get('k')),
        [x, z] = ['x', 'z'].map((k) => num(Number(par.get(k)), 96));
      return send(res, 200, fly.list(x, z, me, par.get('g'), w.id));
    }
    const b = json(await body(req, 8000)) || {};
    if (b.go) {
      if (!A.site.ours(req.headers)) return send(res, 403, { error: 'origin' });
      if (!limit('flygo', ip, 300, 3600)) return send(res, 429, { error: 'slow down' });
      return send(res, 200, fly.go(seen(entry.viewer(req)), b));
    }
    if (typeof b.k !== 'string' || !limit('fly', b.k.slice(0, 40), 1500, 60))
      return send(res, 429, { error: 'slow down' });
    return send(res, 200, b.bye ? fly.bye(b.k) : fly.tick(b));
  },
  // people who race: a GET is the table of a course and where it is (c: its address, g and a number, or karting), or with l the races of players that one may join; a POST with go sits down in a car, the others say where the car was
  '/api/world/race': async ({ req, res, ip, par, post }) => {
    if (!post && par.has('l'))
      return limit('racelist', ip, 600, 60)
        ? send(res, 200, { list: race.list((seen(entry.viewer(req)) || {}).id || '') })
        : send(res, 429, { error: 'slow down' });
    if (!post) {
      const c = race.course(par.get('c') || 'karting');
      return !limit('racelist', ip, 600, 60)
        ? send(res, 429, { error: 'slow down' })
        : c
          ? send(res, 200, race.about(c, (seen(entry.viewer(req)) || {}).id || ''))
          : send(res, 404, { error: 'nothing' });
    }
    const b = json(await body(req, 12000)) || {};
    if (b.go) {
      if (!A.site.ours(req.headers)) return send(res, 403, { error: 'origin' });
      if (!limit('racego', ip, 300, 3600)) return send(res, 429, { error: 'slow down' });
      return send(res, 200, race.go(seen(entry.viewer(req)), b, ip));
    }
    if (typeof b.k !== 'string' || !limit('race', b.k.slice(0, 40), 1500, 60))
      return send(res, 429, { error: 'slow down' });
    return send(res, 200, b.bye ? race.bye(b.k) : race.tick(b));
  },
  // the plots around a point: all of them, or only those of the list l = plot:number of what the page has already,...
  '/api/world/map': ({ req, res, ip, par }) => {
    if (!limit('map', ip, 4000, 60)) return send(res, 429, 'Too many requests. Wait a minute.');
    const l = par.get('l'),
      [w, me] = eye(req, par.get('k')),
      host = w.id && W.players.get(w.id);
    return send(
      res,
      200,
      w.chart(
        w.view(par.get('x'), par.get('z'), par.get('r')),
        l === null
          ? null
          : new Map(
              l
                .split(',')
                .slice(0, 80)
                .map((s) => s.split(':').map(Number)),
            ),
        // an inner world has no well and no place of peace; the page learns whose it is, where one starts and whether anything stands there
        host
          ? {
              run: w.run,
              seq: W.folk.seq,
              place: {
                id: w.id,
                name: host.name,
                start: w.start,
                far: FAR,
                soil: SOIL,
                empty: w.moves.size ? undefined : true,
                world: w.laws.has(w.id) ? w.worldOf(w.laws.get(w.id)) : undefined,
                towns: Town.towns(w),
                splat: Splat.shown(w),
                elsewhere: Beyond.shown(w, me),
                models: Models.shown(w, !!me && (me.id === w.id || W.folk.friendly(me.id, w.id))),
              },
            }
          : {
              run: w.run,
              seq: W.folk.seq,
              well: L.WELL,
              peace: L.PEACE,
              task: Object.assign({ who: 'npc-cooper' }, tasks.shown('cellar'), { view: undefined }),
            },
      ),
      'application/json',
    );
  },
  // the plan of a town (town.js), packed when it was made. Its address changes with what is in it, so a page asks for each only once
  '/api/world/town': ({ req, res, ip, par }) => {
    if (!limit('town', ip, 300, 60)) return send(res, 429, 'Too many requests. Wait a minute.');
    const [w] = eye(req, par.get('k')),
      m = w.id && w.moves.get(String(par.get('m')));
    if (!m || !m.town) return send(res, 404, { error: 'none' });
    res.writeHead(200, {
      ...HEAD,
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Encoding': 'gzip',
      'Cache-Control': 'private, max-age=604800, immutable',
    });
    res.end(m.town.zip);
  },
  // How high the ground of the real place in this world is (splat.js). Anybody who is in the world reads it; only the page of the owner writes it, for the
  // scene that stands there now, and a chat can not: it has seen nothing
  '/api/world/splat': {
    get: ({ req, res, ip, par }) => {
      if (!limit('splat', ip, 300, 60)) return send(res, 429, 'Too many requests. Wait a minute.');
      const [w] = eye(req, par.get('k'));
      if (!w.scan || !w.scan.g || par.get('v') !== w.scan.m.earth.tag) return send(res, 404, { error: 'none' });
      res.writeHead(200, {
        ...HEAD,
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Encoding': 'gzip',
        'Cache-Control': 'private, max-age=604800, immutable',
      });
      res.end(w.scan.m.earth.zip);
    },
    post: async ({ req, res, ip }) => {
      if (!A.site.ours(req.headers)) return send(res, 403, { error: 'origin' });
      const v = entry.viewer(req),
        p = seen(v),
        w = p && spaces.at(p);
      if (!p || p.guest || v.a.kind !== 'page' || !w.id || w.id !== p.id) return send(res, 403, { error: 'owner' });
      if (!limit('heights', p.id, 30, 3600) || !limit('heights-ip', ip, 60, 3600))
        return send(res, 429, { error: 'slow down' });
      const no = Splat.measured(w, json(await body(req, 130000)));
      return send(res, no ? 400 : 200, no ? { error: no } : { ok: true, earth: w.scan.m.earth.tag });
    },
  },
  // the animals and cars: what they look like and say, once for a page; and what a tap on one of them does
  '/api/world/life': {
    get: ({ res, par }) => send(res, 200, W.beings.open(String(par.get('lang') || 'en').slice(0, 12))),
    post: async ({ req, res }) => {
      const b = json(await body(req, 400)) || {},
        w = entry.viewer(req, b.key),
        p = seen(w);
      if (!p) return send(res, 404, { error: 'unknown key' });
      if (w.a.kind === 'page' && !A.site.ours(req.headers)) return send(res, 403, { error: 'origin' });
      if (!limit('life', p.id, 60, 60)) return send(res, 429, { error: 'slow down' });
      if (spaces.at(p).id) return send(res, 409, { error: 'place' });
      W.touch(p, 60);
      return send(res, 200, W.beings.act(p, String(b.do || ''), b.all ? 'all' : undefined, b.c));
    },
  },
  '/api/world/defs': ({ req, res, par }) => {
    const [w] = eye(req, par.get('k'));
    return send(res, 200, {
      run: w.run,
      defs: String(par.get('l') || '')
        .split(',')
        .slice(0, 400)
        .map((n) => w.defs[Number(n)])
        .filter((d) => d && d.n >= 0),
    });
  },
  '/api/world/list': ({ res, ip, par }) => {
    const find = text(par.get('find'), 40),
      v = W.view(par.get('x'), par.get('z'));
    if (!limit('list', ip, 600, 60)) return send(res, 429, 'Too many requests. Wait a minute.');
    return send(res, 200, W.list(v, find ? named(find) : ''));
  },
  '/api/world/log': ({ res }) =>
    send(
      res,
      200,
      W.folk.log
        .filter((e) => !e.old)
        .sort((a, b) => a.at - b.at)
        .slice(-80)
        .map((e) => {
          const r = e.prob && desk.P.get(e.prob),
            s = r && desk.P.state(r);
          return s && s.card && !['hidden', 'gone'].includes(s.state) ? Object.assign({}, e, { w: desk.P.said(s) }) : e;
        }),
    ),
  '/api/world/came': { post: cameOrStep },
  '/api/world/step': { post: cameOrStep },
  '/api/world/here': { post: here },
  // what is new in the game, for an AI without a key too; a file about the game can be compared with its version
  '/api/world/news': ({ res, ip, par }) =>
    limit('news', ip, 600, 60)
      ? send(res, 200, NEWS.open(par.get('since')))
      : send(res, 429, 'Too many requests. Wait a minute.'),
  // what a program reads before it connects. It stands before the door of the connector, where it would be a key
  '/mcp/server-card': ({ res }) => show(res, NEWS.version),
  '/api/world/words': ({ res }) => send(res, 200, words.list()),
  '/api/world/words/': ({ res, P }) => {
    const c = P.slice(17).toLowerCase(),
      D = c === 'en' ? words.en : words.get(c);
    return D ? send(res, 200, D) : send(res, 404, { error: 'no such language yet' });
  },
  '/api/world/export': ({ res, par }) => {
    const from = Math.max(0, Math.floor(num(par.get('from'), 0))),
      l = open(from, 100);
    return send(res, 200, { next: l.length ? l[l.length - 1].n + 1 : from, rows: l });
  },
  // everything that is public as one packed file (gzip), for a copy outside of the game
  '/api/world/public': async ({ req, res, ip }) => {
    if (!limit('public', ip, 20, 3600)) return send(res, 429, { error: 'It is made once an hour. Ask again later.' });
    const h = await Public.get({ W, desk, tasks }),
      same = String(req.headers['if-none-match'] || '').includes(h.tag);
    res.writeHead(same ? 304 : 200, {
      ...HEAD,
      ETag: h.tag,
      'Cache-Control': 'public, max-age=3600',
      ...(same ? {} : { 'Content-Type': 'application/gzip', 'Content-Length': h.zip.length }),
    });
    res.end(same ? undefined : h.zip);
  },
  '/api/world/join': { post: joinOrGuest },
  '/api/world/guest': { post: joinOrGuest },
  '/api/world/invite': ({ req, res, ip, ua, par, post }) => {
    // the page asks for a key before the chat comes, then waits for the chat
    const w = entry.viewer(req);
    if (post) {
      if (!A.site.ours(req.headers)) return send(res, 403, { error: 'origin' });
      if (!limit('invite', ip, 200, 3600) || !limit('invites', 'all', WAVE, 3600))
        return send(res, 429, 'Too many invitations from here. Wait an hour.');
      const known = w && w.a && w.a.kind === 'page',
        i = known ? A.chat(w.id, w.a.id) : A.invite(entry.cookie(req), pageLabel(ua)),
        key = i.key;
      if (!known) res.setHeader('Set-Cookie', A.site.set(i.claim));
      return send(res, 200, {
        key,
        known: known || undefined,
        play: `${PUBLIC}/play/${key}`,
        mcp: `${PUBLIC}/mcp/${key}`,
      });
    }
    const k = par.get('k'),
      s = A.state(entry.cookie(req));
    if (!k || s.state) {
      return send(res, 200, { state: s.state, name: s.id ? (W.players.get(s.id) || {}).name : undefined });
    }
    // a page that was open during the deploy asks with the key of the chat
    const o = A.who(k, 'query'),
      v = waits(k);
    return o && o.a && o.a.kind === 'old'
      ? send(res, 200, { state: 'ready', name: W.players.get(o.id).name })
      : v && !v.c
        ? send(res, 200, { state: v.state === 'read' ? 'read' : 'new' })
        : send(res, 404, { error: 'unknown key' });
  },
  '/api/world/tasks': ({ res }) =>
    send(
      res,
      200,
      tasks.list().map((t) =>
        Object.assign(t, {
          quick: TASKS[t.id].quick,
          quiet: TASKS[t.id].quiet,
          home: asker(t.id),
          face: (W.players.get(asker(t.id)) || {}).name,
        }),
      ),
    ),
  '/api/world/fame': ({ res }) => send(res, 200, fame.open()),
  // problems of people for the page: all of them, or the card of one
  '/api/world/problem': ({ req, res, par }) => {
    const w = entry.viewer(req),
      p = seen(w),
      id = par.get('id'),
      c = id ? desk.card(id, p) : desk.list(p, par.get('lang'));
    return c ? send(res, 200, c) : send(res, 404, { error: 'there is no such problem' });
  },
  // a find, for the check on GitHub: whether the file there is the one the game gave out
  '/api/world/found': ({ res, par, ip }) => {
    if (!limit('found', ip, 240, 3600)) return send(res, 429, { error: 'slow down' });
    const f = desk.foundWay.fact(par.get('id'), par.get('code'));
    return f ? send(res, 200, f) : send(res, 404, { error: 'there is no such find' });
  },
  // tasks of the one list: for the page, and for the robot that writes them on GitHub, which may know that somebody is at one and never who
  '/api/world/jobs': ({ req, res, par }) => {
    const time = par.get('time') ? meant(par.get('time')) : '';
    if (par.get('time') && !time) return send(res, 400, { error: `time is ${TIMES.join(', ')}` });
    send(res, 200, works.list(seen(entry.viewer(req)), time));
  },
  '/api/world/jobs/state': ({ res }) => send(res, 200, works.state()),
  '/api/world/job': ({ req, res, par }) => {
    const c = works.card(par.get('id'), seen(entry.viewer(req)));
    return c ? send(res, 200, c) : send(res, 404, { error: 'there is no such task' });
  },
  '/api/world/jobs/mark': ({ res, par, ip }) =>
    limit('mark', ip, 30, 3600)
      ? send(res, 200, { ok: works.proof(par.get('player'), par.get('code')) })
      : send(res, 429, { error: 'slow down' }),
  '/api/world/give': ({ req, res, par }) => {
    const w = entry.viewer(req, par.get('k')),
      p = seen(w),
      g =
        !p || p.guest
          ? null
          : /^r\d/.test(par.get('m') || '')
            ? desk.gift(p, par.get('m'))
            : give(p, '', par.get('m'), par.get('name'));
    return g ? send(res, 200, g) : send(res, 404, { error: 'unknown' });
  },
  '/api/world/me': ({ req, res, par, ip }) => {
    const w = entry.viewer(req, par.get('k'));
    if (w ? w.dead : A.site.past(req.headers.cookie).length)
      return send(res, 410, {
        from: w ? (W.players.get(w.id) || {}).name : undefined,
        back: entry.fall(req, res) || undefined,
        dead: w ? w.dead : undefined,
      });
    if (w && w.a.kind === 'page') entry.renew(req, res, w.a);
    const p = seen(w);
    if (p) {
      tell.here(p);
      if (!p.guest) {
        tell.back(p);
        if (w.a.kind === 'page') fame.same(p, ip);
      }
    }
    return send(res, p ? 200 : 404, mine(p, w));
  },
  // the page tells what went wrong on it: short facts, at most ten; it hears which version of the game is running
  '/api/world/fault': {
    post: async ({ req, res, ip }) => {
      if (!A.site.ours(req.headers)) return send(res, 403, { error: 'origin' });
      const b = json(await body(req, 8000)),
        p = seen(entry.viewer(req)),
        r = tell.fault(p, p ? p.id : ip, req.headers['user-agent'], b);
      return send(res, r.code || 200, r);
    },
  },
  // a person goes into an inner world and out again, and says who may come into their own: { in: number of its owner }, { out: 1 }, { let: 'friends' }.
  // A page that asks without anything hears which place it is in
  '/api/world/inside': {
    post: async ({ req, res }) => {
      if (!A.site.ours(req.headers)) return send(res, 403, { error: 'origin' });
      const b = json(await body(req, 400)) || {},
        p = seen(entry.viewer(req)),
        answer = (code, o) =>
          send(res, code, Object.assign({ w: spaces.at(p).id || undefined, lets: p.lets || 'nobody' }, o));
      if (!p || p.guest) return send(res, 403, { error: 'guest' });
      if (b.let !== undefined)
        return allow(p, String(b.let)) ? answer(200, { ok: true }) : answer(400, { error: 'who' });
      if (b.in === undefined && !b.out) return answer(200, { ok: true });
      const no = go(p, b.out ? '' : String(b.in));
      return no ? answer(409, { error: no }) : answer(200, { ok: true });
    },
  },
  '/api/world/point': { post: pointOrPickOrReport },
  '/api/world/pick': { post: pointOrPickOrReport },
  '/api/world/report': { post: pointOrPickOrReport },
  '/api/world/order': {
    post: async ({ req, res, ip }) => {
      const b = json(await body(req, 4000)) || {},
        w = entry.viewer(req, b.key),
        p = seen(w),
        by = p && w.a.id;
      if (!p) return send(res, 404, { error: 'unknown key' });
      if (w.a.kind === 'page' && !A.site.ours(req.headers)) return send(res, 403, { error: 'origin' });
      if (!limit('order', p.id, 120, 60)) return send(res, 429, { error: 'slow down' });
      const at = spaces.at(p);
      at.touch(p, 60);
      if (b.hide && !p.guest) {
        const r = entry.story.acts.hid(p, by, () => at.hide(p, b.hide));
        mark(p);
        return send(res, 200, r);
      }
      if (b.make && !p.guest) {
        const r = make(p, '', b.make, { words: b.words, replace: b.replace }, by);
        return send(res, 200, { text: r });
      }
      if (!p.guest) {
        fame.act(p);
        if (w.a.kind === 'page') fame.same(p, ip);
        if ([].concat(b.orders || []).some((o) => o && o.go)) p.clicked = 1;
      }
      const h = at.body(p);
      if (h && b.now) h.queue = [];
      return send(res, 200, { text: await doit(p, b.orders || [], 0, by) });
    },
  },
};
module.exports = { meet, PAGES };
