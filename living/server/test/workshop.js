// The workshop in the middle of the world (seed/workshop.js, workshop.js) and what the game knows of GitHub (hub.js).
'use strict';
const fs = require('fs'),
  os = require('os'),
  path = require('path'),
  assert = require('assert');
const { Shop, pick, things, MANY } = require('../workshop.js'),
  { Hub } = require('../hub.js'),
  { World } = require('../world.js'),
  SEED = path.join(__dirname, '..', '..', 'seed', 'workshop.js'),
  CLIENT = path.join(__dirname, '..', '..', 'client');
const J = (ref, o) =>
    Object.assign(
      {
        ref,
        kind: /^known/.test(ref) ? 'game' : 'world',
        title: 'About ' + ref.split('/')[1],
        minutes: 15,
        hard: 'easy',
        hands: 0,
      },
      o,
    ),
  code = (json) =>
    fs
      .readFileSync(SEED, 'utf8')
      .replace(/^\/\/.*\n/, '')
      .replace('BOARDS = null', () => 'BOARDS = ' + json);
const MANYGAME = Array.from({ length: 9 }, (_, i) => J('known/g' + i, { hard: i < 6 ? 'easy' : 'hard' }));

async function pure(test) {
  await test('workshop: the easiest hang in front, problems of the world have their place, and the troubles of players never hang there', () => {
    const l = pick([
      ...MANYGAME.slice(0, 6),
      J('job/w1'),
      J('job/w2'),
      J('job/w3'),
      J('problem/r1', { kind: 'people' }),
      J('task/fold'),
      ...MANYGAME.slice(6),
    ]);
    assert.deepEqual(
      l.map((j) => j.ref),
      ['known/g0', 'known/g1', 'known/g2', 'job/w1', 'job/w2'],
    );
    assert.equal(l.length, MANY);
    assert.deepEqual(
      pick([J('known/a1'), J('job/w1'), J('job/w2'), J('job/w3'), J('job/w4'), J('job/w5')]).map((j) => j.ref),
      ['known/a1', 'job/w1', 'job/w2', 'job/w3', 'job/w4'],
      'an empty half is filled by the other one',
    );
    assert.deepEqual(pick([]), []);
    assert.equal(pick(MANYGAME).length, MANY);
  });
  await test('workshop: the boards are built whole, with how long it takes and who is at it, and no word of the list becomes a program', () => {
    const w = new World(),
      p = w.join({ id: 'npc-workshop', name: 'Joiner Ola', npc: true, village: true, force: 200 }),
      evil = '\'"`); process.exit(1); ${1} \u2028 BOARDS = null </script>',
      v = {
        list: [
          J('known/a1', { title: evil, said: { ru: { title: 'Кнопка молчит' } } }),
          J('job/w1', { hands: 2, minutes: 60 }),
          ...MANYGAME.slice(0, 3),
        ],
        names: ['Anna', evil.slice(0, 30)],
      };
    const r = w.make(p, code(JSON.stringify(things(v))), { quiet: true });
    assert(!r.error, r.error);
    assert.deepEqual([r.bad || [], r.notes], [[], []]);
    const by = Object.fromEntries([...r.move.us].map((u) => [u.T.kind, u])),
      words = (k) => by[k].T.look.filter((b) => b[7] === 'words').map((b) => b[8]);
    assert.deepEqual(Object.keys(by).sort(), ['house', 'idea', 'job1', 'job2', 'job3', 'job4', 'job5', 'ola']);
    assert(words('job1')[0] === 'ABOUT 15 MINUTES' && words('job1').includes('YOUR AI CAN HELP HERE'));
    assert(words('job1').join(' ').includes('process.exit(1)'), 'the title stands there as words');
    assert(words('job2').includes('ABOUT 60 MINUTES') && words('job2').includes('2 AT WORK ON IT NOW'));
    assert(words('house').includes('THEY MADE THE GAME BETTER') && words('house').includes('Anna'));
    assert.equal(by.job1.T.tr.ru, 'Кнопка молчит');
    const h = w.home(p);
    for (const [k, u] of Object.entries(by))
      assert(Math.abs(u.x - h[0]) < 14.5 && Math.abs(u.z - h[1]) < 14.5, k + ' stands on the road');
    assert(by.job1.z > by.job5.z, 'the easiest stands nearest to the gate');
    const none = w.make(p, code(JSON.stringify(things({ list: [], names: [] }))), { quiet: true, replace: r.move.id });
    assert(!none.error && none.move.us.size === 3, 'nothing to do: the house, the free board and Ola');
    assert(
      !w.make(p, code('null'), { quiet: true, replace: none.move.id }).error,
      'the first seconds, before the list is read',
    );
  });
  await test('workshop: a change of the list hangs there within a minute, nothing else is made anew, and there is always one workshop', () => {
    const t = { now: 1.9e12 },
      w = new World({ now: () => t.now }),
      p = w.join({ id: 'npc-workshop', name: 'Joiner Ola', npc: true, village: true, force: 200 }),
      hands = new Map();
    let open = [J('known/a1'), J('known/a2')],
      done = [],
      made = 0;
    const make = w.make.bind(w);
    w.make = (...a) => {
      made++;
      return make(...a);
    };
    const works = { sorted: () => open, hands: (r) => hands.get(r) || [], finished: () => done },
      s = new Shop({ W: () => w, works: () => works, code: () => code(s.json()), now: () => t.now });
    assert(s.sweep());
    assert.deepEqual(s.refs, ['known/a1', 'known/a2']);
    assert.equal(w.mine(p.id).length, 1);
    t.now += 5000;
    hands.set('known/a1', ['p1']);
    assert(!s.sweep(), 'at most once a minute');
    t.now += 60000;
    assert(s.sweep());
    assert.equal(w.mine(p.id).length, 1);
    const look = () => JSON.stringify([...w.mine(p.id)[0].us].map((u) => u.T.look));
    assert(look().includes('1 AT WORK ON IT NOW'));
    t.now += 60001;
    assert(!s.sweep(), 'nothing has changed');
    assert.equal(made, 2);
    open = [J('known/a2')];
    done = [{ by: 'Anna' }, { by: 'Anna' }, { by: undefined }, { by: 'Ben' }];
    t.now += 60001;
    assert(s.sweep());
    assert.deepEqual(s.refs, ['known/a2']);
    assert(look().includes('Anna') && look().includes('Ben') && look().split('Anna').length === 2, 'each name once');
  });
  await test('workshop: its boards speak the language of the page, and a tap opens the task or the place for an own idea', () => {
    const P = require('../../client/problems.js'),
      dict = JSON.parse(fs.readFileSync(path.join(CLIENT, 'lang', 'ru.json'), 'utf8')),
      S = {
        tongue: 'ru',
        say: (k, v) => {
          const w = dict[k];
          return String(w && typeof w === 'object' ? w.other : w === undefined ? '' : w).replace(
            /\{([a-z]+)\}/g,
            (m, n) => (v && v[n] !== undefined ? v[n] : m),
          );
        },
      };
    const o = things({ list: [J('known/a1', { said: { ru: { title: 'Кнопка молчит' } } })], names: [] }),
      said = (k) =>
        P.sign(Object.assign({}, o[k]), S)
          .look.filter((b) => b[7] === 'words')
          .map((b) => b[8]);
    assert.deepEqual(said('job1'), ['ОКОЛО 15 МИНУТ', 'Кнопка молчит', 'ТВОЙ ИИ МОЖЕТ ПОМОЧЬ']);
    for (const s of said('idea')) assert(!/[A-Z]{3}/.test(s), s);
    assert.equal(P.sign(Object.assign({}, o.job1), S).name, 'Кнопка молчит');
    const src = fs.readFileSync(SEED, 'utf8');
    for (const m of src.matchAll(/(?:name|say|about): '([^']+)'/g))
      assert(dict['npc:' + m[1]], 'no Russian words for: ' + m[1]);
    for (const m of src.matchAll(/pick\(\[(.+?)\]\)/g))
      for (const s of m[1].matchAll(/'([^']+)'/g)) assert(dict['npc:' + s[1]], 'no Russian words for: ' + s[1]);
    const { cards } = require('../../client/jobs.js'),
      C = cards(S);
    assert(C.idea({ chat: true }).lines[0].t && !C.idea({ chat: true }).buttons.length);
    assert.equal(C.idea({}).buttons[0].id, 'tellConnect');
  });
  await test('github: what a task is called there is a help and nothing more: no file, an old one or a strange one change nothing', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-hub-')),
      f = path.join(dir, 'github.json'),
      t = { now: 1.9e12 },
      H = new Hub(f, () => t.now),
      log = console.log,
      put = (o) => {
        fs.writeFileSync(f, typeof o === 'string' ? o : JSON.stringify(o));
        t.now += 61000;
      };
    try {
      assert.deepEqual([H.issue('known/a1'), H.sent('known/a1')], [0, 0]);
      put({
        at: t.now / 1000,
        tasks: {
          'known/a1': { n: 57, pr: [60, 61] },
          'known/a2': { pr: ['<b>', -1, 62] },
          '../x': { n: 5 },
          'known/a3': { n: 'x' },
          'known/a4': null,
        },
      });
      assert.deepEqual(
        [
          H.issue('known/a1'),
          H.sent('known/a1'),
          H.issue('known/a2'),
          H.sent('known/a2'),
          H.issue('../x'),
          H.issue('known/a3'),
          H.issue('known/a4'),
        ],
        [57, 2, 0, 1, 0, 0, 0],
      );
      console.log = () => {};
      put('{"at":');
      assert.equal(H.issue('known/a1'), 57, 'a broken file: what was known stays');
      console.log = log;
      put({ at: t.now / 1000, tasks: { 'known/a1': { n: 58 } } });
      assert.equal(H.issue('known/a1'), 58);
      t.now += 864e5;
      assert.equal(H.issue('known/a1'), 0, 'a day without a word: nothing is said');
      fs.rmSync(f);
      t.now += 61000;
      assert.equal(H.issue('known/a1'), 0);
    } finally {
      console.log = log;
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
}
module.exports = { pure };
