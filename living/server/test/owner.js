// The page of the owner (owner.js, report.js, qr.js): who gets in, what everybody else hears, and whether its numbers are the sums they claim to be.
// node test/run.js "owner:" runs the checks that need no server; node test/owner.js runs all of them.
'use strict';
const assert = require('assert'),
  fs = require('fs'),
  os = require('os'),
  path = require('path');
const { Owner, Doors, waiting, COOKIE } = require('../owner.js'),
  { numbers, page } = require('../report.js'),
  { matrix, svg } = require('../qr.js'),
  { Password, lock, wrong } = require('../owner/password.js'),
  { spawnSync } = require('child_process');
const DAY = 864e5,
  T0 = Date.parse('2027-03-10T09:00:00Z'),
  at = (i) => new Date(T0 - i * DAY).toISOString().slice(0, 10);
const row = (i, o = {}) =>
  Object.assign(
    {
      d: at(i),
      born: 0,
      act: 0,
      ret: 0,
      page: 0,
      chat: 0,
      visits: 0,
      hp: [],
      hg: [],
      came: 0,
      look: 0,
      guests: 0,
      stay: 0,
      gsec: 0,
      steps: {},
      doors: {},
      ai: {},
      from: {},
      a7: 0,
      a30: 0,
      r7: 0,
      r30: 0,
      bh: 0,
      gh: 0,
    },
    o,
  );

// the page and one browser that asks for it, with the clock in the hand of the check
function door(o = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-owner-')),
    c = { t: T0 },
    players = new Map(o.players || []);
  const B = new Owner({
    dir,
    now: () => c.t,
    url: 'https://moves.test',
    W: () => ({ players, moves: new Map() }),
    stats: { days: o.days || [], from: T0 - 40 * DAY, sum: () => row(0, o.today), skip: (p) => !!p.ours },
    health: () => ({ up: 9000, saved: 3, errors: 0, tick: 0.4 }),
  });
  const ask = async (P, { post, cookie, ours = true, ip = '10.0.0.1', word, letter } = {}) => {
    const r = { code: 0, head: {}, body: '' };
    const said = await B.page(
      P,
      { method: post ? 'POST' : 'GET', headers: { cookie } },
      {
        writeHead: (n, h) => {
          r.code = n;
          r.head = h;
        },
        end: (b) => {
          r.body = String(b);
        },
      },
      {
        ip,
        ours,
        read: async () => {
          if (letter) return letter();
          return 'word=' + encodeURIComponent(word || '');
        },
      },
    );
    return said ? r : null;
  };
  const key = (r) => `${COOKIE}=${/=([\w-]{43});/.exec(r.head['Set-Cookie'])[1]}`,
    come = async () => key(await ask('/admin/in/' + B.doors.link(), { post: true }));
  return { B, c, dir, ask, key, come, files: () => fs.readdirSync(path.join(dir, 'owner')) };
}

module.exports.pure = async (test) => {
  await test('owner: a link lets one browser in, once, within 15 minutes', async () => {
    const D = door(),
      k = D.B.doors.link(),
      first = await D.ask('/admin/in/' + k);
    assert.equal(first.code, 200);
    assert(/method="post"/.test(first.body));
    assert.equal((await D.ask('/admin/in/' + k)).code, 200, 'whoever only looks at the link does not use it up');
    assert.equal(await D.ask('/admin/in/' + k, { post: true, ours: false }), null, 'a press on another site');
    const r = await D.ask('/admin/in/' + k, { post: true });
    assert.equal(r.code, 303);
    assert.equal(r.head.Location, '/admin/');
    assert(
      /^__Secure-mm-owner=[\w-]{43}; Path=\/admin; Max-Age=15552000; HttpOnly; Secure; SameSite=Strict$/.test(
        r.head['Set-Cookie'],
      ),
      'the cookie',
    );
    assert.equal(await D.ask('/admin/in/' + k, { post: true }), null, 'a second time');
    assert.equal(await D.ask('/admin/in/' + k), null);
    const p = await D.ask('/admin', { cookie: '__Host-mm=x; ' + D.key(r) });
    assert.equal(p.code, 200);
    assert.equal(p.head['Cache-Control'], 'no-store');
    assert(/noindex/.test(p.head['X-Robots-Tag']));
    const late = D.B.doors.link();
    D.c.t += 15 * 6e4;
    assert.equal(await D.ask('/admin/in/' + late), null, 'after 15 minutes');
    assert.equal(await D.ask('/admin/in/' + late, { post: true }), null);
    assert.equal((await D.ask('/admin', { cookie: D.key(r) })).code, 200);
    D.c.t += 180 * DAY;
    assert.equal(await D.ask('/admin', { cookie: D.key(r) }), null, 'after half a year');
  });
  await test('owner: the disk keeps fingerprints only, and revoke puts everybody out at once', async () => {
    const D = door(),
      k = D.B.doors.link(),
      a = await D.come(),
      b = await D.come(),
      all = D.files()
        .map((f) => f + fs.readFileSync(path.join(D.dir, 'owner', f), 'utf8'))
        .join('\n');
    assert.equal(D.files().length, 3);
    for (const x of [k, a.split('=')[1], b.split('=')[1]]) assert(!all.includes(x), 'a key lies on the disk');
    assert.equal(new Doors(D.dir, () => D.c.t).revoke(), 3);
    assert.equal(await D.ask('/admin', { cookie: a }), null);
    assert.equal(await D.ask('/admin', { cookie: b }), null);
    assert.equal(await D.ask('/admin/in/' + k), null);
  });
  await test('owner: for everybody else there is no such address, whatever they bring', async () => {
    const D = door({ players: [['p1', { id: 'p1', name: 'Andrii', ours: 1 }]] });
    await D.come();
    const good = 'x'.repeat(43);
    for (const [P, o] of [
      ['/admin', {}],
      ['/admin', { cookie: '__Host-mm=' + good }],
      ['/admin', { cookie: `${COOKIE}=${good}` }],
      ['/admin', { cookie: `${COOKIE}=../../../stats` }],
      ['/admin/page.js', {}],
      ['/admin/phone', { post: true }],
      ['/admin/in/' + good, {}],
      ['/admin/in/' + good, { post: true }],
      ['/admin/in/..%2f..%2fstats', {}],
      ['/admin/in', {}],
      ['/administrator', { cookie: 'a=b' }],
    ])
      assert.equal(await D.ask(P, o), null, P + JSON.stringify(o));
    // the name of a link is no browser, and the name of a browser is no link
    const k = D.B.doors.link();
    assert.equal(await D.ask('/admin', { cookie: `${COOKIE}=${k}` }), null);
    const c = await D.come();
    assert.equal(await D.ask('/admin/in/' + c.split('=')[1]), null);
    for (const P of ['/admin/x', '/admin/stats.json', '/admin/phone'])
      assert.equal(await D.ask(P, { cookie: c }), null, P);
    assert.equal(await D.ask('/admin/phone', { cookie: c, post: true, ours: false }), null, 'from another site');
  });
  await test('owner: a hundred wrong links from the address of the owner do not lock the owner out', async () => {
    const D = door(),
      c = await D.come(),
      k = D.B.doors.link();
    for (let i = 0; i < 100; i++) assert.equal(await D.ask('/admin/in/' + String(i).padStart(43, 'a')), null);
    for (let i = 0; i < 100; i++)
      assert.equal(await D.ask('/admin', { cookie: `${COOKIE}=${String(i).padStart(43, 'b')}` }), null);
    assert.equal((await D.ask('/admin', { cookie: c })).code, 200);
    assert.equal((await D.ask('/admin/in/' + k)).code, 200);
  });
  const WORD = 'сорока на чердаке 7',
    TRY = '/admin/enter',
    locked = async (o) => {
      const D = door(o);
      assert(D.B.password.set(await lock(WORD)));
      return D;
    };
  await test('owner: with a password there is a form, the right one lets a browser in, also after a new start', async () => {
    const D = await locked(),
      form = await D.ask('/admin');
    assert.equal(form.code, 200);
    assert(/<form method="post" action="\/admin\/enter">/.test(form.body) && />Войти</.test(form.body));
    assert.equal((form.body.match(/<input/g) || []).length, 1);
    assert(/type="password" autocomplete="current-password"/.test(form.body));
    assert(!/Люди|Новые/.test(form.body), 'a number stands there for a stranger');
    for (const P of ['/admin/page.js', '/admin/phone', '/admin/x', '/administrator'])
      assert.equal(await D.ask(P), null, P);
    const r = await D.ask(TRY, { post: true, word: WORD });
    assert.equal(r.code, 303);
    assert.match(
      r.head['Set-Cookie'],
      /^__Secure-mm-owner=[\w-]{43}; Path=\/admin; Max-Age=15552000; HttpOnly; Secure; SameSite=Strict$/,
    );
    assert(/Новые люди/.test((await D.ask('/admin', { cookie: D.key(r) })).body));
    // the server starts anew: another object on the same folder
    const N = new Owner(Object.assign({}, D.B, { dir: D.dir })),
      res = { writeHead: (n) => (res.code = n), end() {} };
    assert(await N.page('/admin', { method: 'GET', headers: { cookie: D.key(r) } }, res, { ours: true }));
    assert.equal(res.code, 200);
    assert.equal(await N.password.check(WORD, 'h'), 'in');
    // a link works beside it, and a cookie that is no more shows the form
    assert.equal((await D.ask('/admin/in/' + D.B.doors.link(), { post: true })).code, 303);
    assert(/action="\/admin\/enter"/.test((await D.ask('/admin', { cookie: `${COOKIE}=${'x'.repeat(43)}` })).body));
  });
  await test('owner: a wrong password, another site, a letter that is none: nobody comes in', async () => {
    const D = await locked(),
      r = await D.ask(TRY, { post: true, word: WORD + '!' });
    assert.equal(r.code, 401);
    assert(!r.head['Set-Cookie'] && /не подошёл/.test(r.body) && !r.body.includes('сорока'));
    assert.equal(await D.ask(TRY, { post: true, word: WORD, ours: false }), null, 'from another site');
    assert.equal((await D.ask(TRY, { word: WORD })).head['Set-Cookie'], undefined, 'with GET');
    const big = () => Promise.reject(new Error('too big'));
    assert.equal(await D.ask(TRY, { post: true, letter: big }), null);
    for (const word of ['', 'x'.repeat(500)])
      assert.equal((await D.ask(TRY, { post: true, word, ip: '10.0.0.7' })).code, 401);
    assert.equal(D.files().filter((f) => f.startsWith('on')).length, 0);
    // no password was set: all as before
    const N = door();
    for (const o of [{}, { post: true, word: WORD }]) assert.equal(await N.ask(TRY, o), null);
    assert.equal(await N.ask('/admin'), null);
  });
  await test('owner: five wrong ones from one home and sixty from everybody, then even the right one waits; who is in stays in', async () => {
    const D = await locked(),
      say = async (word, ip) => (await D.ask(TRY, { post: true, word, ip })).code,
      cookie = D.key(await D.ask(TRY, { post: true, word: WORD }));
    // at the same moment, so that nobody slips through while the first is worked out
    const l = await Promise.all(Array.from({ length: 8 }, () => say('wrong')));
    assert.deepEqual(l.sort(), [401, 401, 401, 401, 401, 403, 403, 403]);
    assert.equal(await say(WORD), 403);
    assert(/Подожди/.test((await D.ask(TRY, { post: true, word: WORD })).body));
    assert.equal((await D.ask('/admin', { cookie })).code, 200, 'a browser that is in was locked out');
    assert.equal(await say(WORD, '10.0.0.2'), 303, 'another home');
    D.c.t += 15 * 6e4 + 1;
    assert.equal(await say(WORD), 303, 'after 15 minutes');
    for (let i = 0; i < 55; i++) D.B.password.counters('h' + i)[1].n++;
    assert.equal(await say(WORD, '10.0.0.3'), 403, 'the ceiling for all homes');
    assert.equal((await D.ask('/admin/in/' + D.B.doors.link(), { post: true })).code, 303, 'the link knows no ceiling');
    D.c.t += 60 * 6e4;
    assert.equal(await say(WORD, '10.0.0.3'), 303);
    assert(D.B.password.homes.size < 3, 'old counters stay in the memory');
  });
  await test('owner: a new password puts everybody out, and neither the disk nor a log knows the word', async () => {
    const D = await locked(),
      cookie = D.key(await D.ask(TRY, { post: true, word: WORD })),
      NEXT = 'другая сорока 88',
      tool = path.join(__dirname, '..', '..', '..', 'deploy', 'owner-password.mjs'),
      set = (word, dir = D.dir) =>
        spawnSync(process.execPath, [tool, '--test', word, '--data', dir], { encoding: 'utf8' }),
      said = [],
      log = console.log,
      err = console.error;
    console.log = console.error = (...a) => said.push(a.join(' '));
    try {
      await D.ask(TRY, { post: true, word: WORD + ' wrong' });
    } finally {
      console.log = log;
      console.error = err;
    }
    assert.deepEqual(said, []);
    const r = set(NEXT);
    assert.equal(r.status, 0, r.stderr);
    assert(/Пароль установлен/.test(r.stdout) && !/сорока|16/.test(r.stdout + r.stderr));
    assert(/action="\/admin\/enter"/.test((await D.ask('/admin', { cookie })).body), 'the old browser is still in');
    assert.equal((await D.ask(TRY, { post: true, word: WORD })).code, 401);
    assert.equal((await D.ask(TRY, { post: true, word: NEXT })).code, 303);
    const disk = D.files()
      .map((f) => fs.readFileSync(path.join(D.dir, 'owner', f), 'utf8'))
      .join();
    assert(!disk.includes('сорока') && /"hash":"[0-9a-f]{64}"/.test(disk));
    if (process.platform !== 'win32')
      assert.equal(fs.statSync(path.join(D.dir, 'owner', 'password')).mode & 0o777, 0o600);
    // the same word twice is another hash
    assert.notEqual(await lock(WORD), await lock(WORD));
    // what is refused changes nothing
    for (const w of ['', '   ', 'short', 'two lines\nof a password', ' a space before it']) {
      const x = set(w);
      assert.equal(x.status, 1, JSON.stringify(w));
      assert(x.stderr.trim() === wrong(w) && !(w.trim() && x.stderr.includes(w.trim())), x.stderr);
    }
    assert.equal(new Password(path.join(D.dir, 'owner')).set('{"v":1,"salt":"","hash":""}'), false);
    assert.equal((await D.ask(TRY, { post: true, word: NEXT })).code, 303);
  });
  await test('owner: the picture for the phone is one more link that works once', async () => {
    const D = door(),
      c = await D.come(),
      n = D.files().length,
      r = await D.ask('/admin/phone', { cookie: c, post: true });
    assert.equal(r.code, 200);
    assert(/<svg/.test(r.body));
    assert(!/admin\/in\//.test(r.body), 'the address stands there as text');
    assert.equal(D.files().length, n + 1);
    // the shape of the code: three corners, the dotted lines, the dark spot (that a camera reads it was tried with OpenCV)
    for (const s of ['a', 'https://moves.flyreelstudio.eu/admin/in/' + 'x'.repeat(43), 'z'.repeat(213)]) {
      const m = matrix(s),
        l = m.length;
      for (const [y, x] of [
        [0, 0],
        [0, l - 7],
        [l - 7, 0],
      ])
        assert.equal(
          m
            .slice(y, y + 7)
            .map((e) => e.slice(x, x + 7).join(''))
            .join(),
          '1111111,1000001,1011101,1011101,1011101,1000001,1111111',
        );
      for (let i = 8; i < l - 8; i++) assert.equal(m[6][i], i % 2 ? 0 : 1);
      assert.equal(m[l - 8][8], 1);
    }
    assert.throws(() => matrix('z'.repeat(214)));
    assert(!/[<>]/.test(svg('<b>').replace(/<\/?(svg|path)[^>]*>/g, '')));
  });
  await test('owner: the numbers are the sums of their days, each with the same time before', () => {
    const days = [];
    for (let i = 61; i > 0; i--)
      days.push(
        row(i, {
          born: i % 3,
          act: 2 + (i % 4),
          ret: i % 2,
          page: 600,
          chat: 60,
          gsec: 120,
          hp: [0, 0, 1],
          hg: [1],
          came: 10,
          look: 6,
          guests: 3,
          stay: 2,
          a7: 9,
          a30: 20,
          r7: 4,
          r30: 8,
          bh: i % 3 ? 1 : 0,
          gh: 2,
          steps: { first_build: 1 },
          from: { reddit: 1, direct: 2 },
          doors: { link: i % 3 },
          ai: { Claude: i % 3 },
        }),
      );
    const today = row(0, {
        born: 2,
        act: 5,
        ret: 1,
        page: 300,
        gsec: 60,
        hp: [0, 1],
        hg: [0, 1],
        came: 7,
        look: 5,
        guests: 4,
        stay: 1,
        a7: 11,
        a30: 21,
        r7: 5,
        r30: 9,
        bh: 1,
        gh: 4,
        steps: { pull_request: 1 },
      }),
      R = numbers({ days, today, from: T0 - 61 * DAY });
    const by = (a, b, f) => {
      let n = 0;
      for (let i = a; i < b; i++) n += f(i ? days[61 - i] : today);
      return n;
    };
    // today is a view of its own; 7 and 30 days end with yesterday
    for (const n of [1, 7, 30]) {
      const S = R.spans[n],
        A = S.now,
        B = S.was,
        k = n > 1 ? 1 : 0;
      assert.equal(
        A.born,
        by(k, n + k, (r) => r.born),
      );
      assert.equal(
        B.born,
        by(n + k, 2 * n + k, (r) => r.born),
      );
      assert.equal(
        A.fresh,
        by(k, n + k, (r) => r.born + r.guests),
      );
      assert.equal(
        A.from,
        by(k, n + k, (r) => r.bh + r.gh),
      );
      assert.equal(
        A.page,
        by(k, n + k, (r) => r.page + r.gsec),
      );
      assert.equal(A.played, (n === 1 ? 5 : n === 7 ? 9 : 20) + by(k, n + k, (r) => r.stay));
      assert.equal(A.back, n === 1 ? 1 : n === 7 ? 4 : 8);
      assert.equal(
        S.way[0].n,
        by(k, n + k, (r) => r.came),
      );
      assert.equal(
        S.came.direct || 0,
        by(k, n + k, (r) => r.from.direct || 0),
      );
      assert(B.whole);
    }
    assert.equal(
      R.sent,
      by(0, 8, (r) => (r.steps || {}).pull_request || 0),
      'who sent code in the last seven days and today',
    );
    assert.equal(R.chart.length, 30);
    assert.equal(R.chart[29].born, 2);
    assert.equal(R.chart[0].born, days[61 - 29].born);
  });
  await test('owner: the one sentence says that the game grows or falls only when it is more than chance', () => {
    const say = (...a) => all(...a).word,
      all = (now, was, today = 0) =>
        numbers({
          days: Array.from({ length: 20 }, (_, i) => row(20 - i, { born: 20 - i <= 7 ? now : 20 - i <= 14 ? was : 0 })),
          today: row(0, { born: today }),
          from: T0 - 20 * DAY,
        });
    assert.equal(say(1, 1, 1), 'few');
    assert.equal(say(10, 5, 10), 'up');
    assert.equal(say(5, 10, 5), 'down');
    assert.equal(say(10, 10, 10), 'flat');
    assert.equal(say(2, 2), 'flat');
    assert.equal(all(10, 5, 9).a, 70, 'today is not in it');
    assert.equal(all(10, 5).b, 35);
    assert.equal(numbers({ days: [], today: row(0), from: T0 }).word, 'few');
    // a program that connects 75 AIs and never opens a page is no growth; 75 people who opened theirs are, and so are 30 more people beside a few without a page
    const B = (bq, now = 11, was = 2) =>
      numbers({
        days: Array.from({ length: 20 }, (_, i) =>
          row(20 - i, { born: 20 - i <= 7 ? now : was, bq: 20 - i <= 7 ? bq : 0, bh: 1 }),
        ),
        today: row(0),
        from: T0 - 20 * DAY,
      });
    assert.equal(B(10).word, 'blind');
    assert.equal(B(0).word, 'up');
    assert.equal(B(3).word, 'up');
    assert.equal(B(6).word, 'up');
    assert.equal(B(0, 2, 2).word, 'flat');
    const h = page(B(10), {
      sent: 0,
      work: waiting('/nothing-here'),
      health: { up: 5, saved: null, errors: 0, tick: 20 },
      ga: 'x',
      at: '',
    });
    assert(/людей за ними не видно/.test(h));
    assert(/у 70 место неизвестно/.test(h));
    assert(!/Проект растёт/.test(h));
    // a morning: today has nobody yet, the days before it were all the same
    assert.equal(
      numbers({
        days: Array.from({ length: 20 }, (_, i) => row(20 - i, { born: 3 })),
        today: row(0),
        from: T0 - 20 * DAY,
      }).word,
      'flat',
    );
  });
  await test('owner: what was not counted yet is said, never shown as nothing; and where most people are lost', () => {
    const old = [
        row(3, { est: 1, born: 4, act: 4, a7: 4, a30: 4, came: undefined }),
        row(2, { born: 1, came: 40, look: 30, act: 1, steps: { first_build: 1 } }),
        row(1, { came: 5, look: 4 }),
      ],
      R = numbers({ days: old, today: row(0, { came: 5, look: 5, born: 1 }), from: T0 - 2 * DAY }),
      S = R.spans[7];
    assert.equal(S.now.whole, false);
    assert.equal(S.now.since, at(2));
    assert.equal(S.way[0].n, 45);
    assert.equal(S.way[2].n, 1, 'the days before are not in the way');
    assert.equal(S.now.born, 5);
    assert.equal(S.worst, 2);
    assert.equal(S.was.none, true);
    const h = page(R, {
      sent: 1,
      work: waiting(os.tmpdir() + '/nothing-here'),
      health: { up: 5, saved: 1, errors: 0, tick: 0.1 },
      ga: 'https://example.com',
      at: '10:00',
    });
    assert(/Время в игре считаем с 8 марта/.test(h));
    assert(/id="n7" checked/.test(h));
    assert(
      /id="n1" checked/.test(
        page(numbers({ days: [], today: row(0), from: T0 }), {
          sent: 0,
          work: waiting('/nothing-here'),
          health: { up: 5, saved: null, errors: 0, tick: 20 },
          ga: 'x',
          at: '',
        }),
      ),
      'the first day opens with today',
    );
    assert(/сравнить пока не с чем/.test(h));
    assert(/Больше всего людей теряем на шаге/.test(h));
    assert(/считаем с 8 марта/.test(h));
    assert(!/undefined|NaN|null|\[object/.test(h), (/.{60}(undefined|NaN|null|\[object).{40}/.exec(h) || [])[0]);
  });
  await test('owner: people and AIs stand at the top, each with its time, the owner apart, and what is new is not shown as nothing before', () => {
    const o = {
        sent: 0,
        work: waiting('/nothing-here'),
        health: { up: 5, saved: 1, errors: 0, tick: 0.1 },
        ga: 'x',
        at: '',
      },
      fresh = {
        who: 12,
        web: 3600,
        hs: [0, 0, 0, 0, 12],
        ht: [0, 0, 0, 0, 0, 12],
        own: [600, 1200, 300, 40],
        ais: 5,
        aip: 4,
        req: 240,
        kinds: { Claude: 3, terminal: 2 },
        hc: [0, 0, 0, 4],
        i7: [6, 5],
        i30: [7, 6],
        page: 1200,
        gsec: 600,
        chat: 900,
        hp: [0, 0, 4],
        hg: [0, 3],
      },
      R = numbers({
        days: [row(3, { page: 600, chat: 60, hp: [0, 0, 1] }), row(2, fresh), row(1, fresh)],
        today: row(0, fresh),
        from: T0 - 3 * DAY,
      }),
      T = R.spans[7].top;
    assert.deepEqual([T.who, T.play, T.web, T.game, T.both], [24, 15, 7200, 4200, 7200 + 4200]);
    assert.deepEqual([T.ais, T.aip, T.req, T.chat], [6, 5, 480, 1860]);
    assert.deepEqual(T.own, [1200, 2400, 600, 80]);
    assert.deepEqual(T.kinds, { Claude: 6, terminal: 4 });
    assert.equal(T.since, at(2));
    assert.equal(R.spans[1].top.ais, 5);
    assert.equal(R.spans[1].top.since, null, 'today is known from its beginning');
    const h = page(R, Object.assign({ live: 'https://example.com/live' }, o)),
      seven = h.slice(h.indexOf('<div class="p7"><section class="group">'));
    assert(h.indexOf('<h2>Люди</h2>') < h.indexOf('<h2>ИИ</h2>') && h.indexOf('<h2>ИИ</h2>') < h.indexOf('<h1>'));
    assert(/На сайте<\/th><td>2\u00a0ч<\/td>/.test(seven), 'the time on the site');
    assert(/Ты сам, отдельно:<\/strong> на сайте 20\u00a0мин, в игре 40\u00a0мин/.test(seven));
    assert(/кто зашёл, считаем с 8 марта/.test(seven));
    assert(h.includes('https://example.com/live') && /только тех, кто нажал «Да»/.test(h));
    // days from before: nothing is known, and that is not zero
    const old = numbers({ days: [row(2, { page: 600 }), row(1)], today: row(0), from: T0 - 9 * DAY }),
      g = page(old, o);
    assert.equal(old.spans[7].top.web, null);
    assert.equal(old.spans[7].top.game, 600);
    assert(/На сайте<\/th><td>\u2013<\/td><td>\u2013<\/td>/.test(g));
    assert(!/undefined|NaN|null|\[object/.test(g + h));
    // the first day of the new sums: the whole days before it have nothing, so the page opens with today
    assert(/id="n1" checked/.test(page(numbers({ days: [row(1)], today: row(0, fresh), from: T0 - 9 * DAY }), o)));
  });
  await test('owner: no name and no word of a player stands there, and nothing that looks like code is code', async () => {
    const evil = '<img src=x onerror=alert(1)>',
      D = door({
        players: [
          ['p1', { id: 'p1', name: evil, github: evil, given: 2 }],
          ['p2', { id: 'p2', name: 'Ola', given: 1, ours: 1 }],
          ['p3', { id: 'p3', name: 'Ola' }],
        ],
        today: { from: { [evil]: 3 }, ai: { [evil]: 2 }, doors: { [evil]: 1 } },
      });
    fs.writeFileSync(
      path.join(D.dir, 'reports.jsonl'),
      JSON.stringify({ at: new Date(T0).toISOString(), owner: 'p1', thing: evil, why: evil }) + '\nnot json\n',
    );
    fs.writeFileSync(
      path.join(D.dir, 'prizes-waiting.json'),
      JSON.stringify([
        { key: 'p1/golomb', who: evil },
        { key: 'r3', who: evil },
      ]),
    );
    const h = (await D.ask('/admin', { cookie: await D.come() })).body;
    assert(!h.includes('<img'));
    assert(!h.includes('Ola'));
    assert(/<b>1<\/b> из 100\u00a0000/.test(h), 'who sent code, without our own players');
    assert(/1\u00a0ответ лучше/.test(h));
    assert(/1\u00a0решённая задача/.test(h));
    assert(/1\u00a0жалоба на вещь/.test(h));
    assert.equal((h.match(/<script/g) || []).length, 1);
    assert(!/<form(?![^>]*action="\/admin\/phone")/.test(h), 'the page changes nothing');
  });
};

if (require.main === module)
  (async () => {
    let bad = 0;
    await module.exports.pure(async (n, f) => {
      try {
        await f();
        console.log('ok   ' + n);
      } catch (e) {
        bad++;
        console.log('FAIL ' + n + '\n     ' + String(e.stack).slice(0, 700));
      }
    });
    console.log(bad ? bad + ' FAILED' : 'all checks passed');
    process.exit(bad ? 1 : 0);
  })();
