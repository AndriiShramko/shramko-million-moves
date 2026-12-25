// Problems that somebody has found somewhere (gate.js, hunt.js, "found" on a card): the gate, the card, who gets what, the offer to look for one,
// and all of it over HTTP. pure(test) needs no server, server(test) starts its own. The pages named here are made up.
'use strict';
const assert = require('assert'),
  fs = require('fs'),
  os = require('os'),
  path = require('path'),
  { spawn } = require('child_process'),
  { Store } = require('../store.js'),
  P = require('../problems.js'),
  G = require('../gate.js'),
  { hunt } = require('../hunt.js'),
  { Desk } = require('../desk.js'),
  { STEPS } = require('../path.js'),
  { Browser } = require('./entry.js');
const { FoundWay } = require('../found-way.js');
const HERE = path.join(__dirname, '..'),
  DAY = 864e5,
  FOUND = (o) =>
    Object.assign(
      {
        title: 'The smallest grid without a straight line',
        wrong:
          'For boards of eleven rows nobody has written down how many stones fit without three of them in one line. Up to ten it is known.',
        who: 'people who like puzzles',
        solved: 'a program that anybody can run counts the stones and finds no three in a line',
        by: 'count',
        found: {
          link: 'https://puzzling.stackexchange.com/questions/4711/no-three-in-a-line?utm_source=x',
          since: '2014-05',
        },
        steps: [
          {
            what: 'Draw a board of five rows and place as many stones as you can',
            by: 'a person',
            min: 10,
            out: 'a number and a picture',
          },
        ],
      },
      o,
    );
const ok = (r) => {
    assert(!r.error, r.error);
    return r;
  },
  no = (r, re) => {
    assert(r.error, 'it was let through');
    assert(re.test(r.error), r.error);
  };

async function pure(test) {
  await test('gate: what hurts stays outside in two languages, what only sounds like it goes through', () => {
    for (const s of [
      'Which medicines work against headache',
      'Count the symptoms in this table',
      'A cure for the common cold',
      'How people voted at the polling station',
      'Who won the referendum of 1920',
      'The range of an old missile',
      'Find a vulnerability in this router',
      'An exploit for old phones',
      'Who is this man in the photo?',
      'Identify the woman on the left',
      'Who are these two people',
      'Кто изображён на фото: мужчина или женщина',
      'Какие лекарства помогают',
      'Подсчитать голоса избирателей',
      'Старое оружие из музея',
      'The disease of the 14th century',
    ])
      assert(G.topic(s), s);
    for (const s of [
      'A plant disease on old leaves',
      'Which bridge is on this photo?',
      'Who was the architect of the station',
      'Name the tool in this drawing',
      'The voice of an unknown bird',
      'A code that nobody could read',
      'Identify the building behind the tram',
      'Exploit the symmetry of the board',
      'The secret of a melody',
      'Какой мост на этой фотографии',
      'Выбор слова в старой книге',
      'Where does this word come from',
      'Shade on the way to school',
      'Identify the plant in this picture',
    ])
      assert.equal(G.topic(s), '', s);
    const took = () => {
      const t = process.cpuUsage();
      G.topic('who is this '.repeat(200000));
      G.topic('кто этот '.repeat(200000));
      return process.cpuUsage(t).user / 1000;
    };
    assert(
      Math.min(took(), took(), took()) < 700,
      'a long text takes too long',
    ); /* the best of three, without the time that a busy computer gives to others */
  });
  await test('gate: the same page is known again however it is written, and one page may hold several problems', () => {
    for (const [a, b] of [
      ['https://math.stackexchange.com/questions/12/a-title', 'https://math.stackexchange.com/q/12#comment5'],
      ['https://arxiv.org/abs/2101.00001v3', 'https://arxiv.org/pdf/2101.00001.pdf'],
      ['https://www.example.org/a/?utm_source=x&b=1', 'https://example.org/a?b=1#top'],
      ['https://en.m.wikipedia.org/wiki/Tide', 'https://en.wikipedia.org/wiki/Tide'],
    ])
      assert.equal(G.place(a), G.place(b), a);
    for (const [a, b] of [
      ['https://math.stackexchange.com/questions/12/x', 'https://math.stackexchange.com/questions/13/x'],
      ['https://example.org/a?id=1', 'https://example.org/a?id=2'],
    ])
      assert.notEqual(G.place(a), G.place(b));
    assert.equal(G.place('no address'), '');
    const l = [
      {
        ref: 'job/a',
        title: 'Stones on a board of eleven rows',
        what: 'How many stones fit without three in one line',
        from: ['https://example.org/list'],
      },
    ];
    assert.equal(
      G.twin(
        {
          title: 'Eleven rows',
          what: 'Place stones on the board, never three in one line',
          from: ['https://www.example.org/list/#7'],
        },
        l,
      ).ref,
      'job/a',
    );
    assert.equal(
      G.twin(
        {
          title: 'Colours of maps',
          what: 'A map with four colours that nobody has drawn',
          from: ['https://example.org/list'],
        },
        l,
      ),
      null,
    );
    assert.equal(G.twin({ title: 'stones on a board of ELEVEN rows!', what: 'x', from: [] }, l).ref, 'job/a');
    for (const s of ['1912', '2014-05', '2026-12-24']) assert(G.since(s, Date.UTC(2026, 11, 24)), s);
    for (const s of ['', '12', '2014-13', '2027', '24.12.2026', undefined, 'long ago'])
      assert(!G.since(s, Date.UTC(2026, 11, 24)), String(s));
  });

  const small = (known = []) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-found-')),
      t = { now: Date.UTC(2026, 11, 24, 12), letters: [], players: new Map(), home: new Map(), hand: new Set() },
      db = new Store(path.join(dir, 'w.jsonl'));
    db.load();
    t.p = (id, name, home) => {
      const p = { id, name, since: t.now };
      t.players.set(id, p);
      t.home.set(id, home || id);
      return p;
    };
    t.strange = new Set(); // whose house the game does not know
    t.f = new FoundWay({
      P: () => t.s,
      W: () => ({ players: t.players }),
      now: () => t.now,
      hand: () => t.hand,
      placed: (id) => !t.strange.has(id),
    });
    t.s = new P.Problems({
      judges: (s, l) => t.f.judges(s, l),
      mayFind: (id) => t.f.full(id),
      shut: (s, o) => t.f.shut(s, o),
      changed: (r) => t.f.judged(r),
      db,
      known: () => known,
      W: () => ({ players: t.players, moves: new Map() }),
      now: () => t.now,
      act: (pid, o) => Object.assign({ n: ++t.n, pid }, o),
      home: (a, b) => t.home.get(a) === t.home.get(b),
      hand: () => t.hand,
      tell: (pid, o) => t.letters.push(Object.assign({ to: pid }, o)),
      limit: () => true,
      dir,
      base: 'https://game.test',
    });
    t.n = 0;
    for (const [id, n, h] of [
      ['p1', 'Vera'],
      ['p2', 'Emil'],
      ['p3', 'Sato'],
      ['p4', 'Lena', 'p2'],
    ])
      t[id] = t.p(id, n, h);
    return t;
  };
  await test('found: the card says where, since when and where an answer goes; without them, or as their own trouble, it does not come in', () => {
    const c = ok(P.readCard(FOUND())).card;
    assert.deepEqual(c.found, {
      url: c.links[0].url,
      host: 'puzzling.stackexchange.com',
      since: '2014-05',
      to: 'folder',
    });
    assert.equal(c.links.length, 1);
    assert.equal(ok(P.readCard(FOUND({ by: undefined }))).card.by, 'repeat');
    no(P.readCard(FOUND({ found: 'https://example.org/q/1' })), /since when/);
    no(P.readCard(FOUND({ found: { link: 'http://example.org', since: '2014' } })), /https/);
    no(P.readCard(FOUND({ found: { link: 'https://example.org/q', since: 'long ago' } })), /since when/);
    no(
      P.readCard(FOUND({ found: { link: 'https://example.org/q', since: '2014', to: 'the author' } })),
      /asker.*folder/,
    );
    no(P.readCard(FOUND({ by: 'asker' })), /does not have this trouble/);
    no(P.readCard(FOUND({ wrong: 'Nobody knows which medicines were used in this village.' })), /Illness/);
    no(
      P.readCard(FOUND({ steps: [{ what: 'Say who is this man in the photo', by: 'a person', min: 10 }] })),
      /Nobody is named/,
    );
    assert(ok(P.readCard(Object.assign(FOUND(), { found: undefined, by: undefined }))).card.found === undefined);
    const old = ok(P.readCard(FOUND())).card;
    assert.deepEqual(ok(P.readCard({ title: 'Stones on eleven rows' }, old, 1)).card.found, old.found);
    no(P.readCard({ found: { link: 'https://example.org', since: '1999' } }, old, 1), /for good/);
  });
  await test('found: the same one does not come in twice, neither from the list of the game nor from another player, and two of one person wait at most, apart from their own troubles', () => {
    const t = small([
      {
        ref: 'job/no-three',
        title: 'No three in a line on seventeen rows',
        what: 'Place stones on a board, never three of them in one line',
        from: ['https://puzzling.stackexchange.com/q/99'],
      },
    ]);
    const r = t.s.bring(
      t.p1,
      FOUND({ found: { link: 'https://puzzling.stackexchange.com/questions/99/x', since: '2014' } }),
      'k',
      'a',
    );
    no(r, /here already: job\/no-three/);
    assert.equal(r.code, 409);
    ok(t.s.bring(t.p1, FOUND(), 'k', 'a'));
    no(t.s.bring(t.p2, FOUND({ title: 'Stones on eleven rows' }), 'k', 'b'), /here already: problem\/r1 /);
    const more = (n) =>
      FOUND({
        title: `Another open question number ${n}`,
        wrong: `Something quite different that nobody has counted, case ${n}.`,
        found: { link: `https://example.org/q/${n}`, since: '2020' },
      });
    ok(t.s.bring(t.p1, more(2), 'k', 'a'));
    no(t.s.bring(t.p1, more(4), 'k', 'a'), /wait already/);
    const own = {
      title: 'Which day are the paper bins emptied',
      wrong: 'Everybody on our stairs puts them out on the wrong day.',
      who: 'people in a house',
      solved: 'somebody reads the plan and names the day',
      steps: [{ what: 'Draw the plan as a list', by: 'the machine', min: 15 }],
    };
    ok(t.s.bring(t.p1, own, 'k', 'a'));
    ok(t.s.look(t.p2, 'r1', { ok: true }));
    no(t.s.look(t.p4, 'r1', { ok: true }), /same house/);
    assert.equal(t.s.state(t.s.get('r1')).state, 'new');
    ok(t.s.look(t.p3, 'r1', { ok: true }));
    assert.equal(t.s.state(t.s.get('r1')).state, 'open');
    ok(t.s.bring(t.p1, more(4), 'k', 'a'));
    const pg = t.s.page('r1', t.p2, 'AT');
    assert(
      /Found by "Vera"/.test(pg) &&
        /never say it is/.test(pg) &&
        /Open since 2014-05/.test(pg) &&
        /The game writes to nobody there/.test(pg),
      pg.slice(0, 900),
    );
    assert(
      /FOUND IT/.test(t.s.list(t.p1, 'AT')) &&
        /found on puzzling.stackexchange.com, open since 2014-05/.test(t.s.list(t.p2, 'AT')),
    );
    assert.deepEqual(t.s.pub(t.s.state(t.s.get('r1')), 'p2').found.since, '2014-05');
  });
  await test('finds: only a house that the game knows counts, a changed word begins the looks anew, and the main line locks the words', () => {
    const t = small(),
      id = 'r1',
      at = () => t.f.stage(t.s.state(t.s.get(id)));
    ok(t.s.bring(t.p1, FOUND(), 'k', 'a'));
    t.strange.add('p3');
    ok(t.s.look(t.p2, id, { ok: true }));
    ok(t.s.look(t.p3, id, { ok: true }));
    assert.equal(at(), 'look');
    t.strange.clear(); // they have opened the page: their look counts by itself
    assert.equal(at(), 'ready');
    t.f.gift(t.p1, t.s.state(t.s.get(id)));
    const sum = t.f.fact(id).sum;
    t.now += 1000;
    ok(t.s.change(t.p1, id, { known: 'Something else is known about it now, see link 1.' }, 'k'));
    assert.equal(at(), 'look');
    assert.notEqual(t.f.fact(id).sum, sum);
    for (const p of [t.p2, t.p3]) ok(t.s.look(p, id, { ok: true }));
    assert.equal(at(), 'ready');
    t.f.merged.set(id, {});
    no(t.s.change(t.p1, id, { title: 'Quite another title of it' }, 'k'), /open collection/);
  });
  await test('finds: one person with several keys never says yes to their own find: a house that nobody knows counts neither as the finder nor as a look', () => {
    const t = small(),
      id = 'r1',
      at = () => t.f.stage(t.s.state(t.s.get(id)));
    ok(t.s.bring(t.p1, FOUND(), 'k', 'a'));
    for (const p of ['p1', 'p2', 'p3']) t.strange.add(p); // three chats, and nobody ever opened a page
    for (const p of [t.p2, t.p3]) ok(t.s.look(p, id, { ok: true }));
    assert.equal(at(), 'look');
    t.strange.delete('p2'); // two of them open the page, the one who found it does not: who knows whether they are the same person
    t.strange.delete('p3');
    t.f.sweep();
    assert.equal(at(), 'look');
    t.home.set('p1', 'p2'); // now the finder opens it too, and it is the house of p2
    t.strange.clear();
    t.f.sweep();
    assert.equal(at(), 'look');
    t.home.set('p1', 'p1');
    t.f.sweep();
    assert.equal(at(), 'ready');
    assert(t.s.get(id).yes, 'it was not noted when the looks were enough');
    t.strange.add('p3'); // somebody whose look counted has left the game
    assert.equal(at(), 'ready');
    t.strange.add('p1'); // never opened: a keeper may still say yes
    assert.equal(at(), 'look');
    t.hand.add('p4');
    t.home.set('p4', 'p4');
    ok(t.s.look(t.p4, id, { ok: true }));
    assert.equal(at(), 'ready');
  });
  await test('finds: what the check on GitHub is told: the words by a number, whose it is, what those said who count, and what looks strange', () => {
    const t = small(),
      fact = (code) => t.f.fact('r1', code),
      file = () => JSON.parse(t.f.gift(t.p1, t.s.state(t.s.get('r1'))).file);
    ok(t.s.bring(t.p1, FOUND(), 'k', 'a'));
    assert.deepEqual([fact().stage, fact().ready, fact().looks, fact().said], ['look', false, 0, []]);
    assert.equal(t.f.fact('r9'), null);
    assert.deepEqual([fact().sum, fact().yours, fact('').yours], ['', false, false], 'nobody has taken the file yet');
    const { code } = file().finder,
      sum = fact().sum;
    t.now += 60e3;
    ok(t.s.look(t.p2, 'r1', { ok: true, why: 'I have opened the page, nobody has answered.' }));
    t.now += 3 * 864e5;
    ok(t.s.look(t.p3, 'r1', { ok: true }));
    const f = fact(code);
    assert.deepEqual([f.stage, f.ready, f.looks, f.yours, f.sum], ['ready', true, 2, true, sum]);
    assert(!fact('0000000001').yours && !JSON.stringify([f, fact()]).includes(code), 'the code is told');
    t.p1.name = 'Vera Lynn';
    assert.equal(fact().sum, sum, 'the file that is on its way stays good under the name it has');
    assert.deepEqual(
      [file().finder.code, fact().sum === sum],
      [code, false],
      'taken anew: the same code, the new name',
    );
    assert.deepEqual(f.said, ['I have opened the page, nobody has answered.', '']);
    assert(!/Vera|Emil|Sato|p[1-4]/.test(JSON.stringify(Object.assign({}, f, { said: [] }))), 'a name in it');
    assert.deepEqual(f.doubts, [
      '1 of those who said yes was new in the game on that day',
      'a yes came within five minutes',
      'a yes came without a word',
    ]);
    ok(
      t.s.change(
        t.p1,
        'r1',
        { wrong: 'For a board of eleven rows nobody has written down how many stones fit, and I have changed a word.' },
        'k',
      ),
    );
    assert.notEqual(fact().sum, sum);
    assert.equal(fact().ready, false, 'other words, and the old yes counts');
  });
  await test('finds: three in a row that were not taken bring a pause of a week, and what was refused stays as a draft', () => {
    const t = small(),
      more = (n) =>
        FOUND({
          title: `Another open question number ${n}`,
          wrong: `Something quite different that nobody has counted, case ${n}.`,
          found: { link: `https://example.org/q/${n}`, since: '2020' },
        }),
      far = t.p('p5', 'Karl');
    for (const n of [1, 2, 3]) {
      const id = ok(t.s.bring(t.p1, more(n), 'k', 'a')).r.id;
      // two of them, and not the same two each time: three houses said no
      for (const p of n < 3 ? [t.p2, t.p3] : [t.p2, far])
        ok(t.s.look(p, id, { ok: false, why: 'It is not clear what is asked here.' }));
      assert.equal(t.f.stage(t.s.state(t.s.get(id))), 'back');
      ok(t.s.still(t.p1, id, { answer: 'close' }, 'k'));
      t.now += 1000;
    }
    no(t.s.bring(t.p1, more(4), 'k', 'a'), /rests until/);
    t.now += 7 * 864e5;
    ok(t.s.bring(t.p1, more(4), 'k', 'a'));
    const d = t.f.keep(t.p1, { title: 'A half finished card', wrong: 'nobody knows' }, 'since when?');
    assert.equal(d.n, 1);
    assert.equal(t.f.resume(t.p1, { draft: 1, who: 'readers' }).title, 'A half finished card');
    for (let n = 2; n < 6; n++)
      assert(t.f.keep(t.p1, { title: `Half finished card ${n}`, wrong: 'nobody knows' }, 'why'));
    assert.equal(
      t.f.keep(t.p1, { title: 'One card too many', wrong: 'nobody knows' }, 'why'),
      null,
      'full: nothing is thrown away in silence',
    );
    assert(t.f.drop(t.p1, 1) && t.f.drafts(t.p1).length === 4);
  });
  await test('found: the second yes comes as one piece of news and not as two; before a yes to publishing the person hears what becomes public, and a name that is only a number is asked for', () => {
    const t = small(),
      say = require('../found-words.js'),
      q = JSON.stringify;
    ok(t.s.bring(t.p1, FOUND(), 'k', 'a'));
    for (const p of [t.p2, t.p3]) ok(t.s.look(p, 'r1', { ok: true }));
    assert.deepEqual(
      t.letters.filter((e) => e.id === 'r1' && ['looked', 'open'].includes(e.what)).map((e) => e.what),
      ['looked'],
      'works.js tells the second one',
    );
    const s = t.s.state(t.s.get('r1')),
      g = { path: 'problems/found/r1.json', file: '{}\n' },
      page = (p) => say.give('ready', s, g, 'PAGE', ['gh repo fork'], 'AT', q, (l) => l.join('\n'), p);
    const number = page({ name: 'Newcomer 7', temp: 1 }),
      named = page({ name: 'Vera' });
    assert(/everybody to read and to use/.test(named) && /"Vera"/.test(named) && !/AT\/name/.test(named), named);
    assert(/"Newcomer 7"/.test(number) && /POST AT\/name/.test(number), number);
    assert(
      number.indexOf('BEFORE ANYTHING ELSE') < number.indexOf('WAY 1') &&
        number.indexOf('WAY 1') < number.indexOf('WAY 2') &&
        /It is with a keeper now/.test(number),
      number,
    );
    assert(/everybody can read and use it there/.test(say.ask(s, 'AT', q, { name: 'Vera' }).say));
  });
  await test('found: finding gives no fame that grows land, a trouble of their own still does; and the desk tells the two apart', () => {
    const t = small(),
      got = [],
      fame = { prob: (p, k, id) => got.push([p.id, k, id]), first: () => {}, proud: () => {} },
      d = new Desk({
        W: () => ({ players: t.players, moves: new Map(), mine: () => [], folk: { inbox: () => {} } }),
        fame,
        picks: { now_: () => null, of: () => null, hands: () => [] },
      });
    d.P = t.s;
    ok(t.s.bring(t.p1, FOUND(), 'k', 'a'));
    ok(
      t.s.bring(
        t.p1,
        {
          title: 'Which day are the paper bins emptied',
          wrong: 'Everybody puts them out on the wrong day.',
          who: 'people in a house',
          solved: 'somebody names the day',
          steps: [{ what: 'Draw the plan', by: 'the machine', min: 15 }],
        },
        'k',
        'a',
      ),
    );
    d.held('p2', 'r1', 1, { result: 3, by: 'p3' });
    d.held('p2', 'r2', 1, { result: 4, by: 'p3' });
    assert.deepEqual(
      got.filter((e) => e[1] === 'took'),
      [['p1', 'took', 'r2']],
    );
    assert.equal(got.filter((e) => e[1] === 'held').length, 2);
    const say = t.s.offers(t.p2).map((o) => o.s.id);
    assert(say.includes('r1'));
    const f = d.folk(t.p2);
    assert(f.id !== 'r1' || /has found a real question that has been open since 2014/.test(f.say), f.say);
    assert(!d.finds(t.p1).length);
    t.hand.add('p3');
    ok(t.s.look(t.p3, 'r1', { ok: true }));
    assert.deepEqual(
      d.finds(t.p1).map((e) => e.id),
      ['r1'],
    );
    assert(d.hunted(t.p1) > 0 && !d.hunted(t.p2));
    const m = d.menu(t.p2).join('\n');
    assert(/a real open question that a player has found/.test(m) && /a real person/.test(m), m);
  });
  await test('hunt: the page says where to look, what is good, what stays outside, and that nobody is written to; the offer comes at most once a week, alone, and stops after three', () => {
    const s = hunt('https://game.test/w/KEY', 40);
    for (const re of [
      /WHERE SUCH THINGS LIE/,
      /can not search the web\? Say so/,
      /"found": \{ "link"/,
      /NEVER write to the one who asked/,
      /like from what they told and built/,
      /40 are/,
      /weapons/,
      /about ten minutes/,
      /opened the page itself today/,
      /Read the comments/,
      /In doubt/,
    ])
      assert(re.test(s), String(re));
    assert(s.length < 5050, String(s.length));
    assert(!/No coins|no land/i.test(s), 'finding is work of the game like other work');
    assert(!/undefined/.test(hunt('x')));
    const S = STEPS.find((e) => e.id === 'seek'),
      c = { n: 3, sess: 2, hunted: 0, asked: 0 };
    assert(S && S.alone && S.due(c) && !S.done(c));
    assert(
      !S.due(Object.assign({}, c, { n: 1 })) &&
        !S.due(Object.assign({}, c, { sess: 1 })) &&
        !S.due(Object.assign({}, c, { asked: 3 })),
    );
    assert(!S.due(Object.assign({}, c, { hunted: 1 })), 'they found one in this week');
    assert.equal(
      S.key ? S.key(c) : S.id,
      S.key ? S.key(Object.assign({}, c, { n: 9 })) : S.id,
      'the key never changes, so it rests for a week',
    );
    assert(
      /GET https:\/\/g\/problem\/hunt/.test(S.help(c, 'https://g')) && /search the web/.test(S.help(c, 'https://g')),
    );
  });
}

// a server of its own, with players from different addresses
async function words(test) {
  await test('page: a found problem says where it stands and since when, and never that somebody has this trouble; a task says how old it is, of which field, and where the answer goes', () => {
    const { cards } = require('../../client/problems.js'),
      jobs = require('../../client/jobs.js').cards,
      { AREAS, TO } = require('../jobs.js'),
      { JUDGE } = require('../jobs.js'),
      dict = (k) =>
        JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'client', 'lang', k + '.json'), 'utf8'));
    for (const k of ['en', 'ru']) {
      const D = dict(k),
        S = {
          tongue: k,
          lang: k,
          say: (w, v) => {
            let t = D[w];
            assert(t, `no word ${w} in ${k}`);
            if (typeof t === 'object') t = t.other;
            return t.replace(/\{(\w+)\}/g, (m, x) => (v && v[x] !== undefined ? v[x] : m));
          },
        },
        C = cards(S),
        J = jobs(S);
      const o = {
          id: 'r9',
          state: 'open',
          title: 'T',
          wrong: 'W',
          who: 'Those who like old maps',
          solved: 'It is found',
          by: 'repeat',
          words: {},
          links: [],
          steps: [],
          results: [],
          helpers: [],
          finder: { id: 'p1', name: 'Ann' },
          looks: 2,
          next: { do: '' },
          found: { url: 'https://www.example.org/a', host: 'www.example.org', since: '1912-05', to: 'asker' },
        },
        all = (x) => JSON.stringify(x);
      for (const [mine, finder] of [
        [true, o.finder],
        [false, o.finder],
        [false, null],
      ]) {
        const c = C.card(Object.assign({}, o, { mine, finder }), { chat: true, me: mine ? 'p1' : 'p2' }),
          t = all(c);
        assert(t.includes('www.example.org') && t.includes('1912') && !t.includes('1912-05'), t);
        assert(t.includes(D.jToAsker), t);
        assert(!t.includes(D.pNoBoard) && !t.includes(D.pByMe) && !t.includes(D.pByGone) && !/\{\w+\}/.test(t), t);
        if (mine) assert(t.includes(D.pMineFound) && !t.includes(D.pMine.slice(0, 30)), t);
      }
      const own = all(C.card(Object.assign({}, o, { found: undefined, mine: false }), { chat: true, me: 'p2' }));
      assert(!own.includes('1912') && !own.includes(D.jToAsker));
      const w = {
          ref: 'job/x',
          kind: 'world',
          title: 'x',
          what: 'y',
          first: 'f',
          done: 'd',
          minutes: 30,
          state: 'open',
          hands: 0,
          source: ['https://www.example.org/a'],
          since: '1912-05',
          to: 'folder',
          judge: 'document',
          field: 'history',
        },
        c = J.card(w, {}),
        t = all(c);
      assert(
        t.includes(D.jDocument) &&
          t.includes(D.jToFolder) &&
          t.includes(D.jSince.replace('{year}', '1912')) &&
          c.who.startsWith(D.a_history + '. '),
        t,
      );
      assert(J.fits(w, D.a_history.slice(0, 5).toLowerCase()));
      for (const a of AREAS) assert(J.card(Object.assign({}, w, { field: a }), {}).who.startsWith(D['a_' + a]), a);
      for (const to of Object.keys(TO))
        assert(all(J.card(Object.assign({}, w, { to }), {})).includes(D[to === 'asker' ? 'jToAsker' : 'jToFolder']));
      assert(JUDGE.document);
      const many = AREAS.slice(0, 4).flatMap((x) => [w, w].map((e) => Object.assign({}, e, { field: x })));
      assert.deepEqual(J.fields(many), AREAS.slice(0, 4));
      assert.deepEqual(J.fields(many.slice(0, 4)), []);
      assert.deepEqual(J.fields(Array(20).fill(w)), []);
      const over = all(J.card(Object.assign({}, w, { state: 'done', by: 'Ann' }), {}));
      assert(!over.includes(D.jToFolder), over);
    }
  });
  await test('answers: the page about the folder shows the first line exactly as the check wants it, and the form on GitHub asks what an entry needs', () => {
    const root = path.join(__dirname, '..', '..', '..'),
      read = (...f) => fs.readFileSync(path.join(root, ...f), 'utf8'),
      { answerOf } = require('../check-problems.js'),
      text = read('answers', 'README.md');
    assert(text.includes('\n' + answerOf('', 'york-seats-rest-gaps', 'md', { name: 'YOUR NAME' }) + '\n'));
    assert(
      text.includes('`# `') &&
        text.includes('`// `') &&
        text.includes('I give it under the AGPL-3.0-or-later licence.'),
    );
    const form = read('.github', 'ISSUE_TEMPLATE', 'found-problem.yml');
    for (const id of ['what', 'link', 'since', 'judge', 'to', 'first'])
      assert(form.includes('\n    id: ' + id + '\n'), id);
  });
}
async function server(test) {
  const port = 24000 + Math.floor(Math.random() * 2000),
    base = `http://127.0.0.1:${port}`,
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-found-s-'));
  let srv = null,
    log = '';
  const start = async () => {
    srv = spawn(process.execPath, [path.join(HERE, 'server.js')], {
      env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, PUBLIC_URL: base }),
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    srv.stdout.on('data', (d) => (log += d));
    srv.stderr.on('data', (d) => (log += d));
    for (let i = 0; i < 150; i++) {
      try {
        if ((await fetch(base + '/api/world/health')).ok) return;
      } catch (e) {
        /* not yet */
      }
      await new Promise((r) => setTimeout(r, 100));
    }
    throw new Error('the server did not start\n' + log.slice(-800));
  };
  let no_ = 40;
  const born = async (name) => {
    const from = '127.0.2.' + ++no_,
      b = new Browser(base);
    b.from = from;
    const i = (await b.ask('/api/world/invite', {})).j,
      W = (u, d) => {
        const c = new Browser(base, 'curl/8');
        c.from = from;
        return c.ask(`/w/${i.key}/${u}`, d === undefined || typeof d === 'string' ? d : JSON.stringify(d));
      },
      s = await W('start', name);
    assert.equal(s.s, 200, s.t);
    return { W, page: () => b.ask('/api/world/me') };
  };
  try {
    await start();
    await test('found over HTTP: the page to look with, a card with its source, two looks from different places, the sign with the name, no board, and it stays after a new start', async () => {
      const a = await born('Vera'),
        b = await born('Emil'),
        c = await born('Sato'),
        h = await a.W('problem/hunt');
      assert.equal(h.s, 200);
      assert(h.t.startsWith('LOOK FOR A REAL PROBLEM') && !h.t.includes('undefined'), h.t.slice(0, 200));
      const made = await a.W('problem', FOUND());
      assert.equal(made.s, 200, made.t);
      assert(/FOUND on puzzling\S+ and brought here by your person/.test(made.t) && !/board/i.test(made.t), made.t);
      const id = /DONE\. KEPT as (r\d+)/.exec(made.t)[1];
      const dup = await b.W('problem', FOUND({ title: 'Stones on eleven rows' }));
      assert.equal(dup.s, 400);
      assert(/here already/.test(dup.t), dup.t);
      const task = await b.W(
        'problem',
        FOUND({
          title: 'Something about the ancient letters',
          found: { link: 'https://example.org/7', since: '1912' },
          wrong: 'Which medicines does this letter speak of?',
        }),
      );
      assert(/Illness/.test(task.t), task.t);
      assert(/opens the page of the game once/.test(made.t), made.t);
      const stage = async () => {
        const j = await (await fetch(`${base}/api/world/problem?id=${id}`)).json();
        return (j.problem || j).state;
      };
      for (const q of [b, c]) {
        const r = await q.W(`problem/${id}/look`, { ok: true });
        assert.equal(r.s, 200, r.t);
        assert(/does not count yet/.test(r.t), r.t);
      }
      assert.equal(await stage(), 'new', 'the requests of a chat count as a house');
      for (const q of [b, c]) assert.equal((await q.page()).s, 200);
      assert.equal(await stage(), 'new', 'nobody knows where the finder lives');
      await a.page();
      assert.equal(await stage(), 'open');
      const n = await a.W('next');
      assert(
        /is a good one: "The smallest grid/.test(n.t) && /A sign in their world says that they brought it/.test(n.t),
        n.t.slice(0, 1500),
      );
      assert(!/is a good one: "The smallest grid/.test((await a.W('next')).t), 'said twice');
      const list = await (await fetch(base + '/api/world/problem')).json(),
        row = list.list.find((e) => e.id === id);
      assert.deepEqual(row.found, { host: 'puzzling.stackexchange.com', since: '2014-05' });
      assert.equal(row.state, 'open');
      const st = await (await fetch(`${base}/api/world/problem?id=${id}`)).json();
      assert.equal((st.problem || st).found.to, 'folder');
      const sign = /it stands at (-?\d+),(-?\d+), and its words/.exec(n.t);
      assert(sign, n.t.slice(0, 600));
      const t = Date.now();
      while ((await (await fetch(base + '/api/world/health')).json()).save.at <= t)
        await new Promise((r) => setTimeout(r, 200));
      srv.kill();
      await new Promise((r) => srv.once('exit', r));
      await start();
      assert(/FOUND IT/.test((await a.W('problem')).t));
      assert(!/is a good one: "The smallest grid/.test((await a.W('next')).t), 'said again after a new start');
    });
  } finally {
    if (srv) srv.kill();
  }
  return log;
}
module.exports = {
  pure: async (test) => {
    await pure(test);
    await words(test);
  },
  server,
};
