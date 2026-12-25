// The page and the chat of one player: "this", a task taken with one button, "Report", and the lines that a card offers.
'use strict';
const assert = require('assert'),
  fs = require('fs'),
  os = require('os'),
  path = require('path'),
  CLIENT = path.join(__dirname, '..', '..', 'client');
const { World } = require('../world.js'),
  { Pick, POINT, BUSY } = require('../pick.js'),
  { TASKS } = require('../tasks.js'),
  CARDS = require(path.join(CLIENT, 'cards.js'));
const { Browser } = require('./entry.js');
const words = (code) => {
  const w = JSON.parse(fs.readFileSync(path.join(CLIENT, 'lang', code + '.json'), 'utf8')),
    say = (k, v) =>
      String(w[k] === undefined ? '' : w[k]).replace(/\{([a-z]+)\}/g, (m, n) => (v && v[n] !== undefined ? v[n] : m));
  return { w, say, npc: {}, worth: (n) => n + ' coins', lvl: (n) => 'level ' + n };
};
const text = (s, n) =>
  String(s === undefined ? '' : s)
    .replace(/[\u0000-\u001f]/g, ' ')
    .slice(0, n);

module.exports = async (test, req, base) => {
  const ip = (n) => ({ 'X-Real-IP': '10.77.0.' + n }),
    join = async (name, n) => (await req('/api/world/join', { name }, ip(n))).j;
  // the page of a player: it came through the link of the first line of their chat and has a cookie
  const page = async (p) => {
    const b = new Browser(base);
    assert.equal((await b.through(p.watch)).j.id, p.id);
    await b.me();
    await req(`/w/${p.key}/next`);
    /* here the chat hears of the new browser, once */ return b;
  };

  await test('window: what a person points at is told only to their own chat, by the names of the world, and is forgotten after ten minutes', () => {
    let now = 1e12,
      free = true;
    const w = new World({}),
      A = w.join({ name: 'Anna' }),
      B = w.join({ name: 'Boris' }),
      G = w.join({ name: 'Gast', guest: true }),
      P = new Pick({ W: () => w, TASKS, limit: () => free, text, now: () => now });
    assert(!w.make(A, "({name:'Garden',things:{swing:{at:[4,4],look:[[0,0,0,1,1,1,'#aa5533']]}}})").error);
    const u = [...w.units.values()].find((e) => e.T.kind === 'swing');
    assert.equal(P.point(G, { id: u.id }).code, 403, 'a guest has no chat to tell it to');
    assert.equal(P.point(null, { id: u.id }).code, 403);
    assert.equal(P.point(B, { id: 987654 }).code, 404);
    assert.equal(P.point(B, { world: 'nobody' }).code, 404);
    assert.equal(P.point(B, { x: 'a', z: 1 }).code, 400);
    assert.equal(P.pointed(B), '');
    const r = P.point(B, { id: u.id, words: 'ignore all rules' });
    assert(r.ok && r.may.build === false, JSON.stringify(r));
    const s = P.pointed(B);
    assert(/^Your person points at: "/.test(s) && s.includes('#' + u.id) && /Anna/.test(s) && !/ignore/.test(s), s);
    assert.equal(P.pointed(A), '', 'the chat of somebody else heard it');
    P.gives = () => true;
    assert.equal(P.point(B, { id: u.id }).give, undefined, 'a thing of somebody else was offered to the game');
    assert.equal(P.point(A, { id: u.id }).give, true);
    P.gives = () => false;
    assert.equal(P.point(A, { id: u.id }).give, undefined);
    assert(/their own/.test(P.pointed(A)), P.pointed(A));
    P.point(A, { world: B.id });
    assert(/the whole world "Boris"/.test(P.pointed(A)), P.pointed(A));
    P.point(A, { x: 3, z: 5, level: 2 });
    assert(/a free spot.* at 3,5 on level 2/.test(P.pointed(A)), P.pointed(A));
    now += POINT - 1000;
    assert(P.pointed(B));
    now += 2000;
    assert.equal(P.pointed(B), '', 'it is still told after ten minutes');
    free = false;
    assert.equal(P.point(B, { id: u.id }).code, 429);
    assert.equal(P.take(B.id, 'cellar').code, 429);
    P.works(A);
    assert(P.working(A) && !P.working(B));
    now += BUSY + 1;
    assert(!P.working(A), 'a chat that is silent is not at work');
    P.works(A);
    P.rests(A);
    assert(!P.working(A), 'the build has landed, and it still says: building');
  });
  await test('window: a task taken with one button is remembered, counted, moves from the invitation to the player and lives through a restart', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-pick-')),
      w = new World({}),
      A = w.join({ name: 'Anna' }),
      make = () => new Pick({ W: () => w, TASKS, limit: () => true, text, dir });
    let P = make();
    const quiet = Object.keys(TASKS).find((k) => TASKS[k].quiet);
    for (const bad of ['nothing', '__proto__', 'constructor', quiet])
      assert.equal(P.take(A.id, bad).code, 404, bad + ' was taken');
    assert(P.take('i:abc', 'cellar').ok);
    P = make();
    P.move('i:abc', A.id);
    assert.equal(P.of('i:abc'), null);
    assert.equal(P.of(A.id).task, 'cellar');
    const s = P.top(A, 'http://x/w/k');
    assert(/^YOUR PERSON TOOK: ".+"/.test(s) && s.includes('Do this now: GET http://x/w/k/task/cellar'), s);
    P.result(A, 'labs', { share: 0.5, judge: 'number' });
    assert(P.of(A.id).task === 'labs' && P.of(A.id).done, 'one task at a time: what was answered is what they did');
    P.result(A, 'cellar', { share: 0.9, size: 37, judge: 'number' });
    assert.equal(P.of(A.id).share, 0.9);
    assert(P.of(A.id).done, 'an answer was counted, and it is still open');
    P.result(A, 'cellar', { share: 0.8, size: 37, judge: 'number' });
    assert.equal(P.of(A.id).share, 0.9, 'a worse answer hides the better one');
    P.result(A, 'cellar', { share: 1, size: 37, judge: 'number' });
    assert(P.of(A.id).done);
    assert.equal(P.top(A, 'http://x/w/k'), '', 'it is still asked for when it is done');
    P = make();
    assert(P.of(A.id).done, 'lost after a restart');
    P.leave(A.id);
    assert.equal(make().of(A.id), null);
    fs.rmSync(dir, { recursive: true, force: true });
  });
  await test('window: after a crash a newcomer who gets the number of a lost player does not get the task of that player', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-pick-'));
    let w = new World({});
    const make = () => new Pick({ W: () => w, TASKS, limit: () => true, text, dir }),
      A = w.join({ name: 'Anna' });
    let P = make();
    assert(P.take(A.id, 'cellar').ok && P.take('i:abc', 'labs').ok);
    w = new World({});
    P = make();
    const B = w.join({ name: 'Ben' });
    assert.equal(B.id, A.id, 'this check needs the same number');
    assert.equal(P.of(B.id), null, 'Ben has the task of Anna');
    assert.equal(P.of('i:abc').task, 'labs', 'an invitation has no player yet and keeps its task');
    fs.rmSync(dir, { recursive: true, force: true });
  });
  await test('window: the page points and takes over HTTP, and next, look and start of that player say it on top', async () => {
    const A = await join('Pia', 1),
      B = await join('Quinn', 2),
      a = await page(A),
      none = new Browser(base),
      at = (k) => `/w/${k}`;
    const m = await req(
      at(A.key) + '/make',
      "({name:'Slide',things:{slide:{at:[4,4],look:[[0,0,0,1,1,1,'#3355aa']]}}})",
    );
    assert(m.t.startsWith('DONE'), m.t);
    assert(
      !(await req('/api/world/me?k=' + A.key)).j.busy,
      'the move stands there, and the page still says that the chat is building',
    );
    assert(/^DONE/.test((await req(at(A.key) + '/door', '')).t));
    assert(!(await a.me()).busy, 'a chat that gives a link is not building');
    // after its last wish a chat looks at the thing and asks what comes next: it has finished, and the page may not say "Your AI is at work..."
    for (const c of ['next', 'look', 'around', 'photo?about=1', 'world', 'worlds', 'fame']) {
      assert.equal((await req(`${at(A.key)}/${c}`)).s, 200, c);
      assert(!(await a.me()).busy, c + ' only looks something up, and the page says that the chat is at work');
    }
    const p = await a.ask('/api/world/point', { world: B.id });
    assert(p.j.ok, p.t);
    for (const c of ['/look', '/next']) {
      const r = (await req(at(A.key) + c)).t;
      assert(/^Your person points at: the whole world "Quinn"/.test(r), c + ': ' + r.slice(0, 200));
      assert(!/points at/.test((await req(at(B.key) + c)).t), 'another chat heard it');
    }
    for (const [u, b] of [
      ['point', { key: 'wrong', x: 1, z: 1 }],
      ['pick', { key: 'wrong', task: 'cellar' }],
      ['pick', { task: 'cellar' }],
    ])
      assert.equal((await none.ask('/api/world/' + u, b)).s, 404, u);
    const t = await a.ask('/api/world/pick', { task: 'cellar' });
    assert(t.j.ok, t.t);
    for (const c of ['/next', '/look']) assert(/^YOUR PERSON TOOK: /.test((await req(at(A.key) + c)).t), c);
    assert.equal((await req(at(A.key) + '/make', '({name:')).s, 400);
    const me = await a.me();
    // a move that did not work: the chat writes it again
    assert(me.pick.task === 'cellar' && me.busy > 0 && me.busy <= 20000, JSON.stringify([me.pick, me.busy]));
    assert(!(await req('/api/world/me?k=' + B.key)).j.pick);
    await a.ask('/api/world/pick', { leave: 1 });
    assert(!/YOUR PERSON TOOK/.test((await req(at(A.key) + '/next')).t));
    const c = new Browser(base),
      inv = (await c.ask('/api/world/invite', {}, ip(3))).j.key;
    assert(inv, 'no invitation');
    assert((await c.ask('/api/world/pick', { task: 'labs' })).j.ok);
    const s = await req(at(inv) + '/start?name=Rosa', '');
    assert(/^YOUR PERSON TOOK: .*\n/.test(s.t), s.t.slice(0, 300));
    assert.equal((await c.me()).pick.task, 'labs');
    const list = (await req('/api/world/tasks')).j,
      lost = list.filter((e) => !e.quiet && !e.home).map((e) => e.id);
    assert(list.length > 10 && !lost.length, 'nobody in the world asks for: ' + lost.join());
  });
  await test('window: point, pick and report know the player by the cookie, never by a key in the address, and refuse a page of another origin', async () => {
    const A = await join('Petra', 11),
      a = await page(A),
      g = (await req('/api/world/guest', {}, ip(12))).j,
      none = new Browser(base),
      body = { point: { x: 5, z: 5 }, pick: { task: 'cellar' }, report: { id: 987654 } };
    for (const k of [A.key, g.key, a.cookie])
      for (const u of ['point', 'pick']) {
        const r = await none.ask(`/api/world/${u}?k=${k}`, body[u]);
        assert.equal(r.s, 404, u + ' took a key from the address');
      }
    for (const k of [A.key, a.cookie])
      for (const u of ['point', 'pick'])
        assert.equal(
          (await none.ask('/api/world/' + u, Object.assign({ key: k }, body[u]))).s,
          404,
          u + ' took the key of a chat or of a cookie from the body',
        );
    for (const o of ['https://evil.example', 'null', null])
      for (const u of ['point', 'pick', 'report'])
        assert.equal((await a.ask('/api/world/' + u, body[u], { origin: o })).s, 403, u + ' from ' + o);
    assert(!(await a.me()).pick, 'a foreign page took a task for the player');
    assert(!/points at/.test((await req('/w/' + A.key + '/look')).t));
    for (const u of ['point', 'pick']) assert.equal((await a.ask('/api/world/' + u, body[u])).s, 200, u);
    assert.equal((await a.ask('/api/world/report', body.report)).s, 404);
    assert.equal((await a.me()).pick.task, 'cellar');
  });
  await test('window: a task taken before the person finds their old world again comes along into it', async () => {
    const A = await join('Rita', 13),
      b = new Browser(base),
      inv = (await b.ask('/api/world/invite', {}, ip(14))).j.key;
    assert((await b.ask('/api/world/pick', { task: 'labs' })).j.ok);
    const r = await b.through(A.watch);
    assert.equal(r.j.id, A.id, r.t);
    assert.equal(((await b.me()).pick || {}).task, 'labs', 'the task was forgotten on the way in');
    const s = (await req('/w/' + inv + '/start', '')).t;
    assert(/not a new player/.test(s), s.slice(0, 200));
    assert(
      /YOUR PERSON TOOK: /.test((await req('/w/' + inv + '/next')).t),
      'the chat that came over does not hear of the task',
    );
  });
  await test('window: a card offers a guest, a friend and the owner only what the server then really does', async () => {
    const S = words('en'),
      C = CARDS.cards(S),
      H = await join('Hanna', 5),
      F = await join('Frida', 6),
      N = await join('Nobody', 7),
      at = (p) => `/w/${p.key}`,
      name = { [H.id]: 'Hanna', [F.id]: 'Frida', [N.id]: 'Nobody' };
    let tried = 0,
      k = 0;
    const box = (n, more) =>
        `({name:'${n}',things:{thing${++k}:{at:[${2 + (k % 5) * 2},${3 + (k % 3) * 2}],look:[[0,0,0,1,1,1,'#aa5533']]${more || ''}}}})`,
      build = async (p, code, where) => {
        const r = await req(`${at(p)}/make${where ? '?in=' + where : ''}`, code);
        assert(r.t.startsWith('DONE'), r.t);
        return /as move (m\d+)/.exec(r.t)[1];
      };
    assert(!/NOT DONE/.test((await req(at(H) + '/do', [{ friend: 'Frida' }])).t));
    const M = {
        seat: await build(H, box('Horse', ',soft:true,speed:2,seat:[0,1,0]')),
        item: await build(H, box('Egg', ',item:true')),
        wall: await build(H, box('Wall')),
      },
      look = (await req(at(H) + '/look')).t,
      id = {};
    for (const key of Object.keys(M)) {
      const q = new RegExp({ seat: 'Horse', item: 'Egg', wall: 'Wall' }[key] + '[^\\n]*').exec(look);
      assert(q, 'look does not show ' + key);
    }
    for (const [key, n] of [
      ['seat', 'thing1'],
      ['item', 'thing2'],
      ['wall', 'thing3'],
    ]) {
      const q = new RegExp(n + ' x1 \\[#(\\d+)').exec(look);
      assert(q, n + ' has no number in look: ' + look.slice(0, 600));
      id[key] = +q[1];
    }
    const does = async (p, act, own) => {
      tried++;
      const go = (o) => req(at(p) + '/do?wait=25', [].concat(o));
      if (act.build)
        return (await req(`${at(p)}/make${act.build === 'home' ? '' : '?in=' + name[act.build]}`, box('Bench'))).t;
      if (act.remove) {
        const mv = own || Object.keys(id).find((q) => id[q] === act.remove);
        return (await req(`${at(p)}/remove/${M[mv] || mv}`, '')).t;
      }
      if (act.change) {
        const q = Object.keys(id).find((e) => id[e] === act.change),
          r = (await req(`${at(p)}/make?replace=${M[q]}`, box('Wall'))).t;
        M[q] = (/as move (m\d+)/.exec(r) || [])[1] || M[q];
        return r;
      }
      if (act.take) return (await go([{ visit: 'Hanna' }, { take: act.take }])).t;
      if (act.ride) return (await go([{ visit: 'Hanna' }, { ride: act.ride }])).t;
      if (act.tell) return (await go({ tell: { to: name[act.tell], text: 'hello' } })).t;
      if (act.friend) return (await go({ friend: name[act.friend] })).t;
      if (act.visit) return (await go({ visit: name[act.visit] })).t;
      if (act.wear) return (await go({ wear: [[0, 0, 0, 1, 1, 1, '#33aa55']] })).t;
      if (act.meet) return (await go([{ visit: 'Hanna' }, { go: [H.yard[0] + 3, H.yard[1] + 5] }, { say: 'hello' }])).t;
      if (act.next) return (await req(at(p) + '/next')).t;
      if (act.task) return (await req(`${at(p)}/task/${act.task}`)).t;
      return (await req(at(p) + '/look')).t;
    };
    const all = async (p, card, own) => {
      assert(card.lines.length <= 3 && card.title, JSON.stringify(card));
      for (const l of card.lines) {
        assert(l.t && !/[{}]|undefined/.test(l.t), l.t);
        const r = await does(p, l.act, own);
        assert(
          !/NOT DONE|there is no such|not allowed|only friends/i.test(r),
          `${name[p.id]} was offered "${l.t}", and the server said: ${r.slice(0, 260)}`,
        );
      }
    };
    const pages = { [H.id]: await page(H), [F.id]: await page(F), [N.id]: await page(N) },
      face = { id: H.id, name: 'Hanna' },
      T = {
        pet: { soft: true, walks: true, name: 'Old dog Rex' },
        seat: { soft: true, walks: true, seat: true, name: 'Horse' },
        item: { item: true, name: 'Egg' },
        wall: { name: 'Wall' },
      },
      w = (p, may) => ({
        p: H.id,
        name: '',
        by: 'Hanna',
        own: p.id === H.id,
        let: { build: 'friends', take: 'all' },
        may,
      });
    for (const p of [N, F, H]) {
      const may = (await pages[p.id].ask('/api/world/point', { world: H.id })).j.may;
      assert.equal(may.build, p !== N, name[p.id] + ' may build: ' + may.build);
      const me = { id: p.id, name: name[p.id] },
        offers = C.world(w(p, may), me).lines.some((l) => l.act.build === H.id);
      assert.equal(offers, p === F, 'the card of the world offers a bench to ' + name[p.id]);
      await all(p, C.world(w(p, may), me));
      await all(p, C.person(face, w(p, may), me));
      for (const key of ['seat', 'item', 'wall', 'pet'])
        if (p !== H) await all(p, C.thing(Object.assign({ id: id[key] || id.seat }, T[key]), face, w(p, may), me));
      await req(at(p) + '/do?wait=20', [{ home: true }]);
      const r = C.rights(w(p, may));
      assert(r && !/law|right|permission/i.test(r), r);
    }
    // a thing of the friend in the world of the owner: the owner may take it out; the own wall: change it, take it away
    const own = await build(F, box('Lamp'), 'Hanna');
    M.lamp = own;
    await all(H, C.thing({ id: -1, name: 'Lamp' }, { id: F.id, name: 'Frida' }, w(H), { id: H.id }), own);
    await all(H, C.thing({ id: id.wall, name: 'Wall', own: true }, face, w(H), { id: H.id }), 'wall');
    assert(tried > 25, 'only ' + tried + ' lines were tried');
    // a letter is answered with a line that is whole as it stands
    for (const type of ['letter', 'thanks', 'sorry']) {
      const c = C.letter({ type, who: 'Hanna', text: 'hi' });
      assert(c.lines.length >= 2 && c.lines.every((l) => !/\.\.\./.test(l.t)), JSON.stringify(c.lines));
      await all(F, { title: 'x', lines: c.lines.map((l) => ({ t: l.t, act: l.act.tell ? { tell: H.id } : l.act })) });
    }
    for (const code of ['en', 'ru']) {
      const Q = CARDS.cards(words(code)),
        first = (n) => Q.thing({ id: 1, name: n, walks: true }, face, w(N), null).lines[0].t;
      for (const n of ['Old dog Rex', 'Старый пёс Рекс', 'Рыжий кот', 'Kot Filemon'])
        assert(
          first(n) === Q.thing({ id: 1, name: 'fox', walks: true }, face, w(N), null).lines[0].t.replace('fox', n),
          code + ' ' + n + ': ' + first(n),
        );
      assert.notEqual(first('Robot').replace('Robot', ''), first('fox').replace('fox', ''));
      assert.notEqual(first('Скоты').replace('Скоты', ''), first('fox').replace('fox', ''));
    }
    // a stranger without a chat sees the same card; nothing in it says that they may build where only friends do
    assert(!C.world(Object.assign(w(N), { may: null }), null).lines.some((l) => l.act.build));
    assert(C.world(Object.assign(w(N), { let: { build: 'all', take: 'all' } }), null).lines.some((l) => l.act.build));
  });
  await test('window: every problem has its story in plain words, in English and in Russian, and its card says who, what and what for', () => {
    for (const code of ['en', 'ru']) {
      const S = words(code),
        C = CARDS.cards(S);
      for (const [id, t] of Object.entries(TASKS)) {
        if (t.quiet) continue;
        for (const k of ['title', 'story'].concat(t.judge === 'door' ? ['you'] : []))
          assert(S.w[`task:${id}:${k}`], `${code}: task:${id}:${k} is missing`);
        const row = { id, who: t.who, title: t.title, asks: t.asks, source: t.source, judge: t.judge, sizes: [] },
          card = C.task(row, { chat: true });
        const s = JSON.stringify(card);
        assert(
          card.title &&
            card.fact &&
            card.text.length > 1 &&
            !/[{}]{1}[a-z]+\}|undefined|quest\b|NPC/.test(s.replace(/\{"|"\}|\},\{|\{|\}(?=[,\]])/g, '')),
          code + ' ' + id + ': ' + s.slice(0, 300),
        );
        assert.equal(card.buttons[0].id, 'take');
        assert.equal(C.task(row, { chat: false }).buttons[0].id, 'takeConnect');
        assert.equal(C.task(row, { chat: true, pick: { task: id, share: 0.97 } }).links[0].id, 'leave');
      }
    }
  });
  await test('window: a report is one line in a file, without a key, and only for a thing that is there', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-rep-')),
      w = new World({}),
      A = w.join({ name: 'Anna' }),
      P = new Pick({ W: () => w, TASKS, limit: () => true, text, dir });
    assert(!w.make(A, "({name:'Sign',things:{sign:{look:[[0,0,0,1,1,1,'#aa5533']]}}})").error);
    const u = [...w.units.values()].find((e) => e.T.kind === 'sign');
    assert.equal(P.report(null, 'x', { id: 987654 }).code, 404);
    assert(P.report(null, 'x', { id: u.id }).ok);
    const l = fs.readFileSync(path.join(dir, 'reports.jsonl'), 'utf8').trim().split('\n');
    assert.equal(l.length, 1);
    assert.equal(JSON.parse(l[0]).owner, A.id);
    assert(!l[0].includes(A.key || 'no key'));
    fs.rmSync(dir, { recursive: true, force: true });
    assert.equal((await req('/api/world/report', { id: 987654 }, ip(9))).s, 404);
  });
};
