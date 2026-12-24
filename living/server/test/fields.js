// A world that grows: the fields of a player besides the home (fields.js). node test/run.js "land:" runs the checks that need no server,
// node test/fields.js runs the others: over HTTP, with a restart, and with the server that came before fields (OLD_SERVER=its folder).
'use strict';
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), { spawn } = require('child_process');
const { World } = require('../world.js'), { L } = require('../laws.js');
const box = (name, more = '', n = 1) => `({name:'${name}'${more},things:{box:{${n > 1 ? `count:${n},` : ''}look:[[0,0,0,1,1,1,'#8a5a3c']]}}})`, ID = (r) => (r.move ? r.move.id : assert.fail(r.error));
const world = (coins = 5000) => { let clock = 1.9e12; const w = new World({ now: () => clock }), A = w.join({ name: 'Anna' }), B = w.join({ name: 'Boris' }); A.coins = coins; return { w, A, B, tick: (ms) => { clock += ms; } }; };
const grow = (w, p, o = {}) => { const f = w.grow(p, o); assert(f, 'no field'); return f; }, step = (w, s) => { for (let i = 0; i < s / L.DT; i++) w.step(); };

module.exports.pure = async (test) => {
  await test('land: a field is the nearest free plot, each next one costs 50 more, and after eight there is no more', () => {
    const { w, A, B } = world(), h = w.home(A), price = []; for (let i = 0; i < 8; i++) { price.push(w.price(A)); const d = (p) => Math.hypot(p[0] - h[0], p[1] - h[1]), f = grow(w, A, { paid: w.price(A) }), at = w.mid(A, f.id); assert.equal(f.no, i + 2); assert.equal(w.ownerAt(at[0], at[1]), A.id, 'whose land is it'); }
    assert.deepEqual(price, [50, 100, 150, 200, 250, 300, 350, 400]); assert(w.full(A)); const f = A.fields[0], m = w.mid(A, f.id); assert.equal(Math.hypot(m[0] - h[0], m[1] - h[1]), 32, 'the first one lies next to the home'); assert.equal(new Set([A.plot, B.plot, ...A.fields.map((e) => e.plot)]).size, 10, 'two lie on one plot');
    assert.deepEqual(w.home(A), h, 'the home has moved'); const C = w.join({ name: 'Clara' }); assert(!A.fields.some((e) => e.plot === C.plot), 'somebody new was put on a field'); assert.deepEqual(w.bounds(A), { things: L.MAX_PER_PLAYER + 2400, alive: L.MAX_ALIVE + 400 });
  });
  await test('land: a move stands on the field it was made for, with the same laws, and goes from one field to the other', () => {
    const { w, A, B } = world(), f = grow(w, A), h = w.home(A), m = w.mid(A, f.id), on = (id) => [...w.units.values()].filter((u) => u.m === id).map((u) => [Math.round(u.x), Math.round(u.z)]), near = (id, at) => on(id).every(([x, z]) => Math.abs(x - at[0]) < 16 && Math.abs(z - at[1]) < 16);
    const a = ID(w.make(A, box('Bench'), { field: 2 })); assert(on(a).length && near(a, m), JSON.stringify(on(a))); const b = ID(w.make(A, box('Lamp'))); assert(near(b, h)); const c = ID(w.make(A, box('Lamp'), { replace: b, field: 2 })); assert(near(c, m), 'the thing stayed at home'); assert(!on(b).length || c === b); const d = ID(w.make(A, box('Lamp'), { replace: c, field: 1 })); assert(near(d, h), 'it does not come home');
    const e = ID(w.make(A, box('Bench two'), { replace: a })); assert(near(e, m), 'a changed thing leaves its field when nobody names the field'); assert(/no field/i.test(w.make(A, box('Bench'), { field: 7 }).error || ''), 'field 7 is not there');
    assert(w.make(B, box('Gift'), { in: A.id, field: 2 }).error, 'a stranger builds on a field'); A.friends = [B.id]; B.friends = [A.id]; const g = ID(w.make(B, box('Gift'), { in: A.id, field: 2 })); assert(near(g, m)); assert.equal(w.moves.get(g).in, A.id);
    // the laws of the world hold on all of its land
    ID(w.make(A, "({name:'Rules',rules:{let:{build:'all'}}})")); const C = w.join({ name: 'Clara' }); ID(w.make(C, box('Tent'), { in: A.id, field: 2 })); const u = w.units.get(C.hero); w.jump(u, [m[0] + 4, m[1] + 4, 0]); step(w, 1); assert.equal(u.land, A.id, 'a visitor on a field is not in the world of its owner'); ID(w.make(A, "({name:'Rules two',rules:{let:{build:'nobody'}}})")); assert(w.make(C, box('Tent two'), { in: A.id, field: 2 }).error, 'the law does not hold on the field');
  });
  await test('land: a field with something on it stays, an empty one goes, and its plot is free again', () => {
    const { w, A } = world(), f = grow(w, A, { paid: 50 }), m = ID(w.make(A, box('Bench'), { field: 2 })); assert(!w.empty(f)); w.remove(m); assert(w.empty(f)); const at = w.mid(A, f.id); w.shed(A, f); assert.equal(w.ownerAt(at[0], at[1]), ''); assert.equal(A.fields.length, 0); assert.equal(w.price(A), 50); const g = grow(w, A); assert.equal(g.plot, f.plot, 'the free plot is not used again'); assert.notEqual(g.id, f.id);
  });
  await test('land: whoever goes for good leaves nothing on the fields either', () => {
    const { w, A } = world(), f = grow(w, A), at = w.mid(A, f.id); ID(w.make(A, box('Bench'), { field: 2 })); w.leave(A.id); assert.equal(w.ownerAt(at[0], at[1]), ''); assert(!w.acres.size && ![...w.moves.values()].some((m) => m.p === A.id));
  });
  await test('land: 300 more things have room with one field, and not 301', () => {
    const { w, A } = world(), room = L.MAX_PER_PLAYER, many = (n, o) => { let r, left = n; while (left > 0) { const k = Math.min(left, 100); r = w.make(A, box('Row ' + left, '', k), o); if (r.error) return r; left -= k; } return r; }; const a = many(room - 1); /* the own person is one of them */ assert(!a.error, a.error); assert(w.make(A, box('One more')).error, 'more than the home has room for'); grow(w, A); const r = many(L.FIELD.things, { field: 2 }); assert(!r.error, r.error); assert(w.make(A, box('One more'), { field: 2 }).error);
  });
  await test('land: greedy players get no coin out of fields, whatever they do with them', () => {
    const { w, A } = world(1000); let seed = 7; const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n; const acts = { land() {} }, { Ground } = require('../fields.js'), g = new Ground({ W: () => w, base: 'B', limit: () => true, mark() {}, acts: () => acts, best: () => 1 }); let top = A.coins, gifts = 0;
    for (let i = 0; i < 1000; i++) { const k = rnd(5), had = A.coins, n = (A.fields || []).length; if (k < 2) g.order(A, 'k', 'buy'); else if (k < 4) g.order(A, 'k', 'back', String(2 + rnd(9))); else if (g.step(A)) gifts++; assert(A.coins <= Math.max(top, had) && A.coins <= 1000, `round ${i}: ${had} -> ${A.coins}`); assert((A.fields || []).length <= 8 && Math.abs((A.fields || []).length - n) <= 1); assert(A.coins >= 0); }
    assert.equal(gifts, 1, 'the gift came ' + gifts + ' times'); assert(A.coins < 1000);
  });
  await test('land: the gift comes for a real step, once, and to those who took it before there were fields', () => {
    const { w, A, B } = world(0), { Ground } = require('../fields.js'), best = new Map([[A.id, .95], [B.id, .5]]), g = new Ground({ W: () => w, base: 'B', limit: () => true, mark() {}, acts: () => ({ land() {} }), best: (p) => best.get(p.id) || 0 }); const s = g.late(A); assert(/gift/.test(s) && /field 2/.test(s) && /some time ago/.test(s), s); assert.equal(g.late(A), ''); assert.equal(g.step(A), ''); assert(A.fields[0].gift && A.gifted); assert.equal(g.late(B), '', 'half as good is no step');
    assert(/^DONE/.test(g.order(A, 'k', 'back', '2')) && A.coins === 0, 'a gift became coins'); assert.equal(g.step(A), '', 'given back and given again'); const page = g.page(B, 'k'); assert(/THE FIRST FIELD IS A GIFT/.test(page) && /COSTS 50 COINS/.test(page) && !/[Pp]lease buy/.test(page), page); assert(!/THE FIRST FIELD IS A GIFT/.test(g.page(A, 'k')));
  });
  await test('land: the first rows of a problem are no real step', () => {
    const { Tasks, TASKS } = require('../tasks.js'), t = new Tasks(), T = TASKS.cellar, r = t.solve({ id: 'p9', name: 'Nina' }, 'cellar', { n: 61, points: T.start(61) }); assert(!r.error, r.error); assert(r.share >= L.FIELD.step && r.plainly, 'the rows that everybody sees count as a step: ' + r.share);
  });
};

module.exports.server = async (test) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-land-')), port = 27600 + Math.floor(Math.random() * 300), base = 'http://localhost:' + port, HERE = path.join(__dirname, '..'), sleep = (ms) => new Promise((r) => setTimeout(r, ms)); let srv = null, log = '';
  const start = async (folder = HERE) => { srv = spawn(process.execPath, [path.join(folder, 'server.js')], { env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, PUBLIC_URL: base }), stdio: ['ignore', 'pipe', 'pipe'] }); const add = (d) => { log += d; }; srv.stdout.on('data', add); srv.stderr.on('data', add); for (let i = 0; ; i++) { await sleep(100); try { if ((await fetch(base + '/api/world/health')).ok) break; } catch (e) { void e; } if (i > 150) throw new Error('the server did not start: ' + log.slice(-900)); } };
  const stop = () => { const it = srv; if (it.exitCode !== null || it.signalCode) throw new Error('the server ended by itself: ' + log.slice(-1500)); return new Promise((ok) => { it.once('exit', ok); it.kill('SIGTERM'); }); }, save = () => sleep(5600);
  const req = async (u, b) => { const r = await fetch(base + u, b === undefined ? {} : { method: 'POST', body: typeof b === 'string' ? b : JSON.stringify(b) }), t = await r.text(); let j = null; try { j = JSON.parse(t); } catch (e) { void e; } return { s: r.status, t, j }; };
  const join = async (name) => { const j = (await req('/api/world/join', { name })).j; return { k: j.key, id: j.id || (j.me && j.me.id), name }; }, W = (p, u, b) => req(`/w/${p.k}/${u}`, b), ok = async (p, u, b = '') => { const r = await W(p, u, b); assert(/^DONE/.test(r.t), u + ': ' + r.t); return r.t; }, coins = async (p) => (await W(p, 'me')).j.coins;
  try {
    await start(); const A = await join('Anna'), B = await join('Boris'); let bench = '';
    await test('land: the first real step brings a field, one hears it first, and it is there for the page, the picture and the way', async () => {
      const poor = await W(A, 'field/buy', ''); assert(poor.s === 400 && /costs 50 coins/.test(poor.t) && /only the one that fits/.test(poor.t), poor.t); const page = (await W(A, 'field')).t; assert(/THE FIRST FIELD IS A GIFT/.test(page), page); const ans = ANSWERS[0], r = await W(A, 'solve/' + ans.id, ans.body); assert(r.s === 200 && /THE WORLD OF YOUR PERSON HAS GROWN: field 2/.test(r.t), r.t.slice(0, 900)); assert(!/HAS GROWN/.test((await W(A, 'solve/' + ans.id, ans.body)).t), 'twice');
      const t = await ok(A, 'make?field=2', box('Bench', '', 1).replace('box:{', 'box:{at:[3,4],')); bench = /\b(m\d+)\b/.exec(t)[1]; const l = (await W(A, 'look')).t; assert(/Your world is bigger than its home: field 2, middle \d+,\d+, 1 move/.test(l) && /on field 2/.test(l), l.slice(0, 1500)); const mid = /field 2, middle (\d+),(\d+)/.exec(l).slice(1).map(Number); const d = (await W(A, 'do', [{ field: 2 }])).t; assert(d.includes(`your person stands on field 2 of your world, its middle is ${mid.join(',')}`), d); const me = (await W(A, 'me')).j; assert(Math.abs(me.at[0] - mid[0]) < 4 && Math.abs(me.at[1] - mid[1]) < 4, JSON.stringify(me.at));
      const v = (await W(B, 'do', [{ visit: 'Anna', field: 2 }])).t; assert(/in front of field 2 of the world of "Anna"/.test(v), v); const nine = (await W(A, 'do', [{ field: 9 }])).t; assert(/no field "9" in your world. There are: 2/.test(nine), nine); assert(/your person is at home/.test((await W(A, 'do', [{ home: true }])).t)); const ph = (await W(A, 'photo?field=2&about=1')).t; assert(ph.includes(mid.join(',')) || ph.includes(String(mid[0])), ph.slice(0, 300)); assert(/field 2, middle/.test((await W(B, 'world/Anna')).t));
      const no = await W(A, 'field/2/back', ''); assert(no.s === 400 && /Something stands on field 2: "Bench"/.test(no.t), no.t);
    });
    await test('land: it is all there after a restart, and the server before fields opens the save too, with everything where it stood', async () => {
      await save(); const mid = /field 2, middle (\d+),(\d+)/.exec((await W(A, 'look')).t)[0], place = async () => /"Bench"[^\n]*/.exec((await W(A, 'look?all=1')).t)[0].replace(/#\d+ /, ''), seen = await place(); await stop(); await start(); assert((await W(A, 'look')).t.includes(mid), 'the field is gone after a restart'); assert.equal(await place(), seen); await save(); await stop();
      const old = process.env.OLD_SERVER; if (old) { await start(old); const h = (await req('/api/world/health')).j; assert(h && !h.error); const g = (await W(A, 'look?all=1')).t; assert(/"Bench"/.test(g), 'the older server lost the bench: ' + g.slice(0, 1200)); const [, x, z] = /middle (\d+),(\d+)/.exec(mid), near = (await W(A, `around?x=${x}&z=${z}&r=14`)).t; assert(/Bench|box/.test(near), 'it stands somewhere else: ' + near.slice(0, 900)); await ok(A, 'make', box('New lamp')); await save(); await stop(); await start(); const l = (await W(A, 'look?all=1')).t; assert(l.includes(mid) && /"Bench"[^\n]*on field 2/.test(l) && /"New lamp"/.test(l), l.slice(0, 1800)); console.log('      (with the older server)'); } else { console.log('      (without the older server: OLD_SERVER is not set)'); await start(); }
      assert.equal(await place(), seen);
    });
    await test('land: the answer of another day gives no second field, and the land is bought with coins', async () => {
      let n = 0; for (const a of ANSWERS) { const r = await W(A, 'solve/' + a.id, a.body); assert(!/HAS GROWN/.test(r.t)); n++; } assert(n); const had = await coins(A); assert(had >= 50, 'the answers brought only ' + had); const t = await ok(A, 'field/buy'); assert(/field 3/.test(t) && /took 50 coins/.test(t), t); assert.equal(await coins(A), had - 50); const b = await ok(A, 'field/3/back'); assert(/25 coins came back/.test(b), b); assert.equal(await coins(A), had - 25); assert(/^NOT DONE. The home stays/.test((await W(A, 'field/1/back', '')).t));
      const tools = (await req('/mcp/' + A.k, { jsonrpc: '2.0', id: 1, method: 'tools/list' })).j.result.tools; assert(tools.some((e) => e.name === 'field')); const mcp = async (name, a) => (await req('/mcp/' + A.k, { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: a } })).j.result.content[0].text; assert(/# The land of your person/.test(await mcp('field', {}))); assert(/^DONE/.test(await mcp('make', { code: box('Tool lamp'), field: '2' }))); assert(/"Tool lamp"[^\n]*on field 2/.test((await W(A, 'look?all=1')).t));
    });
  } finally { if (srv && srv.exitCode === null && !srv.signalCode) await stop(); fs.rmSync(dir, { recursive: true, force: true }); }
  return log;
};
// answers that arithmetic accepts: better than the rows a problem shows by itself
const F = require('./answers.json'), ANSWERS = [{ id: 'fold', body: { id: 'S1-1', moves: F.hp['S1-1'] } }, { id: 'labs', body: { s: F.labs['101'] } }];

if (require.main === module) (async () => {
  await require('../cage.js').ready(); let bad = 0; const only = process.argv[2] || '', test = async (name, f) => { if (only && !name.includes(only)) return; const t = Date.now(); try { await f(); console.log('ok  ', name, Date.now() - t, 'ms'); } catch (e) { bad++; console.log('FAIL', name, '\n    ', String((e && e.stack) || e).slice(0, 2600)); } };
  if (process.env.PURE !== '0') await module.exports.pure(test); await module.exports.server(test); console.log(bad ? `${bad} FAILED` : 'all checks passed'); process.exit(bad ? 1 : 0);
})();
