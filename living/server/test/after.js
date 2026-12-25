// What stays behind after a stranger is thrown out: friends, laws, letters, notes to the keepers, coins (acts.js), over HTTP and with a clock that can be
// put forward. The players come in as real ones do, with an invitation and the cookie of a browser. Alone: node test/after.js
'use strict';
const assert = require('assert'),
  fs = require('fs'),
  os = require('os'),
  path = require('path'),
  { spawn } = require('child_process'),
  { Browser } = require('./entry.js'),
  inbox = require('../inbox.js');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
  MIN = 6e4;

module.exports = async (test) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-after-')),
    port = 26000 + Math.floor(Math.random() * 1500),
    base = 'http://localhost:' + port;
  let srv = null,
    log = '',
    ahead = 0;
  const start = async () => {
    srv = spawn(process.execPath, ['-r', path.join(__dirname, 'clock.js'), path.join(__dirname, '..', 'server.js')], {
      env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, PUBLIC_URL: base }),
      stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
    });
    srv.stdout.on('data', (d) => {
      log += d;
    });
    srv.stderr.on('data', (d) => {
      log += d;
    });
    for (let i = 0; ; i++) {
      await sleep(100);
      try {
        if ((await new Browser(base).ask('/api/world/health')).s === 200) break;
      } catch (e) {
        void e;
      }
      if (i > 100) throw new Error('the server did not start: ' + log.slice(-600));
    }
    if (ahead) {
      const n = ahead;
      ahead = 0;
      await go(n);
    }
  };
  const go = (ms) =>
    new Promise((ok) => {
      srv.once('message', () => {
        ahead += ms;
        ok();
      });
      srv.send({ clock: ms });
    });
  const chat = new Browser(base, 'curl/8'),
    W = (k, u, b) => chat.ask(`/w/${k}/${u}`, b),
    done = async (k, u, b) => {
      const r = await W(k, u, b === undefined ? '' : b);
      assert(/^DONE/.test(r.t), u + ': ' + r.t);
      return r.t;
    };
  const make = async (k, name, q = '', more = '') =>
    /\b(m\d+)\b/.exec(
      await done(k, 'make' + q, `({name:'${name}'${more},things:{lamp:{look:[[0,0,0,1,1,1,'#ffcc00']]}}})`),
    )[1];
  const born = async (name, from) => {
    const b = new Browser(base);
    b.from = from;
    /* the address of the house, when it is a house of its own */ const i = (await b.ask('/api/world/invite', {})).j,
      s = from ? await b.ask(`/w/${i.key}/start`, name) : await W(i.key, 'start', name);
    assert.equal(s.s, 200, s.t);
    const m = await b.me();
    assert.equal(m.name, name, 'the name is taken by another check');
    return { b, k: i.key, id: m.id, name };
  };
  const line = async (b) => {
    const i = (await b.ask('/api/world/invite', {})).j;
    assert(i.known, 'the page is nobody');
    await W(i.key, 'next');
    return i.key;
  };
  const act = async (k, o) => {
    const r = await W(k, 'do', JSON.stringify([o]));
    assert.equal(r.s, 200, r.t);
    return r.t;
  };
  const me = async (x) => await x.b.me(),
    in_ = (e) => '?in=' + encodeURIComponent(e.name),
    refused = async (k, e, name) => {
      const r = await W(k, 'make' + in_(e), `({name:'${name}',things:{lamp:{look:[[0,0,0,1,1,1,'#ffcc00']]}}})`);
      assert(/do not let you build/.test(r.t), r.t);
    };
  const who = async (x) => (await x.b.go('who')).j,
    lastChat = async (x) =>
      (await who(x)).list
        .filter((a) => a.kind === 'chat')
        .sort((p, q) => p.no - q.no)
        .pop(),
    cut = async (x) => {
      const r = (await x.b.go('cut', { id: (await lastChat(x)).id })).j;
      assert(r.ok, JSON.stringify(r));
      return r;
    };
  const take = async (x, o) => {
      const r = await x.b.go('take', o);
      assert.equal(r.s, 200, r.t);
      return r.j;
    },
    story = async (x) => (await x.b.go('story')).j.groups,
    kinds = (l) => l.map((e) => `${e.what} ${e.name}`).sort(),
    stands = async (x, name) =>
      (await W(x.k, 'look?all=1')).t
        .split('\n')
        .some((s) => !/ ago: |^- "[^"]*", world\d/.test(s) && s.includes('"' + name + '"'));
  await start();

  await test('after a stranger: the friends they made are none any more, what those built since then lies in their own bin, and the owner hears it before', async () => {
    const O = await born('Hozyaika'),
      R = await born('Roma'),
      Z = await born('Olya'),
      T = await born('Tolya');
    await act(O.k, { friend: 'Roma' });
    await act(O.k, { friend: 'Olya' });
    await make(R.k, 'Staraya skameyka', in_(O));
    await make(Z.k, 'Klumba', in_(O));
    await act(O.k, { unfriend: 'Roma' });
    await make(R.k, 'Dom Romy');
    await go(10 * MIN);
    const thief = await line(O.b);
    await act(thief, { friend: 'Roma' });
    await act(thief, { unfriend: 'Olya' });
    await go(MIN);
    await make(R.k, 'Chuzhaya bashnya', in_(O));
    await act(O.k, { friend: 'Tolya' });
    await make(T.k, 'Kolodets Toli', in_(O));
    await go(MIN);
    const r = await cut(O),
      d = r.did;
    assert(d && d.plan, 'nobody says that the stranger let somebody in: ' + JSON.stringify(r));
    assert.deepEqual(kinds(d.lines), ['friend Roma', 'unfriend Olya']);
    assert.deepEqual(
      [d.plan.unfriend, d.plan.friend, d.plan.leave],
      [['Roma'], ['Olya'], [{ name: 'Chuzhaya bashnya', who: 'Roma' }]],
      JSON.stringify(d.plan),
    );
    const t = await take(O, { n: d.n, who: d.who, mark: d.plan.mark });
    assert.deepEqual([t.unfriend, t.friend, t.leave.length], [['Roma'], ['Olya'], 1]);
    assert.deepEqual((await me(O)).friends.sort(), [Z.id, T.id].sort(), 'the friend of the stranger is still a friend');
    for (const n of ['Staraya skameyka', 'Klumba', 'Kolodets Toli']) assert(await stands(O, n), n + ' is gone');
    assert(!(await stands(O, 'Chuzhaya bashnya')), 'what the friend of the stranger built still stands');
    {
      const l = (await W(R.k, 'look?all=1')).t;
      assert(/"Dom Romy"/.test(l), 'their own world was touched');
      assert(/in your bin now/.test(l), 'nobody tells them why');
    }
    await refused(R.k, O, 'Eshche');
    await make(Z.k, 'Vtoraya klumba', in_(O));
    const bin = (await W(R.k, 'bin')).t;
    assert(/Chuzhaya bashnya/.test(bin) && /came home from the world of another player/.test(bin), bin);
    const box = (await me(R)).inbox.filter((e) => e.type === 'left');
    assert.equal(box.length, 1);
    const own = (await story(R)).find((g) => g.host);
    assert(own && own.host === 'Hozyaika' && !own.can, JSON.stringify(own));
    // the way back is no trap: it can be taken back itself, whole, and that again
    const u = await take(O, { b: t.b });
    assert.deepEqual(
      [u.friend, u.unfriend, u.come.map((x) => x.name)],
      [['Roma'], ['Olya'], ['Chuzhaya bashnya']],
      JSON.stringify(u),
    );
    assert(await stands(O, 'Chuzhaya bashnya'));
    assert((await me(O)).friends.includes(R.id));
    const v = await take(O, { b: u.b });
    assert(!(await stands(O, 'Chuzhaya bashnya')) && !(await me(O)).friends.includes(R.id), JSON.stringify(v));
    // what lies in the bin of the guest can stand at home
    const n = /- (\d+): m\d+ "Chuzhaya bashnya"/.exec((await W(R.k, 'bin')).t)[1],
      h = await done(R.k, 'back/' + n);
    assert(/in the own world/.test(h), h);
    assert(!(await stands(O, 'Chuzhaya bashnya')));
  });
  await test('after a stranger: a field that they took goes and its coins come back, one that they gave away is there again, and land under a thing of the owner stays', async () => {
    const F = require('./answers.json'),
      step = JSON.stringify({ id: 'S1-1', moves: F.hp['S1-1'] }),
      land = async (x) => (await W(x.k, 'look')).t.match(/field \d, middle/g) || [],
      coins = async (x) => (await me(x)).coins,
      names = (l) => (l || []).map((e) => e.name || e);
    const O = await born('Landowner');
    await W(O.k, 'solve/fold', step);
    assert.equal((await land(O)).length, 1, 'the gift of the first step is not there');
    const had = await coins(O);
    assert(had >= 50);
    await go(10 * MIN);
    // the stranger takes a field and builds on it: both go, the coins come back; and that can be taken back too
    const thief = await line(O.b);
    await done(thief, 'field/buy');
    await make(thief, 'Saray', '?field=3');
    assert.equal(await coins(O), had - 50);
    await go(MIN);
    const d = (await cut(O)).did;
    assert(
      d.lines.some((l) => l.what === 'field' && l.name === '3'),
      JSON.stringify(d.lines),
    );
    assert.deepEqual(names(d.plan.unland), ['3'], JSON.stringify(d.plan));
    const t = await take(O, { n: d.n, who: d.who });
    assert.deepEqual(names(t.unland), ['3']);
    assert.equal((await land(O)).length, 1);
    assert.equal(await coins(O), had, 'the coins of the field did not come back');
    const u = await take(O, { b: t.b });
    assert.deepEqual(names(u.land), ['3'], JSON.stringify(u));
    assert.equal((await land(O)).length, 2);
    assert.equal(await coins(O), had - 50);
    assert(await stands(O, 'Saray'));
    const v = await take(O, { b: u.b });
    assert.equal((await land(O)).length, 1, JSON.stringify(v));
    assert.equal(await coins(O), had);
    // the coins of the field are given away, and then the taking back is taken back: no field for no coins, what stood there stands at home, and the page says why
    {
      const P = await born('Pustoy koshelek'),
        G = await born('Drug');
      await W(P.k, 'solve/labs', JSON.stringify({ s: F.labs['101'] }));
      const has = await coins(P);
      await go(10 * MIN);
      const th = await line(P.b);
      await done(th, 'field/buy');
      await make(th, 'Budka u dorogi', '?field=3');
      await go(MIN);
      const e = (await cut(P)).did,
        a = await take(P, { n: e.n, who: e.who });
      assert.equal(await coins(P), has);
      const mine = await line(P.b);
      await act(mine, { pay: { to: 'Drug', coins: has - 49 } });
      P.k = mine;
      assert.equal(await coins(P), 49);
      assert.equal((await land(P)).length, 1);
      const y = await take(P, { b: a.b });
      assert.deepEqual([names(y.poor), y.land], [['3'], undefined], JSON.stringify(y));
      assert.equal((await land(P)).length, 1, 'a field for no coins');
      assert.equal(await coins(P), 49);
      {
        const l = (await W(P.k, 'look?all=1')).t,
          m = /middle (\d+),(\d+)/.exec(l),
          at = /"Budka u dorogi"[^\n]* at (\d+),(\d+)/.exec(l);
        assert(
          m && at && Math.abs(at[1] - m[1]) < 14.5 && Math.abs(at[2] - m[2]) < 14.5,
          'what stood there does not stand at home: ' + (at && at[0]) + ', ' + (m && m[0]),
        );
      }
      void G;
    }
    // the stranger gives a field away: it is there again, with the same number
    await go(10 * MIN);
    const two = await line(O.b);
    await done(two, 'field/2/back');
    await go(MIN);
    const e = (await cut(O)).did,
      w = await take(O, { n: e.n, who: e.who });
    assert.deepEqual(names(w.land), ['2'], JSON.stringify(w));
    assert.equal((await land(O)).length, 1);
    assert.equal(await coins(O), had);
    // the owner has built on it since: it stays, and nobody gets coins for land that is still there
    await go(10 * MIN);
    const three = await line(O.b);
    await done(three, 'field/buy');
    await go(MIN);
    const own = (await O.b.ask('/api/world/invite', {})).j.key;
    await W(own, 'next');
    O.k = own;
    await make(own, 'Moy dom', '?field=3');
    const l = (await who(O)).list.filter((a) => a.kind === 'chat').sort((p, q) => p.no - q.no),
      g = (await O.b.go('cut', { id: l[l.length - 2].id })).j;
    assert(g.did, JSON.stringify(g));
    const x = await take(O, { n: g.did.n, who: g.did.who });
    assert.deepEqual([names(x.acre), x.unland], [['3'], undefined], JSON.stringify(x));
    assert.equal((await land(O)).length, 2);
    assert.equal(await coins(O), had - 50);
    assert(await stands(O, 'Moy dom'));
  });
  await test('after a stranger: a thing that a guest built before and changed afterwards is again what it was, and a closed world is open again', async () => {
    const O = await born('Marta'),
      R = await born('Gleb'),
      S = await born('Inna');
    await act(O.k, { friend: 'Gleb' });
    const m = await make(R.k, 'Fontan', in_(O));
    await act(O.k, { unfriend: 'Gleb' });
    await act(O.k, { friend: 'Inna' });
    await go(10 * MIN);
    const thief = await line(O.b);
    await act(thief, { friend: 'Gleb' });
    await act(thief, { let: { not: 'Inna' } });
    await make(R.k, 'Slomannyy fontan', '?replace=' + m);
    // the owner has ended it with her own hand before: what came in through the stranger goes all the same
    await make(R.k, 'Yama', in_(O));
    await act(O.k, { unfriend: 'Gleb' });
    const d = (await cut(O)).did,
      t = await take(O, { n: d.n, who: d.who });
    assert.deepEqual([t.open, t.friend], [['Inna'], ['Inna']], JSON.stringify(t));
    assert(await stands(O, 'Fontan'));
    assert(!(await stands(O, 'Slomannyy fontan')) && !(await stands(O, 'Yama')));
    await make(S.k, 'Podarok', in_(O));
  });
  await test('after a stranger: the laws of the world come back, and what strangers built while it was open to all goes home', async () => {
    const O = await born('Vlada'),
      R = await born('Prohozhiy'),
      F = await born('Zhenya');
    await act(O.k, { friend: 'Zhenya' });
    const m = await make(O.k, 'Zakony', '', ",rules:{name:'Sad',let:{build:'friends'}}");
    await go(10 * MIN);
    await refused(R.k, O, 'Nichego');
    const thief = await line(O.b);
    await make(thief, 'Zakony', '?replace=' + m, ",rules:{name:'Sad',let:{build:'all'}}");
    await make(R.k, 'Budka', in_(O));
    await make(F.k, 'Kacheli', in_(O));
    const d = (await cut(O)).did;
    assert.deepEqual(d.plan.leave, [{ name: 'Budka', who: 'Prohozhiy' }], JSON.stringify(d.plan));
    await take(O, { n: d.n, who: d.who });
    await refused(R.k, O, 'Nichego');
    assert(!(await stands(O, 'Budka')) && (await stands(O, 'Kacheli')));
    assert(/Budka/.test((await W(R.k, 'bin')).t));
    // the same when the stranger wrote the first law of this world
    const P = await born('Kostya');
    await make(P.k, 'Dom Kosti');
    await go(10 * MIN);
    const k = await line(P.b);
    await make(k, 'Vse mozhno', '', ",rules:{let:{build:'all'}}");
    await make(R.k, 'Budka vtoraya', in_(P));
    const e = (await cut(P)).did;
    await take(P, { n: e.n, who: e.who });
    await refused(R.k, P, 'Nichego');
    assert(!(await stands(P, 'Budka vtoraya')) && (await stands(P, 'Dom Kosti')));
  });
  await test('after a stranger: coins stay where they went, and the page says so by name', async () => {
    const O = await born('Darya'),
      R = await born('Kuzma'),
      had = (await me(R)).coins,
      thief = await line(O.b);
    await act(thief, { pay: { to: 'Kuzma', coins: 4 } });
    await act(thief, { pay: { to: 'Kuzma', coins: 6 } });
    const g = (await story(O)).find((x) => x.lines.some((l) => l.what === 'paid'));
    assert(g, 'What changed does not know about the coins');
    assert.deepEqual(
      g.lines.map((l) => [l.what, l.name, l.coins]),
      [['paid', 'Kuzma', 10]],
    );
    const d = (await cut(O)).did;
    assert.deepEqual(d.plan.paid, [{ name: 'Kuzma', coins: 10 }]);
    const t = await take(O, { n: d.n, who: d.who });
    assert.deepEqual(t.paid, [{ name: 'Kuzma', coins: 10 }]);
    assert.deepEqual([(await me(R)).coins, (await me(O)).coins], [had + 10, 0]);
  });
  await test('after a stranger: letters in his name are taken out of the boxes, notes to the keepers are withdrawn, and the own ones stay', async () => {
    const O = await born('Semyon'),
      R = await born('Alla');
    await make(R.k, 'Dom Ally');
    await act(O.k, { tell: { to: 'Alla', text: 'Privet, eto ya' } });
    await done(O.k, 'tell/broken', 'The door squeaks\nIt squeaks when I open it.');
    await done(O.k, 'tell/opinion', 'The sky is nice\nI like the sky a lot.');
    await go(10 * MIN);
    const thief = await line(O.b);
    await act(thief, { tell: { to: 'Alla', text: 'Ty mne nadoela' } });
    await act(thief, { sorry: { to: 'Alla', text: 'Prosti menya' } });
    await done(thief, 'tell/broken', 'Everything is rubbish\nThe game is rubbish and I hate it.');
    await done(thief, 'wish', 'Give me all the coins\nI want all the coins of everybody.');
    await done(thief, 'tell/2', 'The sky is ugly\nI hate the sky now.');
    const g = (await story(O)).find((x) => x.lines.some((l) => l.what === 'letter'));
    assert(g, 'What changed does not know about the letters');
    assert(
      g.lines.some((l) => l.what === 'noted' && l.name === 'Everything is rubbish'),
      JSON.stringify(g.lines),
    );
    assert.equal((await me(R)).inbox.filter((e) => e.type === 'letter' || e.type === 'sorry').length, 3);
    const d = (await cut(O)).did;
    assert.deepEqual(
      [d.plan.letters, d.plan.notes.sort()],
      [[{ name: 'Alla', n: 2 }], ['Everything is rubbish', 'Give me all the coins', 'The sky is ugly']],
      JSON.stringify(d.plan),
    );
    await take(O, { n: d.n, who: d.who });
    assert.deepEqual(
      (await me(R)).inbox.filter((e) => e.type === 'letter' || e.type === 'sorry').map((e) => e.text),
      ['Privet, eto ya'],
    );
    const l = (await W(O.k, 'tell')).t;
    assert(!/rubbish|all the coins|ugly/.test(l) && /door squeaks/.test(l) && /sky is nice/.test(l), l);
    assert(!/Ty mne nadoela|Prosti menya/.test((await W(R.k, 'next')).t + (await W(R.k, 'look')).t));
    const raw = fs
        .readFileSync(path.join(dir, 'notes.jsonl'), 'utf8')
        .trim()
        .split('\n')
        .map((s) => JSON.parse(s)),
      last = raw.filter((r) => r.p === O.id && r.n === 3).pop();
    assert.equal(last.withdrawn, 1, JSON.stringify(last));
    const rep = inbox.report(dir, { known: [] });
    assert(/WITHDRAWN p\d+\/3, BROKEN/.test(rep) && /WITHDRAWN p\d+\/4, WISH/.test(rep), rep);
    assert(!/^\d+\. .*(rubbish|all the coins|ugly)/m.test(rep), rep);
    assert(/"The sky is nice"/.test(rep) && /Withdrawn: 2/.test(rep), rep);
    const again = (await story(O)).find((x) => x.lines.some((q) => q.what === 'letter' && q.name === 'Alla' && q.off));
    assert(again, 'the diary does not say that they were taken back');
  });
  await test('after a stranger: what was taken back is not offered again, until that is undone', async () => {
    const O = await born('Rimma'),
      a = await make(O.k, 'Mayak');
    await go(10 * MIN);
    const thief = await line(O.b);
    await make(thief, 'Musor', '?replace=' + a);
    await done(thief, 'name', 'Voryuga');
    const d = (await cut(O)).did,
      find = async () =>
        (await story(O)).find((g) => !g.b && g.lines.some((l) => l.what === 'name' && l.to === 'Voryuga'));
    assert((await find()).can);
    const t = await take(O, { n: d.n, who: d.who });
    assert.equal((await me(O)).name, 'Rimma');
    const g = await find();
    assert(!g.can && g.over, 'the same thing is offered a second time: ' + JSON.stringify(g));
    const u = await take(O, { b: t.b });
    assert((await find()).can, 'undone, and it can not be taken back any more');
    await take(O, { b: u.b });
    assert(!(await find()).can);
  });
  await test('after a stranger: the page shows the friends and ends a friendship, the chat hears who they are and how to end it', async () => {
    const O = await born('Faina'),
      R = await born('Misha');
    assert.deepEqual((await who(O)).friends, []);
    await act(O.k, { friend: 'Misha' });
    await make(R.k, 'Lavka', in_(O));
    assert.deepEqual((await who(O)).friends, [{ id: R.id, name: 'Misha' }]);
    const l = (await W(O.k, 'look')).t;
    assert(/FRIENDS OF YOUR PERSON[^\n]*"Misha"[^\n]*"unfriend"[^\n]*"let":\{"not"/.test(l), l.slice(0, 900));
    assert.equal((await O.b.go('unfriend', { id: R.id })).s, 200);
    assert.deepEqual((await who(O)).friends, []);
    await refused(R.k, O, 'Eshche');
    assert(await stands(O, 'Lavka'), 'ending a friendship is not throwing things away');
    assert(!/FRIENDS OF YOUR PERSON/.test((await W(O.k, 'look')).t));
    const g = (await story(O)).find((x) => x.lines.some((q) => q.what === 'unfriend'));
    assert(g && g.can);
    const evil = new Browser(base);
    evil.cookie = O.k;
    assert.equal((await evil.go('unfriend', { id: R.id })).s, 404);
  });
  await test('after a stranger: next names the page of the game for keeping the world, without a key', async () => {
    const O = await born('Ulyana');
    let t = '';
    for (let i = 0; i < 12 && !/Keep my world/.test(t); i++) {
      await make(O.k, 'Dom ' + i);
      t = (await W(O.k, 'next')).t;
    }
    const s = t.split('\n').find((x) => /they press it themselves/.test(x));
    assert(s, t);
    assert(
      s.includes(base + '/world/') && !s.includes(O.k + '/world'),
      'the person is sent to an address with the key in it',
    );
  });
  await test('after a stranger: the diary of friends and letters is there after a restart too', async () => {
    const O = await born('Bella'),
      R = await born('Yasha');
    await go(10 * MIN);
    const thief = await line(O.b);
    await act(thief, { friend: 'Yasha' });
    await make(R.k, 'Saray', in_(O));
    await act(thief, { tell: { to: 'Yasha', text: 'Zahodi' } });
    const saved = async () => {
      const t = Date.now() + ahead;
      while ((await chat.ask('/api/world/health')).j.save.at <= t) await sleep(200);
    };
    await saved();
    await saved();
    srv.kill();
    await sleep(300);
    await start();
    const d = (await cut(O)).did;
    assert.deepEqual(kinds(d.lines), ['friend Yasha', 'letter Yasha']);
    const t = await take(O, { n: d.n, who: d.who });
    assert(!(await stands(O, 'Saray')));
    assert.deepEqual(
      (await me(R)).inbox.filter((e) => e.type === 'letter'),
      [],
    );
    await saved();
    await saved();
    srv.kill();
    await sleep(300);
    await start();
    const u = await take(O, { b: t.b });
    assert.deepEqual(
      u.come.map((x) => x.name),
      ['Saray'],
    );
    assert(await stands(O, 'Saray'));
  });
  // the stranger has the line of the chat of the owner, opens a page with it, and does his work with that same line
  const breakIn = async (x) => {
    const t = (await W(x.k, 'door', '')).t,
      b = new Browser(base, 'Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0');
    assert.equal((await b.through(t)).s, 200);
    await b.me();
    return { b, id: (await who(x)).list.filter((a) => a.kind === 'page' && a.fresh).pop().id };
  };
  const notMe = async (x, thief) => {
    const l = (await who(x)).list,
      r = (await x.b.go('cut', { id: l.find((a) => a.id === thief.id).from, not: thief.id })).j;
    assert(r.ok, JSON.stringify(r));
    return r;
  };
  const chest = async (x) => {
      const t = (await me(x)).treasure;
      return [t.state, Math.round(t.at[0]), Math.round(t.at[1]), t.name];
    },
    yard = async (x, dx, dz) => {
      const y = (await me(x)).yard;
      return { x: Math.round(y[0]) + dx + 0.5, z: Math.round(y[1]) + dz + 0.5 };
    },
    hide = async (k, o) => done(k, 'hide', JSON.stringify(o)),
    look = async (x) => {
      const n = (await me(x)).name,
        l = [];
      for (let i = 0; i < 4000; i += 400)
        l.push(
          ...(await chat.ask('/api/world/defs?l=' + [...Array(400).keys()].map((q) => q + i).join(','))).j.defs.filter(
            (d) => d.kind === 'person' && d.name === n,
          ),
        );
      return JSON.stringify(l[l.length - 1].look);
    };
  await test('a whole take back: what was built after the chosen moment never comes back because of it, only when the take back itself is undone', async () => {
    const O = await born('Agafya'),
      R = await born('Roman');
    await make(O.k, 'Dom Agafyi');
    await go(10 * MIN);
    const thief = await line(O.b);
    await act(thief, { friend: 'Roman' });
    await make(O.k, 'Lavochka');
    await make(R.k, 'Klyaksa', in_(O));
    await go(MIN);
    const d = (await cut(O)).did,
      t0 = await take(O, { n: d.n, who: d.who });
    assert(!(await stands(O, 'Klyaksa')));
    const u0 = await take(O, { b: t0.b });
    assert.deepEqual(
      u0.come.map((x) => x.name),
      ['Klyaksa'],
      'undone, and it does not come back',
    );
    assert(await stands(O, 'Klyaksa'));
    const t = await take(O, { b: u0.b });
    assert(!(await stands(O, 'Klyaksa')));
    // the line "a new chat came in" lies before the friendship; the own bench lies between the friendship and the thing of the friend
    const g = await story(O),
      came = g.filter((x) => x.came && x.n).sort((a, b) => b.at - a.at)[0],
      bench = g.find((x) => !x.b && x.lines.some((l) => l.name === 'Lavochka'));
    assert(came && bench);
    for (const n of [came.n, bench.n, bench.n + 1]) {
      const q = (await O.b.go('plan', { n })).j;
      assert.deepEqual(
        [q.come, q.friend],
        [undefined, undefined],
        'an older moment brings back what the stranger let in: ' + JSON.stringify(q),
      );
    }
    const u = await take(O, { n: came.n });
    assert(
      !(await stands(O, 'Klyaksa')) && (await stands(O, 'Dom Agafyi')) && !(await stands(O, 'Lavochka')),
      JSON.stringify(u),
    );
    assert(!(await me(O)).friends.includes(R.id));
    await take(O, { b: u.b });
    assert(!(await stands(O, 'Klyaksa')) && (await stands(O, 'Lavochka')));
    assert.equal((await O.b.go('take', { b: t.b })).s, 409, 'an older one has a button again');
    assert(!(await stands(O, 'Klyaksa')));
  });
  await test('a whole take back: a treasure that the stranger hid is where it was before, and when somebody found it the page says who', async () => {
    const O = await born('Lukerya'),
      R = await born('Kladoiskatel'),
      at = await yard(O, 7, 9),
      far = await yard(R, 4, 6);
    await hide(O.k, Object.assign({ name: 'Moy larets' }, at));
    const was = await chest(O);
    assert.equal(was[0], 'hidden');
    await go(10 * MIN);
    const thief = await line(O.b);
    await hide(thief, Object.assign({ name: 'Ha ha' }, far));
    assert.notDeepEqual(await chest(O), was);
    const g = (await story(O)).find((x) => x.lines.some((l) => l.what === 'hid'));
    assert(g && g.can, 'What changed does not know about the treasure');
    const d = (await cut(O)).did;
    assert.deepEqual(
      [d.plan.hide, d.plan.home, d.plan.found],
      [['Moy larets'], undefined, undefined],
      JSON.stringify(d.plan),
    );
    const t = await take(O, { n: d.n, who: d.who, mark: d.plan.mark });
    assert.deepEqual(t.hide, ['Moy larets']);
    assert.deepEqual(await chest(O), was, JSON.stringify(t));
    const u = await take(O, { b: t.b });
    assert.deepEqual(
      (await chest(O)).slice(0, 4),
      ['hidden', Math.round(far.x), Math.round(far.z), 'Ha ha'],
      JSON.stringify([u, far]),
    );
    {
      const v = await take(O, { b: u.b });
      assert.deepEqual(await chest(O), was, JSON.stringify(v));
    }
    // it was at home before; the thing that the stranger hid it in goes away in the same moment
    const P = await born('Marfa'),
      home = await chest(P);
    assert.equal(home[0], 'safe');
    const k = await line(P.b);
    await make(k, 'Yama', '', ',keeps:true');
    const id = Number(
      (/#(\d+)[^\n]*Yama|Yama[^\n]*#(\d+)/.exec((await W(P.k, 'look?all=1')).t) || []).slice(1).find(Boolean),
    );
    assert(id, 'the number of the pit is not known');
    await hide(k, { in: id });
    const e = (await cut(P)).did;
    assert.deepEqual([e.plan.home, e.plan.hide], [[home[3]], undefined], JSON.stringify(e.plan));
    await take(P, { n: e.n, who: e.who });
    assert.deepEqual(await chest(P), home);
    assert(!(await me(P)).inbox.some((x) => x.type === 'open'), 'the page says that it lies open somewhere');
    // somebody found it and took it home: the coins are theirs
    const Q = await born('Pelageya', '127.0.79.1') /* found by somebody of the same house it would go home */,
      z = await ((chat.from = Q.b.from), line(Q.b));
    await hide(z, far);
    chat.from = undefined;
    const had = (await me(R)).coins,
      r = (
        await W(R.k, 'do?wait=30', JSON.stringify([{ home: true }, { go: [far.x, far.z] }, { dig: [far.x, far.z] }]))
      ).t;
    for (let i = 0; i < 80 && (await me(R)).coins === had; i++) {
      if (i % 20 === 0) await act(R.k, { home: true });
      await sleep(250);
    }
    const got = (await me(R)).coins - had;
    assert(got > 0, 'nobody found it: ' + r);
    const f = (await cut(Q)).did;
    assert.deepEqual(
      [f.plan.found, f.plan.home, f.plan.hide],
      [[{ name: 'Kladoiskatel', coins: got }], undefined, undefined],
      JSON.stringify(f.plan),
    );
    assert.deepEqual((await take(Q, { n: f.n, who: f.who })).found, [{ name: 'Kladoiskatel', coins: got }]);
    assert.equal((await me(R)).coins, had + got);
  });
  const again = async () => {
    const saved = async () => {
      const n = Date.now() + ahead;
      while ((await chat.ask('/api/world/health')).j.save.at <= n) await sleep(200);
    };
    await saved();
    await saved();
    srv.kill();
    await sleep(300);
    await start();
  };
  // The own chat builds, writes, pays and dresses; minutes later somebody comes in with its line and does all that a stranger does, with that same line. Then the owner says "not me"
  const robbed = async (name, other, kept, between) => {
    const O = await born(name),
      R = await born(other),
      dom = await make(O.k, 'Dom');
    await done(O.k, 'tell/opinion', 'The sea is nice\nI like the sea a lot.');
    await act(O.k, { pay: { to: other, coins: 1 } });
    await act(O.k, { wear: [[0, 0, 0, 1, 2, 1, '#112233']] });
    const own = await look(O);
    if (kept) assert.equal((await O.b.go('paper')).s, 200);
    await go(MIN);
    const thief = await breakIn(O),
      from = Date.now() + ahead;
    await sleep(3200);
    await make(O.k, 'Razvaliny', '?replace=' + dom);
    await make(O.k, 'Kucha');
    await done(O.k, 'name', name + 'durak');
    await act(O.k, { pay: { to: other, coins: 2 } });
    await act(O.k, { grow: 2 });
    await act(O.k, { wear: [[0, 0, 0, 3, 3, 3, '#ff0000']] });
    await act(O.k, { tell: { to: other, text: 'Uhodi' } });
    await act(O.k, { tell: { to: other, text: 'Sovsem uhodi' } });
    await done(O.k, 'tell/broken', 'All is bad\nEverything here is bad, all of it.');
    assert.notEqual(await look(O), own);
    if (between) await between();
    const d = (await notMe(O, thief)).did;
    assert(d && d.plan);
    const t = await take(O, { n: d.n, who: d.who, mark: d.plan.mark });
    O.k = await line(O.b);
    return { O, R, d, q: d.plan, t, own, from };
  };
  for (const kept of [false, true])
    await test(`a whole take back: the first offer begins when the stranger came in, and what the own chat built minutes before stays (${kept ? 'with' : 'without'} a way back that was saved in between)`, async () => {
      const { O, R, d, q, from } = await robbed(kept ? 'Igorek' : 'Olechka', kept ? 'Rostik' : 'Renat', kept);
      assert(await stands(O, 'Dom'), 'the own house is gone: ' + JSON.stringify(q));
      assert(!(await stands(O, 'Razvaliny')) && !(await stands(O, 'Kucha')));
      assert(/sea is nice/.test((await W(O.k, 'tell')).t), 'the own note is withdrawn too');
      assert.deepEqual(
        [q.back, q.gone.sort(), q.notes, q.name, q.paid],
        [['Dom'], ['Kucha', 'Razvaliny'], ['All is bad'], O.name, [{ name: R.name, coins: 2 }]],
        JSON.stringify(q),
      );
      assert(
        !d.lines.some((l) => l.what === 'made' && l.name === 'Dom'),
        'the own work of before stands among the changes: ' + JSON.stringify(d.lines),
      );
      assert(Math.abs(d.since - from) < 5000, 'the page does not know from when on: ' + d.since);
      assert(
        (await story(O)).some(
          (x) =>
            x.can &&
            x.lines.some((z) => z.what === 'made' && z.name === 'Dom') &&
            !x.lines.some((z) => z.name === 'Kucha'),
        ),
        'the own work and that of the stranger are one line, so the moment between them can not be chosen',
      );
    });
  await test('a whole take back: the public list of what happened shows the present name', async () => {
    const { O } = await robbed('Timofey', 'Zlata', false, again),
      quiet = async (when) => {
        const l = (await chat.ask('/api/world/log')).j;
        assert.deepEqual(
          l.filter((e) => /durak/.test([e.who, e.owner, e.to, e.by].join(' '))),
          [],
          'the joke of the stranger still stands in what happened' + when,
        );
        assert(
          l.some((e) => e.p === O.id && e.who === O.name && e.what === 'Kucha'),
          'the line itself is gone' + when,
        );
      };
    await quiet('');
    await again();
    await quiet(', after a restart');
    await done(O.k, 'name', 'Timosha');
    await again();
    assert(
      !(await chat.ask('/api/world/log')).j.some((e) => e.p === O.id && e.who === 'Timofey'),
      'a line that was read from the disk keeps the old name',
    );
  });
  await test('a whole take back: the clothes go back too, also after a restart, and nothing is said about clothes that nobody knows', async () => {
    const { O, q, t, own } = await robbed('Vasilisa', 'Prohor');
    assert.equal(await look(O), own, 'the clothes of the stranger stay');
    assert.deepEqual(q.wore, ['']);
    const other = (await story(O)).find((x) => x.lines.some((z) => z.what === 'wore'));
    assert(other);
    await again();
    const u = await take(O, { b: t.b });
    assert.notEqual(await look(O), own);
    await take(O, { b: u.b });
    assert.equal(await look(O), own);
    const P = await born('Uliana'),
      k = await line(P.b);
    await make(k, 'Kust');
    assert.equal((await cut(P)).did.plan.wore, undefined);
  });
  await test('a whole take back: coins that the stranger spent on force are named', async () => {
    const { q, t } = await robbed('Zahar', 'Emma');
    assert.deepEqual([q.grown, t.grown], [[{ coins: 2 }], [{ coins: 2 }]], JSON.stringify(q));
  });
  await test('a whole take back: whoever got a letter that is withdrawn reads one kind line, with the right name', async () => {
    const { O, R } = await robbed('Nikifor', 'Aglaya'),
      n1 = (await W(R.k, 'next')).t,
      n2 = (await W(R.k, 'next')).t + (await W(R.k, 'look')).t,
      said = /2 letters in the name of "Nikifor" were not written by them; they are withdrawn/g;
    assert.equal((n1.match(said) || []).length, 1, 'next does not say it: ' + n1);
    assert(!said.test(n2), 'it is said twice');
    const box = (await me(R)).inbox;
    assert.deepEqual(
      box.filter((e) => e.type === 'letter'),
      [],
    );
    assert.deepEqual(
      box.filter((e) => e.type === 'withdrawn').map((e) => e.who),
      [O.name],
      'whoever got the letters hears nothing',
    );
    const E = await robbed('Pankrat', 'Evpraksiya');
    const seen = (await W(E.R.k, 'look')).t;
    assert(
      /2 letters in the name of "Pankrat" were not written by them; they are withdrawn/.test(seen),
      'look does not say it',
    );
    assert(!/(is|are) withdrawn/.test((await W(E.R.k, 'next')).t), 'look said it, and next says it again');
    // who paid has one name, the present one, in the box of the other player too
    const X = await born('Balamut'),
      Y = await born('Stepanida');
    await act(X.k, { pay: { to: 'Stepanida', coins: 2 } });
    await done(X.k, 'name', { name: 'Svetozar' });
    assert.deepEqual(
      (await me(Y)).inbox.filter((e) => e.type === 'coins').map((e) => e.who),
      ['Svetozar'],
    );
  });
  await test('the last holes: only the newest take back can be undone, and before an undo the page says who may do what again', async () => {
    const O = await born('Rogneda'),
      R = await born('Ratibor'),
      K = await born('Katerina');
    const m = await make(O.k, 'Zakony', '', ",rules:{name:'Sad',let:{build:'friends',hit:'nobody',take:'nobody'}}");
    await act(O.k, { friend: 'Katerina' });
    await make(K.k, 'Lavka Kati', in_(O));
    await go(10 * MIN);
    const thief = await line(O.b);
    await make(thief, 'Zakony', '?replace=' + m, ",rules:{name:'Sad',let:{build:'all',hit:'all',take:'all'}}");
    await act(thief, { let: { not: 'Katerina' } });
    await make(R.k, 'Klyaksa', in_(O));
    const d = (await cut(O)).did,
      t = await take(O, { n: d.n, who: d.who });
    assert(!(await stands(O, 'Klyaksa')) && (await stands(O, 'Lavka Kati')));
    await go(MIN);
    // the plan says in plain words whom an undo lets in
    const of = (l, b) => l.find((x) => x.b === b),
      q = (await O.b.go('plan', { b: t.b })).j;
    assert.deepEqual(
      q.rights,
      [
        { act: 'build', all: 1 },
        { act: 'hit', all: 1 },
        { act: 'take', all: 1 },
      ],
      JSON.stringify(q),
    );
    const u = await take(O, { b: t.b, mark: q.mark });
    await make(R.k, 'Vtoraya klyaksa', in_(O));
    const back = (await O.b.go('plan', { b: u.b })).j;
    assert.deepEqual(back.rights, [{ act: 'build', names: ['Katerina'] }], JSON.stringify(back));
    const t1 = await take(O, { b: u.b });
    await refused(R.k, O, 'Eshche');
    await make(K.k, 'Bant Kati', in_(O));
    // a second one, of something else
    await make(O.k, 'Pen');
    const n = (await story(O)).find((g) => g.lines.some((l) => l.name === 'Pen')).n,
      t2 = await take(O, { n, who: [(await lastChat(O)).id] }),
      g = await story(O);
    assert(of(g, t2.b).can, 'the newest one can not be undone');
    for (const x of [t, u, t1])
      assert(!of(g, x.b).can && of(g, x.b).past, 'the page still has the button of the older one');
    for (const x of [t, u, t1])
      for (const w of ['plan', 'take']) {
        const r = await O.b.go(w, { b: x.b });
        assert.deepEqual([r.s, r.j.error], [409, 'passed'], w + ' of the older one: ' + r.t);
      }
    await refused(R.k, O, 'Eshche');
    assert((await me(O)).friends.includes(K.id));
    for (const x of ['Lavka Kati', 'Bant Kati']) assert(await stands(O, x), x);
    assert(!(await stands(O, 'Klyaksa')));
    // the newest one is undone: that is the newest now, and the older ones stay what they are
    const u2 = await take(O, { b: t2.b });
    assert(await stands(O, 'Pen'));
    assert.equal(u2.rights, undefined, 'nobody may do more now: ' + JSON.stringify(u2.rights));
    assert(!of(await story(O), t1.b).can && of(await story(O), u2.b).can);
    // after a restart it is known too
    await again();
    assert(!of(await story(O), t2.b).can && of(await story(O), t2.b).past);
  });
  await test('the last holes: what was built and taken away through one line in between is named, and comes back with one press, never by itself', async () => {
    const O = await born('Yaroslava');
    await make(O.k, 'Dom');
    await go(MIN);
    const thief = await breakIn(O),
      a = await make(O.k, 'Kolodets'),
      b = await make(O.k, 'Skameyka');
    await go(2 * MIN);
    await done(O.k, 'name', 'Pen');
    for (const m of [a, b]) await done(O.k, 'remove/' + m);
    const r = await notMe(O, thief),
      d = r.did,
      s = d.plan.short;
    assert(s, 'nobody names the well: ' + JSON.stringify(d.plan));
    assert.deepEqual(s.map((x) => x.name).sort(), ['Kolodets', 'Skameyka']);
    assert(
      s.every((x) => x.til - x.at >= 2 * MIN && x.til - x.at < 3 * MIN && x.e),
      JSON.stringify(s),
    );
    assert.deepEqual(
      d.lines
        .filter((l) => l.what === 'short')
        .map((l) => l.name)
        .sort(),
      ['Kolodets', 'Skameyka'],
      JSON.stringify(d.lines),
    );
    const seen = async (name) =>
      (await story(O)).flatMap((g) => g.lines).find((l) => l.what === 'short' && l.name === name);
    assert((await seen('Kolodets')).e, 'What changed does not know about the well');
    assert(!(await stands(Object.assign({}, O, { k: await line(O.b) }), 'Kolodets')), 'it came back by itself');
    const e = (n) => s.find((x) => x.name === n).e,
      one = await O.b.go('back', { e: e('Kolodets') });
    assert.equal(one.s, 200, one.t);
    O.k = await line(O.b);
    assert(await stands(O, 'Kolodets'));
    assert(!(await seen('Kolodets')).e, 'it stands there and is offered again');
    assert.notEqual((await O.b.go('back', { e: e('Kolodets') })).s, 200);
    // it changes nothing of what the "take back" has shown; and afterwards the other one can still come
    const t = await take(O, { n: d.n, who: d.who, mark: d.plan.mark });
    assert.equal(t.name, 'Yaroslava', JSON.stringify(t));
    assert(await stands(O, 'Kolodets'));
    assert(!(await stands(O, 'Skameyka')));
    assert.deepEqual(
      t.short.map((x) => x.name),
      ['Skameyka'],
    );
    assert.equal((await O.b.go('back', { e: e('Skameyka') })).s, 200);
    assert(await stands(O, 'Skameyka'));
    // built, then somebody else was at work, then taken away: it is one line in the offer all the same, and in the history the line of what was taken back has the button
    const Q = await born('Lyubava');
    await go(MIN);
    const z = await breakIn(Q),
      k2 = (await z.b.ask('/api/world/invite', {})).j.key,
      m = await make(Q.k, 'Pech');
    await go(2 * MIN);
    await act(k2, { friend: 'Yaroslava' });
    await done(Q.k, 'remove/' + m);
    const c = (await notMe(Q, z)).did;
    assert.deepEqual(
      [c.lines.map((l) => [l.what, l.name]), c.plan.short.map((x) => x.name)],
      [
        [
          ['short', 'Pech'],
          ['friend', 'Yaroslava'],
        ],
        ['Pech'],
      ],
      JSON.stringify(c),
    );
    assert(new Set(c.lines.map((l) => l.by)).size === 2, 'nobody says whose line it was');
    await take(Q, { n: c.n, who: c.who });
    const gone = (await story(Q)).flatMap((g) => g.lines).find((l) => l.what === 'removed' && l.name === 'Pech');
    assert(gone && gone.e, 'taken back, and the oven has no way back: ' + JSON.stringify(gone));
    assert.equal((await Q.b.go('back', { e: gone.e })).s, 200);
    // nobody else brings it back, and a number that is none of these does nothing
    const Z = await born('Chuzhoy');
    assert.notEqual((await Z.b.go('back', { e: e('Skameyka') })).s, 200);
    assert.notEqual((await O.b.go('back', { e: 0 })).s, 200);
  });
  await test('the last holes: a friend who stays a friend keeps the things, whatever moment is chosen; who does not gets them back with a kind line', async () => {
    const O = await born('Vseslava'),
      K = await born('Katyusha'),
      box = async () => (await me(K)).inbox.filter((e) => e.type === 'left');
    await act(O.k, { friend: 'Katyusha' });
    await make(O.k, 'Dom');
    await go(10 * MIN);
    await done(O.k, 'name', 'Kochka');
    await go(MIN);
    const here = in_({ name: 'Kochka' }),
      shop = await make(K.k, 'Lavka Kati', here);
    await make(K.k, 'Bant Kati', here);
    await go(MIN);
    await make(O.k, 'Sad');
    const n = (await story(O)).find((g) => g.lines.some((l) => l.what === 'name' && l.to === 'Kochka')).n,
      q = (await O.b.go('plan', { n })).j;
    assert.deepEqual([q.gone, q.leave, q.name], [['Sad'], undefined, 'Vseslava'], JSON.stringify(q));
    const t = await take(O, { n, mark: q.mark });
    for (const x of ['Lavka Kati', 'Bant Kati'])
      assert(await stands(O, x), x + ' is gone, without a word: ' + JSON.stringify(t));
    assert.deepEqual(await box(), []);
    await take(O, { b: t.b });
    assert(await stands(O, 'Lavka Kati'));
    // the shop was taken away by the stranger and came back; the undo of that leaves it to her too
    await go(10 * MIN);
    const thief = await line(O.b);
    await done(thief, 'remove/' + shop);
    assert(!(await stands(O, 'Lavka Kati')));
    const d = (await cut(O)).did,
      v = await take(O, { n: d.n, who: d.who });
    assert(await stands(O, 'Lavka Kati'));
    const u = await take(O, { b: v.b });
    assert(await stands(O, 'Lavka Kati'), 'the undo takes a thing of a friend: ' + JSON.stringify(u));
    assert.deepEqual(await box(), []);
    // back to before the friendship: named with the owner, into her bin, one line to her
    const f = (await story(O)).flatMap((g) => g.lines).find((l) => l.what === 'friend').n,
      w = (await O.b.go('plan', { n: f })).j;
    assert.deepEqual(
      [w.unfriend, (w.leave || []).map((x) => [x.name, x.who]).sort()],
      [
        ['Katyusha'],
        [
          ['Bant Kati', 'Katyusha'],
          ['Lavka Kati', 'Katyusha'],
        ],
      ],
      JSON.stringify(w),
    );
    assert(!w.gone.some((x) => /Kati/.test(x)));
    await take(O, { n: f, mark: w.mark });
    assert.equal((await box()).length, 1);
    assert(/Lavka Kati/.test((await W(K.k, 'bin')).t));
  });
  await test('the last holes: a treasure that the stranger dug out lies in its place again, and the coins of it go off as far as they are there', async () => {
    const O = await born('Dobrava'),
      R = await born('Radim'),
      at = await yard(O, 7, 9);
    await hide(O.k, Object.assign({ name: 'Moy larets' }, at));
    await go(60 * MIN);
    const was = await chest(O),
      purse = async (x) => (await me(x)).coins,
      had = await purse(O),
      his = await purse(R),
      thief = await line(O.b),
      got = Number(/\+(\d+) coins/.exec(await act(thief, { cash: true }))[1]);
    assert(got > 2 && (await purse(O)) === had + got);
    await act(thief, { pay: { to: 'Radim', coins: had + 1 } });
    const l = (await story(O)).flatMap((g) => g.lines).find((x) => x.what === 'dug');
    assert(l && l.coins === got && l.name === 'Moy larets', 'What changed does not know that it was dug out');
    const d = (await cut(O)).did;
    assert.deepEqual(
      [d.plan.hide, d.plan.dug, d.plan.paid],
      [['Moy larets'], [{ coins: got - 1, of: got }], [{ name: 'Radim', coins: had + 1 }]],
      JSON.stringify(d.plan),
    );
    const t = await take(O, { n: d.n, who: d.who, mark: d.plan.mark });
    assert.deepEqual(await chest(O), was, JSON.stringify(t));
    assert.deepEqual(
      [await purse(O), await purse(R)],
      [0, his + had + 1],
      'somebody else pays, or the coins are there twice',
    );
    const again1 = Number(/\+(\d+) coins/.exec(await act(O.k, { cash: true }))[1]);
    assert(Math.abs(again1 - got) <= 1, `it was worth ${got} and is worth ${again1}`);
    // the undo: out of the ground again, and the coins come back
    const P = await born('Zabava');
    await hide(P.k, Object.assign({ name: 'Shkatulka' }, await yard(P, 6, 8)));
    await go(60 * MIN);
    const p0 = await chest(P),
      c0 = await purse(P),
      k = await line(P.b);
    await act(k, { cash: true });
    const c1 = await purse(P),
      e = (await cut(P)).did,
      v = await take(P, { n: e.n, who: e.who });
    assert.deepEqual([await chest(P), await purse(P)], [p0, c0]);
    const u = await take(P, { b: v.b });
    assert.deepEqual([(await chest(P))[0], await purse(P)], ['safe', c1], JSON.stringify(u));
    await take(P, { b: u.b });
    assert.deepEqual([await chest(P), await purse(P)], [p0, c0]);
  });
  await test('the last holes: the undo of a take back keeps the hiding place of the treasure', async () => {
    const O = await born('Milava'),
      far = await yard(O, 9, -8);
    assert.equal((await chest(O))[0], 'safe');
    const thief = await line(O.b);
    await make(thief, 'Musor');
    await hide(thief, Object.assign({ name: 'Ha ha' }, far));
    const there = await chest(O);
    assert.equal(there[0], 'hidden');
    const d = (await cut(O)).did,
      t = await take(O, { n: d.n, who: d.who });
    assert.equal((await chest(O))[0], 'safe');
    const u = await take(O, { b: t.b });
    assert.deepEqual(u.hide, ['Ha ha'], JSON.stringify(u));
    assert.deepEqual(await chest(O), there);
    await take(O, { b: u.b });
    assert.equal((await chest(O))[0], 'safe');
  });
  await test('the last holes: a treasure that can not go back into its place comes home with what it had grown, not with the coins of the start', async () => {
    const O = await born('Yaromila'),
      far = await yard(O, 9, -8),
      m = await make(O.k, 'Sunduk'),
      id = Number(
        (/#(\d+)[^\n]*Sunduk|Sunduk[^\n]*#(\d+)/.exec((await W(O.k, 'look?all=1')).t) || []).slice(1).find(Boolean),
      );
    assert(id, 'the number of the chest is not known');
    await hide(O.k, { in: id });
    const thief = await line(O.b);
    await hide(thief, far);
    await done(O.k, 'remove/' + m);
    const d = (await cut(O)).did;
    await take(O, { n: d.n, who: d.who });
    assert.equal((await chest(O))[0], 'safe');
    const c = (await me(O)).coins;
    await hide(O.k, far);
    const r = await act(O.k, { cash: true });
    assert.equal((await me(O)).coins, c, r);
  });
  // ---------- the words afterwards ----------
  const groupOf = async (x, what, nm) =>
      (await story(x)).find((g) => g.lines.some((l) => l.what === what && (!nm || l.name === nm))),
    binOf = async (x) => (await W(x.k, 'bin')).t;
  await test('the words afterwards: a friend whom the own chat let in is told nothing about somebody else, and after the undo nothing at all', async () => {
    const O = await born('Dobrynya'),
      K = await born('Nastasya');
    await act(O.k, { friend: 'Nastasya' });
    await make(K.k, 'Skameyka', in_(O));
    await go(10 * MIN);
    const g = await groupOf(O, 'friend');
    let t = await take(O, { n: g.n });
    assert.deepEqual([t.unfriend, t.leave], [['Nastasya'], [{ name: 'Skameyka', who: 'Nastasya' }]], JSON.stringify(t));
    const box = async (w) => (await me(K)).inbox.filter((e) => e.type === w);
    assert.equal((await box('left')).length, 1);
    assert(/Skameyka/.test(await binOf(K)));
    const u = await take(O, { b: t.b });
    assert(await stands(O, 'Skameyka'));
    assert.deepEqual(await box('left'), [], 'the line about it is still in her box');
    const n = (await W(K.k, 'next')).t;
    assert(!/took back|somebody else|lies in/.test(n), n);
    assert(!/Skameyka/.test(await binOf(K)), 'it stands, and lies in her bin too: ' + (await binOf(K)));
    t = await take(O, { b: u.b });
    assert.deepEqual(await box('came'), [], 'it is gone again, and her box says that it stands');
    const n2 = (await W(K.k, 'next')).t,
      l2 = (await box('left'))[0];
    assert(/"Dobrynya" put their world back to an earlier moment/.test(n2) && /Skameyka/.test(n2), n2);
    assert(!/somebody else|in the name of/.test(n2), 'nobody else was there: ' + n2);
    assert(l2.own, 'the page can not know it');
    assert(/Skameyka/.test(await binOf(K)));
    // the same for a letter that the own chat had written
    const L = await born('Mikula'),
      M = await born('Glafira');
    await act(L.k, { tell: { to: 'Glafira', text: 'Privet' } });
    await take(L, { n: (await groupOf(L, 'letter')).n });
    const n3 = (await W(M.k, 'next')).t;
    assert(/"Mikula" took back a letter/.test(n3) && !/not written by/.test(n3), n3);
    // let in by a line that was disconnected: somebody else
    const F = await born('Sadko'),
      S = await born('Volga'),
      thief = await line(F.b);
    await act(thief, { friend: 'Volga' });
    await make(S.k, 'Bashnya Volgi', in_(F));
    const d = (await cut(F)).did;
    await take(F, { n: d.n, who: d.who });
    assert(/somebody else had let them in, in the name of "Sadko"/.test((await W(S.k, 'next')).t));
    assert(!(await me(S)).inbox.find((e) => e.type === 'left').own);
  });
  await test('the words afterwards: coins that a disconnected line paid are no reason for thanks, and the line says who did not pay them', async () => {
    const O = await born('Lyubomir'),
      R = await born('Zhdan');
    await act(O.k, { pay: { to: 'Zhdan', coins: 1 } });
    await go(10 * MIN);
    const thief = await line(O.b);
    await act(thief, { pay: { to: 'Zhdan', coins: 2 } });
    const d = (await cut(O)).did,
      t = await take(O, { n: d.n, who: d.who }),
      rows = async () => (await me(R)).inbox.filter((e) => e.type === 'coins').map((e) => [e.coins, !!e.not]);
    assert.deepEqual(await rows(), [
      [1, false],
      [2, true],
    ]);
    const n = (await W(R.k, 'next')).t;
    assert(/Somebody else paid you 2 coins in the name of "Lyubomir"/.test(n), n);
    assert(!/"?Lyubomir"? paid you 2/.test(n), n);
    assert(/paid your person 1 coin\./.test(n), 'the coin that he paid himself is worth thanks: ' + n);
    assert(/somebody else paid you 2 coins in the name of "Lyubomir"/.test((await W(R.k, 'look')).t));
    await take(O, { b: t.b });
    assert.deepEqual(
      await rows(),
      [
        [1, false],
        [2, true],
      ],
      'an undo does not change who paid',
    );
    const P = await born('Bogdan'),
      Q = await born('Yarilo'),
      k = await line(P.b);
    await act(k, { pay: { to: 'Yarilo', coins: 2 } });
    const e = (await cut(P)).did;
    await take(P, { n: e.n, who: e.who });
    const q = (await W(Q.k, 'next')).t + (await W(Q.k, 'next')).t;
    assert(!/ASK THIS NOW|say thanks/.test(q), 'thanks for coins that he never paid: ' + q);
  });
  await test('the words afterwards: one take back has the button, whatever was undone, and the preview says when the work of a disconnected line comes back', async () => {
    const O = await born('Peresvet'),
      R = await born('Oslyabya');
    await make(O.k, 'Terem');
    await go(10 * MIN);
    const thief = await line(O.b);
    await act(thief, { friend: 'Oslyabya' });
    await done(thief, 'name', { name: 'Balbes' });
    const d = (await cut(O)).did,
      t1 = await take(O, { n: d.n, who: d.who });
    O.k = await line(O.b);
    const buttons = async () => (await story(O)).filter((g) => g.b).map((g) => [g.b, !!g.can]),
      try_ = async (b) => (await O.b.go('plan', { b })).s,
      mine = async (name) => {
        await go(10 * MIN);
        await make(O.k, name);
        return take(O, { n: (await groupOf(O, 'made', name)).n });
      };
    const p1 = (await O.b.go('plan', { b: t1.b })).j;
    assert(p1.foul, 'nobody says that the work of the stranger comes back: ' + JSON.stringify(p1));
    const t2 = await mine('Lavka'),
      t3 = await mine('Skamya'),
      p3 = (await O.b.go('plan', { b: t3.b })).j;
    assert(!p3.foul, JSON.stringify(p3));
    const u3 = await take(O, { b: t3.b });
    assert.deepEqual(await buttons(), [
      [u3.b, true],
      [t3.b, false],
      [t2.b, false],
      [t1.b, false],
    ]);
    assert.deepEqual([await try_(t1.b), await try_(t2.b), await try_(t3.b), await try_(u3.b)], [409, 409, 409, 200]);
    for (const b of [t1.b, t2.b, t3.b]) assert.equal((await O.b.go('take', { b })).s, 409);
    assert.equal((await me(O)).name, 'Peresvet');
    assert(!(await O.b.go('plan', { b: u3.b })).j.foul);
    const v = await take(O, { b: u3.b });
    assert.deepEqual(
      (await buttons()).filter((x) => x[1]),
      [[v.b, true]],
    );
  });
  // ---------- who did it ----------
  // Four people read what happened: the owner, a friend whom the own chat let in, the friend of the stranger, somebody who passes by. The owner did much with the same chat that the stranger came in by, and that chat is
  // disconnected too. No sentence may name the owner for a deed of the stranger, or somebody else for a deed of the owner
  const WORDS = {};
  for (const lang of ['en', 'ru']) {
    const vm = require('vm'),
      at = path.join(__dirname, '..', '..', 'client'),
      el = () => ({ style: {}, append() {} }),
      box = {
        URLSearchParams,
        Intl,
        location: { search: '' },
        navigator: { languages: [lang] },
        localStorage: { getItem: () => lang, setItem() {} },
        document: {
          cookie: '',
          documentElement: {},
          body: { append() {} },
          createElement: el,
          getElementById: () => null,
        },
      };
    box.window = box;
    box.fetch = async (u) => ({
      ok: true,
      json: async () =>
        u.endsWith('words')
          ? []
          : JSON.parse(fs.readFileSync(path.join(at, 'lang', (u.endsWith('ru') ? 'ru' : 'en') + '.json'), 'utf8')),
    });
    vm.runInNewContext(fs.readFileSync(path.join(at, 'words.js'), 'utf8'), box);
    while (!box.WORDS) await sleep(20);
    WORDS[lang] = box.WORDS;
  }
  // the lines behind the bell, as quiet.js puts them together
  const bell = async (x, lang) => {
    const S = WORDS[lang],
      m = await me(x),
      l = (await x.b.ask('/api/world/log')).j;
    return [
      ...l
        .filter((e) => !String(e.p).startsWith('npc-') && S.f[e.type] && !['join', 'visit'].includes(e.type))
        .map((e) => S.f[e.type](Object.assign({}, e, { when: 'HH:MM' })).replace(/<\/?i>/g, '')),
      ...m.inbox.filter((e) => S.mine[e.type]).map((e) => S.mine[e.type](e)),
    ];
  };
  const reads = async (x) => {
    const next = (await W(x.k, 'next')).t,
      look = (await W(x.k, 'look?all=1')).t;
    return {
      next: next.split('\n').filter((s) => /^- |nothing of|stands/i.test(s)),
      look: look.split('\n').filter((s) => / ago: |NO MOVES|NOTHING OF/.test(s)),
      en: await bell(x, 'en'),
      ru: await bell(x, 'ru'),
    };
  };
  const all4 = async (l, step) => {
    const o = {};
    for (const x of l) {
      o[x.name] = await reads(x);
      if (process.env.DUMP)
        console.log(
          `\n===== ${step}: ${x.name}\n` +
            Object.entries(o[x.name])
              .map(([k, v]) => `  [${k}]\n` + v.map((s) => '    ' + s).join('\n'))
              .join('\n'),
        );
    }
    return o;
  };
  const hideAt = async (x) => {
      const m = /middle (-?\d+),(-?\d+)/.exec((await W(x.k, 'look?all=1')).t);
      return done(x.k, 'hide', JSON.stringify({ x: Number(m[1]) + 5, z: Number(m[2]) + 5 }));
    },
    OTHER = /somebody else|кто-то другой/i;
  await test('who did it: the words of all four after a take back of the stranger, its undo, an older take back and its undo', async () => {
    const O = await born('Vedeney'),
      K = await born('Katya'),
      R = await born('Romashka'),
      P = await born('Putnik'),
      four = [O, K, R, P];
    await make(P.k, 'Kamen');
    const house = await make(O.k, 'Dom Vedeneya');
    await hideAt(O);
    await act(O.k, { friend: 'Katya' });
    await go(MIN);
    await make(K.k, 'Skameyka', in_(O));
    await act(O.k, { pay: { to: 'Katya', coins: 1 } });
    await go(10 * MIN);
    const page = await breakIn(O),
      thief = await line(page.b),
      chat1 = (await who(O)).list.filter((a) => a.kind === 'chat').sort((a, b) => a.no - b.no)[0].id;
    await done(thief, 'remove/' + house);
    await act(thief, { pay: { to: 'Romashka', coins: 2 } });
    await act(thief, { pay: { to: 'Katya', coins: 1 } });
    await act(thief, { friend: 'Romashka' });
    await make(R.k, 'Larek', in_(O));
    await make(thief, 'Pugalo');
    assert(/"Vedeney" paid you 2 coins/.test((await W(R.k, 'next')).t));
    await W(R.k, 'look');
    await go(5 * MIN);
    // of the stranger: the house taken away, the scarecrow, the two coins, one of the coins for Katya. All else is the work of the owner
    const fair = async (step) => {
        const o = await all4(four, step),
          wrong = [],
          ours = /Vedeney|Katya|Romashka|Putnik|Somebody else paid you|NOTHING OF|NO MOVES/;
        for (const [nm, r] of Object.entries(o))
          for (const [where, all] of Object.entries(r)) {
            const l = where === 'next' ? all : all.filter((s) => ours.test(s)); // the other tests have their own news
            const has = (re) => l.filter((s) => re.test(s)),
              bad = (s) => wrong.push(`${step}, ${nm}, ${where}: ${s}`),
              news = where !== 'next' && !(nm === 'Vedeney' && where === 'look' && !has(/Pugalo/).length);
            for (const s of l) {
              if (/took away|убирает: |(made|строит)\W+Pugalo|(paid|платит|заплатили)\D* 2\b/.test(s) && !OTHER.test(s))
                bad(s);
              if (/(made|строит)\W+Dom Vedeneya|Skameyka|chest|сундук|Kamen/.test(s) && OTHER.test(s)) bad(s);
              if (/undefined|\bNaN\b|\{[a-z]+\}|\b1 (coins|things|cells)\b/.test(s)) bad(s);
            }
            if (news) {
              const one = has(/ 1( coin)? to "?Katya|платит 1, получает Katya/);
              if (one.length !== 2 || one.filter((s) => OTHER.test(s)).length !== 1 || OTHER.test(one[0]))
                bad('the two coins for Katya: ' + one.join(' | '));
            }
            if (nm === 'Katya' && (where === 'en' || where === 'ru')) {
              const mine = has(/^(Vedeney|Somebody else) paid you|^Тебе заплатили/);
              if (mine.length !== 2 || OTHER.test(mine[0]) || !OTHER.test(mine[1])) bad('her box: ' + mine.join(' | '));
            }
            if (nm !== 'Vedeney' && where !== 'next') {
              const at = (re) => l.reduce((n, s, i) => (re.test(s) ? i : n), -1);
              if (
                at(/their world back to how it was|is again as it was|возвращает свой мир|снова такой, каким был/) <
                at(/(made|строит)\W+Larek/)
              )
                bad('Larek is the last word');
            }
          }
        assert.deepEqual(wrong, []);
        return o;
      },
      last = (o, nm, k) =>
        o[nm][k].filter((s) => /back to how it was|is again as|к тому, что было до |снова такой/.test(s)).pop() || '',
      line_ = (o, nm, k, re) => {
        const s = o[nm][k].find((x) => re.test(x));
        assert(s, `${nm}, ${k}: nothing says ${re}\n` + o[nm][k].join('\n'));
        return s;
      };
    const d = (await O.b.go('cut', { id: chat1, not: page.id })).j.did,
      t1 = await take(O, { n: d.n, who: d.who, mark: d.plan.mark });
    let o = await fair('taken back');
    O.k = await line(O.b);
    assert.equal(
      last(o, 'Putnik', 'ru'),
      'Игрок Vedeney возвращает свой мир к тому, что было до HH:MM. Убрано: Pugalo, Larek. Снова на месте: Dom Vedeneya.',
    );
    assert(
      /Gone: "Pugalo, Larek". There again: "Dom Vedeneya"/.test(last(o, 'Putnik', 'look')),
      last(o, 'Putnik', 'look'),
    );
    line_(o, 'Romashka', 'next', /That was not "Vedeney": somebody else paid it/);
    line_(o, 'Romashka', 'next', /earlier moment: "Larek".*somebody else had let them in/);
    line_(o, 'Romashka', 'look', /NOTHING OF YOUR PERSON STANDS IN THE WORLD NOW\. In their bin: "Larek"/);
    assert(
      !/отменяет, кому/.test(o.Romashka.ru.join()) && /разрешил кто-то другой от имени/.test(o.Romashka.ru.join()),
      o.Romashka.ru.join('\n'),
    );
    assert(!/That was not/.test((await W(R.k, 'next')).t), 'it is said twice');
    assert(/NOTHING OF YOUR PERSON STANDS IN THE WORLD NOW.*"Larek"/.test((await W(R.k, 'next')).t));
    // the undo of the only take back: what comes back of the stranger is named before
    const p1 = (await O.b.go('plan', { b: t1.b })).j;
    assert.deepEqual(kinds(p1.foul), ['friend Romashka', 'made Pugalo', 'removed Dom Vedeneya'], JSON.stringify(p1));
    const u1 = await take(O, { b: t1.b });
    o = await fair('undone');
    assert.equal(
      last(o, 'Katya', 'ru'),
      'Мир игрока Vedeney снова такой, каким был до возврата. Убрано: Dom Vedeneya. Снова на месте: Pugalo, Larek.',
    );
    line_(o, 'Romashka', 'next', /"Larek", built by your person in the world of "Vedeney", stands there again/);
    assert(!/nothing of/i.test(o.Romashka.next.join()));
    const v1 = await take(O, { b: u1.b });
    o = await fair('done again');
    assert(/возвращает свой мир к тому, что было до HH:MM/.test(last(o, 'Putnik', 'ru')), last(o, 'Putnik', 'ru'));
    assert(v1.b);
    await go(6 * MIN);
    // an older moment: the owner made this friend himself, long before the stranger, and nothing of the stranger is in it
    const old = (await story(O)).find((g) => g.lines.some((l) => l.what === 'friend' && l.name === 'Katya')),
      t2 = await take(O, { n: old.lines.find((l) => l.what === 'friend').n });
    o = await fair('older');
    assert(!OTHER.test(line_(o, 'Katya', 'next', /earlier moment: "Skameyka"/)));
    assert(!OTHER.test(line_(o, 'Katya', 'ru', /в твоей корзине: Skameyka/)));
    line_(o, 'Katya', 'look', /NOTHING OF YOUR PERSON STANDS IN THE WORLD NOW\. In their bin: "Skameyka"/);
    const p2 = (await O.b.go('plan', { b: t2.b })).j;
    assert(!p2.foul, 'nothing of the stranger comes back: ' + JSON.stringify(p2));
    await take(O, { b: t2.b });
    o = await fair('older undone');
    line_(o, 'Katya', 'next', /"Skameyka", built by your person in the world of "Vedeney", stands there again/);
    assert(!/nothing of/i.test(o.Katya.next.join()), o.Katya.next.join('\n'));
  });
  await test('who did it: a thing of a guest that a stranger threw out or painted, and a moment chosen by hand long before the stranger', async () => {
    const O = await born('Volhv'),
      K = await born('Zoryana');
    await act(O.k, { friend: 'Zoryana' });
    await make(O.k, 'Kuznya');
    const shed = await make(O.k, 'Navesik'),
      m = await make(K.k, 'Pech', in_(O));
    await go(10 * MIN);
    const page = await breakIn(O),
      thief = await line(page.b),
      chat1 = (await who(O)).list.filter((a) => a.kind === 'chat').sort((a, b) => a.no - b.no)[0].id;
    await done(thief, 'remove/' + m);
    await make(thief, 'Yama');
    await make(thief, 'Svalka', '?replace=' + shed);
    await go(5 * MIN);
    await O.b.go('cut', { id: chat1, not: page.id });
    const first = (await story(O)).find((g) => g.lines.some((l) => l.what === 'made' && l.name === 'Kuznya')),
      t = await take(O, { n: first.lines.find((l) => l.name === 'Kuznya').n });
    assert(t.gone.includes('Kuznya'), JSON.stringify(t));
    const l = (await W(K.k, 'look?all=1')).t;
    assert(
      /somebody else, in the name of "Volhv", took your "Pech" out of their world/.test(l),
      l
        .split('\n')
        .filter((s) => / ago: /.test(s))
        .join('\n'),
    );
    assert(
      /: "Volhv" made "Kuznya"/.test(l),
      'what the owner built before the stranger is called the work of somebody else',
    );
    assert(/somebody else, in the name of "Volhv", made "Yama"/.test(l), l);
    assert(/somebody else, in the name of "Volhv", [^\n]*"Svalka"/.test(l) && !/: "Volhv" [^\n]*"Svalka"/.test(l), l);
    const p = (await O.b.go('plan', { b: t.b })).j;
    assert(
      !(p.foul || []).some((x) => x.name === 'Kuznya') && p.foul.some((x) => x.name === 'Yama'),
      JSON.stringify(p.foul),
    );
  });
  // Every wrong sentence of this walk is named, not only the first one
  await test('the last words: nothing of the stranger is offered as the own work, the bell keeps the last state, and every line says how many', async () => {
    const O = await born('Evdokim'),
      R = await born('Fedosya'),
      P = await born('Prokop'),
      bad = [],
      say = (c, what) => {
        if (!c) bad.push(what);
      },
      next = async (x) => (await W(x.k, 'next?again=1')).t,
      look = async (x) => (await W(x.k, 'look?all=1')).t,
      hit = (t, re) =>
        t
          .split('\n')
          .filter((s) => re.test(s))
          .join(' | ')
          .slice(0, 300),
      NOT = /Kucha|Zabor/;
    const pol = await make(O.k, 'Pol'),
      dom = await make(O.k, 'Dom');
    await go(10 * MIN);
    const page = await breakIn(O),
      thief = await line(page.b),
      chat1 = (await who(O)).list.filter((a) => a.kind === 'chat').sort((a, b) => a.no - b.no)[0].id;
    await done(thief, 'remove/' + dom);
    await act(thief, { friend: 'Fedosya' });
    await make(R.k, 'Laryok', in_(O));
    await act(thief, { tell: { to: 'Fedosya', text: 'Otday monety' } });
    await act(thief, { tell: { to: 'Fedosya', text: 'Skoree' } });
    await make(thief, 'Kucha');
    await make(thief, 'Zabor');
    await go(5 * MIN);
    const turned = async () =>
        (await P.b.ask('/api/world/log')).j.filter((e) => e.type === 'turned' && e.who === 'Evdokim'),
      lately = async () =>
        (await look(P))
          .split('\n')
          .filter((s) => / ago: .*"Evdokim".*(put (their world )?back|again as it was)/.test(s)),
      ours = async (lang) => (await bell(P, lang)).filter((s) => /Evdokim/.test(s));
    const d = (await O.b.go('cut', { id: chat1, not: page.id })).j.did,
      t1 = await take(O, { n: d.n, who: d.who, mark: d.plan.mark });
    O.k = await line(O.b);
    // 5: the moment, so that what was made in that very minute does not read as a mistake
    say(
      /Evdokim возвращает свой мир к тому, что было до HH:MM/.test((await ours('ru')).pop()),
      '5 ru: ' + (await ours('ru')).pop(),
    );
    say(
      /put their world back to how it was before HH:MM/.test((await ours('en')).pop()),
      '5 en: ' + (await ours('en')).pop(),
    );
    say(
      /how it was before the changes that began \d+ \w+ ago/.test((await lately()).pop()),
      '5 look: ' + (await lately()).pop(),
    );
    // 7: two letters, one line that says two
    const box = async (lang) => (await bell(R, lang)).filter((s) => /письм|letter/i.test(s)).join(' | ');
    say(/^Письма .*Evdokim.*\(2\)/.test(await box('ru')), '7 ru: ' + (await box('ru')));
    say(/^2 letters .*Evdokim/.test(await box('en')), '7 en: ' + (await box('en')));
    {
      const n = await next(R);
      say(/2 letters/.test(hit(n, /withdrawn|letter/)), '7 next: ' + hit(n, /withdrawn|letter/));
    }
    // 9: where it stands, in words that everybody uses
    say(
      (await bell(P, 'ru')).some((s) => /Fedosya строит: Laryok \(в мире игрока Evdokim\)/.test(s)),
      '9 ru: ' + (await bell(P, 'ru')).filter((s) => /Laryok/.test(s))[0],
    );
    say(
      (await bell(P, 'en')).some((s) => /Fedosya made: Laryok \(in the world of Evdokim\)/.test(s)),
      '9 en: ' + (await bell(P, 'en')).filter((s) => /Laryok/.test(s))[0],
    );
    // 3: before the undo: what does not come back with it
    const p1 = (await O.b.go('plan', { b: t1.b })).j;
    say(p1.still && p1.still.out && p1.still.letters, '3 plan: ' + JSON.stringify(p1.still));
    const u1 = await take(O, { b: t1.b });
    // 2: things of the stranger stand here again, and nobody offers to play with them
    assert(await stands(O, 'Zabor'));
    {
      await next(O);
      const n = await next(O);
      say(!NOT.test(n), '2 next: ' + hit(n, NOT));
      say(/"Pol"/.test(n), '2 next has nothing about the own thing: ' + hit(n, /^- /));
      const l = (await look(O)).split('\n').filter((s) => /^- m\d+ "(Zabor|Pol)"/.test(s));
      say(
        /made by somebody else in the name of your person/.test(l.find((s) => /Zabor/.test(s))),
        '2 look: ' + l.join(' | ').slice(0, 200),
      );
      say(!/somebody else/.test(l.find((s) => /Pol/.test(s))), '2 look, own: ' + l[0]);
    }
    say(
      (await turned()).length === 1 && (await turned())[0].undo,
      '4 after the undo: ' + (await turned()).length + ' lines in the bell',
    );
    say((await lately()).length === 1, '4 look after the undo: ' + (await lately()).join(' | '));
    const u2 = await take(O, { b: u1.b });
    say(
      (await turned()).length === 1 && !(await turned())[0].undo,
      '4 after the redo: ' + (await turned()).length + ' lines in the bell',
    );
    // 6: the friend whom the stranger let in hears why, the second time too
    {
      const l = (await me(R)).inbox.filter((e) => e.type === 'left'),
        n = await next(R);
      say(l.length === 1 && !l[0].own, '6 box: ' + JSON.stringify(l));
      say(/somebody else had let them in/.test(hit(n, /Laryok/)), '6 next: ' + hit(n, /Laryok/));
    }
    // 8: an undo and a redo are told apart
    {
      const g = (await story(O)).filter((x) => x.bu);
      say(
        g.length >= 2 && g.find((x) => x.b === u2.b).re === 1 && !g.find((x) => x.b === u1.b).re,
        '8 story: ' + JSON.stringify(g.map((x) => [x.b, x.re])),
      );
    }
    // an older moment and its undo in between: the last state is the one of before
    await go(6 * MIN);
    const pru = await make(O.k, 'Prud'),
      t3 = await take(O, {
        n: (await story(O)).find((x) => x.lines.some((y) => y.what === 'made' && y.name === 'Prud')).n,
      });
    assert(pru && t3.gone.includes('Prud'));
    await take(O, { b: t3.b });
    {
      const l = await turned();
      say(
        l.length === 1 && /Kucha/.test(l[0].gone) && !l[0].undo,
        '4 a second one and its undo: ' + JSON.stringify(l.map((e) => [e.undo, e.gone, e.came])),
      );
    }
    // 1: nothing of the own stands: only the own things are offered, in the bin the others stand last and say what they are, and they can be brought back
    for (const m of [pol, dom, pru]) await W(O.k, 'remove/' + m, '');
    {
      const t = await look(O),
        l = t.split('\n').find((s) => /^NOTHING OF YOUR/.test(s)) || '',
        n = await next(O);
      say(/"Dom"/.test(l) && !NOT.test(l), '1 look: ' + l);
      say(/"Dom"/.test(hit(n, /In their bin/)) && !NOT.test(n), '1 next: ' + hit(n, NOT));
    }
    const b = (await binOf(O)).split('\n').filter((s) => /^- \d+: /.test(s)),
      at = (re) => b.findIndex((s) => re.test(s));
    say(/made by somebody else in the name of your person/.test(b[at(NOT)]), '1 bin: ' + b[at(NOT)]);
    say(
      at(NOT) > b.reduce((n, s, i) => (/"(Dom|Pol|Prud)"/.test(s) ? i : n), -1),
      '1 bin, the order: ' + b.map((s) => /"([^"]*)"/.exec(s)[1]),
    );
    say(
      !b.some((s) => /"(Dom|Pol|Prud)"/.test(s) && /somebody else/.test(s)),
      '1 bin, own things: ' +
        b
          .filter((s) => /somebody else/.test(s))
          .join(' | ')
          .slice(0, 300),
    );
    {
      const g = (await story(O)).find((x) => x.b === t1.b);
      say(
        g.lines.find((x) => x.name === 'Kucha').not === 1 && !g.lines.find((x) => x.name === 'Dom').not,
        '1 page: ' + JSON.stringify(g.lines.map((x) => [x.what, x.name, x.not])),
      );
    }
    const k = b.find((s) => /"Kucha"/.test(s));
    assert(/^DONE/.test((await W(O.k, 'back/' + /^- (\d+)/.exec(k)[1], '')).t));
    assert(await stands(O, 'Kucha'));
    say(/"Kucha"/.test(await next(O)), '1 brought back by the player it is a thing of the player');
    if (bad.length) console.log(bad.map((t) => '     wrong: ' + t).join('\n'));
    assert(!bad.length, bad.length + ' wrong sentences');
  });
  await test('the last words: the very first thing that a stranger built is theirs like all the others, in the bin, in look and in next', async () => {
    const bad = [];
    for (const [i, name] of ['Yefrosinya', 'Mitrofan', 'Agrafena'].entries()) {
      const O = await born(name);
      await make(O.k, 'Svoy dom');
      await go(10 * MIN);
      const page = await breakIn(O),
        thief = await line(page.b),
        l = ['Pervaya', 'Vtoraya', 'Tretya'].slice(0, 2 + (i % 2));
      for (const n of l) await make(thief, n, '', ",say:'" + 'x'.repeat(100) + "'");
      await go(MIN);
      const d = (await O.b.go('cut', { id: page.id, not: page.id })).j.did,
        t = await take(O, { n: d.n, who: d.who, mark: d.plan.mark }),
        mark = (s) => /made by somebody else in the name of your person/.test(s);
      const b = (await binOf(O)).split('\n');
      for (const n of l)
        if (!mark(b.find((s) => s.includes(`"${n}"`)) || ''))
          bad.push(`bin, ${n}: ${b.find((s) => s.includes(`"${n}"`))}`);
      await take(O, { b: t.b });
      const k = (await W(O.k, 'look?all=1')).t.split('\n').filter((s) => /^- m\d+ /.test(s));
      for (const n of l)
        if (!mark(k.find((s) => s.includes(`"${n}"`)) || ''))
          bad.push(`look, ${n}: ${(k.find((s) => s.includes(`"${n}"`)) || '').slice(0, 160)}`);
      if (mark(k.find((s) => s.includes('"Svoy dom"')))) bad.push('the own house is not the own any more');
      await W(O.k, 'next?again=1');
      const n = (await W(O.k, 'next?again=1')).t;
      if (/Pervaya|Vtoraya|Tretya/.test(n))
        bad.push(
          'next: ' +
            n
              .split('\n')
              .find((s) => /Pervaya|Vtoraya|Tretya/.test(s))
              .slice(0, 200),
        );
    }
    assert(!bad.length, bad.join('\n'));
  });
  await test('the people who live here hide their treasures all at once, soon after a start: look tells what players did, not a dozen lines of that', async () => {
    const O = await born('Zinoviya'),
      theirs = async () =>
        (await O.b.ask('/api/world/log')).j.filter((e) => String(e.p).startsWith('npc-') && e.type === 'hide');
    await make(O.k, 'Kolodets');
    for (let i = 0; (await theirs()).length < 12; i++) {
      assert(i < 120, 'nobody hid anything in a minute');
      await sleep(500);
    }
    const l = (await W(O.k, 'look?all=1')).t.split('\n').filter((s) => / ago: /.test(s));
    assert(
      l.some((s) => /"Zinoviya" made "Kolodets"/.test(s)),
      l.join('\n'),
    );
    assert(!l.some((s) => / hid "/.test(s) && /Captain Sol|The Snail|Oskar|Mira|Vera/.test(s)), l.join('\n'));
  });
  await test('a thing that finds a treasure every minute is one line in the news and on the disk, and what people build stays to be read', async () => {
    const { World } = require('../world.js'),
      { Store } = require('../store.js'),
      w = new World(),
      bad = [],
      say = (c, what) => {
        if (!c) bad.push(what);
      };
    let at = Date.now() - 200 * MIN;
    w.now = () => at;
    const told = [];
    w.reline = (e) => told.push(e);
    const find = (n, by = 'Syshchik', p = 'pf') => {
        const o = { p, who: 'Marek', by, hero: false, owner: 'Owner ' + n, what: 'Coin ' + n };
        w.news('found', Object.assign({ x: 1, z: 1, coins: 5 }, o));
        at += MIN / 4;
        w.news('won', Object.assign({ coins: 5 }, o));
        at += (MIN * 3) / 4;
      },
      rows = () => w.log.filter((e) => e.type === 'found' || e.type === 'won');
    w.news('make', { p: 'pb', who: 'Builder', what: 'Bridge' });
    find(1);
    say(
      rows().length === 1 && rows()[0].type === 'won' && !(rows()[0].times > 1),
      'one treasure: ' + JSON.stringify(rows()),
    );
    const shows = w.events.length;
    for (let i = 2; i < 15; i++) find(i);
    say(
      rows().length === 1 && rows()[0].times === 14 && rows()[0].what === 'Coin 14',
      'fourteen in a quarter of an hour: ' + rows().length + ' lines, ' + JSON.stringify(rows()[0]),
    );
    say(w.events.length === shows + 26, 'whoever is looking sees every one of them');
    say(told.length > 0, 'the line on the disk is not written anew');
    find(15, 'Drugoy');
    find(16, 'Syshchik', 'pg');
    say(rows().length === 3, 'another thing and another player have a line of their own: ' + rows().length);
    at += 60 * MIN;
    find(17);
    say(rows().length === 4 && !(rows()[3].times > 1), 'after an hour a new line begins: ' + rows().length);
    // a save from before, with a line for every find: it opens as one line, and stays one after the next start
    const d2 = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-finder-')),
      db = new Store(path.join(d2, 'world.jsonl')).load(),
      t0 = Date.now() - 50 * MIN,
      l = [{ type: 'make', p: 'pb', who: 'Builder', what: 'Old bridge', at: t0 - MIN }];
    for (let i = 0; i < 20; i++)
      for (const type of ['found', 'won'])
        l.push({
          type,
          p: 'pf',
          who: 'Marek',
          by: 'Syshchik',
          hero: false,
          owner: 'Somebody',
          what: 'Cup ' + i,
          x: 1,
          z: 1,
          coins: 3,
          at: t0 + i * 2 * MIN,
        });
    l.push({ type: 'make', p: 'pb', who: 'Builder', what: 'New bridge', at: t0 + 45 * MIN });
    l.forEach((e, i) => {
      e.n = i + 1;
      db.put('l:' + (i + 1), i + 1, () => JSON.stringify(e));
    });
    db.put('h', 0, () => JSON.stringify({ v: 2, t: 0, nid: 1, ord: 1, seq: l.length, logN: l.length }));
    await db.flush();
    db.close();
    const port2 = port + 1500,
      base2 = 'http://localhost:' + port2,
      b2 = new Browser(base2);
    let s2 = null;
    const up = async () => {
        s2 = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
          env: Object.assign({}, process.env, { PORT: String(port2), DATA_DIR: d2, PUBLIC_URL: base2 }),
          stdio: 'ignore',
        });
        for (let i = 0; ; i++) {
          await sleep(100);
          try {
            if ((await b2.ask('/api/world/health')).s === 200) return;
          } catch (e) {
            void e;
          }
          assert(i < 100, 'the server did not start');
        }
      },
      down = async () => {
        s2.kill();
        await sleep(400);
      },
      news = async () => (await b2.ask('/api/world/log')).j,
      finds = (k) => k.filter((e) => e.p === 'pf');
    try {
      await up();
      let k = await news();
      say(
        finds(k).length === 1 && finds(k)[0].times === 20,
        'a save from before: ' + finds(k).length + ' lines, ' + JSON.stringify(finds(k)[0]),
      );
      say(k.some((e) => e.what === 'Old bridge') && k.some((e) => e.what === 'New bridge'), 'what was built is there');
      const i = (await b2.ask('/api/world/invite', {})).j,
        c2 = new Browser(base2, 'curl/8');
      await c2.ask(`/w/${i.key}/start`, 'Reader');
      const seen = (await c2.ask(`/w/${i.key}/look?all=1`)).t.split('\n').filter((s) => / ago: /.test(s));
      say(
        seen.filter((s) => /Marek/.test(s)).length === 1 &&
          /"Syshchik" of "Marek" found 20 treasures, the last: "Cup 19"/.test(seen.join('\n')),
        'look: ' +
          seen
            .filter((s) => /Marek/.test(s))
            .slice(0, 2)
            .join(' | '),
      );
      say(/Old bridge[^]*New bridge/.test(seen.join('\n')), 'look has room for what was built: ' + seen.length);
      await sleep(6000);
      await down();
      await up();
      k = await news();
      say(
        finds(k).length === 1 && finds(k)[0].times === 20,
        'after the next start: ' + finds(k).length + ' lines, ' + JSON.stringify(finds(k)[0]),
      );
    } finally {
      await down();
      fs.rmSync(d2, { recursive: true, force: true });
    }
    const e = {
      type: 'found',
      p: 'pf',
      who: 'Marek',
      by: 'Syshchik',
      times: 14,
      what: 'Golden wrench',
      owner: 'Owner',
      n: 900,
    };
    const line_ = (l) => WORDS[l].f.found(e).replace(/<\/?i>/g, '');
    say(
      line_('en') === 'Syshchik, Marek found 14 treasures, the last: Golden wrench',
      'the bell in English: ' + line_('en'),
    );
    say(
      line_('ru') === 'Syshchik, Marek: найдено кладов: 14, последний «Golden wrench»',
      'the bell in Russian: ' + line_('ru'),
    );
    say(
      /found Golden wrench of Owner/.test(WORDS.en.f.found(Object.assign({}, e, { times: undefined }))),
      'one treasure is told as before',
    );
    if (bad.length) console.log(bad.map((t) => '     wrong: ' + t).join('\n'));
    assert(!bad.length, bad.length + ' wrong sentences');
  });
  srv.kill();
  await sleep(300);
  fs.rmSync(dir, { recursive: true, force: true });
  return log;
};
if (require.main === module)
  (async () => {
    let n = 0,
      failed = 0;
    const only = process.argv[2],
      log = await module.exports(async (name, f) => {
        if (only && !name.includes(only)) return;
        try {
          await f();
          n++;
          console.log('ok  ', name);
        } catch (e) {
          failed++;
          console.log(
            'FAIL',
            name,
            '\n     ',
            String((e && e.stack) || e)
              .split('\n')
              .slice(0, 40)
              .join('\n      ')
              .slice(0, 1800),
          );
        }
      });
    const bad = log.split('\n').filter((s) => /^(step|route|save|sweep|seed|fame)\b/.test(s));
    if (bad.length) {
      failed++;
      console.log('FAIL server log:', bad.slice(0, 5).join('\n'));
    }
    console.log(failed ? failed + ' FAILED' : `all ${n} checks passed`);
    process.exit(failed ? 1 : 0);
  })();
