// The life of a task, from "!" to "done": what the page and the chat of one player say after each step. The page is judged by the pure
// functions that draw it (cards.js), fed with what the server really answers.
'use strict';
const assert = require('assert'),
  fs = require('fs'),
  path = require('path'),
  CLIENT = path.join(__dirname, '..', '..', 'client'),
  F = require('./answers.json');
const { Tasks, TASKS } = require('../tasks.js'),
  CARDS = require(path.join(CLIENT, 'cards.js')),
  { Browser } = require('./entry.js');
const lang = (code) => {
  const w = JSON.parse(fs.readFileSync(path.join(CLIENT, 'lang', code + '.json'), 'utf8')),
    npc = {};
  for (const k of Object.keys(w)) if (k.startsWith('npc:')) npc[k.slice(4)] = w[k];
  return {
    w,
    npc,
    say: (k, v) =>
      String(w[k] === undefined ? '' : w[k]).replace(/\{([a-z]+)\}/g, (m, n) => (v && v[n] !== undefined ? v[n] : m)),
    worth: (n) => n + ' coins',
    lvl: (n) => 'level ' + n,
  };
};
const S = lang('ru'),
  C = CARDS.cards(S),
  DOORS = Object.keys(TASKS).filter((k) => TASKS[k].judge === 'door' && !TASKS[k].quiet);
// n barrels in plain rows: 31 of them are about 93 % of the best in the world, 37 about 87 %
const rows = (n) => {
  const k = Math.ceil(Math.sqrt(n));
  return { n, points: Array.from({ length: n }, (e, i) => [i % k, Math.floor(i / k)]) };
};

module.exports = async (test, req, base) => {
  // every player here has a chat (its key) and a page (the browser that asked for the invitation, known by its cookie)
  const join = async (name, from) => {
      const b = new Browser(base);
      b.from = from;
      /* the address of the house, when it is a house of its own */ const i = (await b.ask('/api/world/invite', {})).j;
      await b.ask('/w/' + i.key + '/start', name ? { name } : '');
      const m = await b.me();
      assert(m && m.id, 'the page that asked for the invitation does not know its player');
      return { key: i.key, page: b, id: m.id, name: m.name };
    },
    at = (p) => '/w/' + p.key,
    me = (p) => p.page.me(),
    row = async (id) => (await req('/api/world/tasks')).j.find((t) => t.id === id);
  const life = async (p) => {
      const m = await me(p);
      return { chat: true, pick: m.pick || null, did: m.did || {} };
    },
    all = (o) => JSON.stringify(o),
    next = async (p) => (await req(at(p) + '/next')).t,
    mcp = async (p, name, a) =>
      (await req('/mcp/' + p.key, { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: a } })).j
        .result.content[0].text;

  await test('life: a counted answer ends the part of the person at once, on the page and in the chat, and a worse one later takes nothing away', async () => {
    const O = await join('Olya');
    assert((await O.page.ask('/api/world/pick', { task: 'cellar' })).j.ok);
    let n = await next(O);
    assert(/^YOUR PERSON TOOK: .*Do this now/.test(n), n.slice(0, 600));
    const r = (await req(at(O) + '/solve/cellar', rows(31))).t;
    assert(/^COUNTED/.test(r) && /\+5 coins/.test(r), r);
    let s = await life(O),
      t = await row('cellar');
    assert(s.pick.done, 'the task still counts as open after an answer: ' + all(s.pick));
    assert(s.pick.share > 0.93 && s.pick.share < 0.94 && s.did.cellar.share === s.pick.share, all(s));
    let chip = C.chip(t, s.pick);
    assert(
      /^Готово\. Бартек получил твой ответ: 93,\d % от лучшего в мире\.$/.test(chip.text) &&
        !/Твоя задача/.test(chip.text),
      chip.text,
    );
    assert.deepEqual(
      chip.buttons.map((b) => b.t),
      ['Сделать ещё лучше', 'Хорошо'],
    );
    assert.equal(C.sign(t, s).text, '✓');
    let card = C.task(t, s);
    assert(
      !/Беру|Нужна помощь|никто не считал/.test(all(card)) && card.buttons[0].t === 'Попробовать лучше',
      all(card),
    );
    assert(
      /93,\d %/.test(all(card.text)) && /Монет за это: 5/.test(all(card.text)) && /Рекорд это/.test(all(card.text)),
      all(card.text),
    );
    n = await next(O);
    assert(
      !/Do this now|YOUR PERSON TOOK/.test(n) &&
        /PART IS DONE/.test(n) &&
        /93\.\d %/.test(n) &&
        /better: POST \S+\/task\/cellar/.test(n),
      'next after an answer: ' + n,
    );
    n = await next(O);
    assert(!/PART IS DONE|Do this now/.test(n), 'said twice: ' + n);
    assert(/^COUNTED/.test((await req(at(O) + '/solve/cellar', rows(37))).t));
    const best = s.pick.share;
    s = await life(O);
    assert(s.pick.done && s.pick.share === best && s.pick.last < 0.9 && s.did.cellar.share === best, all(s));
    assert(
      /^Другой вариант этой задачи: 8\d/.test(C.chip(t, s.pick).text) && s.pick.other === 37,
      C.chip(t, s.pick).text,
    );
    assert(/лучший ответ остаётся: 93/.test(C.chip(t, Object.assign({}, s.pick, { other: undefined })).text));
    await O.page.ask('/api/world/pick', { task: 'cellar' });
    s = await life(O);
    assert(!s.pick.done && s.pick.share === best);
    chip = C.chip(t, s.pick);
    assert(/побить свои 93/.test(chip.text), chip.text);
    assert(/beat their own 93\.\d %/.test(await next(O)));
    card = C.task(t, s);
    assert(/побить мои 93/.test(card.lines[0].t), all(card));
    await O.page.ask('/api/world/pick', { leave: 1 });
    s = await life(O);
    assert(
      !s.pick && C.sign(t, s).text === '✓' && C.answered(t, s),
      'closed, and it looks as if nothing had been done',
    );
  });
  await test('life: somebody who is beaten later sees the "!" again, and the card says who has the better answer', async () => {
    const A = await join('Anton'),
      B = await join('Bella'),
      weak = '01'.repeat(20) + '0011'.repeat(15) + '1';
    assert.equal(weak.length, 101);
    assert(/^COUNTED/.test((await req(at(A) + '/solve/labs', { s: weak })).t));
    let s = await life(A),
      t = await row('labs');
    const held = !!(s.did && s.did.labs && s.did.labs.top);
    if (held) assert.equal(C.sign(t, s).text, '✓');
    const F2 = new Tasks(),
      P = (id) => ({ id, name: id });
    F2.solve(P('a'), 'labs', { s: weak });
    assert(F2.answered(P('a')).labs.top && !F2.answered(P('a')).labs.lost);
    F2.solve(P('b'), 'labs', { s: F.labs['101'] });
    const d = F2.answered(P('a')),
      x = { chat: true, pick: null, did: d };
    assert.equal(d.labs.lost.by, 'b');
    assert.equal(C.sign(t, x).text, '!');
    const card = C.task(t, x);
    assert(/у игрока b: /.test(all(card.text)) && card.buttons[0].id === 'again', all(card));
    assert(!F2.answered(P('b')).labs.lost);
    const y = { chat: true, pick: { task: 'labs', share: d.labs.share, done: 1 }, did: d };
    assert(
      C.sign(t, y).text === '!' && C.task(t, y).buttons[0].id === 'again' && /у игрока b/.test(all(C.task(t, y).text)),
      'beaten while the line "Done" still stands, and it stays a check mark',
    );
    assert(/у игрока b/.test(C.chip(t, y.pick, d.labs).text), C.chip(t, y.pick, d.labs).text);
    F2.solve(P('a'), 'labs', { s: weak });
    assert(!F2.answered(P('a')).labs.lost, 'they answered again, and it still nags');
    const saved = new Tasks(JSON.parse(JSON.stringify(F2.data())));
    assert.deepEqual(saved.answered(P('b')), F2.answered(P('b')));
    await req(at(B) + '/solve/labs', { s: F.labs['101'] });
    if (held) {
      s = await life(A);
      assert(s.did.labs.lost && s.did.labs.lost.by === 'Bella', all(s.did));
      assert.equal(C.sign(t, s).text, '!');
      const e = (await me(A)).inbox.find((i) => i.type === 'beaten');
      assert(e && e.task === 'labs', all(e));
      assert(S.w.mine_beaten);
    }
  });
  await test('life: the chat takes a task, puts it aside and finds a light one in words, over HTTP and with the tool, and the page follows', async () => {
    const D = await join('Dasha'),
      page = async () => (await me(D)).pick,
      took = async (id) => {
        const p = await page();
        assert(p && p.task === id && !p.done, id + ': ' + all(p));
      };
    let r = await req(at(D) + '/task/music', '');
    assert(/^DONE/.test(r.t) && /read sheet music/.test(r.t) && /about an hour/.test(r.t), r.t);
    await took('music');
    r = await req(at(D) + '/task/season', '');
    assert(/2 things are in hand/.test(r.t) && /Do this now/.test(r.t), r.t);
    await took('season');
    assert(/^DONE.*put aside/.test((await req(at(D) + '/task/music/drop', '')).t));
    await took('season');
    r = await req(at(D) + '/task/season/drop', '');
    assert(/^DONE.*put aside/.test(r.t) && /in a minute or two/.test(r.t), r.t);
    assert.equal(await page(), undefined);
    assert(!/YOUR PERSON TOOK/.test(await next(D)), 'the chat still hears of it');
    const light = /POST \S+\/task\/([\w-]+)/.exec(r.t)[1];
    assert(TASKS[light].easy && TASKS[light].judge !== 'door', light);
    assert((await req(at(D) + '/task/easier')).t.includes('task/' + light));
    assert.equal((await req(at(D) + '/task/nothing', '')).s, 404);
    assert.equal(await page(), undefined);
    assert(/^DONE/.test(await mcp(D, 'task', { task: 'snake', act: 'take' })));
    await took('snake');
    assert(/a minute or two/.test(await mcp(D, 'task', { act: 'easier' })));
    await took('snake');
    assert(/put aside/.test(await mcp(D, 'task', { act: 'drop' })));
    assert.equal(await page(), undefined);
    // solved, never taken; and another one than the taken one
    await req(at(D) + '/task/snake', '');
    assert(/^COUNTED/.test((await req(at(D) + '/solve/fold', { id: 'S1-1', moves: F.hp['S1-1'] })).t));
    const p = await page();
    assert(p.task === 'fold' && p.done, 'an answer to a task that nobody took does not show: ' + all(p));
    const m = (await req(at(D) + '/task/season')).t,
      rules = (await req(at(D) + '/rules')).t + fs.readFileSync(path.join(__dirname, '..', 'rules.md'), 'utf8');
    for (const [k, s] of [
      ['the page of a task', m],
      ['rules', rules],
    ])
      assert(
        /POST \S+\/task\/(season|ID)/.test(s) && /task\/(season|ID)\/drop/.test(s),
        k + ' does not say how to take a task and how to put it aside',
      );
    const mira = (await req('/api/world/tasks')).j.find((t) => t.id === 'season').home;
    await D.page.ask('/api/world/point', { world: mira });
    assert(
      /asks for help: season/.test(await next(D)),
      'the person points at Mira, and the chat does not hear which task that is',
    );
    await req(at(D) + '/task/season', '');
    await D.page.ask('/api/world/point', { x: 2, z: 2 });
    assert(/season\/drop/.test(await next(D)));
  });
  await test('life: help of my own eyes and hands is told apart before the click, and a newcomer first meets what the machine does alone', () => {
    const E = CARDS.cards(lang('en'));
    for (const id of DOORS) {
      const T = TASKS[id],
        t = { id, judge: 'door', who: T.who, title: T.title, source: T.door, home: 'npc-x' };
      assert(T.time && T.need, id + ' does not say how long it takes and what one must be able to do');
      for (const c of [C, E]) {
        const card = c.task(t, { chat: true });
        assert(card.fact && card.fact.length > 20, id);
        assert(
          c.world({ p: 'npc-x', npc: true, by: 'X', let: { build: 'nobody' } }, null, { task: t, s: { did: {} } }).fact,
          id,
        );
      }
      assert.equal(C.sign(t, { did: {} }), null, 'a newcomer meets ' + id);
      assert(/calm/.test(C.sign(t, { did: { cellar: { share: 1 } } }).cls));
    }
    const T = new Tasks(),
      P = { id: 'p1', name: 'P' };
    for (const w of [[], ...DOORS.map((id) => [TASKS[id].world])]) {
      const o = T.offer(P, w);
      assert(
        o && TASKS[o.id].judge !== 'door' && !DOORS.some((id) => (o.menu || '').includes('task/' + id + ':')),
        w + ': ' + all(o),
      );
    }
    T.solve(P, 'fold', { id: 'S1-1', moves: F.hp['S1-1'] });
    const o = T.offer(P, ['The Observatory without a Roof']);
    assert(o.id === 'comets' && /about an hour/.test(o.say), all(o));
    const first = /const PRETTY = \['([^']+)'/.exec(fs.readFileSync(path.join(CLIENT, 'quiet.js'), 'utf8'))[1],
      l = Object.entries(TASKS)
        .filter(([, t]) => t.world === first && !t.quiet)
        .map(([id, t]) => ({ id, judge: t.judge, quick: t.quick }));
    assert(l.length, first);
    const k = C.choose(l, { did: {} });
    assert(k.judge !== 'door' && C.sign(k, { did: {} }).text === '!', 'the first world shows ' + k.id);
  });
  await test('life: "Go there" puts the person inside the fence, near the one who lives there', async () => {
    const V = await join('Vova'),
      W2 = await join('Willa'),
      find = async (q) => (await req('/api/world/list?find=' + encodeURIComponent(q))).j.found[0],
      in1 = async (w) => {
        const a = (await me(V)).at;
        return Math.abs(a[0] - w.x) < 13.5 && Math.abs(a[1] - w.z) < 13.5;
      };
    const go = async (id, w) => {
      await V.page.ask('/api/world/order', { orders: [{ visit: id, in: 1 }], now: true });
      for (let i = 0; i < 40; i++) {
        if (await in1(w)) return true;
        await new Promise((f) => setTimeout(f, 200));
      }
      return false;
    };
    const m = await find('The Map Room');
    await V.page.ask('/api/world/order', { orders: [{ visit: m.p, in: 1 }], now: true });
    assert(await in1(m), 'at the road: ' + all((await me(V)).at) + ' ' + all([m.x, m.z]));
    const w = await find('Willa');
    assert(await go(W2.id, w), 'never went in: ' + all((await me(V)).at) + ' ' + all([w.x, w.z]));
  });
  await test('life: what the characters of the game say, and the names of problems in the news, are in the language of the page', async () => {
    const src = fs
        .readFileSync(path.join(CLIENT, 'app.js'), 'utf8')
        .split('\n')
        .filter((l) => /^ {2}const (begins|forms|own) = /.test(l))
        .join('\n'),
      own = new Function('S', src + '\nreturn own;')(S);
    const rus = (s) => /[а-яё]/i.test(own(s)) && !/[a-z]{4}/i.test(own(s).replace(/Zed|Xenia/g, ''));
    const Z = await join('Zed'),
      said = [];
    for (const [id, b] of [
      ['fold', { id: 'S1-1', moves: F.hp['S1-1'] }],
      ['ramsey', { r: 3, s: 13, rows: F.ramsey313 }],
      ['labs', { s: F.labs['101'] }],
    ]) {
      const t = (await req(`${at(Z)}/solve/${id}`, b)).t,
        q = /A word for your person from [^\n]*?: ("[^\n]*")/.exec(t);
      assert(q, t);
      said.push(JSON.parse(q[1]));
    }
    for (const s of said) assert(rus(s) && own(s).includes('Zed'), s + ' -> ' + own(s));
    for (const s of said)
      assert(
        rus(s.replace('Zed', 'neighbour')) && !/neighbour/.test(own(s.replace('Zed', 'neighbour'))),
        own(s.replace('Zed', 'neighbour')),
      );
    const SEED = path.join(__dirname, '..', '..', 'seed');
    for (const f of fs.readdirSync(SEED)) {
      const a = /about: '([^']+)'/.exec(fs.readFileSync(path.join(SEED, f), 'utf8'));
      if (a) assert(rus(a[1]), f + ': ' + own(a[1]));
    }
    for (const t of (await req('/api/world/tasks')).j)
      if (!t.quiet) assert(t.face && rus(t.face), 'who asks for ' + t.id + ' has no name in Russian: ' + t.face);
    const e = (await req('/api/world/log')).j.filter((q) => q.type === 'solve').pop();
    assert(
      e && e.task && S.w[`task:${e.task}:title`],
      'the news of an answer does not say which problem it was: ' + all(e),
    );
  });
  await test('life: an answer that can not be better is not asked for once more, what is proven is called proven, and the card says what it is good for', async () => {
    const G = await join('');
    const r = (await req(at(G) + '/solve/fold', { id: 'S1-1', moves: F.hp['S1-1'] })).t;
    assert(/EQUALS/.test(r) && /proven that no better one exists/.test(r) && !/nobody has proven/.test(r), r);
    let s = Object.assign(await life(G), { name: (await me(G)).name }),
      t = await row('fold'),
      card = C.task(t, s),
      hot = card.buttons.filter((b) => b.hot);
    assert(/^Newcomer \d+$/.test(s.name) && s.did.fold.proven && s.did.fold.more, all(s));
    assert(
      !card.buttons.some((b) => b.t === S.w.tAgain) && hot.length === 1 && hot[0].id === 'good',
      'they are asked to beat 100 %: ' + all(card.buttons),
    );
    assert(card.buttons.some((b) => b.t === S.w.tHarder));
    assert(
      /это доказано/.test(all(card.text)) &&
        !/никто в мире/.test(all(card.text)) &&
        card.text.includes(S.w['task:fold:use']),
      all(card.text),
    );
    if (s.did.fold.top)
      assert(
        all(card.text).includes(s.name) && !card.text.includes(S.w.doneBoard),
        'the name stands there, and it is no name: ' + all(card.text),
      );
    assert(
      /это доказано/.test(C.chip(t, s.pick, s.did.fold).text) && C.chip(t, s.pick, s.did.fold).buttons.length === 1,
    );
    let n = await next(G);
    assert(/PART IS DONE/.test(n) && !/make it better/.test(n), n);
    n = await next(G);
    assert(/Which name shall stand under it/.test(n), 'solved, and nobody asks what to call them: ' + n);
    await G.page.ask('/api/world/pick', { task: 'fold' });
    s = await life(G);
    assert(!s.pick.done);
    n = await next(G);
    assert(/harder size/.test(n) && !/beat their own/.test(n), n);
    card = C.task(t, s);
    assert(/потруднее/.test(card.lines[0].t) && !/100 %/.test(card.lines[0].t + C.chip(t, s.pick).text), all(card));
    const chain = require('../checks.js').HP['S1-7'][0];
    assert(/^COUNTED/.test((await req(at(G) + '/solve/fold', { id: 'S1-7', moves: 'R'.repeat(chain.length - 1) })).t));
    s = await life(G);
    assert(s.pick.done && s.pick.share === 1, all(s.pick));
    if (s.pick.last !== undefined)
      assert(s.pick.other === 'S1-7' && /Другой вариант/.test(C.chip(t, s.pick, s.did.fold).text), all(s.pick));
    const X = new Tasks(),
      q = { id: 'x', name: 'X' };
    assert(
      /nobody has proven/.test(X.told(X.solve(q, 'labs', { s: F.labs['101'] }))) ||
        X.answered(q).labs.share < 0.9999999,
    );
    for (const [id, T] of Object.entries(TASKS))
      if (!T.quiet && T.judge !== 'door')
        for (const w of [S.w, lang('en').w])
          assert(w[`task:${id}:use`], id + ' does not say what an answer is good for');
    for (const [id, T] of Object.entries(TASKS))
      for (const n of T.proven || []) assert(Object.keys(T.sizes).includes(n), id + ' ' + n);
  });
  await test('life: a card says when coins come from the number that pays them, "go on counting" only where something is counted, and has one main action', async () => {
    const N = await join('Nora', '127.0.78.1');
    for (const t of (await req('/api/world/tasks')).j.filter((q) => !q.quiet)) {
      const s = { chat: true, did: {} },
        card = C.task(t, s),
        line = C.task(t, { chat: true, did: {}, pick: { task: t.id, share: 0 } }).lines[0].t;
      assert(card.fact, t.id);
      if (t.judge === 'number') assert(all(card.text).includes(`не хуже ${t.coins * 100} % рекорда`), all(card.text));
      else assert(!/% рекорда/.test(all(card.text)), t.id);
      if (t.judge === 'door' || t.judge === 'filter') assert.equal(t.coins, 0);
      if (t.judge === 'door') assert(!/[Сс]чита/.test(line), line);
      else if (t.judge !== 'claim') assert(/считать/.test(line), line);
      const w = C.world({ p: t.home, npc: true, by: 'X', let: { build: 'nobody', take: 'nobody' }, may: {} }, null, {
        task: t,
        s,
      });
      assert(
        !w.lines.length && w.buttons.filter((b) => b.hot).length === 1 && w.buttons[0].id === 'task',
        'two different things to do on the card of a world: ' + all(w),
      );
      const v = C.world({ p: t.home, npc: true, by: 'X', let: { build: 'nobody', take: 'nobody' }, may: {} }, null, {
        task: t,
        s: { did: { [t.id]: { share: 0.9, door: t.judge === 'door' } } },
      });
      assert(!v.buttons.some((b) => b.id === 'task'), all(v.buttons));
    }
    const from = (await row('cellar')).coins,
      pays = async (n) => {
        const r = (await N.page.ask(at(N) + '/solve/cellar', rows(n))).t,
          share = +/that is ([\d.]+) %/.exec(r)[1] / 100;
        assert.equal(/ \+\d+ coins/.test(r), share >= from, r);
        return share;
      };
    assert((await pays(37)) < from && (await pays(31)) >= from, 'both sides of the line are tried');
  });
};
