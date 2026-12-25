// What for what: the map docs/mechanics.md says what the code does, the game gives it to every AI, and offers a change once.
// node test/run.js mechanics runs these checks alone (those that need no server); they say which row of the map is wrong.
'use strict';
const assert = require('assert'),
  fs = require('fs'),
  os = require('os'),
  path = require('path'),
  { spawnSync } = require('child_process'),
  { times } = require('../../tools/plain.cjs');
const SERVER = path.join(__dirname, '..'),
  ROOT = path.join(SERVER, '..', '..'),
  at = (...f) => path.join(ROOT, ...f),
  read = (...f) => fs.readFileSync(at(...f), 'utf8').replace(/\r\n/g, '\n');

// ---------- the map against the code ----------
const source = (file) => fs.readFileSync(path.join(SERVER, file), 'utf8'),
  UNIT = { second: [1, 1000], minute: [60, 60000], hour: [3600, 36e5], day: [86400, 864e5] };
const numbers = (s) =>
  [...s.matchAll(/(?<![A-Za-z_\d])(\d*\.\d+|\d+)(e\d+)?/g)].map((m) => Number(m[1] + (m[2] || '')));
// what stands under a name like L.VALUE.max in a file of the server
const looked = (file, name) => {
  const m = require(path.join(SERVER, file));
  return name.split('.').reduce((o, k) => (o === undefined || o === null ? undefined : o[k]), m);
};
// one place of a row: "file: NAME.of.it = value" is looked up, everything else must stand in the file (plain.cjs)
function place(ref, from) {
  const m = /^([\w./-]+\.(?:js|md)): (.+)$/.exec(ref);
  if (!m) return `"${ref}" is not written as file: words`;
  const [, file, words] = m,
    v = /^([A-Z]+(?:\.\w+)+) = (.+)$/.exec(words);
  if (v && !from) {
    let now;
    try {
      now = looked(file, v[1]);
    } catch (e) {
      return `${file} can not be read`;
    }
    return JSON.stringify(now) === v[2] ? '' : `${v[1]} in ${file} is ${JSON.stringify(now)} now, the map says ${v[2]}`;
  }
  if (v) {
    const now = from(file, v[1]);
    return JSON.stringify(now) === v[2] ? '' : `${v[1]} in ${file} is ${JSON.stringify(now)} now, the map says ${v[2]}`;
  }
  if (words.length < 5) return `"${words}" is too short to find a place in ${file}`;
  let s;
  try {
    s = source(file);
  } catch (e) {
    return `there is no file ${file}`;
  }
  const n = times(file, s, words);
  return !n
    ? `"${words}" does not stand in ${file} any more`
    : n > 1 && numbers(words).length
      ? `"${words}" stands ${n} times in ${file}, one of them could change unseen: copy more of the line`
      : '';
}
// every number of a row, in every cell but "In the code", has its place there
function loose(row) {
  const have = new Set(row.places.flatMap((r) => numbers(r.slice(r.indexOf(':') + 1)))),
    out = [];
  for (const cell of [row.do, row.get, row.why, row.own])
    for (const m of cell
      .replace(/`[^`]*`/g, ' ')
      .matchAll(/(?<![\w.])(\d+(?:\.\d+)?)(?:\s+(second|minute|hour|day)s?\b)?/g)) {
      const n = Number(m[1]),
        u = UNIT[m[2]] || [];
      if (!have.has(n) && !u.some((k) => have.has(+(n * k).toFixed(6)))) out.push(m[0]);
    }
  return out;
}
const check = (parts, from) =>
  parts.flatMap((p) =>
    p.rows.flatMap((r) => {
      const at = `${p.name}, "${r.do}": `;
      return [
        ...(r.places.length ? [] : [at + 'no place in the code']),
        ...r.places
          .map((s) => place(s, from))
          .filter(Boolean)
          .map((s) => at + s),
        ...loose(r).map((n) => at + `the number ${n} has no place in the code`),
      ];
    }),
  );

module.exports = { check };
module.exports.pure = async (test) => {
  const M = require('../mechanics.js'),
    map = M.parse(read('docs', 'mechanics.md'));
  await test('mechanics: a quoted piece of code is found however its lines are broken, and a changed number is not', () => {
    const code = 'const n = Math.min(\n    0.3 * a[1],\n    1.5,\n);\nconst n2 = b.c3 + 10.25;';
    for (const [q, n] of [
      ['Math.min(.3 * a[1], 1.5', 1],
      ['Math.min(0.3*a[1],1.5', 1],
      ['Math.min(.4 * a[1]', 0],
      ['a[1], .5', 0],
      ['b.c3 + 10.25', 1],
      ['const n', 2],
    ])
      assert.equal(times('x.js', code, q), n, q);
    assert.equal(times('x.md', 'a  b', 'a b'), 0, 'a text for people is taken as it is');
  });
  await test('mechanics: every number of the map stands in the code, and the other way round', () => {
    const bad = check(map.parts);
    assert(!bad.length, 'docs/mechanics.md and the code do not say the same:\n' + bad.join('\n'));
    assert(
      map.parts.length >= 13 &&
        map.parts.every(
          (p) => p.rows.length >= 3 && p.rows.every((r) => r.do && r.get && r.why && /^(Yes|No)\b/.test(r.own)),
        ),
      map.parts
        .filter((p) => p.rows.length < 3 || !p.rows.every((r) => /^(Yes|No)\b/.test(r.own)))
        .map((p) => p.name)
        .join(),
    );
  });
  await test('mechanics: a changed number is found, and the row is named', () => {
    const text = read('docs', 'mechanics.md'),
      one = (a, b) => {
        assert(text.includes(a), a);
        return check(M.parse(text.replace(a, b)).parts);
      };
    let bad = one('| 100 force, the same', '| 90 force, the same');
    assert(bad.length === 1 && /^Force, "Come into the game": the number 90 has no place/.test(bad[0]), bad.join('\n'));
    bad = one('`laws.js: L.FORCE = 100`', '`laws.js: L.FORCE = 90`');
    assert(
      bad.some((s) => /^Force, "Come into the game": L\.FORCE in laws\.js is 100 now, the map says 90/.test(s)),
      bad.join('\n'),
    );
    bad = check(map.parts, (file, name) => (name === 'L.VALUE.max' ? 300 : looked(file, name)));
    assert(
      bad.length === 1 && /^Treasures, "Hide it": L\.VALUE\.max in laws\.js is 300 now/.test(bad[0]),
      'the code changed and the map did not: ' + bad.join('\n'),
    );
    bad = one('`fame.js: const FIRSTS = 20`', '`fame.js: const FIRSTS = 25`');
    assert(bad.length && bad.every((s) => /^Fame, "Do something for the first time"/.test(s)), bad.join('\n'));
    bad = one('`fame.js: v.u += min1(v.coins / 5)`', '`fame.js: min1(v.coins / 5)`');
    assert(bad.length === 1 && /stands 2 times in fame\.js/.test(bad[0]), bad.join('\n'));
  });
  await test('mechanics: every law, every side of fame and every usual permission has a row', () => {
    const { L } = require('../laws.js'),
      { SIDES, TITLE } = require('../fame.js'),
      { DEF } = require('../lands.js'),
      text = read('docs', 'mechanics.md'),
      rows = map.parts.flatMap((p) => p.rows),
      all = rows.flatMap((r) => r.places).join('\n'),
      not = (/## What no player feels\n([\s\S]*?)\n## /.exec(text) || [0, ''])[1];
    for (const k of Object.keys(L))
      assert(
        new RegExp(`laws\\.js: L\\.${k}\\b`).test(all) !== new RegExp('`L\\.' + k + '`').test(not),
        `L.${k} of laws.js needs a row in docs/mechanics.md, or a place under "What no player feels" (one of them, not both)`,
      );
    for (const k of SIDES)
      assert(
        rows.some((r) => r.do.startsWith(TITLE[k] + ':')),
        k,
      );
    for (const k of Object.keys(DEF)) assert(all.includes(`lands.js: DEF.${k} = `), 'the usual permission ' + k);
  });
  await test('mechanics: the parts come by name, short first, and the way of a change is the skill itself, word for word', () => {
    const front = M.front('B'),
      skill = read('.claude', 'skills', 'change-the-mechanics', 'SKILL.md'),
      body = skill.replace(/^---\n[\s\S]*?\n---\n/, '').trim();
    assert(/^---\nname: change-the-mechanics\ndescription: .{60,}\n---\n/.test(skill), 'the head of the skill');
    assert(front.length < 4500, 'the first page is long: ' + front.length);
    for (const p of map.parts) assert(front.includes(`- ${p.id}: `) && M.page(p.id, 'B').includes(p.rows[0].get), p.id);
    assert(/GET B\/mechanics\/change/.test(front) && /do not defend/i.test(front), front);
    for (const [ask, id] of [
      ['coin', 'coins'],
      ['Thanks', 'thanks'],
      ['treasure', 'treasures'],
      ['drones', 'drones'],
      ['the bin', 'taking-back'],
      ['permissions', 'building'],
      ['trouble', 'problems'],
      ['tower', 'problems'],
      ['results', 'problems'],
      ['animals', 'animals'],
      ['cars', 'animals'],
      ['dog', 'animals'],
    ])
      assert.equal((M.part(ask) || {}).id, id, ask);
    assert.equal(M.part('nonsense'), null);
    assert.equal(M.page('nonsense', 'B'), null);
    assert.equal(M.part('constructor'), null);
    assert(M.change('B').includes(body), 'the game says something else than the skill');
    assert(/POST B\/wish\?part=/.test(M.change('B')));
    for (const re of [
      /one sentence/,
      /who gives/i,
      /newcomer/,
      /child/,
      /alone/,
      /hunted by/,
      /greedy player who does only this/,
      /hundred made-up players/,
      /npm start/,
      /try-mechanics\.mjs/,
      /fails before/,
      /docs\/mechanics\.md/,
      /decisions\.md/,
      /own account/,
      /clear yes/,
      /own words/,
    ])
      assert(re.test(body), 'the skill does not say ' + re);
    assert(
      M.page('open', 'B').includes('Coins buy strength') && M.page('fixed', 'B').includes('Nobody loses their world'),
    );
  });
  await test('mechanics: what one gets for helping with the trouble of a player, and why there are no coins for it', () => {
    const t = M.page('problems', 'B');
    for (const re of [
      /Bring a trouble of your own/,
      /No coins/,
      /name on the tower/,
      /somebody from another house/,
      /people of your own house/,
      /Coins would bring those who want coins/,
      /Two reports from different places/,
    ])
      assert(re.test(t), re);
    assert(/bring a trouble of your own/.test(M.front('B')), M.front('B'));
  });
  await test('mechanics: whoever works in the repository finds the way', () => {
    assert(
      read('AGENTS.md').includes('.claude/skills/change-the-mechanics/SKILL.md') &&
        read('AGENTS.md').includes('docs/mechanics.md'),
    );
    const c = read('CONTRIBUTING.md'),
      t = read('.github', 'PULL_REQUEST_TEMPLATE', 'mechanics.md');
    assert(/docs\/mechanics\.md/.test(c) && /number of votes does not decide/.test(c) && /with a reason/.test(c));
    for (const s of [
      'What for what now',
      'What for what then',
      'For whom',
      'Who is worse off',
      'What the test showed',
      'What the try-out showed',
      'own words',
    ])
      assert(t.includes(s), s);
    assert(
      /mechanics\.md/.test(read('deploy', 'world.sh')) && /change-the-mechanics/.test(read('deploy', 'world.sh')),
      'the map does not travel to the server',
    );
  });
  await test('mechanics: the game does not defend itself, and an idea keeps the part it changes', () => {
    const play = source('play.md'),
      rules = source('rules.md');
    for (const s of ['it would be better if', 'why only', 'that is unfair', 'I would do it differently'])
      assert(play.toLowerCase().includes(s.toLowerCase()), s);
    assert(/do not defend the game/i.test(play) && /GET mechanics/.test(play) && /\{\{BASE\}\}\/mechanics/.test(rules));
    const { Ideas } = require('../ideas.js'),
      p = { id: 'p7' },
      i = Ideas.note(p, 'Treasures wait before they pay\nToo easy now.', '', 1e12, {
        kind: 'mechanic',
        part: 'treasures',
      }),
      page = Ideas.page(p, i, 'B', String);
    assert(i.kind === 'mechanic' && i.part === 'treasures' && Ideas.waiting(p, 1e12) === i);
    assert(
      /Part of the game: treasures/.test(Ideas.public(p, i)) &&
        /GET B\/mechanics\/change/.test(page) &&
        /PULL_REQUEST_TEMPLATE\/mechanics\.md/.test(page),
      page,
    );
    assert(Ideas.list(p, 'B', String).includes('Treasures wait'));
    const w = Ideas.note(p, 'Boats with sails\nNone now.', '', 1e12);
    assert(!/mechanics/.test(Ideas.page(p, w, 'B', String)) && !w.kind);
  });
  await test('mechanics: next offers it once, late, on a day without another question about GitHub', () => {
    const { World } = require('../world.js'),
      { Fame } = require('../fame.js'),
      { Path } = require('../path.js'),
      { Kind } = require('../kind.js'),
      { Ideas } = require('../ideas.js'),
      ASK = /shall we think together about one thing/,
      GIT = /ASK THIS NOW|open code of the game yourself|send it to the builders/,
      DAY = 864e5,
      THING = "({name:'Bench',things:{bench:{look:[[0,0,0,2,.5,.6,'#8a5a3c']]}}})";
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
    // the days of one player: what next said on each of them, five times a day
    const days = (g, n) => {
      const out = [];
      for (let d = 0; d < n; d++) {
        g.way.touch(g.p);
        const l = [];
        for (let k = 0; k < 5; k++) l.push(g.way.page(g.p, 'k'));
        out.push(l);
        g.tick(DAY);
      }
      return out;
    };
    let g = make();
    for (let k = 0; k < 2; k++) g.w.make(g.p, THING);
    let l = days(g, 20),
      when = l.map((d, i) => (d.some((t) => ASK.test(t)) ? i : -1)).filter((i) => i >= 0);
    assert.equal(when.length, 1, 'asked on the days ' + when.join());
    assert(when[0] >= 2, 'before the third visit: ' + when);
    assert(!l[when[0]].some((t) => GIT.test(t)), 'two questions about GitHub on one day');
    assert.equal(l[when[0]].filter((t) => ASK.test(t)).length, 1);
    const said = l[when[0]].find((t) => ASK.test(t));
    assert(
      /GET B\/w\/k\/mechanics\b/.test(said) && /never/.test(said) && /under 13/.test(said) && !/NEXT STEP/.test(said),
      said,
    );
    g = make();
    for (let k = 0; k < 9; k++) g.w.make(g.p, THING);
    g.p.ask = { n: 1, at: g.now() - 2 * DAY };
    g.way.touch(g.p);
    assert(!ASK.test(g.way.page(g.p, 'k')), 'nine wishes on the first visit');
    g = make();
    for (let k = 0; k < 10; k++) g.w.make(g.p, THING);
    g.way.touch(g.p);
    g.p.ask = { n: 1, at: g.now() - 3600000 };
    assert(!ASK.test(g.way.page(g.p, 'k')), 'an hour after the question about the Library');
    g.p.ask.at -= 2 * DAY;
    assert(ASK.test(g.way.page(g.p, 'k')), 'ten finished wishes');
    assert(ASK.test(g.way.page(g.p, 'k', 1)), 'not heard, and lost');
    for (const o of [{ mech: { never: 1 } }, { ask: { never: 1 } }]) {
      g = make();
      for (let k = 0; k < 3; k++) g.w.make(g.p, THING);
      Object.assign(g.p, o);
      assert(
        !days(g, 12)
          .flat()
          .some((t) => ASK.test(t)),
        'asked after never: ' + JSON.stringify(o),
      );
    }
    g = make();
    g.w.make(g.p, THING);
    g.p.sess = 5;
    g.p.ask = { n: 3, at: 0 };
    Ideas.note(g.p, 'Boats with sails\nNone now.', '', g.now());
    g.way.touch(g.p);
    assert(
      /Boats with sails/.test(g.way.page(g.p, 'k')) && !ASK.test(g.way.page(g.p, 'k')),
      'their own idea waits, and the game asks about another one',
    );
    g = make({ ask: false });
    for (let k = 0; k < 3; k++) g.w.make(g.p, THING);
    assert(
      !days(g, 12)
        .flat()
        .some((t) => ASK.test(t)),
    );
  });
};

module.exports.treasure = async (test) => {
  await test('mechanics: whoever digs up the own treasure gets what it has grown, a little on each day, and hiding it again and again pays nothing', () => {
    const { World } = require('../world.js'),
      { L } = require('../laws.js'),
      MIN = 60000;
    let clock = 1e12;
    const w = new World({ now: () => clock }),
      A = w.join({ name: 'Anna' }),
      h = w.home(A),
      hide = (o) => {
        const r = w.hide(A, Object.assign({ x: h[0] + 5, z: h[1] + 5, name: 'Pie' }, o));
        assert(!r.error, r.error);
      },
      cash = () => {
        const r = w.cash(A);
        assert(!r.error, r.error);
        return r.got;
      },
      had = A.coins;
    let sum = 0;
    for (let i = 0; i < 20; i++) {
      hide();
      sum += cash();
    }
    assert.equal(sum, 0, `20 times hide and dig up gives ${sum} coins`);
    assert.equal(A.coins, had);
    hide();
    hide();
    hide();
    assert.equal(cash(), 0, 'hide, hide, hide, dig up');
    hide();
    clock += 60 * MIN;
    assert.equal(w.worth(A.treasure), 17, 'for somebody else it is worth the start too');
    assert.equal(cash(), 12, 'an hour of lying');
    hide();
    clock += 60 * MIN;
    hide();
    assert.equal(w.worth(A.treasure), 6 + L.VALUE.start);
    assert.equal(cash(), 6, 'hidden anew it keeps half of what it has grown');
    hide();
    clock += 1e5 * MIN;
    assert.equal(cash(), L.VALUE.day, 'a day brings no more');
    assert.equal(A.treasure.value, L.VALUE.max - L.VALUE.start - L.VALUE.day, 'the rest stays in it');
    A.treasure.value = 0;
    // the same through a box that is taken away: the treasure lies open, nobody takes it, it goes home
    let got = 0;
    for (let i = 0; i < 6; i++) {
      const m = w.make(A, "({name:'Box',things:{box:{at:[4,4],look:[[0,0,0,1,1,1,'#8a5a3c']]}}})"),
        u = [...w.units.values()].find((e) => e.m === m.id || (e.T && e.T.name === 'box' && e.p === A.id));
      assert(u, 'no box');
      hide({ in: u.id });
      w.remove(u.m);
      assert.equal(A.treasure.state, 'ground');
      for (let k = 0; k < 5 * (L.LOOSE + 2) && A.treasure.state !== 'safe'; k++) w.step();
      assert.equal(A.treasure.state, 'safe');
    }
    hide();
    got += cash();
    assert.equal(got, 0, 'a box taken away again and again gives ' + got);
    // hidden before this rule was there: its owner gets once what was shown, and from the next time on it is as for everybody
    hide();
    delete A.treasure.nu;
    clock += 60 * MIN;
    const P = w.restore(
      JSON.parse(
        JSON.stringify(
          Object.assign({}, w.join({ name: 'Old' }), { id: 'p900', name: 'Older', plot: 30, treasure: A.treasure }),
        ),
      ),
    );
    assert.equal(w.worth(P.treasure), 17);
    assert.equal(w.cash(P).got, 17, 'who hid before the update loses what was shown');
    assert(!w.hide(P, { x: h[0] + 5, z: h[1] + 5 }).error);
    assert.equal(w.cash(P).got, 0, 'the old rule holds more than once');
    assert.equal(cash(), 17);
    const B = w.join({ name: 'Boris' }),
      before = B.coins;
    hide();
    const q = w.where(A.treasure),
      u = w.units.get(B.hero);
    w.jump(u, [q[0], q[1], 0]);
    assert.equal(w.dig(u), 'found');
    w.arrive(u);
    assert.equal(B.coins - before, L.VALUE.start, 'the finder does not get the whole worth');
  });
};
module.exports.server = async (test, req, { dir }) => {
  const join = async (name) => (await req('/api/world/join', { name })).j.key,
    mcp = async (k, name, a) =>
      (await req('/mcp/' + k, { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: a } })).j.result
        .content[0].text;
  await test('mechanics: the map over HTTP and as a tool, an idea with its part, and the word never is kept', async () => {
    const k = await join('Marek'),
      b = '/w/' + k;
    let r = await req(b + '/mechanics');
    assert(r.s === 200 && /- coins: /.test(r.t) && r.t.includes(b + '/mechanics/change'), r.t.slice(0, 500));
    r = await req(b + '/mechanics/treasures');
    assert(
      r.s === 200 && /5 coins at once/.test(r.t) && /another way in their own world: No/.test(r.t),
      r.t.slice(0, 400),
    );
    r = await req(b + '/mechanics/nonsense');
    assert(r.s === 404 && /- coins/.test(r.t), r.t);
    assert(/hundred/.test((await req(b + '/mechanics/change')).t));
    assert.equal((await req('/w/wrongwrongwrong/mechanics')).s, 404);
    const tools = (await req('/mcp/' + k, { jsonrpc: '2.0', id: 1, method: 'tools/list' })).j.result.tools;
    assert(tools.some((t) => t.name === 'mechanics' && /what for what/i.test(t.description)));
    assert.equal(await mcp(k, 'mechanics', { part: 'coins' }), (await req(b + '/mechanics/coins')).t);
    assert(
      /- coins: /.test(await mcp(k, 'mechanics', {})) &&
        /^NOT DONE/.test(await mcp(k, 'mechanics', { part: 'nonsense' })),
    );
    r = await req(
      b + '/wish?part=treasure',
      'Treasures wait before they pay\nNow: 5 coins at once. Then: after ten minutes.',
    );
    assert(r.s === 200 && /^DONE/.test(r.t) && /mechanics\/change/.test(r.t), r.t);
    r = await req(b + '/wish?part=nonsense', 'Another title\nSome text here.');
    assert(r.s === 400 && /- coins/.test(r.t), r.t);
    assert(
      /^DONE/.test(
        await mcp(k, 'wish', { title: 'Coins for the way', text: 'Now nothing. Then one coin.', part: 'coins' }),
      ),
    );
    r = (await req(b + '/wish/1')).t;
    assert(/Part of the game: treasures/.test(r) && /WAY 2/.test(r), r.slice(0, 900));
    assert(
      /Coins for the way/.test((await req(b + '/wish')).t) &&
        /2, what for what \(coins\)/.test((await req(b + '/tell')).t),
      (await req(b + '/tell')).t,
    );
    assert(/^Treasures wait before they pay\n\nPart of the game/.test((await req(b + '/wish/1?file=1')).t));
    const l = fs
      .readFileSync(path.join(dir, 'wishes.jsonl'), 'utf8')
      .split('\n')
      .filter(Boolean)
      .map((s) => JSON.parse(s))
      .filter((e) => e.kind === 'mechanic');
    assert(l.length === 2 && l[0].part === 'treasures' && l[1].part === 'coins', JSON.stringify(l));
    assert(/WHAT FOR WHAT/.test(require('../inbox.js').report(dir, {})), 'the keepers do not see what it is');
    const at = (await req(b + '/me')).j.yard;
    assert(/what it has grown/.test((await req(b + '/hide', { x: at[0] + 5, z: at[1] + 5, name: 'Pie' })).t));
    r = (await req(b + '/do', [{ cash: true }])).t;
    assert(/not grown yet/.test(r) && /one coin in about 5 minutes/.test(r) && !/\+0/.test(r), r);
    assert(/kept/.test((await req(b + '/mechanics', 'never')).t));
    const n = await join('Nina');
    assert(/kept/.test(await mcp(n, 'mechanics', { answer: 'never' })));
  });
};
// the small try-out: a world of its own with made-up players
module.exports.tried = async (test) => {
  await test('mechanics: the try-out plays with made-up players in a world of its own and compares two of them', async () => {
    const tool = at('living', 'tools', 'try-mechanics.mjs'),
      out = path.join(os.tmpdir(), 'mm-try-' + process.pid + '.json'),
      run = (...a) => spawnSync(process.execPath, [tool, ...a], { encoding: 'utf8', timeout: 90000 });
    try {
      const one = run('--players', '3', '--seconds', '4', '--out', out);
      assert.equal(one.status, 0, one.stdout + one.stderr);
      const j = JSON.parse(fs.readFileSync(out, 'utf8'));
      assert.deepEqual(
        j.players.map((p) => p.kind),
        ['ordinary', 'greedy', 'newcomer'],
      );
      assert(
        j.players.every((p) => p.before.coins === 10 && p.before.force === 100 && Number.isFinite(p.after.fame)),
        one.stdout,
      );
      assert(/greedy .*coins 10 -> \d+/.test(one.stdout), one.stdout);
      assert(!/\/w\/|127\.0\.0\.1/.test(one.stdout + JSON.stringify(j)), 'a key or an address');
      j.players[1].after.coins += 1000;
      fs.writeFileSync(out, JSON.stringify(j));
      const two = run('--players', '3', '--seconds', '4', '--against', out);
      assert(
        two.status === 0 && /greedy.*coins.*-\d{3,4}/.test(two.stdout.split('AGAINST')[1] || ''),
        two.stdout + two.stderr,
      );
      const odd = run('--players', 'many');
      assert(odd.status !== 0 && /--players/.test(odd.stdout + odd.stderr));
    } finally {
      fs.rmSync(out, { force: true });
    }
  });
};
