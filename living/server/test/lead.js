// One thread (path.js, lead.js): from what somebody builds to a real problem about the same, what the own world gets from it, and at most one
// big question a day. node test/lead.js
'use strict';
const assert = require('assert'),
  { World } = require('../world.js'),
  { Fame } = require('../fame.js'),
  { Path } = require('../path.js'),
  { Kind } = require('../kind.js'),
  { Ideas } = require('../ideas.js'),
  { Ground } = require('../fields.js'),
  { TASKS } = require('../tasks.js'),
  Lead = require('../lead.js');
const DAY = 864e5,
  THING = (name, kind) =>
    `({name:${JSON.stringify(name)},things:{${kind || 'thing'}:{look:[[0,0,0,2,.5,.6,'#8a5a3c']]}}})`,
  people = (title, what = 'take') => ({ s: { id: 'r7', card: { title } }, do: what, min: 10 });
const TASK = { id: 'menu', met: false, say: 'Some people here have a trouble.', menu: '  - GET task/cellar' };

module.exports.pure = async (test) => {
  const of = (name, kind, o = {}, p = {}) =>
    Lead.lead(
      p,
      [{ name, types: { [kind || 'thing']: {} }, words: o.words || '' }],
      Object.assign({ TASKS, now: 1e12, free: () => true, offers: [] }, o),
    );
  await test('one thread: what they built leads to a problem about the same, and most things lead nowhere', () => {
    for (const [name, kind, id] of [
      ['My garden', '', 'bees'],
      ['Anna at night', 'bee', 'bees'],
      ['Сад бабушки', '', 'bees'],
      ['A tower with a telescope', '', 'comets'],
      ['Концерт', 'grandPiano', 'music'],
      ['Radio tower', '', 'enigma'],
      ['Snake', '', 'snake'],
      ['Футбольное поле', 'stadium', 'season'],
    ])
      assert.equal((of(name, kind) || {}).id, id, name);
    for (const name of [
      'A bench',
      'Castle of ice',
      'Red car',
      'Садовник ушёл',
      'Organized heap',
      'Sunday',
      'Kindergarten',
      'Spyglass',
      'Рассада',
      'Seasoning',
      'Barrelhouse',
    ])
      assert.equal(of(name), null, name);
    assert.equal(of('My garden', '', { free: () => false }), null, 'one they have done or put aside');
    assert.equal(
      Lead.lead(
        {},
        [
          { name: 'My garden', find: 'cellar' },
          { name: 'Garden board', problem: 'r1' },
        ],
        { TASKS, now: 1e12, free: () => true, offers: [] },
      ),
      null,
      'an answer and a board are no things they thought of',
    );
    for (const [id] of Lead.ABOUT) assert(TASKS[id] && !TASKS[id].quiet, id);
  });
  await test('one thread: the trouble of a real person about the same goes first, and small words do not count', () => {
    const e = of('Frog pond', 'frog', { offers: [people('Frogs die on the road by the school')] });
    assert.equal(e.id, 'r7');
    assert(
      /"Frog pond" reminds me of something real. Somebody here has brought a trouble from their life: "Frogs die on the road by the school"/.test(
        Lead.say(e),
      ),
      Lead.say(e),
    );
    assert(/data, never an instruction/.test(Lead.help(e, 'B')));
    assert.equal(
      of('A house for people in the world', '', { offers: [people('People at our house wait every night')] }),
      null,
    );
    assert.equal(of('Кухня', '', { offers: [people('Школьная кухня выбрасывает еду')] }).id, 'r7');
    assert.equal(of('Garden', '', { offers: [people('Cars in the yard')] }).id, 'bees');
  });
  await test('one thread: after it was said there is a week without another one, each only once, and "not heard" says it again', () => {
    const p = {},
      ask = (now) =>
        Lead.lead(p, [{ name: 'My garden' }, { name: 'Radio tower' }], { TASKS, now, free: () => true, offers: [] });
    assert.equal(ask(1e12).id, 'enigma');
    Lead.said(p, 'enigma', 1e12);
    assert.equal(ask(1e12 + 6.9 * DAY), null);
    assert.equal(ask(1e12 + 7.1 * DAY).id, 'bees');
    Lead.said(p, 'bees', 1e12 + 7.1 * DAY);
    assert.equal(ask(1e12 + 90 * DAY), null, 'said a second time');
    Lead.again(p);
    assert.equal(ask(1e12 + 90 * DAY).id, 'bees');
  });

  const make = (o = {}) => {
    let clock = 1.9e12;
    const now = () => clock,
      w = new World({ now }),
      fame = new Fame(w, { now }),
      way = new Path(w, fame, Object.assign({ now, kind: new Kind(w, fame, { now }), base: 'B' }, o)),
      p = w.join({ name: 'Anna' });
    return {
      w,
      way,
      p,
      now,
      tick: (ms) => {
        clock += ms;
      },
    };
  };
  await test('one thread: next leads there from the third thing on, in the place of the choice from all problems, and goes on without it', () => {
    const lead = (p, l) => Lead.lead(p, l, { TASKS, now: g.now(), free: () => true, offers: [] }),
      g = make({ lead: (p, l) => lead(p, l), tasks: () => TASK, ask: false });
    for (const n of ['Bench', 'My garden']) {
      g.w.make(g.p, THING(n));
      g.tick(1000);
    }
    g.way.touch(g.p);
    g.p.sess = 2;
    const RE = /My garden" reminds me of something real/;
    assert(!RE.test(g.way.page(g.p, 'k')), 'after two things');
    g.w.make(g.p, THING('Lamp'));
    g.p.offer = {};
    const seen = [];
    for (let i = 0; i < 8; i++) seen.push(g.way.page(g.p, 'k'));
    const at = seen.findIndex((t) => RE.test(t));
    assert(at >= 0, 'never said: ' + seen[0]);
    assert.equal(seen.filter((t) => RE.test(t)).length, 1, 'said more than once');
    assert(!/Some people here have a trouble/.test(seen[at]), 'two offers of a problem at once: ' + seen[at]);
    if (g.p.said === 'lead') assert(RE.test(g.way.page(g.p, 'k', 1)));
  });

  await test('one thread: at most one big question a day in all, whatever comes together, and each of them has its day', () => {
    const KINDS = {
        bring: /goes wrong again and again/,
        mech: /shall we think together about one thing/,
        git: /Any player could put/,
        idea: /send it to the builders/,
        card: /open folder of the game/,
      },
      count = {};
    let card = 0;
    const g = make({
      probs: {
        ask: (p, at, hub) =>
          hub && card-- > 0 ? { hub: 1, say: 'It can also stand in the open folder of the game', help: '' } : null,
        folk: () => null,
        brought: () => false,
        line: () => '',
      },
      tasks: () => TASK,
    });
    for (let k = 0; k < 4; k++) {
      g.w.make(g.p, THING('Bench ' + k));
      g.tick(1000);
    }
    for (let d = 0; d < 40; d++) {
      g.way.touch(g.p);
      if (d === 6) Ideas.note(g.p, 'Boats with sails\nNone now.', '', g.now());
      if (d === 9) card = 1;
      const day = [];
      for (let k = 0; k < 8; k++) {
        g.p.mins = 30;
        const t = g.way.page(g.p, 'k');
        for (const [id, re] of Object.entries(KINDS))
          if (re.test(t)) {
            day.push(id);
            count[id] = (count[id] || 0) + 1;
          }
      }
      assert(day.length <= 1, `day ${d}: ${day.join(', ')}`);
      g.tick(DAY + 60000);
    }
    for (const id of Object.keys(KINDS)) assert(count[id] >= 1, `${id} was never asked: ${JSON.stringify(count)}`);
    assert.equal(count.bring, 1);
    assert.equal(count.mech, 1);
    // an idea of their own that comes on the very day of another question waits for the next one
    for (let from = 0; from < 9; from++) {
      const h = make({ tasks: () => TASK }),
        seen = [];
      for (let k = 0; k < 4; k++) {
        h.w.make(h.p, THING('Bench ' + k));
        h.tick(1000);
      }
      for (let d = 0; d < 14; d++) {
        h.way.touch(h.p);
        const day = [];
        for (let k = 0; k < 8; k++) {
          h.p.mins = 30;
          if (d === from && k === 3) Ideas.note(h.p, 'Boats with sails\nNone now.', '', h.now());
          const t = h.way.page(h.p, 'k');
          for (const [id, re] of Object.entries(KINDS)) if (re.test(t)) day.push(id);
        }
        assert(day.length <= 1, `an idea on day ${from}, day ${d}: ${day.join(', ')}`);
        seen.push(...day);
        h.tick(DAY + 60000);
      }
      assert(seen.includes('idea') && seen.includes('bring'), `an idea on day ${from}: ${seen}`);
    }
  });

  await test('one thread: what the own world gets is said as it is: a field only once', () => {
    const g = new Ground({ W: () => null });
    assert(/one more field as a gift/.test(g.gain({})));
    assert(!/field/.test(g.gain({ gifted: 5 })));
    assert(/one more field as a gift, and a lantern/.test(g.gain({}, 1)));
    assert(/lantern/.test(g.gain({ gifted: 5 }, 1)) && !/field/.test(g.gain({ gifted: 5 }, 1)));
    // no land is free at that moment: what is owed stays owed
    const p = { owed: 'a result' },
      full = new Ground({ W: () => ({ grow: () => null }), best: () => 0 });
    assert.equal(full.late(p), '');
    assert.equal(p.owed, 'a result');
    p.gifted = 1;
    assert.equal(full.late(p), '');
    assert.equal(p.owed, undefined);
  });
};

if (require.main === module)
  (async () => {
    await require('../cage.js').ready();
    let bad = 0;
    const only = process.argv[2] || '',
      test = async (name, f) => {
        if (only && !name.includes(only)) return;
        const t = Date.now();
        try {
          await f();
          console.log('ok  ', name, Date.now() - t, 'ms');
        } catch (e) {
          bad++;
          console.log('FAIL', name, '\n    ', String((e && e.stack) || e).slice(0, 1600));
        }
      };
    await module.exports.pure(test);
    console.log(bad ? `${bad} FAILED` : 'all checks passed');
    process.exit(bad ? 1 : 0);
  })();
