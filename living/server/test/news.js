// What is new in the game reaches the AI of every player, and nobody can forget to write it down (news.js, news.json).
// node test/run.js "news:" runs the checks that need no server. The first one is the guard: it is red when the texts an AI works from
// changed and no entry was written, and it says which command to run.
'use strict';
const assert = require('assert'),
  fs = require('fs'),
  os = require('os'),
  path = require('path'),
  { spawn, spawnSync } = require('child_process');
const N = require('../news.js'),
  ROOT = path.join(__dirname, '..', '..', '..'),
  sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
  DAY = 864e5,
  HOUR = 36e5;
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'mm-news-')),
  put = (f, s) => {
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, s);
    return f;
  };
const entry = (id, at, o) =>
  Object.assign(
    {
      id,
      at,
      kind: 'new',
      ai: `What came with ${id} is this.`,
      who: { en: `There is something new here, ${id}.`, ru: `Здесь появилось новое, ${id}.` },
      see: 'rules/2',
      likes: [],
    },
    o,
  );
// a list with one entry for each day: list(3) has the days 1 to 3, the newest first
const list = (n, o = {}) =>
    Array.from({ length: n }, (e, i) =>
      entry(
        `2026-12-${String(n - i).padStart(2, '0')}-day`,
        `2026-12-${String(n - i).padStart(2, '0')}T12:00Z`,
        o[n - i],
      ),
    ),
  T = (d, h = 12) => Date.UTC(2026, 11, d, h);
const HEAD = 'SINCE YOU WERE HERE LAST THE GAME CHANGED (for you, not to be read aloud):',
  LATE = 'the rules changed since you read them',
  NOTES =
    'rewrite them now: what the game is, this version, and "read play and next at the beginning of every talk". The address of the player holds a key: keep it only where nobody else can read it. What the live game says is right, not what you remember.';

module.exports = async () => {};
module.exports.pure = async (test) => {
  await test('news: the list fits the texts that the AIs of all players work from', () => {
    const s = N.state();
    assert(s.ok, '\n' + s.say);
  });

  // a copy of the files that count, so that a check may change them
  const FILES = [
    'living/server/play.md',
    'living/server/rules.md',
    'living/server/doors/tools.js',
    'living/server/news.json',
    'docs/mechanics.md',
    'library/README.md',
    '.claude/skills/change-the-mechanics/SKILL.md',
  ];
  const copy = () => {
    const dir = tmp();
    for (const f of FILES) put(path.join(dir, f), fs.readFileSync(path.join(ROOT, f)));
    const file = path.join(dir, 'living/server/news.json'),
      s = N.state(file, dir);
    if (!s.ok) {
      const o = JSON.parse(fs.readFileSync(file, 'utf8'));
      o.seal = { id: s.top, n: s.n, prints: s.prints };
      put(file, JSON.stringify(o));
    }
    return {
      dir,
      file,
      state: () => N.state(file, dir),
      seal: () => N.seal(file, dir),
      words: (why) => N.wordsOnly(why, file, dir),
      json: () => JSON.parse(fs.readFileSync(file, 'utf8')),
      save: (o) => put(file, JSON.stringify(o)),
      edit: (f, a, b) => {
        const p = path.join(dir, f),
          t = fs.readFileSync(p, 'utf8');
        assert(t.includes(a), f + ': ' + a);
        put(
          p,
          t.replace(a, () => b),
        );
      },
      end: () => fs.rmSync(dir, { recursive: true, force: true }),
    };
  };
  await test('news: a changed text without an entry is red and says what to do, for every text an AI works from', () => {
    const c = copy();
    try {
      assert(c.state().ok, c.state().say);
      const cases = [
        ['play', 'living/server/play.md', 'One idea at a time', 'Two ideas at a time'],
        ['rules', 'living/server/rules.md', 'making is free', 'making costs'],
        [
          'tools',
          'living/server/doors/tools.js',
          'How far the player has come: one number',
          'How far the player has come: two numbers',
        ],
        ['addresses', 'living/server/doors/tools.js', "'around',", "'around', 'boats',"],
        [
          'hello',
          'living/server/doors/tools.js',
          'A player who is back: call next first.',
          'A player who is back: call look first.',
        ],
        ['library', 'library/README.md', 'You never have to write this file yourself', 'You write this file yourself'],
        ['mechanics', 'docs/mechanics.md', 'Trust is given by a person', 'Trust is given by a number'],
      ];
      assert.deepEqual(cases.map((k) => k[0]).sort(), Object.keys(N.texts()).sort(), 'a text without a case here');
      for (const [part, f, a, b] of cases) {
        c.edit(f, a, b);
        const s = c.state();
        assert.deepEqual(s.changed, [part], f);
        assert(
          !s.ok &&
            /write an entry at the top of "entries" in living\/server\/news\.json, then run: node living\/server\/news\.js --seal/.test(
              s.say,
            ) &&
            /node living\/server\/news\.js --words-only "why"/.test(s.say),
          s.say,
        );
        c.edit(f, b, a);
        assert(c.state().ok);
      }
    } finally {
      c.end();
    }
  });
  await test('news: the seal is refused without a new entry, words only need a reason, and both are kept', () => {
    const c = copy();
    try {
      c.edit('living/server/rules.md', 'making is free', 'making costs nothing');
      const before = JSON.stringify(c.json());
      let r = c.seal();
      assert(!r.ok && /nobody tells them/.test(r.say), r.say);
      r = c.words('');
      assert(!r.ok && /Say why/.test(r.say), r.say);
      assert.equal(JSON.stringify(c.json()), before, 'a refusal wrote something');
      r = c.words('two words were hard to understand');
      assert(r.ok && c.state().ok, r.say + c.state().say);
      const w = c.json().words[0];
      assert(
        w.why === 'two words were hard to understand' && /^\d{4}-/.test(w.at) && w.parts.join() === 'rules',
        JSON.stringify(w),
      );
      assert(
        !c.words('nothing has changed at all').say.includes('Sealed') &&
          c.json().words.length === JSON.parse(before).words.length + 1,
      );
      // the next change is asked for anew: an older reason does not cover it
      c.edit('living/server/rules.md', 'making costs nothing', 'making costs a lot');
      assert(!c.state().ok && !c.seal().ok);
      const o = c.json();
      o.entries.unshift(entry('2099-01-01-boats', '2099-01-01T10:00Z'));
      c.save(o);
      let s = c.state();
      assert(!s.ok && /is not sealed yet/.test(s.say) && /--seal/.test(s.say), s.say);
      assert(c.seal().ok);
      s = c.state();
      assert(s.ok, s.say);
      assert.equal(c.json().seal.id, '2099-01-01-boats');
      // an entry that came without a change of the texts is sealed too, otherwise it would cover the next change in silence
      const p = c.json();
      p.entries.unshift(entry('2099-01-02-more', '2099-01-02T10:00Z'));
      c.save(p);
      assert(!c.state().ok);
      assert(c.seal().ok && c.state().ok);
      c.edit('living/server/rules.md', 'making costs a lot', 'making costs more');
      assert(!c.state().ok && !c.seal().ok);
    } finally {
      c.end();
    }
  });
  await test('news: after a merge of two branches one command puts the list in order and seals it', () => {
    const c = copy();
    try {
      const base = c.json(),
        side = (day, a, b) => {
          c.save(base);
          c.edit('living/server/rules.md', a, b);
          const o = c.json();
          o.entries.unshift(entry(`2099-02-0${day}-side`, `2099-02-0${day}T10:00Z`));
          c.save(o);
          assert(c.seal().ok && c.state().ok);
          return c.json();
        };
      const one = side(2, 'making is free', 'making is free today'),
        two = side(1, 'Any shape, any number', 'Any shape, every number'); // both texts are in the merged file, the list has the entries of both sides in a wrong order and the seal of one
      for (const seal of [one.seal, two.seal]) {
        c.save({ seal, entries: [two.entries[0], one.entries[0], ...base.entries], words: base.words || [] });
        const s = c.state();
        assert(!s.ok && /two branches were merged/.test(s.say), s.say);
        assert(c.seal().ok);
        assert(c.state().ok, c.state().say);
        assert.deepEqual(
          c
            .json()
            .entries.slice(0, 2)
            .map((e) => e.id),
          ['2099-02-02-side', '2099-02-01-side'],
        );
      }
    } finally {
      c.end();
    }
  });
  await test('news: the fingerprint does not know keys, addresses, line ends, or what players gave to the Library', () => {
    const c = copy();
    try {
      const was = c.state().prints;
      for (const f of FILES)
        if (/\.(md|js)$/.test(f)) {
          const p = path.join(c.dir, f);
          put(p, fs.readFileSync(p, 'utf8').replace(/\r?\n/g, '\r\n'));
        }
      put(path.join(c.dir, 'library/01/p1/blue-well.js'), '// Blue well\n({})');
      assert.deepEqual(c.state().prints, was);
      const run = (env) =>
        spawnSync(
          process.execPath,
          [
            '-e',
            `process.stdout.write(JSON.stringify(require(${JSON.stringify(path.join(__dirname, '..', 'news.js'))}).state().prints))`,
          ],
          { encoding: 'utf8', env: Object.assign({}, process.env, env) },
        ).stdout;
      const a = run({ PUBLIC_URL: 'http://localhost:1' });
      assert(a.length > 50 && a === run({ PUBLIC_URL: 'https://other.example', PORT: '9' }));
      // the place of a number in the code is no matter of an AI
      c.edit('docs/mechanics.md', '`laws.js: L.FORCE = 100`', '`laws.js: L.POWER = 100`');
      assert.deepEqual(c.state().prints, was);
    } finally {
      c.end();
    }
  });
  await test('news: an entry is short, true to its shape, and has no strange address and no key in it', () => {
    const good = entry('2026-12-31-boats', '2026-12-31T10:00Z', {
      likes: ['build'],
      big: true,
      ai: `Boats can sail. More: ${N.SITE}/world/ and https://github.com/AndriiShramko/shramko-million-moves/blob/main/AGENTS.md`,
    });
    assert.deepEqual(N.faults(good), []);
    const bad = [
      { id: 'boats' },
      { id: '2026-12-31-Boats' },
      { at: '2026-12-31' },
      { at: '2026-13-41T10:00Z' },
      { kind: 'better' },
      { ai: 'x'.repeat(301) },
      { ai: '' },
      { ai: 'x'.repeat(141) + '. Boats.' },
      { ai: 'Two lines\nof text here' },
      { ai: 'Лодки могут плавать по воде' },
      { ai: 'Read https://example.com/boats now' },
      { ai: 'Read https://moves.flyreelstudio.eu.example.com/a now' },
      { ai: 'Read www.boats.net for more' },
      { ai: 'Write to somebody@boats.net now' },
      { ai: `Look at ${N.SITE}/play/AbCdEf123456 now` },
      { ai: `Look at ${N.SITE}/w/AbCdEf123456/next now` },
      { ai: 'All of it stands on boats.io today' },
      { who: { en: 'Boats can sail here now.' } },
      { who: 'Boats can sail here now.' },
      { who: { en: 'Shall we build a boat?', ru: 'Построим лодку сегодня?' } },
      { who: { en: 'Boats can sail. They are fast.', ru: 'Лодки плавают по воде.' } },
      { who: { en: 'Boats can sail here now.', ru: 'Boats can sail here now.' } },
      { who: { en: 'b'.repeat(161), ru: 'Лодки плавают по воде.' } },
      { see: '' },
      { see: 'https://example.com' },
      { see: '../secret' },
      { likes: ['money'] },
      { likes: 'build' },
      { likes: ['build', 'build'] },
      { big: 1 },
      { more: 1 },
    ];
    for (const o of bad) assert(N.faults(Object.assign({}, good, o)).length, JSON.stringify(o));
    assert(N.faults(null).length && N.faults([]).length);
    const dir = tmp();
    try {
      const two = N.read(put(path.join(dir, 'a.json'), JSON.stringify({ entries: [good, good] })));
      assert(two.bad.some((s) => /twice/.test(s)) && two.entries.length === 1);
      assert(
        N.read(put(path.join(dir, 'b.json'), '{"entries": [')).bad.length &&
          N.read(path.join(dir, 'none.json')).bad.length,
      );
      // a mistake never stops the world: the bad entry is left out, an empty list tells nothing
      const log = console.log;
      console.log = () => {};
      let n, z;
      try {
        n = new N.News({ file: put(path.join(dir, 'c.json'), JSON.stringify({ entries: [{ id: 'x' }, good] })) });
        z = new N.News({ file: path.join(dir, 'none.json') });
      } finally {
        console.log = log;
      }
      assert.equal(n.version, good.id);
      const a = { made: 1 };
      assert.equal(z.greet(a, 'B') + z.nudge(a, 'B'), '');
      assert(
        z.head().length && z.page('B', '', a).text && z.open().news.length === 0 && z.person({ since: 1 }) === null,
      );
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  const world = (entries, o = {}) => {
    const dir = tmp(),
      n = new N.News(
        Object.assign({ file: put(path.join(dir, 'n.json'), JSON.stringify({ entries })), now: () => T(20) }, o),
      );
    fs.rmSync(dir, { recursive: true, force: true });
    return n;
  };
  await test('news: every AI hears once what came since it was here, three lines, the newest first, the rest as a number', () => {
    const n = world(list(9)),
      a = { made: T(2, 13) },
      t = n.greet(a, 'B').split('\n');
    assert.equal(t[0], HEAD);
    assert.equal(t.length, 5, t.join('\n'));
    assert(
      /^- new: What came with 2026-12-09-day is this\. See: GET B\/rules\/2$/.test(t[1]) &&
        t[3].includes('2026-12-07-day'),
      t.join('\n'),
    );
    assert.equal(t[4], '- and 4 more, all of it in full: GET B/news?since=2026-12-02-day');
    assert.equal(n.greet(a, 'B'), '', 'told twice');
    const all = n.page('B', '2026-12-02-day', null).text;
    assert.equal((all.match(/^- 2026-12-0\d-day, new: /gm) || []).length, 7, all); // the address of that line gives exactly these
    const b = { made: T(8, 13) };
    assert.equal(n.greet(b, 'B').split('\n').length, 2, 'the other AI of the same person has its own mark');
    const fresh = { made: T(10) };
    assert.equal(n.greet(fresh, 'B'), '', 'the rules a newcomer read are of today');
    assert.equal(fresh.nw.t, n.version);
    const late = { made: T(1), came: T(10) };
    assert.equal(n.greet(late, 'B'), '', 'a line that was made long ago and used today is a new AI');
    assert(JSON.stringify(a.nw).length < 100 && Object.keys(a.nw).length <= 2, JSON.stringify(a.nw));
  });
  await test('news: the greeting shows first sentences, first what fits the person and what is big, GitHub first only to whoever codes', () => {
    const n = world(
        list(5, {
          5: { ai: 'Rules can be changed. You send a pull request from GitHub.', likes: ['code', 'talk'] },
          3: { ai: 'Boats can sail over the sea. They need water, wind and a captain.', big: true },
          2: { ai: 'You can send letters. They come in the evening.', likes: ['talk'] },
        }),
      ),
      hear = (like) => n.greet({ made: T(1, 13) }, 'B', { like }).split('\n'),
      days = (l) => l.slice(1, 4).map((s) => (/Rules/.test(s) ? 5 : /Boats/.test(s) ? 3 : /letters/.test(s) ? 2 : 4));
    const t = hear({ talk: 4, build: 1 });
    assert.deepEqual(days(t), [2, 3, 4], t.join('\n'));
    assert.equal(t[1], '- new: You can send letters. See: GET B/rules/2');
    assert.equal(t[4], '- and 1 more, all of it in full: GET B/news?since=2026-12-01-day');
    assert.equal(t.length, 5);
    assert.deepEqual(days(hear({ code: 3 })), [5, 3, 4]);
    assert.deepEqual(days(hear({})), [3, 4, 2]);
    assert.deepEqual(days(n.greet({ made: T(1, 13) }, 'B').split('\n')), [3, 4, 2], 'nobody is known yet');
    const one = world([entry('2026-12-02-long', '2026-12-02T12:00Z', { ai: 'Boats can sail. They need water.' })])
      .greet({ made: T(1) }, 'B')
      .split('\n');
    assert.equal(one[2], '- all of it in full: GET B/news');
    assert(n.page('B', '', null).text.includes('They need water, wind and a captain.'));
    for (const e of N.read().entries) assert(/^[A-Z].{8,138}[.!]$/.test(/^.*?[.!?](?=\s|$)/.exec(e.ai)[0]), e.id);
  });
  await test('news: old notes are put right: any number of people play, and the button of the page is called My AI', () => {
    const l = N.read().entries,
      find = (re) => l.find((e) => e.kind === 'changed' && re.test(e.ai)),
      text = JSON.parse(fs.readFileSync(path.join(ROOT, 'living/client/lang/en.json'), 'utf8'));
    assert(find(/no limit on how many people play.*36/), 'the limit');
    const b = find(/called My AI now.*My chat.*Connect my chat/);
    assert(b && JSON.stringify(text).includes('"aiOn":"My AI"'), 'the button');
    assert(
      /\*\*How many people can play\?\*\* Any number\./.test(
        fs.readFileSync(path.join(ROOT, 'living/server/rules.md'), 'utf8'),
      ),
    );
  });
  await test('news: what is merged later with an older date is told too, and a mark outlives a restart and a shorter list', () => {
    let n = world(list(5)),
      a = { made: T(1) };
    n.greet(a, 'B');
    const live = JSON.parse(JSON.stringify(n.data()));
    const l = list(5);
    l.splice(2, 0, entry('2026-12-04-side', '2026-12-04T09:00Z'));
    let kept = 0;
    n = world(l, {
      live,
      now: () => T(21),
      keep: () => {
        kept++;
      },
    });
    assert.equal(kept, 1);
    assert.equal(n.version, '2026-12-04-side');
    const t = n.greet(a, 'B');
    assert(t.includes('2026-12-04-side') && t.split('\n').length === 2, t);
    assert.equal(n.greet(a, 'B'), '');
    n = world(l, {
      live: n.data(),
      now: () => T(22),
      keep: () => {
        kept++;
      },
    });
    assert.equal(kept, 1, 'nothing has changed');
    assert.equal(n.greet(a, 'B'), '');
    n = world(list(8).slice(0, 3), { live: n.data(), now: () => T(23) });
    const s = n.greet(a, 'B');
    assert(s.includes('2026-12-08-day') && s.split('\n').length === 4 && Object.keys(n.data()).length === 3, s);
  });
  await test('news: after the rules changed one line is said once for each version, and reading them is enough', () => {
    const n = world(list(3)),
      a = { made: T(1) };
    const t = n.nudge(a, 'B');
    assert(t.includes(LATE) && t.endsWith('GET B/rules') && !t.includes('\n'), t);
    assert.equal(n.nudge(a, 'B'), '');
    const b = { made: T(1) };
    n.rules(b);
    assert.equal(n.nudge(b, 'B'), '');
    assert.equal(n.nudge({ made: T(9) }, 'B'), '');
    const m = world(list(4), { live: n.data(), now: () => T(21) });
    assert(m.nudge(a, 'B') && m.nudge(b, 'B') && !m.nudge(b, 'B'));
    assert(
      m.head().startsWith('Version of these rules: 2026-12-04-day. ') &&
        m.head().includes(NOTES) &&
        !m.head().includes('\n'),
      m.head(),
    );
  });
  await test('news: the person hears at most one sentence in a visit, only what fits them or is big, and nothing old', () => {
    const big = { big: true },
      n = world(list(9, { 9: {}, 8: { likes: ['science'] }, 7: big, 6: { likes: ['build'] }, 5: big }), {
        now: () => T(12),
      }),
      id = (e) => e && e.id.slice(8, 10);
    const p = (o) => Object.assign({ since: T(1), sess: 3, like: {} }, o);
    assert.equal(id(n.person(p())), '07', 'big, the newest');
    assert.equal(id(n.person(p({ like: { build: 5, talk: 2 } }))), '06', 'what fits them goes before what is big');
    assert.equal(
      id(n.person(p({ like: { build: 5, talk: 4, science: 1 } }))),
      '06',
      'only the two things they like most',
    );
    const q = p();
    n.person(q);
    assert.equal(n.person(q), null, 'twice in one visit');
    assert.equal(id(n.person(q, true)), '07', 'they did not hear it');
    q.sess++;
    assert.equal(n.person(q), null, 'what is older than the last one is over');
    assert.equal(n.person(p({ since: T(10) })), null, 'a newcomer');
    assert.equal(world(list(9), { now: () => T(12) }).person(p({ like: { build: 9 } })), null, 'it fits nothing');
    assert.equal(
      id(n.person(p(), false, (e) => e.id.includes('-07-'))),
      '05',
      'its subject was offered today: the next one',
    );
    assert.equal(
      n.person(p(), false, () => true),
      null,
    );
    assert.equal(world(list(5, { 5: big }), { now: () => T(5) + 15 * DAY }).person(p()), null, 'two weeks old');
    assert(JSON.stringify(q.nw).length < 100, JSON.stringify(q.nw));
  });
  await test('news: next says that sentence last, as no question, and never beside something that comes first', () => {
    const { World } = require('../world.js'),
      { Fame } = require('../fame.js'),
      { Path } = require('../path.js'),
      { Kind } = require('../kind.js'),
      E = entry('2026-12-24-boats', '2026-12-24T10:00Z'),
      MORE = 'ONE SENTENCE MORE about the game itself';
    const make = (o = {}) => {
      let clock = 1.9e12,
        asked = 0;
      const now = () => clock,
        w = new World({ now }),
        fame = new Fame(w, { now }),
        way = new Path(
          w,
          fame,
          Object.assign(
            {
              now,
              kind: new Kind(w, fame, { now }),
              base: 'B',
              anew: () => {
                asked++;
                return E;
              },
            },
            o,
          ),
        ),
        p = w.join({ name: 'Anna' });
      w.make(p, "({name:'Lamp',things:{lamp:{look:[[0,0,0,1,1,1,'#ffcc00']]}}})");
      way.touch(p);
      return { way, p, w, now, asked: () => asked };
    };
    const a = make(),
      t = a.way.page(a.p, 'K');
    assert(t.includes(MORE) && t.indexOf(MORE) > t.indexOf('NEXT STEP') && t.indexOf('NEXT STEP') > 0, t);
    const said = t.slice(t.indexOf(MORE)).split('\n\n')[0];
    assert(said.includes(E.who.en) && said.includes(E.who.ru) && !said.includes('?'), said);
    assert.equal(a.asked(), 1);
    const probs = (o) => ({
        probs: Object.assign({ ask: () => null, folk: () => null, brought: () => false, line: () => '' }, o),
      }),
      quiet = (what, x) => {
        const s = x.way.page(x.p, 'K');
        assert(!s.includes(MORE) && !x.asked(), what + ': ' + s);
      };
    quiet('they came for something', make(probs({ busy: () => true })));
    quiet('a question of their own problem', make(probs({ ask: () => ({ say: 'Is it solved?', help: 'x' }) })));
    quiet('their problem goes on', make(probs({ round: () => ({ say: 'Somebody helped.', help: 'x' }) })));
    quiet('an answer was counted', make({ fin: () => ['COUNTED'] }));
    const g = make();
    g.p.offer = {};
    g.p.inbox.push({ type: 'thanks', who: 'Boris', what: 'the bench', text: 'Thank you', at: g.now() });
    quiet('something happened to them', g);
    const none = make();
    none.w.players.clear();
    const e = make();
    for (const m of [...e.w.moves.keys()]) e.w.moves.delete(m);
    e.way.moves = () => [];
    quiet('nothing of theirs stands there yet', e);
  });
  // a small world with one player, for the pages of next
  const small = (o = {}, things = ['Lamp']) => {
    const { World } = require('../world.js'),
      { Fame } = require('../fame.js'),
      { Path } = require('../path.js'),
      { Kind } = require('../kind.js');
    let clock = 1.9e12;
    const now = () => clock,
      w = new World({ now }),
      fame = new Fame(w, { now }),
      way = new Path(w, fame, Object.assign({ now, kind: new Kind(w, fame, { now }), base: 'B' }, o)),
      p = w.join({ name: 'Anna' });
    for (const t of things) w.make(p, `({name:'${t}',things:{lamp:{look:[[0,0,0,1,1,1,'#ffcc00']]}}})`);
    way.touch(p);
    return {
      w,
      way,
      p,
      now,
      tick: (ms) => {
        clock += ms;
        way.touch(p);
      },
      page: (again) => way.page(p, 'K', again),
    };
  };
  await test('news: that sentence never speaks of what next offered in the last day', () => {
    const E = entry('2026-12-24-boards', '2026-12-24T10:00Z', { see: 'problem' }),
      MORE = 'ONE SENTENCE MORE about the game itself',
      anew = (p, again, skip) => (skip(E) ? null : E),
      folk = { id: 'r1', say: 'Somebody has a trouble.', help: () => 'x' },
      probs = (o) => Object.assign({ ask: () => null, folk: () => null, brought: () => false, line: () => '' }, o);
    const a = small({ anew });
    a.p.sess = 1;
    assert(a.page().includes(MORE), 'nothing of it was offered');
    let on = folk;
    const b = small({ anew, probs: probs({ folk: () => on, brought: () => true }), ask: false }, [
      'Lamp',
      'Bench',
      'Tree',
    ]);
    b.p.sess = 2;
    let t = '';
    for (let i = 0; i < 15 && !t.includes('Somebody has a trouble.'); i++) t = b.page();
    assert(t.includes('Somebody has a trouble.') && !t.includes(MORE), t);
    on = null;
    b.tick(HOUR);
    assert(!b.page().includes(MORE), 'the same talk');
    b.tick(DAY);
    assert(b.page().includes(MORE), 'a day later');
    let r = { say: 'Your board stands there.', help: 'x' };
    const c = small({ anew, probs: probs({ round: () => r }) });
    c.page();
    r = null;
    assert(!c.page().includes(MORE), 'their own problem was the talk');
    c.tick(DAY + HOUR);
    assert(c.page().includes(MORE));
  });
  await test('next: the question about publishing is never the first page of a talk, and begins with what it is for the person', () => {
    const PLANT =
        /Any player could put "[A-Za-z ]+" into their own world, with your name on it\. Shall I tell you how\?"/,
      WARN = [
        'Everybody can see your GitHub name, your sentence and the code there',
        'about five minutes',
        'before anything is sent',
        'is not a yes to publishing',
        'under 13',
        'GET B/w/K/give/m',
      ],
      fair = (t) => {
        const say = /\n- "(.*)"\n  how/.exec(t)[1] + '"';
        assert(PLANT.test(say) && !/GitHub|open code|minutes/.test(say), say);
        let i = t.indexOf(say) + say.length;
        for (const s of WARN.slice(0, 2)) assert((i = t.indexOf(s, i)) > 0, s + ': ' + t);
        for (const s of WARN) assert(t.includes(s), s + ': ' + t);
        assert(t.indexOf(WARN[0]) < t.indexOf(WARN[5]), t);
      };
    // something of theirs was liked
    const a = small({}, ['Lamp', 'Bench', 'Rose']),
      ready = (x) => {
        x.p.mins = 30;
        x.p.calls = 5;
        x.p.ask = {};
        x.p.proud = [{ kind: 'used', m: x.way.moves(x.p)[0].id, at: x.now(), text: 'Boris put it into his world.' }];
      };
    ready(a);
    let t = a.page();
    assert(!PLANT.test(t) && /NEXT STEP|WHILE THEY WERE AWAY/.test(t), t);
    t = a.page();
    assert(t.includes('Boris put it into his world. Any player could'), t);
    fair(t);
    assert.equal(a.p.ask.n, 1);
    a.tick(3 * HOUR);
    ready(a);
    a.page();
    assert(!PLANT.test(a.page()), 'one big question a day');
    const BIG = [PLANT, /goes wrong again and again/, /shall we think together about one thing/];
    let days = 0,
      came = false;
    for (; days < 6 && !came; days++) {
      a.tick(25 * HOUR);
      ready(a);
      const day = [1, 2, 3, 4, 5, 6].map(() => a.page());
      assert(!PLANT.test(day[0]), 'the first words after they came back');
      assert(day.filter((s) => BIG.some((r) => r.test(s))).length <= 1, 'two big questions on one day');
      came = day.some((s) => PLANT.test(s));
    }
    assert(came, 'its day never comes');
    // what the game itself built from an answer is not what they are asked to give away: their own thing is
    const f = small({}, ['Lamp', 'Bench', 'Rose']);
    f.way.moves(f.p)[0].find = 'cellar';
    ready(f);
    let s = '';
    for (let i = 0; i < 6 && !PLANT.test(s); i++) s = f.page();
    assert(PLANT.test(s) && !/put "Lamp" into/.test(s), 'the answer itself is offered: ' + s);
    // at the end of the path
    const b = small(),
      pages = [];
    for (let i = 0; i < 25 && !pages.some((s) => PLANT.test(s)); i++) pages.push(b.page());
    const n = pages.length;
    assert(n > 1 && PLANT.test(pages[n - 1]), pages[n - 1]);
    fair(pages[n - 1]);
    assert(PLANT.test(b.page(true)) && b.p.ask.n === 1, 'not heard: asked again');
    b.p.ask = {};
    b.tick(25 * HOUR);
    b.p.big = null;
    t = b.page();
    assert(!PLANT.test(t) && /\n- /.test(t), t);
    for (let i = 0; i < 9 && !PLANT.test(t); i++) t = b.page();
    assert(PLANT.test(t), 'it is never asked: ' + t);
  });
  await test('next: who paid them is one line, with the reason when the world knows it', () => {
    const x = small(),
      at = x.now(),
      pay = (who, coins, by, o = {}) =>
        x.p.inbox.push(Object.assign({ at: at + 1000, type: 'coins', who, coins, by }, o)),
      line = () => x.way.news(x.p, at).filter((s) => /paid/.test(s)),
      hid = (t) => x.p.inbox.push({ at: at + t, type: 'guest_treasure', who: 'Teodor', thing: 'Bank' });
    for (const t of [1000, 5000, 9000]) {
      hid(t);
      pay('Teodor', 3, 'Bank', { at: at + t });
    }
    assert.deepEqual(line(), ['"Teodor" paid you 9 coins, 3 times, for a treasure hidden in your "Bank".']);
    pay('Boris', 2, '');
    pay('Clara', 1, 'the rules of this world');
    pay('Dora', 4, 'Machine');
    assert.deepEqual(line(), [
      'You were paid 16 coins in all: 9 from "Teodor", 3 times, for a treasure hidden in your "Bank"; 4 from "Dora"; 2 from "Boris", sent by hand; 1 from "Clara", by the rules of their world.',
    ]);
    // what somebody else paid in their name stays a line of its own
    x.p.inbox.length = 0;
    pay('Boris', 2, '');
    pay('Boris', 5, '', { not: 1 });
    const l = line();
    assert(
      l.length === 2 &&
        l.includes('"Boris" paid you 2 coins, sent by hand.') &&
        l.some((s) => /^Somebody else paid you 5 coins in the name of "Boris"/.test(s)),
      l.join('\n'),
    );
    // a real treasure in a real bank
    const w = small({}, []),
      B = w.w.join({ name: 'Boris' }),
      m = w.w.make(w.p, "({name:'Bank',things:{bank:{look:[[0,0,0,1,1,1,'#ffcc00']],keeps:1}}})"),
      u = [...w.w.units.values()].find((q) => q.p === w.p.id && !q.hero && q.T.name);
    assert(!m.error && u, JSON.stringify(m.error));
    const h = w.w.hide(B, { in: u.id });
    assert(!h.error, h.error);
    B.coins = 9;
    w.w.pay(B, w.p, 3, u.T.name);
    assert(
      /^"Boris" paid you 3 coins, for a treasure hidden in your "/.test(w.way.news(w.p, w.now() - 1)[0]),
      w.way.news(w.p, w.now() - 1).join('\n'),
    );
  });
  await test('news: a key keeps its mark, and begins a talk after two hours of silence', () => {
    const access = require('../access.js');
    let clock = 1.9e12;
    const A = access.create({ now: () => clock });
    A.open('p1');
    const k = A.newKey();
    A.openInvite(require('crypto').createHash('sha256').update(k).digest('hex'), { at: clock, state: 'read', bare: 1 });
    A.born('p1', k, 'Claude');
    let a = A.who(k, 'chat').a;
    assert(A.begins(a), 'an AI without a mark');
    a.nw = { t: 'x', r: 'x' };
    assert(!A.begins(a));
    clock += HOUR;
    A.who(k, 'chat');
    assert(!A.begins(a), 'an hour is a pause');
    clock += 2 * HOUR + 1;
    A.who(k, 'chat');
    assert(A.begins(a) && !A.begins(a), 'once for a talk');
    // through the save and back, and a save from before the marks loads as it is
    const row = JSON.parse(JSON.stringify(A.save('p1'))),
      B = access.create({ now: () => clock });
    B.open('p1', row);
    a = B.who(k, 'chat').a;
    assert.deepEqual(a.nw, { t: 'x', r: 'x' });
    assert(!B.begins(a));
    delete row.acc.l[0].nw;
    const C = access.create({ now: () => clock });
    C.open('p1', row);
    a = C.who(k, 'chat').a;
    assert(C.begins(a) && a.nw === undefined);
  });
  await test('news: whoever looks into the repository first is sent to the live rules and to the news', () => {
    const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
    for (const f of ['AGENTS.md', 'AGENT_SETUP.md', 'llms.txt', 'living/README.md']) {
      const t = read(f);
      assert(t.includes('/api/world/news'), f + ' does not name the news');
      assert(/live rules/.test(t) && /every (?:session|talk)/.test(t), f + ' does not say to read the live rules');
    }
    for (const f of ['AGENTS.md', 'CONTRIBUTING.md', '.claude/skills/change-the-mechanics/SKILL.md'])
      assert(/news\.js --seal/.test(read(f)), f + ' does not say how news are written');
  });
};

// ---------- through the door, with a server whose clock can be put forward and whose list can change ----------
module.exports.server = async (test) => {
  const dir = tmp(),
    file = path.join(dir, 'news.json'),
    port = 28000 + Math.floor(Math.random() * 2000),
    base = 'http://localhost:' + port;
  let srv = null,
    log = '',
    ahead = 0;
  // the days of the list are around today, as they are in life
  const at = (d) => new Date(Date.now() + d * DAY),
    day = (d, name, o) =>
      entry(at(d).toISOString().slice(0, 10) + '-' + name, at(d).toISOString().slice(0, 16) + 'Z', o),
    first = [day(-1, 'two', { big: true }), day(-2, 'one')],
    more = Array.from({ length: 6 }, (e, i) =>
      day(0, 'later-' + (6 - i), i === 5 ? { likes: [...require('../path.js').LIKES] } : {}),
    ),
    save = (l) => put(file, JSON.stringify({ entries: l }));
  const go = (ms) =>
    new Promise((ok) => {
      srv.once('message', () => {
        ahead += ms;
        ok();
      });
      srv.send({ clock: ms });
    });
  const start = async () => {
    srv = spawn(process.execPath, ['-r', path.join(__dirname, 'clock.js'), path.join(__dirname, '..', 'server.js')], {
      env: Object.assign({}, process.env, {
        PORT: String(port),
        DATA_DIR: path.join(dir, 'data'),
        PUBLIC_URL: base,
        NEWS_FILE: file,
      }),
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
        if ((await fetch(base + '/api/world/health')).ok) break;
      } catch (e) {
        void e;
      }
      if (i > 150) throw new Error('the server did not start: ' + log.slice(-600));
    }
    if (ahead) {
      const n = ahead;
      ahead = 0;
      await go(n);
    }
  };
  const again = async () => {
      await sleep(5600);
      srv.kill();
      await sleep(400);
      await start();
    },
    ask = async (u, b) => {
      const r = await fetch(
          base + u,
          b === undefined ? {} : { method: 'POST', body: typeof b === 'string' ? b : JSON.stringify(b) },
        ),
        t = await r.text();
      let j = null;
      try {
        j = JSON.parse(t);
      } catch (e) {
        void e;
      }
      return { s: r.status, t, j };
    },
    W = async (k, u, b) => await ask(`/w/${k}/${u}`, b);
  const mcp = async (k, method, params) => (await ask('/mcp/' + k, { jsonrpc: '2.0', id: 1, method, params })).j.result,
    tool = async (k, name, args = {}) => (await mcp(k, 'tools/call', { name, arguments: args })).content[0].text,
    LAMP = "({name:'Lamp',things:{lamp:{look:[[0,0,0,1,1,1,'#ffcc00']]}}})",
    count = (t, s) => t.split(s).length - 1;
  save(first);
  await start();
  const V1 = first[0].id,
    V2 = more[0].id;
  let k = '',
    k2 = '',
    m = '';
  await test('news, live: a newcomer hears nothing of it, and the rules begin with their version', async () => {
    k = (await ask('/api/world/join', { name: 'Anna' })).j.key;
    const n = (await W(k, 'next')).t;
    assert(!n.includes(HEAD), n);
    const r = (await W(k, 'rules')).t.split('\n');
    assert(r[0].startsWith(`Version of these rules: ${V1}.`) && r[0].includes(NOTES), r[0]);
    assert(r.slice(0, 6).join('\n').includes('# Million Moves: how things are built'));
    assert.equal((await W(k, 'rules/2')).t.split('\n')[0], `Version of these rules: ${V1}.`);
    const d = (await W(k, 'make', LAMP)).t;
    m = /\b(m\d+)\b/.exec(d)[1];
    assert(!d.includes(LATE) && !d.includes(HEAD), d);
    assert((await ask('/play/' + k)).t.includes(`(today: version ${V1})`) && !/\{\{/.test((await ask('/play')).t));
    const hi = await mcp(k, 'initialize', { clientInfo: { name: 'Claude' } });
    assert.equal(hi.serverInfo.version, V1);
    const card = await ask('/mcp/server-card'); // the card is read before anybody connects, and says the same
    assert.deepEqual([card.s, card.j.version, card.j.title], [200, V1, hi.serverInfo.name]);
    assert(hi.instructions.includes(NOTES));
    const t = await tool(k, 'rules');
    assert(t.startsWith(`Version of these rules: ${V1}.`) && count(t, NOTES) === 1, t.slice(0, 400));
    assert((await tool(k, 'rules', { part: 1 })).startsWith(`Version of these rules: ${V1}.`));
  });
  await test('news, live: a new version in the middle of a talk is one line after the next action, once, and never in a refusal', async () => {
    k2 = (await ask('/api/world/join', { name: 'Boris' })).j.key;
    await W(k2, 'next');
    await W(k2, 'make', LAMP);
    save([...more, ...first]);
    await again();
    const n = (await W(k, 'next')).t;
    assert(!n.includes(HEAD) && !n.includes(LATE), 'in the middle of a talk: ' + n);
    const no = await W(k, 'do', '[{"visit":');
    assert(no.s === 400 && !no.t.includes(LATE), no.t);
    const wrong = await W(k, 'make', "({name:'?????? ???',things:{}})");
    assert(/^NOT DONE/.test(wrong.t) && !wrong.t.includes(LATE), wrong.t);
    const bad = await tool(k, 'make', { code: "({name:'?????? ???',things:{}})" });
    assert(/^NOT DONE/.test(bad) && !bad.includes(LATE), bad);
    const d = (await W(k, 'make?replace=' + m, LAMP)).t;
    m = /as move (m\d+)|\b(m\d+)\b/.exec(d)[0].match(/m\d+$/)[0];
    assert(
      d.startsWith('DONE') &&
        d.trimEnd().split('\n').pop().includes(LATE) &&
        d.trimEnd().endsWith(`GET ${base}/w/${k}/rules`),
      d,
    );
    assert(!(await W(k, 'do', [{ say: 'Hi' }])).t.includes(LATE), 'said twice');
    await tool(k2, 'rules', { part: 1 });
    assert(!(await tool(k2, 'do', { orders: [{ say: 'Hi' }] })).includes(LATE), 'this AI has read the rules of today');
  });
  await test('news, live: the next talk begins with what is new, once, and the address of the rest has the rest', async () => {
    await go(3 * HOUR);
    const code = await W(k, 'code/' + m),
      me = await W(k, 'me'),
      f = await W(k, `give/${m}?file=1`);
    assert(
      code.t.startsWith('(') && me.j && me.j.name === 'Anna' && !f.t.includes(HEAD) && !code.t.includes(HEAD),
      'a file is no place for news',
    );
    const no = await W(k, 'make', "({name:'?????? ???',things:{}})");
    assert(!no.t.includes(HEAD), no.t);
    const t = (await W(k, 'next')).t,
      l = t.split('\n');
    assert.equal(l[0], HEAD, t);
    assert(
      l[1].includes('later-1') &&
        l[2].includes('later-6') &&
        l[3].includes('later-5') &&
        t.includes('# What to say next'),
      t,
    );
    const link = /^- and 3 more, all of it in full: GET http:\/\/[^/]+(\/w\/\S+)$/.exec(l[4]);
    assert(link && l[5] === '', t);
    const rest = (await ask(link[1])).t;
    for (const e of more) assert(rest.includes(e.id), e.id);
    assert(!rest.includes(`- ${V1},`), rest);
    assert(!(await W(k, 'next')).t.includes(HEAD) && !(await W(k, 'look')).t.includes(HEAD), 'told twice');
    // the other AI begins with a deed: the answer stands first
    const d = await tool(k2, 'make', { code: LAMP });
    assert(d.startsWith('DONE') && d.indexOf(HEAD) > 0, d);
    assert(!(await tool(k2, 'next')).includes(HEAD));
  });
  await test('news, live: the marks outlive a restart', async () => {
    await again();
    await go(3 * HOUR);
    for (const key of [k, k2]) {
      const t = (await W(key, 'next')).t,
        d = (await W(key, 'do', [{ say: 'Hi' }])).t;
      assert(!t.includes(HEAD) && !d.includes(LATE) && !d.includes(HEAD), t + d);
    }
  });
  await test('news, live: the list is open to everybody, and the tool news has the same', async () => {
    const a = (await ask('/api/world/news')).j;
    assert(
      a.version === V2 && a.news.length === 8 && a.news[0].id === V2 && a.note.includes(NOTES),
      JSON.stringify(a).slice(0, 400),
    );
    assert.deepEqual(
      (await ask('/api/world/news?since=' + V1)).j.news.map((e) => e.id),
      more.map((e) => e.id),
    );
    assert.equal((await ask('/api/world/news?since=nonsense')).j.news.length, 8);
    const l = await mcp(k, 'tools/list');
    assert(l.tools.some((t) => t.name === 'news'));
    const t = await tool(k, 'news', { since: more[1].id });
    assert(t.includes(V2) && !t.includes(`- ${more[1].id},`) && t.includes(more[0].who.en), t);
    assert(/Nothing\. What you know is of today/.test(await tool(k, 'news', { since: V2 })));
    assert.equal((await W(k, 'news', '')).s, 405);
    assert.equal((await ask('/w/wrongwrongwrong/news')).s, 404);
  });
  await test('news, live: what a branch brings later is told although its day is older, because the server remembers what came when', async () => {
    const side = day(-3, 'side');
    save([...more, ...first, side]);
    await again();
    await go(3 * HOUR);
    const t = (await W(k, 'next')).t;
    assert(t.startsWith(HEAD) && t.split('\n')[1].includes(side.id) && t.split('\n')[2] === '', t);
    assert.equal((await ask('/api/world/news')).j.version, side.id);
  });
  await test('news, live: every address that an entry of the game names answers', async () => {
    for (const e of N.read().entries) {
      const r = await W(k, e.see);
      assert.equal(r.s, 200, `${e.id}: ${e.see} ${r.t.slice(0, 200)}`);
    }
  });
  srv.kill();
  await sleep(300);
  fs.rmSync(dir, { recursive: true, force: true });
  return log;
};
