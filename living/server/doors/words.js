// What every word of an AI does. What the game says about a word stands in tools.js under the same name; here is one row for each, and both
// doors are made from it: the tools of a connector (/mcp) and the addresses (/w/<key>/<word>). A new word is an entry there and a row here.
//
// c, who asks: { p, key, base, by, ip, w } the player, their key, the address their words begin with, the access that speaks, the address on
// the net, the access itself.
// x, the address of the word: { at, get(name), raw } what stands behind the word, what stands behind the question mark, the body.
//
//   does(c, a)   the answer to a, the arguments of the tool. Nothing found: null, and then none says so
//   from(x)      the same arguments, read from an address
//   tool(c, a)   only when the tool answers otherwise than does
//   ask(c, x)    only when a GET answers otherwise than does. An answer is a text, a picture { png, text }, or [status, text, type]
//   send(c, x)   what a POST does. Without it a POST is read as a GET; without does and ask a GET is refused
//   news         'before' a page that is read, 'after' a deed: where the AI hears what is new in the game
//   quiet        the page of the player does not say "Your AI is at work": something is only looked up, or written to the keepers
//   type         what an address sends the page as, when it is not plain text
//   file(a)      true when the answer to a is a file: the news do not belong into it
//   most         how many letters a body may have, when it is not the length of a move
'use strict';
const { L, num, clamp, lev, pt } = require('../laws.js'),
  { PUBLIC } = require('../where.js'),
  { limit } = require('../limit.js'),
  { q, named, lost, LOST } = require('../say.js'),
  { letters, bytes, json } = require('./letters.js'),
  { PAGES } = require('./tools.js'),
  { chapter, guide, newsPage } = require('./hello.js'),
  { Ideas } = require('../ideas.js'),
  { Tell } = require('../tell.js'),
  { look, around, photo, mine, realm, places, nobody } = require('../look.js'),
  { make, doit, hidden, gone } = require('../deeds.js'),
  { page: can } = require('../can.js'),
  { inside, within, onward, line } = require('../inside.js'),
  { job, listed, solve, answerUp, problem, topped, upNext } = require('../solving.js'),
  { rename } = require('../names.js'),
  { openCode, give, giving, answered, shelf } = require('../giving.js'),
  { mark } = require('../save.js'),
  Parcel = require('../parcel.js'),
  Mechanics = require('../mechanics.js');
const PAGE = 'text/markdown',
  LONG = 1100000;
const noJson = (example) => [400, 'The body must be JSON. Example: ' + example];
const halves = (s) => String(s || '').split('/');
// the answer to the one question next asks about the map of the game (path.js, MECH)
function unasked(p, answer) {
  const never = /never/i.test(String(answer));
  if (never) {
    p.mech = Object.assign({ at: Date.now() }, p.mech, { never: 1 });
    mark(p);
  }
  return never
    ? 'DONE. It is kept: next does not ask about changing the game any more. When they bring it up themselves, help with joy.'
    : 'DONE. Nothing needs to be kept: next asks this only once.';
}
// a deed that was refused is no 200
const done = (t, type) => [t.startsWith('NOT') ? 400 : 200, t, type];

// what is there, and what comes next
function seeing(G) {
  const { spaces, fame, entry, links, mark } = G;
  // pictures in a minute. One costs about 16 ms of the machine (measured, 40 worlds), so all of them together may take a quarter of it.
  // Nobody takes them away from the others: not one player, not one home, not one address (the chats of many people come through the few
  // addresses of one company, so that one is wide). Who is refused is not counted further on
  const PICTURES = { player: 16, home: 120, address: 300, all: 900 },
    SLOWLY =
      'Wait a moment: too many pictures at once from here. In a minute it goes on; look says in words what stands where.';
  const picture = (c) =>
    limit('photo', c.p.id, PICTURES.player, 60) &&
    limit('photo-home', fame.roof(c.p), PICTURES.home, 60) &&
    limit('photo-from', c.ip || '', PICTURES.address, 60) &&
    limit('photos', 'all', PICTURES.all, 60);
  // the link of their world, once a week (links.js)
  const linked = (p) => {
    const t = links.told(p);
    if (t) mark(p);
    return t;
  };
  const shotAt = (x) => Object.fromEntries(['x', 'z', 'r', 'level', 'view', 'field'].map((k) => [k, x.get(k)]));
  return {
    rules: { tool: (c, a) => chapter(c.key, a.part, guide(c.key)) },
    news: {
      quiet: true,
      type: PAGE,
      from: (x) => ({ since: x.get('since') || x.at }),
      does: (c, a) => newsPage(c.key, a.since),
      send: () => [405, 'Read news with GET.'],
    },
    next: {
      news: 'before',
      quiet: true,
      from: (x) => ({ again: x.get('again'), done: x.get('done') }),
      does: (c, a) => {
        if (a.done && c.p.left) {
          delete c.p.left;
          mark(c.p);
        }
        return (
          entry.tell(c.p, c.by) +
          G.drafts.stopped(c.p) +
          (spaces.at(c.p).id ? onward(c.p, c.key) : line(c.p) + upNext(c.p, c.key, a.again) + linked(c.p))
        );
      },
    },
    look: {
      news: 'before',
      quiet: true,
      from: (x) => ({
        x: x.get('x') === null ? undefined : x.get('x'),
        z: x.get('z'),
        r: x.get('r'),
        level: x.get('level') === null ? undefined : x.get('level'),
        all: x.get('all'),
      }),
      does: (c, a) => {
        const o = Object.assign({ key: c.key }, a);
        return spaces.at(c.p).id ? within(c.p, o) : topped(c.p, c.key, line(c.p) + look(c.p, o));
      },
    },
    around: {
      news: 'before',
      quiet: true,
      ask: (c, x) => {
        const w = spaces.at(c.p),
          h = w.home(c.p),
          to = pt([x.get('x') || h[0], x.get('z') || h[1]]) || h,
          r = Math.round(clamp(num(x.get('r'), 14), 3, 24));
        return around(c.p, Math.round(to[0]), Math.round(to[1]), r, lev(x.get('level'), 0), w);
      },
    },
    photo: {
      quiet: true,
      tool: (c, a) => (picture(c) ? photo(c.p, a) : 'NOT DONE. ' + SLOWLY),
      ask: async (c, x) => {
        if (!picture(c)) return [429, SLOWLY];
        const r = await photo(c.p, shotAt(x));
        return x.get('about') ? r.text : r;
      },
    },
    me: { quiet: true, ask: (c) => [200, mine(c.p, c.w)] },
    world: {
      news: 'before',
      quiet: true,
      from: (x) => ({ name: x.at ? letters(bytes(x.at)) : x.get('name') }),
      does: (c, a) => realm(c.p, named(a.name)),
      none: (c, a) => nobody(a.name, c.p),
    },
    worlds: {
      news: 'before',
      quiet: true,
      from: (x) => ({ find: x.at || x.get('find') }),
      does: (c, a) => places(c.p, a.find),
    },
    fame: {
      news: 'before',
      quiet: true,
      does: (c) => {
        c.p.sawFame = Date.now();
        mark(c.p);
        return fame.page(c.p, q);
      },
    },
  };
}

// building and doing
function building(G) {
  const { W, spaces, way, entry, ground, drafts } = G;
  // .5, 'text' and {x: 1} are fine too: what is not strict JSON is read as data inside the player's own cage
  const loose = (p, s) => {
    const j = json(s);
    if (j) return j;
    try {
      return JSON.parse(W.cage(p.id).run('JSON.stringify((' + s + '))', 30));
    } catch (e) {
      return null;
    }
  };
  return {
    make: {
      news: 'after',
      // a draft is built where it was meant to stand (drafts.js)
      wakes: (s, c, a) => {
        const d = a.draft && drafts.get(c.p.id, a.draft);
        return d ? [s, d.replace, { at: spaces.may(c.p, d.w) ? d.w : '' }] : s;
      },
      tool: (c, a) => make(c.p, c.key, a.code, a, c.by),
      send: (c, x) => {
        const o = Object.fromEntries(
          ['words', 'price', 'in', 'field', 'use', 'draft', 'left'].map((k) => [k, x.get(k)]),
        );
        return done(make(c.p, c.key, x.raw, Object.assign(o, { replace: x.get('replace') || x.at }), c.by));
      },
    },
    do: {
      news: 'after',
      wakes: (s) => /paint|\\u/i.test(s) && 'all', // it goes over everything they have built
      tool: (c, a) => doit(c.p, a.orders, 20, c.by),
      send: async (c, x) => {
        const b = loose(c.p, x.raw);
        return b && typeof b === 'object'
          ? doit(c.p, b, num(x.get('wait'), 20), c.by)
          : noJson('[{"go":[80,60]},{"dig":[82,61]}]');
      },
    },
    hide: {
      news: 'after',
      tool: (c, a) => hidden(c.p, a, c.by),
      send: (c, x) => {
        const b = loose(c.p, x.raw);
        return b && typeof b === 'object' ? hidden(c.p, b, c.by) : noJson('{"x":80,"z":60,"name":"Golden pie"}');
      },
    },
    remove: {
      news: 'after',
      wakes: (s) => s,
      tool: (c, a) => gone(c.p, a.move, a, c.by),
      send: (c, x) => {
        const o = { level: x.get('level'), kind: x.get('kind'), thing: x.get('thing') };
        return gone(c.p, x.at || x.raw.trim(), o, c.by);
      },
    },
    // what was taken away, and the moves that were refused; bin/d3 is the code of one of these
    bin: {
      news: 'before',
      quiet: true,
      from: (x) => ({ draft: x.at }),
      does: (c, a) => (a.draft ? drafts.code(c.p, a.draft) : entry.binPage(c.p, c.key) + drafts.page(c.p)),
    },
    back: {
      news: 'after',
      wakes: (s, c, a) => ['all', entry.came(c.p, s, a.state)],
      tool: (c, a) => entry.back(c.p, c.by, a.move, a.state),
      ask: (c, x) => done(entry.statesPage(c.p, c.key, String(x.at || ''))),
      send: (c, x) => done(entry.back(c.p, c.by, x.at || x.raw)),
    },
    code: {
      wakes: (s) => s,
      ask: (c, x) => {
        const m = spaces.thing(x.at || '', c.p);
        if (!m || m.p !== c.p.id) return [404, 'You have no such move.'];
        way.like(c.p, 'code', 0.3);
        return m.code;
      },
    },
    can: { news: 'before', quiet: true, does: (c) => can(c.base), type: PAGE },
    // the inner worlds: POST inside goes into the own one, inside/world12 into that of somebody else, inside/out comes back, inside/let/friends lets them in
    inside: {
      news: 'after',
      does: (c, a) => inside(c.p, c.key, a),
      ask: async (c) => [200, await inside(c.p, c.key), PAGE],
      send: async (c, x) => {
        const [a, b] = halves(x.at || x.raw.trim());
        return done(
          await inside(
            c.p,
            c.key,
            a === 'let'
              ? { act: 'let', who: b }
              : a === 'out'
                ? { act: 'out' }
                : { act: 'in', world: a === 'in' ? b : a },
          ),
        );
      },
    },
    // the whole inner world as files (GET save, save/all, save/moves/01-x.js), and one of them back into it (POST save)
    save: {
      news: 'after',
      wakes: () => 'own',
      most: L.INNER.code + 40000,
      tool: (c, a) =>
        a.bring
          ? 'NOT DONE. This tool only shows. Call bring with file: the whole text of the file.'
          : Parcel.often(c.p, a.file) ||
            (a.file
              ? Parcel.file(c.p, String(a.file)) || 'NOT DONE. There is no such file. save without anything lists them.'
              : Parcel.page(c.p, c.base)),
      ask: (c, x) => {
        const no = Parcel.often(c.p, x.at);
        if (no) return [429, no];
        if (!x.at) return [200, Parcel.page(c.p, c.base), PAGE];
        const f = Parcel.file(c.p, x.at);
        return f ? [200, f, x.at === 'all' ? 'application/json' : 'text/plain'] : [404, 'There is no such file.'];
      },
      send: (c, x) => done(Parcel.bring(c.p, x.raw, c.by)),
      file: (a) => !!a.file,
    },
    bring: {
      news: 'after',
      wakes: () => 'own',
      tool: (c, a) => Parcel.bring(c.p, a.file, c.by),
    },
    field: {
      quiet: true,
      tool: (c, a) => ground.order(c.p, c.key, a.act, a.field, c.by),
      ask: (c) => done(ground.page(c.p, c.key), PAGE),
      send: (c, x) => {
        const [a, b] = halves(x.at);
        return done(
          a === 'buy' ? ground.order(c.p, c.key, 'buy', b, c.by) : ground.order(c.p, c.key, b || 'back', a, c.by),
          PAGE,
        );
      },
    },
  };
}

// who the player is, and the way in
function person(G) {
  const { entry } = G;
  return {
    name: {
      news: 'after',
      tool: (c, a) => rename(c.p, a.name, c.by),
      send: (c, x) => {
        const j = json(x.raw),
          s = x.raw
            .trim()
            .replace(/^name=/, '')
            .replace(/^"(.*)"$/, '$1');
        return done(rename(c.p, j && typeof j === 'object' ? j.name : s, c.by));
      },
    },
    door: {
      quiet: true,
      tool: (c) => entry.door(c.p, c.by),
      send: (c) => done(entry.door(c.p, c.by)),
    },
  };
}

// the problems of the game and of people
function problems(G) {
  const { desk, finds, works, solved } = G;
  function jobAt(c, k, act) {
    const t = job(c.p, c.key, k === 'drop' ? '' : k, act, c.by);
    return [t.startsWith('NOT') ? 404 : 200, t, PAGE];
  }
  // problem/r12/look: the number, what is done with it, and the number of a result
  const ACTS = 'take drop look result check solved step still stake withdraw report'.split(' ');
  function problemAt(c, x, post) {
    const l = halves(x.at).filter(Boolean),
      id = /^r?\d+$/.test(l[0] || '') ? l.shift() : '',
      act = l[0] || (post ? (id ? 'change' : 'new') : ''),
      b = x.raw.trim() ? json(x.raw) : {};
    if (x.raw.trim() && lost(x.raw)) return [400, LOST];
    if (!post && ACTS.includes(act)) return [405, `Send problem/${id || 'r12'}/${act} with POST.`];
    if (act === 'give' && x.get('file')) {
      const f = desk.file(c.p, id, l[1]);
      return f ? [200, f.text, 'text/plain'] : [404, 'There is no such file.'];
    }
    return done(problem(c.p, c.key, id, act, l[1], b, c.by, c.ip), PAGE);
  }
  // job/known/two-equal-news/take: a task of the one list, and what is done with it
  function listAt(c, x, post) {
    const m = /^(?:((?:known|job|task|problem|note)\/[\w-]+)|([\w-]+))?(?:\/(\w+))?$/.exec(
        String(x.at || '').replace(/^\/+|\/+$/g, ''),
      ),
      id = m ? m[1] || m[2] || '' : x.at,
      act = m && m[3] ? m[3] : post ? 'take' : '';
    if (!post && act && act !== 'long') return [405, `Send job/${id}/${act} with POST.`];
    if (!post && x.get('file')) {
      const f = works.file_(c.p, id);
      return f ? [200, f, PAGE] : [404, 'There is no such task.'];
    }
    const j = ['change', 'mark', 'long', 'again'].includes(act) ? json(x.raw) || {} : {},
      shell = x.get('terminal');
    if (lost(j.note, j.tested, j.part, j.tried, j.found, j.next, j.how)) return [400, LOST];
    const t = listed(
      c.p,
      c.key,
      id,
      act,
      ['mark', 'again'].includes(act) ? j : x.raw,
      shell === null ? undefined : !/^(0|false|no)$/i.test(shell),
      x.get('time'),
      act === 'long' && post ? (j.hours === undefined ? null : j.hours) : undefined,
    );
    return [t.startsWith('NOT') ? (/no such task/.test(t) ? 404 : 400) : 200, t, PAGE];
  }
  // solved/r12/too: which one, and what is said about it
  const solvedAt = (c, x, post) => {
    const l = halves(x.at).filter(Boolean),
      act = ['off', 'on'].includes(l[l.length - 1]) || l[1] ? l.pop() : '';
    if (act && !post) return [405, `Send solved/${[...l, act].join('/')} with POST.`];
    // a record has a / in its name: task/labs303
    return done(
      solved.say(c.p, `${c.base}`, l.join('/'), act, {
        find: x.get('find'),
        area: x.get('area'),
        table: x.get('table'),
      }),
      PAGE,
    );
  };
  return {
    solved: {
      quiet: true,
      tool: (c, a) => solved.say(c.p, `${c.base}`, String(a.id || ''), a.act || '', a),
      ask: (c, x) => solvedAt(c, x, false),
      send: (c, x) => solvedAt(c, x, true),
    },
    job: {
      most: 200000,
      tool: (c, a) => {
        const change = { note: a.note, tested: a.tested, files: a.files, links: a.links },
          said = {
            change,
            mark: { part: a.part, tried: a.tried, found: a.found, next: a.next, stop: a.stop },
            again: { mark: a.mark, same: a.same, how: a.how },
          }[a.act];
        return lost(a.note, a.tested, a.part, a.tried, a.found, a.next, a.how)
          ? LOST
          : listed(c.p, c.key, a.job, a.act, said, a.terminal, a.time, a.hours);
      },
      ask: (c, x) => listAt(c, x, false),
      send: (c, x) => listAt(c, x, true),
    },
    task: {
      news: 'after',
      tool: (c, a) => job(c.p, c.key, a.task, a.act),
      ask: (c, x) => jobAt(c, halves(x.at)[0], ''),
      send: (c, x) => {
        const [k, act] = halves(x.at);
        return jobAt(c, k, k === 'drop' ? k : act || 'take');
      },
    },
    solve: {
      news: 'after',
      most: LONG,
      tool: (c, a) => {
        const own = a.answer && typeof a.answer === 'object';
        return solve(c.p, a.task || (a.points ? 'cellar' : ''), own ? a.answer : a, c.key, c.by);
      },
      send: (c, x) => {
        const b = json(x.raw);
        if (!b || typeof b !== 'object')
          return noJson('the object that GET task/ID asks for, for example {"n":37,"points":[[0,0],[1,0]]} for cellar');
        const id = x.at || (b.n && b.points ? 'cellar' : '');
        return done(
          id ? solve(c.p, id, b, c.key, c.by) : 'NOT DONE. Say which task: POST .../solve/ID. GET task lists them all.',
        );
      },
    },
    problem: {
      news: 'after',
      most: 60000,
      tool: (c, a) => problem(c.p, c.key, a.problem, a.act, a.result, a.data, c.by),
      ask: (c, x) => problemAt(c, x, false),
      send: (c, x) => problemAt(c, x, true),
    },
    find: {
      tool: (c, a) =>
        a.task ? answerUp(c.p, c.key, String(a.task), a.no ? 'no' : a.field, c.by) : finds.page(c.p, c.key, PUBLIC),
      ask: (c) => done(finds.page(c.p, c.key, PUBLIC), PAGE),
      send: (c, x) => {
        const [id, where] = halves(x.at);
        return done(id ? answerUp(c.p, c.key, id, where, c.by) : finds.page(c.p, c.key, PUBLIC), PAGE);
      },
    },
  };
}

// the open code: library, words of the page, the map of the game
function open(G) {
  const { words, fame, keepWords } = G;
  function spoken(p, code, b) {
    if (!limit('words', p.id, 120, 3600)) return 'NOT DONE. 120 packs of words an hour is the limit.';
    const r = words.put(p, code, b);
    if (r.error) return 'NOT DONE. ' + r.error;
    if (r.n || r.wait) {
      keepWords();
      mark(p);
      fame.first(p, 'words');
    }
    const bad = r.bad.length ? `\nNot taken (${r.bad.length}): ${r.bad.slice(0, 30).join('; ')}` : '';
    return `${r.name}: ${r.n} words taken${r.same ? `, ${r.same} were already the same` : ''}${r.wait ? `, ${r.wait} wait: another player translated them before, they change when one more player from another house sends the same (both have to be here for three days)` : ''}. ${Math.round(r.share * 100)} % of the page speaks ${r.name} now.${bad}\nThe player sees it at once: ${PUBLIC}/world/?lang=${r.code}  (everybody finds it behind the round button with the name of the language). ${r.share >= 1 ? 'It is complete. ' : 'What is still missing: GET words/' + r.code + '. '}`;
  }
  return {
    library: {
      news: 'before',
      from: (x) => ({ id: x.at, find: x.get('find') }),
      does: (c, a) => shelf(c.p, c.key, a.id, a.find),
      none: () => 'There is no such thing in the library.',
      file: (a) => !!a.id,
    },
    give: {
      news: 'after',
      tool: (c, a) =>
        a.answer
          ? answered(c.p, a.answer)
          : giving(c.p, c.key, a.move, a.name, c.by) || 'NOT DONE. The player has no such move.',
      ask: (c, x) => {
        const file = x.get('file') || x.get('json'),
          g = file ? give(c.p, c.key, x.at, x.get('name')) : giving(c.p, c.key, x.at, x.get('name'), c.by);
        if (!g) return [404, 'You have no such move.'];
        return file && !x.get('json') ? [200, g.file, 'text/javascript'] : [200, g];
      },
      send: (c, x) => done(answered(c.p, x.at || x.raw)),
    },
    github: { does: (c) => openCode(c.p, c.key, c.by) },
    words: {
      news: 'after',
      tool: (c, a) =>
        a.words
          ? spoken(c.p, a.language, typeof a.words === 'string' ? json(a.words) : a.words)
          : words.page(a.language, c.base, PUBLIC),
      ask: (c, x) => {
        if (!x.get('file')) return [200, words.page(x.at, c.base, PUBLIC), PAGE];
        const f = words.file(x.at);
        return f ? [200, f] : [404, 'There is no such language yet.'];
      },
      send: (c, x) => done(spoken(c.p, x.at, json(x.raw))),
    },
    mechanics: {
      news: 'before',
      quiet: true,
      type: PAGE,
      from: (x) => ({ part: x.at }),
      does: (c, a) =>
        a.answer
          ? 'NOT DONE. This tool only shows. They do not want to be asked about changing the game? Call wish with answer "never".'
          : a.part
            ? Mechanics.page(a.part, c.base)
            : Mechanics.front(c.base),
      none: (c, a) => Mechanics.none(a.part),
      send: (c, x) => [200, unasked(c.p, x.raw)],
    },
  };
}

// something is broken, missing, or good
function toKeepers(G) {
  const { tell, entry, works } = G;
  // what is broken, what is missing, what somebody thinks of the game: tell.js. A wish keeps its old address
  // by: the access that writes, so that the diary knows whose words they are
  function told(p, key, how, o, by) {
    const part = o.part ? Mechanics.part(o.part) : null;
    if (o.part && !part) return 'NOT DONE. ' + Mechanics.none(o.part);
    const write = (kind, s, n) =>
        entry.story.acts.noted(p, by || '', () =>
          tell.tell(p, key, part && kind === 'wish' ? 'mechanic' : kind, s, n, part ? part.id : undefined),
        ),
      base = `${PUBLIC}/w/${key}`,
      [a, b, c] = String(o.at || '').split('/'),
      t =
        o.terminal === undefined || o.terminal === null || o.terminal === ''
          ? undefined
          : !/^(0|false|no)$/i.test(String(o.terminal));
    if (how === 'broken') return tell.broken(p, key);
    if (o.body && lost(o.body)) return LOST;
    if (how === 'write') return write(a, o.body);
    if (a === 'help') return c === 'no' || (b && o.answer) ? tell.skip(p, b) : tell.help(p, b, base, t);
    if (!a) return tell.list(p, base);
    if (b === 'no' || o.answer) return tell.no(p, a);
    return o.body ? write('', o.body, a) : o.wish && !Ideas.get(p, a) ? null : tell.page(p, a, base, t);
  }
  const wish = (p, key, s, by, part) => told(p, key, 'write', { at: 'wish', body: s, part }, by),
    wishes = (p, key, n) =>
      n ? told(p, key, 'read', { at: String(n).split('/')[0], wish: 1 }) : Ideas.list(p, `${PUBLIC}/w/${key}`, q);
  function telling(c, a) {
    const x = { terminal: a.terminal, answer: a.answer },
      w = a.title || a.text ? JSON.stringify({ title: a.title, text: a.text, said: a.said }) : '',
      say = (how, o, by) => told(c.p, c.key, how, o, by);
    return (
      (a.help
        ? say('read', Object.assign(x, { at: 'help/' + (/^(any|true|yes|1)$/i.test(String(a.help)) ? '' : a.help) }))
        : a.note
          ? say('read', Object.assign(x, { at: a.note, body: w }), c.by)
          : w
            ? say('write', { at: a.kind, body: w }, c.by)
            : say('read', x)) ||
      'NOT DONE. There is nothing with this number or id. tell without anything lists the notes, help: "any" shows a thing to repair.'
    );
  }
  // a note with its own address: one of the person, or one of the faults that everybody knows
  function noteAt(c, x) {
    const [n, id] = halves(x.at),
      i = x.get('file') && Ideas.get(c.p, n),
      e = x.get('file') && n === 'help' && tell.known.find((k) => k.id === id);
    if (i && i.kind === 'private') return null;
    if (i) return i.title + '\n\n' + (i.kind ? Tell.public(c.p, i) : Ideas.public(c.p, i));
    return e
      ? Tell.known(c.p, e, works.mark_(c.p, 'known/' + e.id))
      : told(c.p, c.key, 'read', { at: x.at, terminal: x.get('terminal') });
  }
  // wish, tell and broken take a body the same way
  const write = (word) => (c, x) => {
    const k = word === 'tell' ? x.at : word,
      t = /^(\d+|help)(\/|$)/.test(k || '')
        ? told(c.p, c.key, 'read', { at: k, body: x.raw.trim() || (/^\d+$/.test(k) ? ' ' : '') }, c.by)
        : told(c.p, c.key, 'write', { at: k, body: x.raw, part: word === 'wish' ? x.get('part') : '' }, c.by);
    return !t || t === LOST ? [400, t || 'NOT DONE. There is no such thing.'] : done(t);
  };
  return {
    broken: {
      news: 'after',
      quiet: true,
      tool: (c, a) => told(c.p, c.key, 'broken', a),
      ask: (c) => [200, told(c.p, c.key, 'broken', {}), PAGE],
      send: write('broken'),
    },
    tell: {
      news: 'after',
      quiet: true,
      tool: telling,
      ask: (c, x) => {
        const t = noteAt(c, x);
        return t
          ? [200, t, PAGE]
          : [
              404,
              'There is nothing with this number. GET tell lists the notes of your person, GET tell/help shows something to repair.',
            ];
      },
      send: write('tell'),
    },
    wish: {
      news: 'after',
      tool: (c, a) => {
        if (a.answer) return unasked(c.p, a.answer);
        const s = [a.title, a.text].filter(Boolean).join('\n');
        return s
          ? wish(c.p, c.key, s, c.by, a.part)
          : wishes(c.p, c.key, a.idea) || 'NOT DONE. Your person has no idea with this number.';
      },
      ask: (c, x) => {
        const i = x.get('file') && Ideas.get(c.p, x.at),
          t = i ? i.title + '\n\n' + Ideas.public(c.p, i) : wishes(c.p, c.key, x.at);
        return t ? [200, t, PAGE] : [404, 'Your person has no idea with this number. GET wish lists them.'];
      },
      send: write('wish'),
    },
  };
}

// The tool read of a connector: what a GET says behind the address of a word. It only shows: words that do something are tools of their own, so
// the program of the chat can ask its person before a deed and let a look pass
const SAID = 'time find area table x z r level terminal'.split(' ');
const reading = (rows) => ({
  read: {
    news: 'before',
    quiet: true,
    wakes: (s, c, a) => a.page === 'code' && String(a.id || ''),
    file: (a) => a.page === 'code',
    tool: async (c, a) => {
      const page = String(a.page || ''),
        at = String(a.id === undefined || a.id === null ? '' : a.id).replace(/^\/+|\/+$/g, '');
      if (!PAGES.includes(page)) return `NOT DONE. There is no such page. There are: ${PAGES.join(', ')}.`;
      // the end of two addresses under tell: an answer, and no page
      if (/\/no$/.test(at)) return 'NOT DONE. This tool only shows. Call tell with answer "no" and note or help.';
      // through a connector thousands come from one address, so it counts for nothing here
      const r = await rows[page].ask(
          { ...c, ip: undefined },
          { at, get: (k) => (SAID.includes(k) && a[k] !== undefined && a[k] !== null ? String(a[k]) : null), raw: '' },
        ),
        [code, t] = Array.isArray(r) ? r : [200, r];
      return code < 400 || /^NOT\b/.test(t) ? t : 'NOT DONE. ' + t;
    },
  },
});

module.exports = (G) => {
  const rows = Object.assign(
    Object.create(null),
    seeing(G),
    building(G),
    person(G),
    problems(G),
    open(G),
    toKeepers(G),
  );
  return Object.assign(rows, reading(rows));
};
