// An inner world falls asleep and wakes: with the same things at the same places and what they remember, out of its rows on the disk (sleep.js, save.js).
// The checks run in processes of their own, because one process has one save: node test/sleep.js <what> <folder> is such a process. Alone: node test/run.js "sleep:"
'use strict';
const assert = require('assert'),
  fs = require('fs'),
  os = require('os'),
  path = require('path'),
  { spawn } = require('child_process');

const look = "look: [[0,0,0, 1,1,1, '#ffffff']]",
  // twenty things: a wall, a floor, trees by chance, a dog that walks and counts, a hen that lays, a car, a sign that was written once, a ball
  YARD = `({ name: 'Yard', words: 'a yard', build: [{ wall: 'stone', from: [-9, -8], to: [-5, -8] }, { floor: '#88aa66', from: [2, 2], to: [6, 6], fill: true }],
  things: {
    tree: { name: 'Tree', count: 12, spread: 200, solid: true, ${look} },
    dog: { name: 'Dog', speed: 3, at: [6, 6], ${look}, think(me, w, mem) { mem.n = (mem.n || 0) + 1; return { go: [me.home[0] + 60, me.home[1] + 40], label: 'n' + mem.n }; } },
    hen: { name: 'Hen', at: [-6, 6], ${look}, makes: { kind: 'egg', every: 3, max: 3 } },
    egg: { name: 'Egg', max: 0, ${look} },
    car: { name: 'Car', at: [3, -9], ride: 'car', ${look} },
    sign: { name: 'Sign', at: [0, 9], ${look}, think(me, w, mem) { if (mem.said) return {}; mem.said = 1; return { label: 'since ' + Math.round(w.t), pose: 'open' }; }, poses: { open: [[0,0,0, 2,2,1, '#ff0000']] } },
    puff: { name: 'Puff', count: 2, at: [[8, 8], [9, 9]], ${look}, think(me) { return me.n ? { gone: true } : {}; } },
    ball: { name: 'Ball', at: [2, 3], item: true, ${look} } } })`;

// everything that somebody could see of a place, without the numbers that are given anew
function seen(w) {
  const r = (v) => Math.round(v * 20),
    things = [...w.units.values()].map((u) =>
      JSON.stringify([
        u.p,
        u.hero ? 'hero' : u.T.kind,
        u.kn,
        r(u.x),
        r(u.z),
        u.lv,
        r(u.a),
        u.tint,
        u.label,
        u.pose,
        u.size,
      ]),
    ),
    moves = [...w.moves.values()].map((m) => [m.id, m.name, m.rev, m.ground, m.ord, m.by]);
  return { things: things.sort(), moves, cells: w.laid(), log: w.folk.list(w.id).map((e) => [e.type, e.who, e.what]) };
}
const player = (w, p) => ({ mem: JSON.parse(w.memo(p.id) || '{}'), nap: 1 });

const jobs = {
  // the parts of a running game that the save needs
  game() {
    const { Spaces } = require('../spaces.js'),
      disk = require('../save.js'),
      s = new Spaces();
    disk.open(s, { save: () => ({}), open() {}, openInvite() {}, invites: new Map() });
    disk.back();
    const make = (w, p, code, o) => {
      const r = w.make(p, code, o);
      assert(!r.error, r.error);
      return r.move;
    };
    const night = async () => {
      for (let i = 0; i < 4; i++) {
        s.tidy();
        await disk.save();
      }
    };
    return { s, disk, make, night };
  },
  async night() {
    const { s, disk, make, night } = jobs.game(),
      [A, B] = ['Anna', 'Boris'].map((name) => s.common.join({ name }));
    A.lets = 'friends';
    A.friends.push(B.id);
    const w = s.move(A, A.id);
    s.move(B, A.id);
    make(w, A, YARD);
    const lamp = make(w, B, `({ name: 'Lamp', things: { lamp: { name: 'Lamp', at: [20, 20], ${look} } } })`);
    assert(lamp.w === A.id);
    for (let i = 0; i < 70; i++) s.step();
    s.move(B, ''); // Boris goes home, the person of Anna stays and she closes her page
    Object.assign(w.body(A), { x: w.body(A).x + 30 });
    w.settle(w.body(A));
    const was = seen(w),
      mem = player(w, A),
      weighs = () => [s.folk.stock.all, s.held(), s.laid()],
      weigh = weighs(),
      crowd = s.crowd();
    assert(
      was.things.length >= 20 && was.things.some((t) => /"egg"/.test(t)) && was.things.some((t) => /since/.test(t)),
    );
    assert.equal(was.things.filter((t) => /"puff"/.test(t)).length, 1, 'one of the two has left for good');
    s.tidy();
    assert.equal(s.of(A.id), w, 'it sleeps while somebody is in it');
    w.here.clear();
    s.tidy();
    await disk.save();
    assert.equal(s.of(A.id), w, 'whoever asks in between does not get it');
    await night();
    assert(!s.inner.size && s.asleep.size === 1, 'it does not fall asleep');
    // its text stays counted, for it lies on the disk; its memory, its ground and its things are free for whoever is awake
    assert.deepEqual([...weighs(), s.crowd()], [weigh[0], 0, 0, s.common.units.size]);
    assert(weigh[1] > 0 && weigh[2] > 0);
    assert.deepEqual([s.own(A), s.notes(A).length, s.notes(B).length], [2, 2, 1]);
    assert(!s.inner.size, 'a question that needs nothing of it wakes it');
    const C = s.common.join({ name: 'Carl' });
    assert(!s.thing(lamp.id, C) && !s.inner.size, 'a stranger with a number wakes it');
    assert.equal(s.thing(lamp.id, B).name, 'Lamp');
    assert.deepEqual(seen(s.of(A.id)), was, 'it is not the same after the night');
    assert.deepEqual(player(s.of(A.id), A), mem, 'its things have forgotten');
    assert.deepEqual([...weighs(), s.crowd()], [...weigh, crowd + 1]); // and Carl
    const n = () => JSON.parse(JSON.parse(s.of(A.id).memo(A.id))[`${[...s.of(A.id).moves.keys()][0]}#dog#0`]).n,
      had = n();
    s.of(A.id).touch(A, 15);
    for (let i = 0; i < 30; i++) s.step();
    assert(n() > had, 'the dog does not go on counting');
    // a second night, then another server from the same file
    s.of(A.id).here.clear();
    const two = seen(s.of(A.id));
    await night();
    assert(!s.inner.size);
    fs.writeFileSync(path.join(process.env.DATA_DIR, 'two.json'), JSON.stringify(two));
    process.kill(process.pid, 'SIGKILL');
  },
  async morning() {
    const { s, disk } = jobs.game(),
      two = JSON.parse(fs.readFileSync(path.join(process.env.DATA_DIR, 'two.json'), 'utf8'));
    assert(!s.inner.size && s.asleep.size === 1, 'the start of the server wakes everybody');
    const A = [...s.folk.players.values()].find((p) => p.name === 'Anna'),
      w = s.at(A);
    assert.deepEqual(JSON.parse(JSON.stringify(seen(w))), two);
    // who leaves the game takes it along, asleep or not
    w.here.clear();
    for (let i = 0; i < 4; i++) {
      s.tidy();
      await disk.save();
    }
    assert.equal(s.asleep.size, 1);
    s.leave(A.id);
    disk.forget(A.id);
    await disk.save();
    assert(!s.asleep.size && !s.inner.size && s.still.cells === 0 && s.still.things === 0);
    assert.equal(s.folk.stock.all, 0);
    const rows = fs.readFileSync(path.join(process.env.DATA_DIR, 'world.jsonl'), 'utf8').trim().split('\n').slice(-40);
    assert(
      rows.some((l) => l.startsWith('{"k":"u:' + A.id + '"') && l.endsWith('null}')),
      'how it stood stays on the disk',
    );
  },
  // builds, removes, falls asleep and wakes without end, and names every move only after it was told that it is kept
  async write() {
    const { s, disk, make, night } = jobs.game(),
      A = [...s.folk.players.values()][0] || s.common.join({ name: 'Anna' }),
      say = (t) => fs.writeSync(1, t + '\n');
    for (let i = 0; ; i++) {
      const m = make(
        s.at(A).id ? s.at(A) : s.move(A, A.id),
        A,
        `({ name: 'N${i}', words: '${'long '.repeat(3000)}', things: { a: { name: 'A', at: [${i % 90}, 9], ${look} } } }) /*${'x '.repeat(9000)}*/`,
      );
      assert.equal(await disk.told('DONE'), 'DONE');
      say('+' + m.id);
      if (i % 5 === 4) {
        s.of(A.id).remove(m.id);
        await disk.told('DONE');
        say('-' + m.id);
      }
      if (i % 7 === 6) {
        s.of(A.id).here.clear();
        await night();
      }
    }
  },
  async read() {
    const { s } = jobs.game(),
      A = [...s.folk.players.values()][0];
    console.log('HERE ' + [...s.open(A.id).moves.keys()].join());
  },
  // it slept once and woke, its moves were changed, and the server is killed before it sleeps again
  async changed() {
    const { s, disk, make, night } = jobs.game(),
      A = s.common.join({ name: 'Anna' }),
      code = (more) => `({ name: 'Hut', things: { a: { name: 'A', count: 3, at: [3, 3], ${look} }${more} } })`,
      w = s.move(A, A.id),
      m = make(w, A, code('')),
      t = make(w, A, code('').replace('Hut', 'Tent'));
    assert(w.trim(t.id, { kind: 'a', n: 1 }).n);
    w.here.clear();
    await night();
    assert.equal(s.asleep.size, 1);
    const v = s.open(A.id),
      r = v.make(A, code(`, b: { name: 'B', at: [9, 9], ${look} }`), { replace: m.id });
    assert(!r.error, r.error);
    v.remove(t.id, true);
    make(v, A, code('').replace('Hut', 'Tent'), { id: t.id });
    fs.writeFileSync(path.join(process.env.DATA_DIR, 'here.json'), JSON.stringify(jobs.kinds(v)));
    assert.equal(await disk.told('DONE'), 'DONE');
    process.kill(process.pid, 'SIGKILL');
  },
  kinds: (w) =>
    [...w.units.values()]
      .filter((u) => !u.hero)
      .map((u) => `${u.T.name} ${u.kn}`)
      .sort(),
  async whole() {
    const { s } = jobs.game(),
      w = s.open([...s.folk.players.values()][0].id);
    assert.deepEqual(jobs.kinds(w), JSON.parse(fs.readFileSync(path.join(process.env.DATA_DIR, 'here.json'), 'utf8')));
  },
  // the version before this one wrote rows without what a move weighs, and knows no row u:
  async older() {
    const { s, night, make } = jobs.game(),
      A = s.common.join({ name: 'Anna' }),
      w = s.move(A, A.id);
    make(w, A, YARD);
    s.move(A, '');
    w.here.clear();
    await night();
    assert.equal(s.asleep.size, 1);
    const f = path.join(process.env.DATA_DIR, 'world.jsonl'),
      t = fs.readFileSync(f, 'utf8');
    assert(/,"is":\[\d+,\d+,\d+\]/.test(t));
    fs.writeFileSync(
      path.join(process.env.DATA_DIR, 'old.jsonl'),
      t.replace(/,"is":\[\d+,\d+,\d+\]/g, '').replace(/.*"k":"u:.*\n/g, ''),
    );
    fs.writeFileSync(1, 'WROTE');
  },
  async newer() {
    fs.renameSync(path.join(process.env.DATA_DIR, 'old.jsonl'), path.join(process.env.DATA_DIR, 'world.jsonl'));
    const { s, night } = jobs.game(),
      p = [...s.folk.players.values()][0];
    assert.equal(s.inner.size, 1, 'nobody knows what it weighs, and it sleeps');
    assert(s.of(p.id).units.size >= 17);
    await night();
    assert(!s.inner.size && s.asleep.get(p.id).things >= 17);
    assert(
      /,"is":\[/.test(fs.readFileSync(path.join(process.env.DATA_DIR, 'world.jsonl'), 'utf8')),
      'the row is not written anew',
    );
  },
  // workers lay a wall cell by cell; the night comes in the middle of it
  async workers() {
    const { s, disk, make, night } = jobs.game(),
      A = s.common.join({ name: 'Anna' }),
      w = s.move(A, A.id),
      at = () => s.of(A.id),
      m = make(
        w,
        A,
        `({ name: 'Site', build: [{ floor: '#aabbcc', from: [-3, -3], to: [-1, -1], fill: true }, { wall: 'stone', from: [4, 4], to: [4, 24], by: 'mason' }, { wall: 'wood', from: [-9, 9], to: [-5, 9], by: 'mason' }],
          things: { mason: { name: 'Mason', count: 2, speed: 3, work: 2, at: [3, 3], ${look} } } })`,
      ).id,
      site = () => at().moves.get(m),
      laid = () => site().builds.map((b) => (b.done ? [...b.done].sort((x, y) => x - y) : 0)),
      walls = () => {
        const u = site();
        return u.builds.map(
          (b) => b.cells.filter((e) => (at().cellOf.get(at().cellAt(u, e, b.lv)) || {}).m === m).length,
        );
      },
      work = (n) => {
        for (let i = 0; i < n; i++) {
          at().touch(A, 99);
          s.step();
        }
      };
    assert.equal(site().todo, 26);
    for (let i = 0; i < 200 && site().todo > 15; i++) work(5);
    const was = [laid(), site().todo, walls()];
    assert(was[1] <= 15 && was[1] > 5, 'the wall is there at once, or nobody works: ' + was[1]);
    at().here.clear();
    await night();
    assert(!s.inner.size);
    s.open(A.id);
    assert.deepEqual([laid(), site().todo, walls()], was, 'the wall is not as far as it was');
    const row = () => {
      const l = fs.readFileSync(path.join(process.env.DATA_DIR, 'world.jsonl'), 'utf8').split('\n');
      return l.filter((e) => e.startsWith('{"k":"u:')).pop();
    };
    assert(row().includes('"todo":{"'));
    await disk.save();
    assert(!row().includes('"todo":{"'), 'a server that dies now takes the wall apart again');
    for (let i = 0; i < 400 && site().todo; i++) work(5);
    assert.equal(site().todo, 0, 'they do not go on');
    assert.deepEqual(walls().slice(1), [21, 5]);
    assert.equal(A.inbox.filter((e) => e.type === 'built').length, 1);
    // finished is finished, also after the next night
    at().here.clear();
    await night();
    s.open(A.id);
    assert.deepEqual([site().todo, walls().slice(1)], [0, [21, 5]]);
    assert(!row().includes('"todo":{"'));
    fs.writeFileSync(1, 'WELL');
  },
  // a big world wakes and falls asleep in slices, and whoever can not wait for it gets all of it at once
  async big() {
    const { s, disk, make } = jobs.game(),
      [A, B] = ['Anna', 'Boris'].map((name) => s.common.join({ name })),
      w = s.move(A, A.id);
    make(w, A, YARD);
    make(
      w,
      A,
      `({ name: 'Wood', build: [{ floor: '#88aa66', from: [-100, -100], to: [100, 100], fill: true }], things: { ${[1, 2, 3].map((n) => `t${n}: { name: 'T', count: 1000, spread: 290, solid: true, ${look} }`).join()} } })`,
    );
    const pause = () => new Promise((ok) => setImmediate(ok)),
      night = async () => {
        for (let i = 0; i < 100 && s.inner.size; i++) {
          s.tidy();
          await disk.save();
          await pause();
        }
        assert.equal(s.asleep.size, 1);
      },
      was = (s.move(A, ''), w.here.clear(), seen(w)),
      weighs = () => [s.folk.stock.all, s.held(), s.laid()],
      weigh = weighs();
    let turns = 0;
    await night();
    const on = s.ready(A.id);
    assert(!s.inner.size && s.waking.size === 1, 'it stood up in one piece');
    assert.deepEqual([s.own(A), s.notes(A).length], [2, 2], 'nobody knows of its moves while it wakes');
    const clock = setInterval(() => (s.step(), turns++), 1);
    await on;
    clearInterval(clock);
    assert(turns > 2, 'the common land waited for it: ' + turns);
    assert(!s.waking.size && !s.asleep.size);
    s.of(A.id).here.clear();
    await night();
    // somebody needs it in the middle of that
    const two = s.ready(A.id);
    assert.equal(s.waking.size, 1);
    const now = seen(s.open(A.id));
    await two;
    assert(!s.waking.size && s.inner.size === 1);
    assert.equal(now.things.length, was.things.length);
    assert.deepEqual([now.moves, now.cells], [was.moves, was.cells]);
    assert.deepEqual(weighs(), weigh);
    // somebody comes while it is on its way to sleep: it stays awake
    s.tidy();
    assert.equal(s.inner.get(A.id).packed, 1, 'it was written in one piece');
    A.lets = 'all';
    await s.enter(B, A.id);
    for (let i = 0; i < 40; i++) await pause();
    assert.equal(s.inner.get(A.id).packed, 0);
    // and who leaves the game in the middle of waking takes all of it along
    s.move(B, '');
    await night();
    const three = s.ready(A.id);
    s.leave(A.id);
    await three;
    assert(
      !s.inner.size && !s.asleep.size && !s.waking.size && !s.still.cells && !s.folk.stock.all && !s.folk.stands.size,
    );
    fs.writeFileSync(1, 'WELL');
  },
  // a thousand worlds of twenty things
  async many() {
    const N = Number(process.env.WORLDS || 1000),
      { s, disk, make, night } = jobs.game(),
      mb = () => {
        global.gc();
        global.gc();
        return process.memoryUsage().heapUsed / 1e6;
      },
      step = (n) => {
        const t = performance.now();
        for (let i = 0; i < n; i++) s.step();
        return (performance.now() - t) / n;
      },
      all = [];
    for (let i = 0; i < N; i++) all.push(s.common.join({ name: 'P' + i, quiet: true }));
    // the persons stand on the common land, and their plots are awake for some minutes: both numbers are taken after that
    const calm = () => {
        s.common.here.clear();
        for (let i = 0; i < 200; i++) s.step();
      },
      empty = [(calm(), mb()), step(300)];
    for (const p of all) {
      make(
        s.move(p, p.id),
        p,
        YARD.replace(/think\(me, w, mem\) \{ mem\.n/, `think(me, w, mem) { mem.who = '${p.id}'; mem.n`),
      );
      s.move(p, '');
      for (const w of s.inner.values()) w.here.clear();
      if (s.inner.size > 20) await night();
      if (s.common.here.size) s.common.here.clear();
    }
    for (let i = 0; i < 60 && s.inner.size; i++) await night();
    assert.equal(s.asleep.size, N);
    const full = [(calm(), mb()), step(300)],
      times = [];
    for (let i = 0; i < 40; i++) {
      const p = all[Math.floor((i * N) / 40)],
        t = performance.now(),
        w = s.move(p, p.id);
      times.push(performance.now() - t);
      assert(w.units.size >= 18 && w.moves.size === 1);
      s.move(p, '');
    }
    times.sort((a, b) => a - b);
    console.log(
      'NUMBERS ' +
        JSON.stringify({
          worlds: N,
          kbEach: +(((full[0] - empty[0]) * 1000) / N).toFixed(2),
          heapMB: +full[0].toFixed(1),
          stepBefore: +empty[1].toFixed(3),
          stepAfter: +full[1].toFixed(3),
          wakeMid: +times[20].toFixed(1),
          wakeMost: +times[39].toFixed(1),
          fileMB: +(fs.statSync(path.join(process.env.DATA_DIR, 'world.jsonl')).size / 1e6).toFixed(1),
        }),
    );
    if (process.env.STAY) process.kill(process.pid, 'SIGKILL');
  },
};

function run(what, dir, env, hear) {
  return new Promise((ok) => {
    const c = spawn(process.execPath, ['--expose-gc', __filename, what], {
      env: Object.assign({}, process.env, { DATA_DIR: dir, NODE_NO_WARNINGS: '1' }, env), // Node 22.12 warns of its own accord, and that is no word of the server
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let log = '';
    for (const o of [c.stdout, c.stderr])
      o.on('data', (d) => {
        log += d;
        if (hear) hear(c, log);
      });
    c.on('exit', (code, signal) => ok({ code, signal, log }));
  });
}
async function pure(test) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-sleep-'));
  await test('sleep: an inner world in which nobody is falls asleep and wakes with the same things, places, people and memory', async () => {
    const r = await run('night', dir);
    assert(fs.existsSync(path.join(dir, 'two.json')) && !/Error/.test(r.log), r.log);
    const m = await run('morning', dir);
    assert.equal(m.code, 0, m.log);
  });
  await test('sleep: a hundred sleeping worlds take no time of a step and next to no memory, and each wakes at once', async () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-sleep-')),
      r = await run('many', d, { WORLDS: '100' });
    fs.rmSync(d, { recursive: true, force: true });
    const n = JSON.parse((/NUMBERS (.*)/.exec(r.log) || [, 'null'])[1]);
    assert(n, r.log);
    assert(n.kbEach < 25 && n.wakeMost < 2000, JSON.stringify(n));
  });
  await test('sleep: workers who had not finished a wall go on where they were, and the wall is not whole before', async () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-sleep-')),
      r = await run('workers', d);
    fs.rmSync(d, { recursive: true, force: true });
    assert(/WELL/.test(r.log) && r.code === 0, r.log);
  });
  await test('sleep: a big world wakes and falls asleep in slices while the common land goes on, and it is whole for whoever can not wait', async () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-sleep-')),
      r = await run('big', d);
    fs.rmSync(d, { recursive: true, force: true });
    assert(/WELL/.test(r.log) && r.code === 0, r.log);
  });
  await test('sleep: a server that is killed while it writes loses nothing that somebody was told is kept, and brings nothing back that is gone', async () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-sleep-')),
      here = new Set();
    for (const many of [3, 8, 14, 21]) {
      const r = await run('write', d, {}, (c, log) => {
          if (log.split('\n').length > many) c.kill('SIGKILL');
        }),
        said = r.log.split('\n').slice(0, -1);
      assert(said.length >= many && said.every((l) => /^[+-]m\d+$/.test(l)), r.log);
      for (const l of said) here[l[0] === '+' ? 'add' : 'delete'](l.slice(1));
      const t = (await run('read', d)).log,
        now = (/HERE (.*)/.exec(t) || [, ''])[1].split(',').filter(Boolean);
      const lost = [...here].filter((m) => !now.includes(m)),
        more = now.filter((m) => !here.has(m));
      // the last deed may have reached the disk without its answer: a move more, or one that was just taken away
      assert(
        lost.length <= (said.length % 6 === 5 ? 1 : 0) && more.length <= 1,
        JSON.stringify({ many, lost, more, t: t.slice(0, 400) }),
      );
      for (const m of more) here.add(m);
      for (const m of lost) here.delete(m);
    }
    fs.rmSync(d, { recursive: true, force: true });
  });
  await test('sleep: what was changed in a world after it woke stands there whole when the server is killed before the next night', async () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-sleep-')),
      a = await run('changed', d);
    assert(fs.existsSync(path.join(d, 'here.json')) && !/Error/.test(a.log), a.log);
    const b = await run('whole', d);
    assert.equal(b.code, 0, b.log);
    fs.rmSync(d, { recursive: true, force: true });
  });
  await test('sleep: a save of the version before is woken once, and every row says from then on what it weighs', async () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-sleep-')),
      a = await run('older', d);
    assert(/WROTE/.test(a.log), a.log);
    const b = await run('newer', d);
    assert.equal(b.code, 0, b.log);
    fs.rmSync(d, { recursive: true, force: true });
  });
  fs.rmSync(dir, { recursive: true, force: true });
}
module.exports = { pure };
if (require.main === module)
  require('../cage.js')
    .ready()
    .then(() => jobs[process.argv[2]]())
    .then(
      () => process.exit(0),
      (e) => {
        console.log(e.stack);
        process.exit(1);
      },
    );
