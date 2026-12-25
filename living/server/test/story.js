// "What changed" and the way back to a moment, over HTTP, with a server whose clock can be put forward (clock.js). The story is the one of a
// real player test: an owner builds, repairs and builds again with a chat, a stranger finds the line of that very chat and spoils the
// world with it, so that for the server both are one hand. Alone: node test/story.js
'use strict';
const assert = require('assert'),
  fs = require('fs'),
  os = require('os'),
  path = require('path'),
  { spawn } = require('child_process'),
  { Browser } = require('./entry.js');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
  MIN = 6e4,
  HOUR = 36e5,
  PHONE =
    'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36';

module.exports = async (test) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-story-')),
    port = 24000 + Math.floor(Math.random() * 2000),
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
    W = async (k, u, b) => {
      const r = await chat.ask(`/w/${k}/${u}`, b);
      return r;
    },
    done = async (k, u, b) => {
      const r = await W(k, u, b === undefined ? '' : b);
      assert(/^DONE/.test(r.t), u + ': ' + r.t);
      return r.t;
    };
  const make = async (k, name, q = '', color = '#ffcc00') =>
    /\b(m\d+)\b/.exec(
      await done(k, 'make' + q, `({name:'${name}',things:{lamp:{look:[[0,0,0,1,1,1,'${color}']]}}})`),
    )[1];
  const born = async (name) => {
    const b = new Browser(base),
      i = (await b.ask('/api/world/invite', {})).j,
      s = await W(i.key, 'start', name);
    assert.equal(s.s, 200, s.t);
    return { b, k: i.key, id: (await b.me()).id };
  };
  // a line for a new chat, given out by this page
  const line = async (b) => {
      const i = (await b.ask('/api/world/invite', {})).j;
      assert(i.known, 'the page is nobody');
      return i.key;
    },
    through = async (k, ua) => {
      const b = new Browser(base, ua);
      const r = await b.go('enter', { code: /#in=(\S+)/.exec(await done(k, 'door'))[1] });
      assert.equal(r.s, 200, r.t);
      await b.me();
      return b;
    };
  // the names of the things that stand in the world of this player
  const stands = async (k) => {
    const o = JSON.parse((await W(k, 'me')).t);
    void o;
    const t = (await W(k, 'look?all=1')).t;
    return (n) => t.split('\n').some((s) => !/ ago: /.test(s) && s.includes(n));
  };
  const has = async (k, yes, no = []) => {
    const s = await stands(k);
    for (const n of yes) assert(s(n), n + ' does not stand there');
    for (const n of no) assert(!s(n), n + ' stands there');
  };
  const story = async (b) => (await b.go('story')).j,
    row = (g) => g.lines.map((l) => `${l.what} ${l.name}${l.to ? ' > ' + l.to : ''}`),
    chats = async (b) => (await b.go('who')).j.list.filter((a) => a.kind === 'chat').sort((x, y) => x.no - y.no),
    take = async (b, o) => {
      const plan = (await b.go('plan', o)).j;
      return (await b.go('take', Object.assign({ mark: plan.mark }, o))).j;
    };
  await start();
  let I = null,
    light = '',
    sign = '',
    key3 = '';
  // what the stranger does, with whatever line was found
  const spoil = async (k) => {
    const s = await stands(k);
    void s;
    await done(k, 'remove/' + light);
    await make(k, 'Kucha musora');
    sign = await make(k, 'U ROMY', '?replace=' + sign);
    await done(k, 'name', 'Roma byl tut');
  };
  const find = async (k, name) => {
    const t = (await W(k, 'look?all=1')).t
      .split('\n')
      .find((s) => s.includes(name) && /\bm\d+\b/.test(s) && !/ ago: /.test(s));
    return t ? /\b(m\d+)\b/.exec(t)[1] : '';
  };

  await test('story: the page says who did what and when, and puts the world back to before the stranger with the same line', async () => {
    I = await born('Newcomer');
    I.k2 = await line(I.b);
    await W(I.k2, 'next');
    light = await make(I.k2, 'Mayak');
    await make(I.k2, 'Lodka');
    sign = await make(I.k2, 'U Igorya');
    await done(I.k2, 'name', 'Igor');
    await go(8 * MIN);
    await spoil(I.k2);
    await has(I.k2, ['Lodka', 'Kucha musora', 'U ROMY'], ['Mayak', 'U Igorya']);
    const s = await story(I.b),
      [g, h] = s.groups.filter((x) => x.lines.length);
    assert.deepEqual(row(g).sort(), [
      'changed U Igorya > U ROMY',
      'made Kucha musora',
      'name Igor > Roma byl tut',
      'removed Mayak',
    ]);
    assert(row(h).includes('made Mayak') && row(h).includes('made Lodka'), JSON.stringify(row(h)));
    assert(g.can && g.at - h.at >= 8 * MIN);
    assert.deepEqual([s.hands[g.by].kind, s.hands[g.by].no], ['chat', 2]);
    assert(
      s.groups.some((x) => x.came && s.hands[x.by].kind === 'chat'),
      'nobody came in',
    );
    const plan = (await I.b.go('plan', { n: g.n })).j;
    assert.deepEqual(
      [plan.back, plan.gone.sort(), plan.same, plan.name, plan.left],
      [['Mayak', 'U Igorya'], ['Kucha musora', 'U ROMY'], [], 'Igor', []],
      JSON.stringify(plan),
    );
    assert.equal(plan.at, g.at);
    await has(I.k2, ['Kucha musora'], ['Mayak']);
    const r = (await I.b.go('take', { n: g.n, mark: plan.mark })).j;
    assert(r.ok === undefined && r.b, JSON.stringify(r));
    await has(I.k2, ['Mayak', 'Lodka', 'U Igorya'], ['Kucha musora', 'U ROMY']);
    assert.equal((await I.b.me()).name, 'Igor');
    // the way back is an entry of its own, and it can be taken back too, and that again
    const t = (await story(I.b)).groups.find((x) => x.b);
    assert.equal(t.b, r.b);
    assert.equal(t.bt, g.at);
    assert.deepEqual(row(t).sort(), [
      'back Mayak',
      'changed U ROMY > U Igorya',
      'name Roma byl tut > Igor',
      'removed Kucha musora',
    ]);
    const u = await take(I.b, { b: r.b });
    await has(I.k2, ['Kucha musora', 'U ROMY', 'Lodka'], ['Mayak', 'U Igorya']);
    assert.equal((await I.b.me()).name, 'Roma byl tut');
    await take(I.b, { b: u.b });
    await has(I.k2, ['Mayak', 'Lodka', 'U Igorya'], ['Kucha musora', 'U ROMY']);
    assert.equal((await I.b.me()).name, 'Igor');
    const again = (await I.b.go('plan', { n: g.n })).j;
    assert.deepEqual(
      [again.back, again.gone, again.same, again.name],
      [[], [], [], undefined],
      'the world is as it was, and something would still happen: ' + JSON.stringify(again),
    );
  });
  await test('story: a chat that repaired and built for the owner, and one minute later the stranger with its line: only the harm is taken back', async () => {
    // the first spoiling, repaired by hand with chat 3 as in the player test
    await go(20 * MIN);
    light = await find(I.k2, 'Mayak');
    sign = await find(I.k2, 'U Igorya');
    await spoil(I.k2);
    key3 = await line(I.b);
    await go(3 * MIN);
    await W(key3, 'next');
    await done(key3, 'back/' + light);
    await done(
      key3,
      'back/' +
        (await (async () => {
          const t = (await W(key3, 'bin')).t.split('\n').find((s) => /U Igorya/.test(s));
          return /^- (\d+):/.exec(t)[1];
        })()),
    );
    await done(key3, 'remove/' + (await find(key3, 'Kucha musora')));
    await done(key3, 'name', 'Igor');
    await make(key3, 'Fonar');
    await has(key3, ['Mayak', 'Lodka', 'U Igorya', 'Fonar'], ['Kucha musora']);
    await go(MIN);
    light = await find(key3, 'Mayak');
    sign = await find(key3, 'U Igorya');
    await spoil(key3);
    const roma = await through(key3, PHONE);
    await go(2 * MIN);
    await I.b.me();
    {
      const q = await story(I.b),
        e = q.groups.find((x) => x.came && q.hands[x.by].kind === 'page' && x.from);
      assert.equal(q.hands[e.from].no, 3, 'the history does not say who let the browser in');
      assert(!q.groups.some((x) => x.came && !x.from && x.can), 'a button that goes back to before the birth');
    }
    const l = (await I.b.go('who')).j.list,
      r = l.find((a) => a.kind === 'page' && a.fresh),
      c = l.find((a) => a.id === r.from);
    assert.deepEqual([c.kind, c.no], ['chat', 3], 'the list does not say who let the browser in');
    const cut = (await I.b.go('cut', { id: c.id })).j;
    assert.equal(cut.out, 2, JSON.stringify(cut));
    {
      const q = await story(I.b),
        e = q.groups.find((x) => x.came && x.by === r.id);
      assert.equal(q.hands[e.from].no, 3, 'after the disconnect the history names another door');
    }
    assert.equal((await roma.ask('/api/world/me')).s, 410);
    const d = cut.did;
    assert(d && d.plan, JSON.stringify(cut));
    assert.deepEqual(
      d.lines.map((x) => `${x.what} ${x.name}`).sort(),
      ['changed U Igorya', 'made Kucha musora', 'name Igor', 'removed Mayak'],
      'the repair of the owner is counted as harm: ' + JSON.stringify(d.lines),
    );
    assert.deepEqual(
      [d.plan.back.sort(), d.plan.gone.sort(), d.plan.name],
      [['Mayak', 'U Igorya'], ['Kucha musora', 'U ROMY'], 'Igor'],
    );
    // the wrong moment first: before the repair. The rubbish of the first time comes, and it can be taken back
    const s = await story(I.b),
      fix = s.groups.find((g) => !g.b && g.lines.some((x) => x.what === 'back' && x.name === 'Mayak'));
    assert(fix.n < d.n);
    const wrong = await take(I.b, { n: fix.n });
    await has(I.k2, ['Kucha musora', 'Lodka'], ['Mayak', 'Fonar']);
    await take(I.b, { b: wrong.b });
    await has(I.k2, ['Kucha musora', 'U ROMY', 'Fonar'], ['Mayak']);
    const ok = (await I.b.go('take', { n: d.n, who: d.who, mark: d.plan.mark })).j;
    assert.deepEqual(ok.left, [], JSON.stringify(ok));
    await has(I.k2, ['Mayak', 'Lodka', 'U Igorya', 'Fonar'], ['Kucha musora', 'U ROMY']);
    assert.equal((await I.b.me()).name, 'Igor');
    assert.equal((await W(key3, 'look')).s, 410);
  });
  await test('story: disconnecting a chat with which the owner had built seven minutes before leaves the buildings alone, and somebody who changed nothing is just gone', async () => {
    const x = await born('Newcomer'),
      k = await line(x.b);
    await W(k, 'next');
    light = await make(k, 'Dom i mayak');
    sign = await make(k, 'Skameyka');
    await done(k, 'name', 'Olya');
    await go(7 * MIN);
    await spoil(k);
    const r = (await x.b.go('cut', { id: (await chats(x.b))[1].id })).j;
    assert.deepEqual(
      r.did.lines.map((l) => l.what).sort(),
      ['changed', 'made', 'name', 'removed'],
      JSON.stringify(r.did),
    );
    {
      const t = (await x.b.go('take', { n: r.did.n, who: r.did.who, mark: r.did.plan.mark })).j;
      assert.deepEqual([t.gone, t.left], [['Kucha musora', 'U ROMY'], []], JSON.stringify([r.did, t]));
    }
    await has(x.k, ['Dom i mayak', 'Skameyka'], ['Kucha musora', 'U ROMY']);
    assert.equal((await x.b.me()).name, 'Olya');
    const idle = await line(x.b);
    await W(idle, 'next');
    assert.equal((await x.b.go('cut', { id: (await chats(x.b)).pop().id })).j.did, undefined);
    // long after the disconnect the history still can do it: another line, another night
    const k5 = await line(x.b);
    await W(k5, 'next');
    await done(k5, 'remove/' + (await find(x.k, 'Dom i mayak')));
    await x.b.go('cut', { id: (await chats(x.b)).pop().id });
    await go(26 * HOUR);
    await make(x.k, 'Novyy sad');
    const g = (await story(x.b)).groups.find((q) =>
      q.lines.some((l) => l.what === 'removed' && l.name === 'Dom i mayak'),
    );
    assert(g.can, 'nobody may take back what a disconnected chat did');
    await take(x.b, { n: g.n, who: [g.by] });
    await has(x.k, ['Dom i mayak', 'Novyy sad']);
  });
  await test('story: the page of a stranger takes back nothing of the owner, and hides nothing', async () => {
    const x = await born('Vera'),
      first = await make(x.k, 'Staryy dom'),
      r = await through(x.k, PHONE);
    await go(10 * MIN);
    const k = await line(x.b);
    await W(k, 'next');
    await make(k, 'Novaya bashnya');
    await go(10 * MIN);
    const g = (await story(r)).groups;
    assert(
      g.some((q) => q.lines.length) && g.filter((q) => q.lines.length).every((q) => !q.can),
      'a button for the work of the owner',
    );
    const all = g.filter((q) => q.lines.length).pop();
    for (const o of [{ n: all.n }, { n: 0 }, { n: 1, who: (await r.go('who')).j.list.map((a) => a.id) }]) {
      const p = (await r.go('plan', o)).j;
      assert.deepEqual([p.back, p.gone, p.name], [[], [], undefined], JSON.stringify(p));
      assert(o.who || p.left.length >= 2, 'what stays is not named');
      await r.go('take', o);
    }
    await has(x.k, ['Staryy dom', 'Novaya bashnya']);
    // the stranger changes a thing of the owner from the page and empties the bin; then tries to undo the way back of the owner
    await go(6 * MIN);
    const o = await r.ask('/api/world/order', {
      make: "({name:'Chuzhoy',things:{a:{look:[[0,0,0,1,1,1,'#000000']]}}})",
      replace: first,
    });
    assert(/^DONE/.test(o.j.text), o.t);
    await r.go('empty');
    const bad = (await story(x.b)).groups.find((q) => row(q).includes('changed Staryy dom > Chuzhoy'));
    assert(bad && bad.can);
    const t = await take(x.b, { n: bad.n });
    assert.deepEqual(t.back, ['Staryy dom'], 'the stranger has emptied the bin: ' + JSON.stringify(t));
    await take(r, { b: t.b });
    await has(x.k, ['Staryy dom'], ['Chuzhoy']);
    for (const w of ['story', 'plan', 'take']) {
      assert.equal((await r.go(w, {}, { origin: 'https://evil.example' })).s, 403);
      const c = new Browser(base);
      c.cookie = x.k;
      assert.equal((await c.go(w)).s, 404, 'a chat may ' + w);
    }
    await x.b.go('cut', { id: (await x.b.go('who')).j.list.find((a) => a.kind === 'page' && !a.me).id });
    assert.equal((await r.go('take', { n: 0 })).s, 410);
  });
  await test('story: what somebody else changed after the stranger stays and is named', async () => {
    const x = await born('Ira'),
      a = await make(x.k, 'Most'),
      b = await make(x.k, 'Kolodets'),
      k = await line(x.b);
    await W(k, 'next');
    await go(6 * MIN);
    const a2 = await make(k, 'Slomannyy most', '?replace=' + a);
    await done(k, 'remove/' + b);
    await go(6 * MIN);
    await make(x.k, 'Krasivyy most', '?replace=' + a2);
    const c = (await chats(x.b))[1],
      g = (await story(x.b)).groups.find((q) => q.by === c.id && q.lines.length),
      p = (await x.b.go('plan', { n: g.n, who: [c.id] })).j;
    assert.deepEqual(p.back, ['Kolodets']);
    assert.deepEqual(
      p.left.map((e) => [e.name, e.by]),
      [['Krasivyy most', (await chats(x.b))[0].id]],
    );
    await x.b.go('take', { n: g.n, who: [c.id], mark: p.mark });
    await has(x.k, ['Krasivyy most', 'Kolodets'], ['Slomannyy most']);
    const all = (await x.b.go('plan', { n: g.n })).j;
    assert.deepEqual(
      [all.back, all.gone],
      [['Most'], ['Krasivyy most']],
      'everybody since that moment: ' + JSON.stringify(all),
    );
  });
  await test('story: two ways back at the same time are one, and a plan that is not true any more is not carried out', async () => {
    const x = await born('Yana'),
      a = await make(x.k, 'Fontan');
    await go(6 * MIN);
    await done(x.k, 'remove/' + a);
    await make(x.k, 'Yama');
    const g = (await story(x.b)).groups.find((q) => q.lines.length),
      p = (await x.b.go('plan', { n: g.n })).j,
      l = await Promise.all([1, 2].map(() => x.b.go('take', { n: g.n, mark: p.mark })));
    assert.deepEqual(l.map((r) => r.s).sort(), [200, 409], JSON.stringify(l.map((r) => r.j)));
    const no = l.find((r) => r.s === 409).j;
    assert.equal(no.error, 'changed');
    assert.deepEqual([no.plan.back, no.plan.gone], [[], []]);
    await has(x.k, ['Fontan'], ['Yama']);
    assert.equal(
      (await W(x.k, 'look?all=1')).t
        .split('\n')
        .filter((s) => /Fontan/.test(s) && /\bm\d+\b/.test(s) && !/ ago: /.test(s)).length,
      1,
      'the thing stands there twice',
    );
    const q = (await x.b.go('plan', { n: g.n })).j;
    await make(x.k, 'Eshche yama');
    const r = await x.b.go('take', { n: g.n, mark: q.mark });
    assert.equal(r.s, 409);
    assert.deepEqual(r.j.plan.gone, ['Eshche yama']);
    await has(x.k, ['Eshche yama']);
  });
  await test('story: a full bin says no to the stranger and never to the owner who puts things back', async () => {
    const x = await born('Lida'),
      ids = [];
    for (let i = 0; i < 104; i++) ids.push(await make(x.k, 'Dom ' + i + '.'));
    const r = await through(x.k, PHONE),
      k = await line(r);
    await W(k, 'next');
    await go(6 * MIN);
    let n = 0;
    for (const id of ids) {
      const t = (await W(k, 'remove/' + id, '')).t;
      if (!/^DONE/.test(t)) {
        assert(/the bin is full/.test(t), t);
        break;
      }
      n++;
    }
    assert.equal(n, 100, 'the bin took ' + n);
    const g = (await story(x.b)).groups.find((q) => q.lines.some((l) => l.what === 'removed'));
    assert.equal(g.lines.length + (g.more || 0), 100);
    const t0 = Date.now(),
      t = await take(x.b, { n: g.n }),
      ms = Date.now() - t0;
    assert.equal(t.back.length, 100, JSON.stringify(t.left));
    assert(ms < 8000, 'a hundred things took ' + ms + ' ms');
    await has(x.k, ['Dom 0.', 'Dom 57.', 'Dom 103.']);
    assert(/^DONE/.test((await W(k, 'remove/' + ids[0], '')).t), 'the bin stays full after the way back');
    // two hundred changes: a hundred gone, a hundred came back; the way back can be taken back whole
    const u = await take(x.b, { b: t.b });
    assert.equal(u.gone.length, 99, JSON.stringify(u).slice(0, 300));
    await has(x.k, ['Dom 103.'], ['Dom 57.']);
    const v = await take(x.b, { b: u.b });
    assert.equal(v.back.length, 99, JSON.stringify(v.left).slice(0, 300));
    await has(x.k, ['Dom 1.', 'Dom 57.', 'Dom 99.']);
  });
  await test('story: with the very line of the owner nobody can flush an old thing out of the bin', async () => {
    const x = await born('Nadya'),
      a = await make(x.k, 'Dorogoy zamok');
    await go(8 * MIN);
    await done(x.k, 'remove/' + a);
    for (let i = 0; i < 60; i++) await done(x.k, 'remove/' + (await make(x.k, 'Musor ' + i + '.')));
    const g = (await story(x.b)).groups.find((q) => row(q).includes('removed Dorogoy zamok'));
    await take(x.b, { n: g.n });
    await has(x.k, ['Dorogoy zamok'], ['Musor']);
  });
  await test('story: the list tells the chats apart, says who was here last and what each did last', async () => {
    const x = await born('Zoya'),
      k2 = await line(x.b),
      k3 = await line(x.b);
    await W(k2, 'next');
    await W(k3, 'next');
    await go(8 * MIN);
    await W(k3, 'look');
    await go(MIN);
    await make(k2, 'Malyy mayak');
    const l = await chats(x.b),
      t = Date.now() + ahead;
    assert.deepEqual(
      l.map((a) => a.no),
      [1, 2, 3],
    );
    assert.equal((await x.b.go('who')).j.list.find((a) => a.me).no, 1);
    assert(
      t - l[1].seen < 20000,
      'the chat that built just now was last here ' + Math.round((t - l[1].seen) / MIN) + ' minutes ago',
    );
    assert(l[1].seen > l[2].seen);
    assert.deepEqual([l[1].did.what, l[1].did.name], ['made', 'Malyy mayak']);
    assert(t - l[1].did.at < 20000);
    assert.equal(l[2].did, undefined);
  });
  await test('story: a line that this page gave out is no news to it within an hour, and to the other pages it is', async () => {
    const x = await born('Kira'),
      b = await through(x.k, PHONE),
      clear = async (p) => {
        for (const n of (await p.me()).news) await p.go('mine', { id: n.id });
      };
    await clear(x.b);
    await clear(b);
    const k = await line(x.b);
    await go(30 * MIN);
    await W(k, 'next');
    assert.deepEqual((await x.b.me()).news, []);
    const other = (await b.me()).news;
    assert.deepEqual(
      other.map((n) => [n.kind, n.no]),
      [['chat', 2]],
      JSON.stringify(other),
    );
    await clear(x.b);
    const late = await line(x.b);
    await go(2 * HOUR);
    await W(late, 'next');
    assert.deepEqual(
      (await x.b.me()).news.map((n) => n.no),
      [3],
      'a line that lay about for two hours is not asked about',
    );
  });
  await test('story: a used link in a browser that is at home already opens nothing and scolds nobody', async () => {
    const x = await born('Rita'),
      code = /#in=(\S+)/.exec(await done(x.k, 'door'))[1],
      b = new Browser(base, PHONE);
    assert.equal((await b.go('enter', { code })).s, 200);
    await b.me();
    for (const p of [b, x.b]) {
      const r = await p.go('enter', { code });
      assert.deepEqual([r.s, r.j.home, r.j.same, r.j.name], [200, true, true, 'Rita'], r.t);
    }
    assert.equal((await new Browser(base).go('enter', { code })).j.error, 'used');
  });
  await test('story: a chat without a line does not begin a second game when they say "continue"', async () => {
    const t = (await chat.ask('/play')).t,
      stop = t.indexOf('do NOT join'),
      join = t.indexOf('/api/world/join');
    assert(stop > 0 && join > stop, 'the way to a second player comes first');
    assert(
      /continue/.test(t.slice(0, stop)) &&
        /my world/.test(t.slice(0, stop)) &&
        /My AI/.test(t.slice(stop, join)) &&
        t.slice(stop, join).includes(base + '/world/'),
      t.slice(stop, join),
    );
    const rpc = async (m, p) => (await chat.ask('/mcp', { jsonrpc: '2.0', id: 1, method: m, params: p })).j.result;
    const s = (await rpc('tools/list')).tools.find((q) => q.name === 'start').description;
    assert(/continue/.test(s) && /second player/.test(s) && /My AI/.test(s), s);
    assert(/do not call start/.test((await rpc('initialize', {})).instructions));
    const n = (await rpc('tools/call', { name: 'next', arguments: {} })).content[0].text;
    assert(/^NOT DONE/.test(n) && /My AI/.test(n), n);
    const a = (await rpc('tools/call', { name: 'start', arguments: {} })).content[0].text;
    assert(/played before/.test(a) && a.indexOf('played before') < a.indexOf('DONE.'), a.slice(0, 700));
    const w = await born('Newcomer');
    assert(!/played before/.test((await W(w.k, 'look')).t));
    assert(!/do NOT join/.test((await chat.ask('/play/' + w.k)).t), 'the line of a player tells not to play');
  });
  await test('story: all of it works after a restart of the server too', async () => {
    const x = await born('Sofya'),
      a = await make(x.k, 'Biblioteka');
    await done(x.k, 'name', 'Sonya');
    await go(6 * MIN);
    await done(x.k, 'remove/' + a);
    await make(x.k, 'Pustyr');
    await done(x.k, 'name', 'Nikto');
    const g0 = (await story(x.b)).groups.find((q) => q.lines.length);
    const saved = async () => {
      const t = Date.now() + ahead;
      while ((await chat.ask('/api/world/health')).j.save.at <= t) await sleep(200);
    };
    await saved();
    await saved();
    srv.kill();
    await sleep(300);
    await start();
    const s = await story(x.b),
      g = s.groups.find((q) => q.lines.length);
    assert.deepEqual(row(g).sort(), row(g0).sort());
    assert.equal(s.hands[g.by].no, 1);
    const t = await take(x.b, { n: g.n });
    await has(x.k, ['Biblioteka'], ['Pustyr']);
    assert.equal((await x.b.me()).name, 'Sonya');
    await saved();
    await saved();
    srv.kill();
    await sleep(300);
    await start();
    await take(x.b, { b: t.b });
    await has(x.k, ['Pustyr'], ['Biblioteka']);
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
        if (only && !name.includes(only) && !/puts the world back/.test(name)) return;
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
              .slice(0, 14)
              .join('\n      ')
              .slice(0, 1500),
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
