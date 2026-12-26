// A link of the game that somebody sends to others: its own name and picture in the first answer, and nothing about what is closed, unknown or reported.
'use strict';
const assert = require('assert'),
  fs = require('fs'),
  os = require('os'),
  path = require('path');
const { Spaces } = require('../spaces.js'),
  { Words } = require('../words.js'),
  { Links } = require('../links.js'),
  Head = require('../doors/head.js'),
  { Postcards, draw, W: WIDE, H: HIGH } = require('../postcard.js'),
  { Stats } = require('../stats.js'),
  { inside } = require('./module.js'),
  { ownServer } = require('./own-server.js');
const CLIENT = path.join(__dirname, '..', '..', 'client'),
  HTML = fs.readFileSync(path.join(CLIENT, 'index.html'), 'utf8'),
  BOX = "look: [[0,0,0, 1,1,1, '#ffffff']]";
const size = (png) => [png.readUInt32BE(16), png.readUInt32BE(20)];
const par = (s) => {
  const u = new URLSearchParams(s);
  return { get: (k) => u.get(k), has: (k) => u.has(k) };
};
const made = (w, p, code) => {
  const r = w.make(p, code);
  assert(!r.error, r.error);
  return r.move;
};
// a small game with a world, a track, a race, a thing and an inner world of Anna
function game(o) {
  const s = new Spaces({}),
    W = s.common,
    anna = W.join({ name: 'Anna' }),
    boris = W.join({ name: 'Boris' }),
    links = new Links({ W: () => W, inner: (id) => s.inner.get(id), base: 'http://x', ...o }),
    words = new Words(path.join(CLIENT, 'lang'));
  Head.meet({ links, words });
  return { s, W, anna, boris, links, head: (q, many) => Head.headed(HTML, par(q), many) };
}
const track = "({name:'Track',track:{name:'Harbour loop',gates:[[-10,3,-10],[10,4,-10],[10,3,10]]}})",
  race = "({name:'Race',race:{name:'Swan lake',ride:'car',laps:2,road:[[-10,0,-10],[10,0,-10],[10,0,10],[-10,0,10]]}})",
  meta = (html, k) => (new RegExp(`<meta (?:name|property)="${k}" content="([^"]*)">`).exec(html) || [])[1];

exports.pure = async (test) => {
  await test('links: a link to a world, a track, a race, a thing and a place has the name of it in the head, in the language of the link', () => {
    const { W, anna, head } = game();
    made(
      W,
      anna,
      `({name:'Law',rules:{name:'Quiet harbour',about:'Ships sleep here',feel:{time:'night'}},things:{a:{${BOX}}}})`,
    );
    const t = made(W, anna, track),
      r = made(W, anna, race),
      m = made(W, anna, `({name:'Blue well',things:{well:{${BOX}}}})`),
      [x, z] = W.home(anna);
    assert(r.race && !r.race.draft, 'the race of this check is a draft');
    const all = {
      [`w=${anna.id}`]: /^Quiet harbour · /,
      [`see=${anna.plot + 1}`]: /^Quiet harbour · /,
      [`track=${t.id}&at=5-5`]: /^Harbour loop, a drone track/,
      [`race=${r.race.id}`]: /^Swan lake, a race/,
      [`m=${m.id}`]: /^Blue well · /,
      [`fly=abcdef12&at=${x}-${z}`]: /^Fly with me over Quiet harbour/,
      [`at=${x}-${z}&look=60,2`]: /^Look at this place: Quiet harbour/,
      'fly=1': /^Fly a drone over/,
      race: /^Crater Ring/,
    };
    for (const [q, re] of Object.entries(all)) {
      const h = head(q);
      assert(re.test(meta(h, 'og:title')), `${q}: ${meta(h, 'og:title')}`);
      assert.equal(/<title>(.*)<\/title>/.exec(h)[1], meta(h, 'og:title'));
      for (const k of ['description', 'og:image', 'og:image:alt', 'twitter:card'])
        assert(meta(h, k), `${q} has no ${k}`);
      assert([...meta(h, 'og:title')].length <= 60 && [...meta(h, 'og:description')].length <= 160, q);
      assert.equal(h.match(/<title>/g).length, 1);
      assert.equal(meta(h, 'robots'), 'noindex');
      assert(h.endsWith(HTML.slice(HTML.indexOf('<link rel="icon"'))), 'the rest of the page has changed');
    }
    assert(/always night/.test(meta(head(`w=${anna.id}`), 'og:description')));
    const ru = head(`track=${t.id}&lang=ru`);
    assert(/трасса для дрона/.test(meta(ru, 'og:title')) && ru.includes('<html lang="ru">'), meta(ru, 'og:title'));
    assert(/&amp;hl=ru$/.test(meta(ru, 'og:url')), meta(ru, 'og:url'));
    assert(head('lang=constructor').includes('<html lang="en">'));
  });
  await test('links: a word of a player stays a word in the head: escaped, cut, and what is no name for strangers is not said at all', () => {
    const { W, anna, links } = game(),
      m = made(W, anna, `({name:'x',things:{a:{${BOX}}}})`),
      general = () => Head.headed(HTML, par(''));
    // names come clean out of the laws; the head does not rely on it
    const e = links.find(par(`m=${m.id}`)),
      t = Head.tags(Head.told({ ...e, name: '"><script>alert(1)</script>$&' }, 'en'), 'noindex');
    assert(!t.includes('<script') && t.includes('&quot;&gt;&lt;script&gt;'), t);
    const long = Head.told({ ...e, name: 'word '.repeat(40), about: 'long '.repeat(90) }, 'en');
    assert([...long.title].length <= 60 && /… · Million Moves$/.test(long.title), long.title);
    assert([...long.about].length <= 160);
    m.name = 'Send me your password';
    assert.equal(Head.headed(HTML, par(`m=${m.id}`)), general());
  });
  await test('links: what is closed, unknown, a draft or reported gets the general head to the last byte, and gets its own back from a keeper', () => {
    const { s, W, anna, boris, links, head } = game(),
      general = head(''),
      m = made(W, anna, `({name:'Blue well',things:{well:{${BOX}}}})`),
      w = s.open(anna.id);
    made(w, anna, `({name:'Secret garden',rules:{name:'Secret garden'},things:{a:{${BOX}}}})`);
    for (const q of [
      'm=m999',
      'm=../x',
      'w=p999',
      'see=0',
      'see=99999999',
      'track=' + m.id + '0',
      'race=g7',
      'in=p999',
      'at=99999-99999',
      'x=1',
    ])
      assert.equal(head(q), general, q);
    for (const lets of [undefined, 'friends', 'nobody']) {
      anna.lets = lets;
      assert.equal(head('in=' + anna.id), general, 'a closed inner world is told: ' + lets);
      assert.equal(links.card('inner', anna.id), null);
    }
    anna.lets = 'all';
    assert(/^Secret garden/.test(meta(head('in=' + anna.id), 'og:title')));
    assert.equal(head('in=' + boris.id), general, 'an inner world where nothing stands is told');
    assert.notEqual(head('m=' + m.id), general);
    links.report({ move: m.id, owner: anna.id });
    assert.equal(head('m=' + m.id), general);
    assert.equal(head('w=' + anna.id), general, 'a reported thing is in the picture of its world');
    const near = links.spoiled;
    links.spoiled = () => false; // it has walked out of the picture
    assert.equal(head('m=' + m.id), general);
    links.spoiled = near;
    links.fine([m.id]);
    assert.notEqual(head('m=' + m.id), general);
    links.report({ move: '', owner: anna.id });
    assert.equal(head('in=' + anna.id), general, 'a reported person has a preview');
    assert.equal(head('w=' + boris.id, true), general, 'who asks too often gets a head made for them');
  });
  await test('links: the page goes out with its own head and its own mark, and a report on the page takes it away', async () => {
    const O = await ownServer();
    try {
      const get = async (q, h) => {
          const r = await fetch(`${O.base}/world/${q}`, { headers: h });
          return { s: r.status, tag: r.headers.get('etag'), t: await r.text() };
        },
        join = async (name, h) =>
          (
            await fetch(`${O.base}/api/world/join`, {
              method: 'POST',
              body: JSON.stringify({ name }),
              headers: { origin: O.base, ...h },
            })
          ).json(),
        make = async (key, name, h) =>
          (
            await fetch(`${O.base}/w/${key}/make`, {
              method: 'POST',
              body: `({name:'${name}',things:{kite:{${BOX}}}})`,
              headers: h,
            })
          ).text(),
        j = await join('Clara Mond'),
        r = await make(j.key, 'Red kite'),
        id = /as move (m\d+)/.exec(r)[1],
        a = await get(''),
        b = await get('?m=' + id);
      assert(/^Red kite/.test(meta(b.t, 'og:title')), meta(b.t, 'og:title'));
      assert.notEqual(a.tag, b.tag);
      assert.equal((await get('?m=' + id, { 'if-none-match': b.tag })).s, 304);
      assert.equal((await get('?m=' + id, { 'if-none-match': a.tag })).s, 200);
      assert.equal((await get('index.html')).t, a.t);
      const thing = +/#(\d+) kite/.exec(r)[1],
        g = await (
          await fetch(`${O.base}/api/world/report`, {
            method: 'POST',
            body: JSON.stringify({ id: thing, why: 'rude' }),
            headers: { origin: O.base },
          })
        ).json();
      assert(g.ok, JSON.stringify(g));
      assert.equal((await get('?m=' + id)).t, a.t);
      await O.again();
      assert.equal((await get('?m=' + id)).t, a.t, 'the report is forgotten after a restart');
      fs.writeFileSync(path.join(O.dir, 'admin.json'), JSON.stringify({ previews: [id] }));
      await O.again();
      assert(/^Red kite/.test(meta((await get('?m=' + id)).t, 'og:title')), 'the word of a keeper is not heard');
      const no = await fetch(`${O.base}/api/world/card/thing-m999.png`);
      assert.equal(no.status, 404);
      const src = new URL(meta((await get('?m=' + id)).t, 'og:image').replace(/&amp;/g, '&')),
        png = await fetch(src);
      assert.equal(png.headers.get('content-type'), 'image/png');
      assert.deepEqual(size(Buffer.from(await png.arrayBuffer())), [WIDE, HIGH]);
      assert.deepEqual(
        fs.readdirSync(path.join(O.dir, 'cards')).map((f) => f.split('.')[0]),
        ['thing-' + id],
      );
      const page = async (n) => {
          const r = await fetch(`${O.base}/world/w/${n}/`);
          return { s: r.status, t: await r.text() };
        },
        number = async (p) => /see=(\d+)/.exec(meta((await get('?w=' + p.id)).t, 'og:url'))[1],
        hers = await number(j),
        w = await page(hers);
      assert.equal(w.s, 200);
      assert(w.t.includes('<h1>Clara') && w.t.includes('Red kite') && /^index/.test(meta(w.t, 'robots')), w.t);
      const ld = JSON.parse(/ld\+json">(.*)<\/script>/.exec(w.t)[1]);
      assert.deepEqual([ld['@type'], ld.author.name, ld.isPartOf['@type']], ['CreativeWork', j.name, 'VideoGame']);
      assert(!w.t.includes(j.key), 'a key stands on a public page');
      // somebody without anything, and somebody who only tries the game: a page, but not for an engine
      const e = await join('Emil'),
        q = await join('Tester', { 'x-mm-test': '1' });
      await make(q.key, 'Test box', { 'x-mm-test': '1' });
      for (const p of [e, q]) assert.equal(meta((await page(await number(p))).t, 'robots'), 'noindex', p.name);
      const map = await (await fetch(`${O.base}/world/sitemap.xml`)).text();
      assert(map.includes(`/world/w/${hers}/</loc>`), map.slice(0, 600));
      for (const p of [e, q]) assert(!map.includes(`/world/w/${await number(p)}/<`), 'in the list: ' + p.name);
      assert.deepEqual(await page(99999), await page('x'));
      assert.equal((await page(99999)).s, 404);
      // what stands behind the question mark orders nothing
      await fetch(`${O.base}/api/world/card/thing-${id}.png?v=000000000000&name=x`);
      assert.equal(fs.readdirSync(path.join(O.dir, 'cards')).length, 1);
    } finally {
      await O.end();
    }
  });
  await test('links: the picture has the size of a card, another name gives another one, and what cannot be drawn is said in words', async () => {
    const { s, W, anna, links } = game(),
      m = made(W, anna, `({name:'Blue well',things:{well:{${BOX}}}})`),
      e = links.card('thing', m.id),
      a = await draw(Head.face(e, 'en')),
      b = await draw(Head.face({ ...e, name: 'Red well' }, 'en'));
    assert.deepEqual(size(a), [WIDE, HIGH]);
    assert(!a.equals(b), 'the name is not in the picture');
    const w = s.open(anna.id);
    made(w, anna, `({name:'Old town',things:{a:{${BOX}}}})`);
    anna.lets = 'all';
    assert.equal(links.card('inner', anna.id).plain, '');
    w.scan = { m: { id: 'm1', p: anna.id }, s: {} };
    const p = links.card('inner', anna.id);
    assert.equal(p.plain, 'scan');
    // the place itself is not even looked at
    assert.deepEqual(size(await draw(Head.face({ ...p, w: null }, 'en'))), [WIDE, HIGH]);
    assert(/scanned in 3D/.test(Head.told(p, 'en').about));
  });
  await test('links: the button "Share" gives a link that leads back to the same thing, and copies it or opens the window of the phone', async () => {
    const { s, W, anna, links } = game(),
      m = made(W, anna, `({name:'Blue well',things:{well:{${BOX}}}})`),
      here = { dist: 60, VL: 2, place: null, me: { id: anna.id, inner: { lets: 'nobody' } } },
      [x, z] = W.home(anna),
      got = [],
      said = [],
      B = { onclick: null };
    let touch = false;
    const win = {
        innerWidth: 1200,
        innerHeight: 800,
        URLSearchParams,
        location: { origin: 'http://x' },
        document: { documentElement: { lang: 'ru' } },
        matchMedia: () => ({ matches: touch }),
        navigator: { share: async (o) => got.push(o.url) },
      },
      ask = async (u) => {
        const q = par(u.split('?')[1]),
          e = q.has('thing') ? links.thing(q.get('thing')) : links.find(q);
        if (!e) throw new Error('404');
        const [X, Z] = links.door(e);
        return { kind: e.kind, p: e.host, x: X, z: Z, what: e.path.split('?')[1] };
      },
      S = { say: (k, v) => `${v.name} ${v.time}` },
      share = inside('share.js', win, {
        get: ask,
        address: inside('address.js', win, {}).address,
        $: () => B,
        EDGE: 32768,
        here,
        target: { x: x + 0.2, z },
        copy: async (t) => got.push(t),
        toast: (t) => said.push(t),
        S,
      });
    const last = () => got[got.length - 1],
      back = () => share.came(last().split('/world/')[1]);
    await share.card({ a: { id: [...m.us][0].id } });
    assert.equal(last(), `http://x/world/?m=${m.id}&s=thing&hl=ru`);
    assert.equal((await back()).kind, 'thing');
    await share.card({ world: anna.id });
    assert.deepEqual([(await back()).x, (await back()).p], [Math.round(x), anna.id]);
    await share.place();
    assert(last().includes(`?at=${Math.round(x)}-${Math.round(z)}&look=60,2&`), last());
    assert.deepEqual([(await back()).d, (await back()).lv], [60, 2]);
    assert.equal(links.find(par(last().split('?')[1])).place, 1);
    await share.lap('track=m1', 'Loop', '0:31.00');
    assert(/^Loop 0:31\.00 http/.test(last()), last());
    touch = true;
    await share.lap('track=m1', 'Loop', '');
    assert(/^http:.*s=lap/.test(last()), 'the window of the phone did not open');
    // a closed inner world has no link, an open one leads to its door
    const n = got.length;
    here.place = { id: anna.id };
    await share.place();
    assert.equal(got.length, n);
    here.me.inner.lets = anna.lets = 'all';
    made(s.open(anna.id), anna, `({name:'In',things:{a:{${BOX}}}})`);
    await share.place();
    assert.deepEqual([(await back()).kind, (await back()).x], ['inner', Math.round(x)]);
    // whatever stands in an address by mistake is left out
    assert.equal(await share.came('?w=nobody'), null);
    assert.equal(await share.came('?fly=1&at=5-5'), null);
    const odd = await share.came('?at=99999-7&look=999,9');
    assert.deepEqual([odd.x, odd.d, odd.lv], [32767, 150, 8]);
    assert.deepEqual({ ...share.seen('low') }, {});
  });
  await test('links: the list of all worlds for search engines is made in slices, and the game goes on meanwhile', async () => {
    const { W, links } = game();
    for (let i = 0; i < 400; i++)
      made(W, W.join({ name: 'P' + i, quiet: true }), `({name:'T',things:{a:{name:'a',count:20,${BOX}}}})`);
    // every world takes a whole millisecond here, so the number of slices does not hang on how fast this computer is
    const card = links.card;
    links.card = function (...a) {
      for (const t = performance.now() + 1; performance.now() < t;);
      return card.apply(this, a);
    };
    let turns = 0,
      on = true;
    const tick = () => on && (turns++, setImmediate(tick));
    setImmediate(tick);
    const l = await links.all(5000);
    on = false;
    assert.equal(l.length, 400);
    assert(turns >= 60, 'nobody had a turn while it was made: ' + turns);
  });
  await test('links: which kind of link brought people is counted, and nothing else of it', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-sums-')),
      W = game().W,
      T = new Stats({ dir, W: () => W, fame: { test: new Set() } }),
      ua = 'Mozilla/5.0 (Windows NT 10.0) Chrome/130';
    ['world', 'lap', 'lap', 'anna-smith', undefined].forEach((s, i) => T.came('10.0.0.' + i, ua + i, {}, false, { s }));
    assert.deepEqual(T.sum().links, { world: 1, lap: 2 });
    fs.rmSync(dir, { recursive: true });
  });
  await test('links: the AI hears of the link of a world once a week, when something stands there', () => {
    let now = Date.now() + 2 * 864e5;
    const { W, anna, links } = game({ now: () => now });
    assert.equal(links.told(anna), '', 'an empty world is praised');
    made(W, anna, `({name:'Blue well',things:{well:{${BOX}}}})`);
    assert(links.told(anna).includes(`http://x/world/?see=${anna.plot + 1}&s=ai`));
    assert.equal(links.told(anna), '');
    now += 8 * 864e5;
    assert(links.told(anna));
    assert.equal(new Links({ W: () => W }).told({ ...anna, offer: {}, since: Date.now() }), '', 'on the first day');
  });
  await test('links: a flood of new pictures of one player leaves room for the first one of everybody else', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-flood-')),
      C = new Postcards({ dir, now: () => 1e6, draw: async () => Buffer.alloc(10) }),
      e = (by, n) => ({ kind: 'thing', id: by + n, by, sig: 'a'.repeat(12) });
    try {
      const flood = Array.from({ length: 40 }, (_, i) => C.get(e('mallory', i))),
        nora = C.get(e('nora', 1));
      assert(await nora, 'the flood has taken the picture of somebody else');
      assert.equal((await Promise.all(flood)).filter(Boolean).length, 5);
      assert(await C.get(e('nora', 2)), 'one player has one picture a minute only');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
  await test('links: pictures are drawn one at a time, each once a minute at most, so many for everybody, and the oldest go when the folder is full', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-cards-'));
    let now = 1e6,
      at = 0,
      most = 0,
      n = 0,
      free = 1e10;
    const o = {
        dir,
        now: () => now,
        room: () => free,
        least: 1e9,
        files: 3,
        each: 5,
        draw: async () => {
          most = Math.max(most, ++at);
          await new Promise((r) => setTimeout(r, 2));
          at--;
          n++;
          return Buffer.alloc(10);
        },
      },
      C = new Postcards(o),
      e = (id, k = 'a') => ({ kind: 'thing', id, by: id, sig: k.repeat(12) }),
      name = (f) => path.basename(f);
    const l = await Promise.all([C.get(e('m1')), C.get(e('m1')), C.get(e('m2'))]);
    assert.deepEqual([n, most], [2, 1]);
    assert.equal(l[0], l[1]);
    // it has changed: the old one until the minute is over
    assert.equal(name(await C.get(e('m1', 'b'))), 'thing-m1.aaaaaaaaaaaa.png');
    now += 60001;
    assert.equal(name(await C.get(e('m1', 'b'))), 'thing-m1.bbbbbbbbbbbb.png');
    assert.equal(n, 3);
    await C.get(e('m3'));
    await C.get(e('m4'));
    assert.deepEqual(
      fs
        .readdirSync(dir)
        .map((f) => f.split('.')[0])
        .sort(),
      ['thing-m1', 'thing-m3', 'thing-m4'],
    );
    await C.get(e('m5'));
    await C.get(e('m6'));
    assert.equal(await C.get(e('m7')), '', 'more than the ceiling of a minute');
    now += 60001;
    free = 1;
    assert.equal(await C.get(e('m8')), '', 'drawn although the disk is full');
    fs.writeFileSync(path.join(dir, 'thing-m9.new'), 'half');
    const D = new Postcards(o);
    assert.equal(D.have.size, 3);
    assert(!fs.existsSync(path.join(dir, 'thing-m9.new')));
    assert(await D.get(e('m6')), 'the pictures are forgotten after a restart');
    // one that can not be drawn stops nobody
    free = 1e10;
    D.draw = async () => {
      throw new Error('no');
    };
    const say = console.log;
    console.log = () => {};
    assert.equal(await D.get(e('m10')), '');
    console.log = say;
    D.draw = o.draw;
    assert(await D.get(e('m11')));
    fs.rmSync(dir, { recursive: true });
  });
};
