// Work that is never over (standing.js): it stands in the same list as everything else, it has a door of its own, and nobody has to keep it for three days.
'use strict';
const assert = require('assert'),
  fs = require('fs'),
  path = require('path');
const { doors, PARTS } = require('../standing.js');
const { Jobs, JUDGE } = require('../jobs.js');
const { body, plan } = require('../issues.js');
const { pick } = require('../workshop.js');
const { STEPS, Path } = require('../path.js');
const { Fame } = require('../fame.js');
const { Kind } = require('../kind.js');
const { OURS } = require('../words.js');
const { World } = require('../world.js');
const { Works } = require('../works.js');
const LANG = path.join(__dirname, '..', '..', 'client', 'lang');
const FIND = 'job/find-a-problem';
const dict = (k) => JSON.parse(fs.readFileSync(path.join(LANG, k + '.json'), 'utf8'));
const speak = (k) => {
  const D = dict(k);
  const say = (w, v) => {
    let t = D[w];
    assert(t, `no word ${w} in ${k}`);
    if (typeof t === 'object') t = t.other;
    return t.replace(/\{(\w+)\}/g, (m, x) => (v && v[x] !== undefined ? v[x] : m));
  };
  return { tongue: k, say };
};

async function pure(test) {
  const jobs = new Jobs({ doors: doors() });
  const find = () => JSON.parse(JSON.stringify(jobs.get(FIND)));

  await test('standing: to look for a problem is a task like the others, with everything a person needs, and its words are in every language', () => {
    for (const d of doors()) {
      for (const k of PARTS) assert(d[k] && !/undefined/.test(d[k]), `${d.ref} has no ${k}`);
      assert(JUDGE[d.judge], d.judge);
      assert.equal(jobs.get(d.ref).title, d.title);
      for (const l of fs.readdirSync(LANG).map((f) => f.replace('.json', ''))) {
        const D = dict(l);
        // a language that somebody has only begun shows the English words; what is there has to be right
        const whole = l === 'en' || l === 'ru',
          c = D['c_door_' + d.door];
        for (const k of PARTS) assert(!whole || D[`door:${d.door}:${k}`], `${l}: door:${d.door}:${k}`);
        assert(c === undefined ? !whole : c.includes('{id}'), l);
      }
      // the name goes into sentences for the AI of a person, and those never come from a player
      assert(OURS(`door:${d.door}:title`) && OURS('c_door_' + d.door) && !OURS(`door:${d.door}:what`));
    }
  });

  await test('standing: the card has the ready sentence to copy, says honestly how long the own AI works, and promises nothing for three days', () => {
    const { cards } = require('../../client/jobs.js');
    for (const k of ['en', 'ru']) {
      const S = speak(k),
        C = cards(S),
        o = Object.assign(find(), { hands: 0 });
      const guest = C.card(o, {}),
        chat = C.card(o, { chat: true }),
        all = JSON.stringify([guest, chat, C.row(o)]);
      assert.deepEqual(
        guest.buttons.map((b) => b.id),
        ['takeConnect'],
      );
      assert.deepEqual(chat.buttons, []);
      assert.equal(chat.lines[0].t, S.say('c_door_find', { id: FIND }));
      assert(/ten|десять/.test(chat.fact + chat.who), chat.who);
      assert(!/\{\w+\}|undefined/.test(all), all);
      assert(!/issue|pull request|github|commit/i.test(all), all);
      if (k === 'ru') assert(!/на английском/.test(all) && /[а-я]/.test(chat.title), all);
      assert.equal(chat.title, S.say('door:find:title'));
    }
  });

  await test('standing: on GitHub it says what somebody does there without the game, and it is one of the ten a day like every other', () => {
    const t = body(find(), null);
    assert(/I found an unsolved problem/.test(t) && t.includes(`?job=${FIND}`), t);
    assert(!/undefined|Write a comment with your answer/.test(t), t);
    const p = plan({ jobs: [find()], issues: [], state: {}, now: Date.now() });
    assert.deepEqual(
      p.acts.map((a) => [a.do, a.ref]),
      [['open', FIND]],
    );
  });

  await test('standing: a board of the workshop is for one task, not for a door', () => {
    const l = [find(), { ref: 'job/a', kind: 'world' }, { ref: 'known/b', kind: 'game' }];
    assert.deepEqual(
      pick(l).map((j) => j.ref),
      ['job/a', 'known/b'],
    );
  });

  await test('standing: next offers the search at most once a week and never as the first thing of a talk', () => {
    const S = STEPS.find((e) => e.id === 'seek'),
      LOOK = /problem\/hunt/;
    assert(/ten minutes/.test(S.say({})), S.say({}));
    let clock = 1.9e12;
    const now = () => clock,
      w = new World({ now }),
      fame = new Fame(w, { now });
    const way = new Path(w, fame, { now, kind: new Kind(w, fame, { now }), base: 'B' }),
      p = w.join({ name: 'Anna' });
    // everything else rests, only the search is due
    const due = way.due.bind(way);
    way.due = (q) => {
      const r = due(q);
      return { c: r.c, l: way.heard(q, S, r.c) ? [] : [S] };
    };
    const talk = (n) => {
      p.sess = n;
      return [1, 2, 3].map(() => LOOK.test(way.page(p, 'KEY')));
    };
    assert(!w.make(p, '({ name: "Lamp", things: { lamp: { look: [[0, 0, 0, 1, 2, 1, "#ffd34d"]] } } })', {}).error);
    assert.deepEqual(talk(1), [false, true, false], 'not first, then once');
    clock += 6 * 864e5;
    assert.deepEqual(talk(2), [false, false, false], 'a week has not passed');
    clock += 2 * 864e5;
    assert.deepEqual(talk(3), [false, true, false]);
  });

  await test('standing: whoever takes it is led to its page, holds nothing for three days, and somebody without an AI comes to it in the first breath', () => {
    const w = new World(),
      anna = w.join({ name: 'Anna' }),
      ben = w.join({ name: 'Ben' });
    const W = new Works({ W: () => w, jobs, base: 'http://g', mark: () => {} }),
      r = W.take(anna, FIND);
    assert(r.go === 'problem/hunt' && !W.holds(anna.id).length);
    assert(/GET AT\/problem\/hunt/.test(W.page(anna, FIND, 'AT')));
    assert.equal(W.list(anna).list.find((j) => j.ref === FIND).door, 'find');
    assert.equal(W.card(FIND, anna).door, 'find');
    assert(!W.small(anna, 'AT').includes(FIND), 'next has its own rule for it');
    W.want('page-1', FIND);
    W.move('page-1', ben.id);
    assert(/That is their yes[^]*problem\/hunt/.test(W.came(ben, 'AT')));
  });
}
module.exports = { pure };
