// A link to real work: a problem that somebody has brought, a task of the list, or all tasks of one size. Its head and its picture say what the card
// on the page says to everybody, in the language of the link, and nothing of one that was reported or taken back.
'use strict';
const assert = require('assert'),
  fs = require('fs'),
  path = require('path');
const { Words } = require('../words.js'),
  { Links } = require('../links.js'),
  Head = require('../doors/head.js'),
  { draw, W: WIDE, H: HIGH } = require('../postcard.js'),
  { ownServer } = require('./own-server.js'),
  { Browser } = require('./entry.js'),
  { inside } = require('./module.js');
const CLIENT = path.join(__dirname, '..', '..', 'client');
const meta = (html, k) =>
  ((new RegExp(`<meta (?:name|property)="${k}" content="([^"]*)">`).exec(html) || [])[1] || '').replace(/&amp;/g, '&');
const words = () => new Words(path.join(CLIENT, 'lang'));
const said = (e, lang) => {
  Head.meet({ links: null, words: words() });
  return Head.told(e, lang);
};
const par = (s) => new URLSearchParams(s);
// the desk and the world as links/work.js asks them, with one problem r1 of Anna. s: what is different about it
function desk(s) {
  const p = { id: 'p1', name: 'Anna' },
    all = {
      id: 'r1',
      state: 'open',
      by: 'p1',
      at: 1,
      reports: 0,
      card: {
        title: 'Which day are the bins emptied',
        wrong: 'Everybody puts them out on the wrong day (link 1).',
        who: 'people in a house',
        words: { ru: { title: 'В какой день вывозят бумагу', wrong: 'Все путают день.', who: 'соседям' } },
      },
      ...s,
    };
  return {
    P: {
      get: (id) => (id === 'r1' ? all : null),
      state: (r) => r,
      who: () => p,
      next: () => ({ do: 'take', x: { min: 15 } }),
    },
    stands: () => null,
  };
}
const links = (s, o) => new Links({ W: () => ({}), desk: () => desk(s), words, ...o });

exports.pure = async (test) => {
  await test('links to work: a problem says whether it is open, how long the next step takes and who brought it, in the language of the link', () => {
    const e = links().find(par('problem=r1&s=x')),
      en = said(e, 'en'),
      ru = said(e, 'ru');
    assert.equal(en.title, 'Open: Which day are the bins emptied');
    assert(
      /^A real problem, brought by Anna\. Next step: about 15 min, .*It helps: people in a house\./.test(en.about),
      en.about,
    );
    assert.equal(ru.title, 'Открыто: В какой день вывозят бумагу');
    assert(/примерно 15 мин.*соседям/.test(ru.about) && !/people|bins/.test(ru.about), ru.about);
    assert(/\/world\/\?problem=r1&hl=ru$/.test(ru.url), ru.url);
    assert(/\/card\/problem-r1\.png\?v=/.test(en.image) && /\/card\/problem-r1\.ru\.png\?v=/.test(ru.image), ru.image);
    assert.equal(Head.face(e, 'en').line, 'Open · about 15 min · brought by Anna');
    assert(!said({ ...e, helps: '' }, 'en').about.includes('(link'), 'the mark of a link is left in it');
    const solved = said(links({ state: 'solved' }).card('problem', 'r1'), 'en');
    assert(/^Solved: /.test(solved.title) && !/Next step/.test(solved.about), solved.about);
    const found = links({ card: { ...desk().P.get('r1').card, found: { host: 'example.org' } } }).card('problem', 'r1');
    assert(/^A real question from example\.org, found by Anna\./.test(said(found, 'en').about));
    assert([...said({ ...e, name: 'word '.repeat(40) }, 'ru').title].length <= 60);
  });
  await test('links to work: a problem that is hidden, taken back, reported once, or says what no stranger should read, has no head', () => {
    for (const state of ['hidden', 'gone', 'closed', 'back'])
      assert.equal(links({ state }).card('problem', 'r1'), null, state);
    assert.equal(links({ reports: 1 }).card('problem', 'r1'), null);
    assert.equal(links({ card: { title: 'Send me your password' } }).card('problem', 'r1'), null);
    for (const id of ['r2', 'r', '__proto__', 'm1']) assert.equal(links().card('problem', id), null, id);
    const l = links();
    l.report({ owner: 'p1' });
    assert.equal(l.card('problem', 'r1'), null, 'a reported person has a preview');
    assert.equal(new Links({ W: () => ({}) }).find(par('problem=r1')), null, 'before the problems are there');
  });
  await test('links to work: every sign of the words on a picture is in our letters, and a picture in Russian is another one', async () => {
    const { g } = require('../card-font.json'),
      { base } = words();
    let n = 0;
    for (const [lang, { words: w }] of Object.entries(base))
      for (const [k, v] of Object.entries(w))
        if (/^(?:hd_c_|hd_min|hd_hours|hd_jobs|c_j_for_)/.test(k))
          for (const ch of v.replace(/\{\w+\}| /g, '')) assert(++n && g[ch], `${lang} ${k}: no letter ${ch}`);
    assert(n > 300, 'only ' + n);
    const e = links().card('problem', 'r1');
    said(e, 'en');
    const [a, b, c] = [
      await draw(Head.face(e, 'en')),
      await draw(Head.face(e, 'ru')),
      await draw(Head.face({ ...e, name: 'word '.repeat(16) }, 'en')),
    ];
    for (const png of [a, b, c]) assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [WIDE, HIGH]);
    assert(!a.equals(b) && !a.equals(c));
    // a question that is too long for one line has its last words on the next one
    const long = (end) => draw(Head.face({ ...e, name: 'word '.repeat(12) + end }, 'en'));
    assert(!(await long('left')).equals(await long('right')), 'the end of the question is cut');
    // what stands on it is in its sign: another state or another Russian title is another picture
    const other = links({ state: 'solved' }).card('problem', 'r1'),
      card = desk().P.get('r1').card,
      ru = links({ card: { ...card, words: { ru: { ...card.words.ru, title: 'Другое' } } } }).card('problem', 'r1');
    assert.equal(new Set([e.sig, other.sig, ru.sig, links().card('problem', 'r1').sig]).size, 3);
  });
  await test('links to work: the links on the cards of the page carry the language and the kind', () => {
    const at = (lang) =>
      inside('address.js', { location: { origin: 'http://x' }, document: { documentElement: { lang } } }).address(
        'problem=r1',
        'problem',
      );
    assert.deepEqual(
      [at('ru'), at('pl')],
      ['http://x/world/?problem=r1&s=problem&hl=ru', 'http://x/world/?problem=r1&s=problem'],
    );
  });
  await test('links to work: whoever comes by a link to an inner world reads on the card of that world how one gets in', async () => {
    // everything that a file of the page brings from others, as something that does nothing, and what this check needs of it
    const given = (file, o) => {
      const text = fs.readFileSync(path.join(CLIENT, file), 'utf8'),
        all = {};
      for (const [, one, many] of text.matchAll(/^import (?:\* as (\w+)|\{([^}]*)\}) from/gm))
        if (one) all[one] = new Proxy({}, { get: () => () => {} });
        else for (const n of many.split(',')) if (n.trim()) all[n.trim().split(' as ').pop()] = () => {};
      return { ...all, ...o };
    };
    const open = [],
      win = { location: { search: '?in=p1' }, innerWidth: 9, innerHeight: 5, setTimeout, document: {} },
      app = { WD: new Map([['p1', { p: 'p1' }]]), race: { led: null }, look: () => {}, me: null },
      S = { shInner: 'This is a door' },
      cards = inside(
        'quiet-cards.js',
        win,
        given('quiet-cards.js', {
          app,
          S,
          quiet: {},
          P: new Map([['p1', { name: 'Anna' }]]),
          shared: (d) => d,
          open: (d) => open.push(d.text.join(', ')),
          C: { world: () => ({ text: ['about it'], links: [], lines: [], buttons: [] }) },
          point: async () => ({ may: {} }),
        }),
      );
    let kind = 'inner';
    const start = inside(
      'quiet-start.js',
      win,
      given('quiet-start.js', {
        app,
        S,
        PB: { came: async () => null },
        JB: { came: async () => null },
        SHARE: { came: async () => ({ kind, p: 'p1', x: 1, z: 1 }) },
        worldCard: cards.worldCard,
      }),
    ).start;
    await start();
    await new Promise(setImmediate);
    assert(open.length && open.every((t) => t === 'This is a door, about it'), open.join(' | '));
    open.length = 0;
    kind = 'world';
    await start();
    await new Promise(setImmediate);
    assert(open.length && open.every((t) => t === 'about it'), open.join(' | '));
  });
  await test('links to work: on a server, a problem with its board, a task and a list of tasks have a head and a picture; a report takes them away', async () => {
    const O = await ownServer();
    try {
      const b = new Browser(O.base),
        get = async (q) => (await fetch(`${O.base}/world/?${q}`)).text(),
        post = async (at, o) =>
          (await fetch(O.base + at, { method: 'POST', body: JSON.stringify(o), headers: { origin: O.base } })).text(),
        j = JSON.parse(await post('/api/world/join', { name: 'Clara Mond' })),
        r = await post(`/w/${j.key}/problem`, {
          title: 'Which day are the paper bins emptied',
          wrong:
            'The plan of the city has nine colours and everybody on our stairs puts the bins out on the wrong day.',
          who: 'people in a house with shared bins',
          solved: 'somebody on the stairs reads the new plan and names the right day at once',
          by: 'asker',
          steps: [{ what: 'Draw the plan of one street as a list', by: 'the machine', min: 15, out: 'a list of days' }],
        }),
        id = /\b(r\d+)\b/.exec(r)[1],
        general = await get(''),
        head = await get('problem=' + id);
      assert(/^Open: Which day/.test(meta(head, 'og:title')), meta(head, 'og:title') + r.slice(0, 300));
      const png = async (html) => {
        const a = await fetch(O.base + new URL(meta(html, 'og:image')).pathname);
        return [a.headers.get('content-type'), (await a.arrayBuffer()).byteLength > 5000];
      };
      assert.deepEqual(await png(head), ['image/png', true]);
      const list = (await b.ask('/api/world/jobs')).j.list.filter((e) => e.said && e.said.ru && /^job\//.test(e.ref)),
        one = list[0],
        job = await get(`job=${one.ref}&hl=ru`);
      assert(meta(job, 'og:title').startsWith('Открыто: ' + one.said.ru.title.slice(0, 15)), meta(job, 'og:title'));
      assert(/примерно \d+ (?:мин|ч)/.test(meta(job, 'og:description')), meta(job, 'og:description'));
      assert.deepEqual(await png(job), ['image/png', true]);
      const door = await get('job=job/find-a-problem&hl=ru');
      assert(/^Открыто: Найди/.test(meta(door, 'og:title')), meta(door, 'og:title'));
      const hour = await get('jobs=hour'),
        n = (await b.ask('/api/world/jobs')).j.times.hour;
      assert(
        /an hour/.test(meta(hour, 'og:title')) && meta(hour, 'og:description').includes(`Open now: ${n}.`),
        hour.slice(0, 900),
      );
      assert(/^Tasks for your AI ·/.test(meta(await get('jobs=what'), 'og:title')));
      for (const q of ['job=known/nothing', 'job=x', 'job=problem/' + id, 'problem=r999'])
        assert.equal(await get(q), general, q);
      // one address for one picture: no other word may order a drawing
      for (const f of ['problem-r999', `problem-${id}.pl`, `problem-${id}.en`, 'jobs-x.ru.ru', 'job-x'])
        assert.equal((await fetch(`${O.base}/api/world/card/${f}.png`)).status, 404, f);
      assert.deepEqual(
        fs
          .readdirSync(path.join(O.dir, 'cards'))
          .map((f) => f.replace(/\.[0-9a-f]{12}\.png$/, ''))
          .sort(),
        [`job-${one.ref.replace('/', '-')}.ru`, 'problem-' + id].sort(),
      );
      assert.equal((await b.ask('/api/world/link?problem=' + id)).s, 404);
      const o = JSON.parse(await post('/api/world/join', { name: 'Emil' })),
        z = await post(`/w/${o.key}/problem/${id}/report`, { why: 'rude' });
      assert(/^DONE/.test(z), z);
      assert.equal(await get('problem=' + id), general);
      await O.again();
      assert.equal(await get('problem=' + id), general, 'the report is forgotten after a restart');
    } finally {
      await O.end();
    }
  });
};
