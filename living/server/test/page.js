// Checks of the page that need no browser: which words may stand over the world (client/texts.js), and that its files find each other
'use strict';
const assert = require('assert'),
  fs = require('fs'),
  path = require('path'),
  CLIENT = path.join(__dirname, '..', '..', 'client');

module.exports = async (test) => {
  const X = require(path.join(CLIENT, 'texts.js')),
    KINDS = Object.keys(X.RANK);
  // a random crowd that is the same on every computer
  const dice = (seed) => () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const crowd = (rnd, w, h, n) =>
    Array.from({ length: n }, (_, i) => ({
      id: 'c' + i,
      kind: KINDS[Math.floor(rnd() * KINDS.length)],
      x: rnd() * w,
      y: rnd() * h,
      w: 30 + rnd() * 200,
      h: 18 + rnd() * 26,
      k: 0.4 + rnd() * 0.9,
    }));
  const screens = [
    {
      w: 1440,
      h: 860,
      phone: false,
      band: 0,
      blocks: [
        { x: 14, y: 12, w: 320, h: 42 },
        { x: 440, y: 790, w: 560, h: 60 },
        { x: 1376, y: 380, w: 46, h: 240 },
      ],
    },
    {
      w: 390,
      h: 844,
      phone: true,
      band: 0,
      blocks: [
        { x: 14, y: 12, w: 160, h: 80 },
        { x: 20, y: 720, w: 350, h: 110 },
      ],
    },
  ];
  const clear = (l, v) => {
    for (let i = 0; i < l.length; i++) {
      const a = l[i];
      assert.ok(a.x >= 0 && a.y >= 0 && a.x + a.w <= v.w && a.y + a.h <= v.h, 'inside the screen');
      for (const b of v.blocks) assert.ok(!X.hits(a, b, 5.99), 'a text under a button');
      for (let j = i + 1; j < l.length; j++)
        assert.ok(!X.hits(a, l[j], 5.99), `one text on another: ${a.kind} and ${l[j].kind}`);
    }
  };

  await test('page: a file finds another one by import only, inside its own folder, and the browser is told of all of them at once', () => {
    const read = (f) => fs.readFileSync(path.join(CLIENT, f), 'utf8'),
      reach = new Set(),
      go = (f) => {
        if (reach.has(f)) return;
        reach.add(f);
        if (f === 'three.min.js') return;
        for (const m of read(f).matchAll(/^import (?:[^']+ from )?'([^']+)'|\bimport\('([^']+)'\)/gm)) {
          const at = m[1] || m[2];
          assert(/^\.\/[\w.-]+\.js$/.test(at), `${f} takes ${at}`);
          go(at.slice(2));
        }
      },
      html = read('index.html'),
      starts = [...html.matchAll(/<script ([^>]*)>/g)].map((m) => m[1]);
    // tell.js is the first and needs nothing: it has to see it when the rest does not start
    // late.js opens the page again when main.js or a file of it does not come, so it needs nothing either
    assert.deepEqual(
      starts,
      ['tell', 'late', 'main'].map((f) => `type="module" src="${f}.js"`),
    );
    go('tell.js');
    go('late.js');
    assert.equal(reach.size, 2, 'tell.js or late.js needs another file');
    go('main.js');
    assert(reach.size > 20, 'the check reads nothing: ' + reach.size);
    // one after another they would come in five rounds
    assert.deepEqual(
      [...html.matchAll(/<link rel="modulepreload" href="([^"]+)">/g)].map((m) => m[1]).sort(),
      [...reach].filter((f) => !['tell.js', 'late.js', 'main.js'].includes(f)).sort(),
    );
    // of others: the statistics of the main site, the simulator, three.js. __mm is for checks from outside
    for (const f of reach)
      if (f !== 'three.min.js')
        for (const [, name] of read(f).matchAll(/\bwindow\.([A-Z_][A-Za-z_]*)/g))
          assert(
            ['MMStat', 'GSFPV', 'THREE', '__mm', 'AudioContext', 'PublicKeyCredential'].includes(name),
            `${f} looks for ${name} on the window`,
          );
  });
  await test('page: it opens itself again for a file it needs, never for the statistics, and never once it stands', () => {
    const read = (f) => fs.readFileSync(path.join(CLIENT, f), 'utf8');
    const run = (what) => {
      let opened = 0,
        hear,
        out;
      const busy = { hidden: true, soon: /<body class="soon">/.test(read('index.html')) },
        code = fs.readFileSync(path.join(CLIENT, 'late.js'), 'utf8').replace(/^export const (\w+)/gm, 'out.$1');
      out = {};
      new Function(
        ...['out', 'sessionStorage', 'document', 'location', 'performance', 'addEventListener'],
        ...['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', code],
      )(
        out,
        { getItem: () => null, setItem: () => 0 },
        { getElementById: () => busy, body: { classList: { remove: (c) => (busy[c] = false) } } },
        { reload: () => opened++ },
        { getEntriesByType: () => [] },
        (name, f) => (hear = f),
        (f) => ({ f }),
        (t) => t && (t.f = null),
        () => 0,
        () => 0,
      );
      return what(hear, out, busy);
    };
    const refused = (src) => ({ target: { tagName: 'SCRIPT', src } });
    run((hear, out, busy) => {
      hear(refused('http://localhost/stat.js'));
      assert(busy.hidden, 'the statistics do not come and the page opens itself again');
      hear(refused('http://localhost/world/main.js'));
      assert(!busy.hidden, 'main.js does not come and nobody says so');
      assert(busy.soon, 'an empty page of one colour until the world is there');
      out.stands();
      assert(!busy.soon, 'the meadow of the start stays over the world');
      assert(busy.hidden, 'it stands and still says that it does not');
    });
    run((hear, out, busy) => {
      out.failed(new TypeError('Failed to fetch dynamically imported module: app.js'));
      assert(!busy.hidden, 'a file does not come and nobody says so');
    });
    run((hear, out, busy) => {
      assert.throws(() => out.failed(new Error('ours')), /ours/);
      assert(busy.hidden, 'a fault of our own opens the page again');
    });
  });
  await test('page: every name that a file takes from another one is given out there', () => {
    const read = (f) => fs.readFileSync(path.join(CLIENT, f), 'utf8'),
      words = (l) =>
        l
          .split(',')
          .map((w) => w.trim())
          .filter(Boolean),
      given = (f) => {
        const s = read(f),
          l = new Set([...s.matchAll(/^export (?:async )?(?:const|let|function|class) (\w+)/gm)].map((m) => m[1]));
        // one line can begin several names: export const a = …,\n  b = …;
        for (const [, list] of s.matchAll(/^export (?:const|let) ([\s\S]*?);$/gm))
          for (const m of list.matchAll(/^ {2}(\w+) = /gm)) l.add(m[1]);
        for (const m of s.matchAll(/^export \{([^}]*)\};/gm)) for (const w of words(m[1])) l.add(w.split(' as ').pop());
        return l;
      };
    let n = 0;
    for (const f of fs.readdirSync(CLIENT).filter((e) => e.endsWith('.js') && !/^(?:three\.min|gsfpv)\.js$/.test(e)))
      for (const m of read(f).matchAll(
        /^import \{([^}]*)\} from '\.\/([^']+)';|\{([^{}]*)\} = await import\('\.\/([^']+)'\)/gm,
      )) {
        const has = given(m[2] || m[4]);
        for (const w of words(m[1] || m[3])) {
          assert(has.has(w.split(/ as |:/)[0].trim()), `${f} takes ${w} from ${m[2] || m[4]}, which does not give it`);
          n++;
        }
      }
    assert(n > 200, 'the check reads nothing: ' + n);
  });
  await test('page: in 200 random crowds no text lies on another or under a button, and there are never too many', () => {
    let shown = 0;
    for (let n = 0; n < 200; n++) {
      const rnd = dice(n + 1),
        v = screens[n % 2],
        l = X.layout(crowd(rnd, v.w, v.h, 5 + Math.floor(rnd() * 70)), v, X.memory(), 1000);
      clear(l, v);
      assert.ok(l.length <= (v.phone ? 5 : 8), 'the budget');
      shown += l.length;
    }
    assert.ok(shown > 900, 'the crowds do show texts: ' + shown);
  });
  await test('page: the more important text wins, and what was left out had no free place or no room in the budget', () => {
    for (let n = 0; n < 200; n++) {
      const rnd = dice(n + 500),
        v = screens[n % 2],
        c = crowd(rnd, v.w, v.h, 40),
        l = X.layout(c, v, X.memory(), 1000),
        on = new Set(l.map((e) => e.id)),
        low = Math.min(...l.map((e) => X.RANK[e.kind]));
      if (l.length === (v.phone ? 5 : 8))
        for (const e of c)
          if (!on.has(e.id) && X.RANK[e.kind] > low && !(X.MOST[e.kind] <= l.filter((q) => q.kind === e.kind).length)) {
            const alone = X.layout([e], v, X.memory(), 1000)[0];
            if (!alone) continue;
            const s = alone.w / e.w,
              w = e.w * s,
              h = e.h * s,
              better = l.filter((q) => X.RANK[q.kind] >= X.RANK[e.kind]);
            assert.ok(
              better.some((q) => X.hits(alone, q, 10)),
              `${e.kind} was left out for nothing`,
            );
            assert.ok(w > 0 && h > 0);
          }
    }
    const v = screens[0],
      at = { x: 700, y: 400, w: 120, h: 24 },
      l = X.layout(
        [
          Object.assign({ id: 'a', kind: 'label' }, at),
          Object.assign({ id: 'b', kind: 'label' }, at),
          Object.assign({ id: 'c', kind: 'zone' }, at),
          Object.assign({ id: 'd', kind: 'answer' }, at),
        ],
        v,
        X.memory(),
        0,
      );
    assert.strictEqual(l[0].id, 'd');
    assert.strictEqual(l[0].slot, 0);
    assert.strictEqual(l.length, 3, 'over it, higher, under it: three places and no fourth');
  });
  await test('page: far away only the names of worlds, in the middle also players, near everything; at most two speak and three ask for help', () => {
    const v = (band) => ({ w: 1440, h: 860, phone: false, band, blocks: [] }),
      c = KINDS.filter((k) => X.RANK[k] <= 70).map((kind, i) => ({
        id: kind,
        kind,
        x: 100 + (i % 4) * 330,
        y: 100 + Math.floor(i / 4) * 200,
        w: 80,
        h: 20,
      })),
      kinds = (b) =>
        X.layout(c, v(b), X.memory(), 0)
          .map((e) => e.kind)
          .sort()
          .join();
    assert.strictEqual(kinds(2), 'world');
    assert.strictEqual(kinds(1), 'help,me,player,talk,world');
    assert.ok(kinds(0).includes('say'));
    const many = (kind) =>
      X.layout(
        Array.from({ length: 7 }, (_, i) => ({ id: i, kind, x: 100 + i * 190, y: 300, w: 60, h: 20 })),
        v(0),
        X.memory(),
        0,
      ).length;
    assert.strictEqual(many('say'), 2);
    assert.strictEqual(many('help'), 3);
    assert.strictEqual(many('player'), 7);
    let b = X.band(50);
    for (const [d, want] of [
      [53, 0],
      [55, 0],
      [58, 1],
      [54, 1],
      [51, 0],
      [88, 1],
      [95, 2],
      [86, 2],
      [84, 1],
    ]) {
      b = X.band(d, b);
      assert.strictEqual(b, want, 'at ' + d);
    }
    assert.deepStrictEqual(
      X.layout(
        [
          { id: 1, kind: 'say', group: 'z', x: 500, y: 300, w: 90, h: 20 },
          { id: 2, kind: 'player', group: 'z', x: 500, y: 300, w: 90, h: 20 },
          { id: 3, kind: 'who', group: 'z', x: 500, y: 300, w: 90, h: 20 },
        ],
        v(0),
        X.memory(),
        0,
      ).map((e) => e.id),
      [2],
      'one text for one person',
    );
  });
  await test('page: a camera that shakes by two pixels changes nothing, and a text that has come stays for 0.7 seconds', () => {
    for (let n = 0; n < 60; n++) {
      const rnd = dice(n + 900),
        v = screens[n % 2],
        c = crowd(rnd, v.w, v.h, 45).filter((e) => e.x > 4 && e.y > 4 && e.x < v.w - 4 && e.y < v.h - 4),
        mem = X.memory(),
        left = new Set();
      let t = 0,
        was = null,
        turns = 0;
      for (let i = 0; i < 40; i++) {
        t += 50;
        const dx = (rnd() - 0.5) * 2,
          dy = (rnd() - 0.5) * 2,
          l = X.layout(
            c.map((e) => Object.assign({}, e, { x: e.x + dx, y: e.y + dy })),
            v,
            mem,
            t,
          );
        clear(l, v);
        const now = new Map(l.map((e) => [e.id, e.slot]));
        if (was)
          for (const [id, slot] of was)
            if (now.get(id) !== slot) {
              turns++;
              left.add(id + ':' + slot);
            }
        for (const [id, slot] of now) assert.ok(!left.has(id + ':' + slot), `crowd ${n}: ${id} went and came back`);
        was = now;
      }
      assert.ok(turns <= 2, `crowd ${n} flickers: ${turns} changes`);
    }
    // labels that are always there, and more important ones that come over them and go again: whoever had to leave had been there for 0.7 seconds
    const rnd = dice(77),
      v = Object.assign({}, screens[0], { blocks: [] }),
      mem = X.memory(),
      since = new Map(),
      still = Array.from({ length: 16 }, (_, i) => ({
        id: 'l' + i,
        kind: 'label',
        x: 90 + (i % 8) * 170,
        y: 200 + Math.floor(i / 8) * 240,
        w: 120,
        h: 22,
      }));
    let guests = [],
      seen = 0;
    for (let t = 0; t < 60000; t += 50) {
      guests = guests.filter((g) => t < g.till);
      if (rnd() < 0.12) {
        const b = still[Math.floor(rnd() * 16)];
        guests.push({
          id: 'g' + t,
          kind: rnd() < 0.5 ? 'player' : 'world',
          x: b.x + rnd() * 30,
          y: b.y,
          w: 130,
          h: 24,
          till: t + 1500,
        });
      }
      const l = X.layout([...still, ...guests], v, mem, t),
        on = new Set(l.map((e) => e.id)),
        here = new Set([...still, ...guests].map((e) => e.id));
      clear(l, v);
      for (const [id, at] of since)
        if (!on.has(id)) {
          if (here.has(id)) {
            assert.ok(t - at >= X.STAY, `${id} gone after ${t - at} ms`);
            seen++;
          }
          since.delete(id);
        }
      for (const id of on) if (!since.has(id)) since.set(id, t);
    }
    assert.ok(seen > 20, 'texts did change: ' + seen);
  });
  await test('page: a speaker does not say the same twice in 90 seconds, a guard is heard by the one it means, a house hides what stands behind it', () => {
    const may = X.voices();
    assert.ok(may({ id: 1, p: 'a', text: 'Stop!' }, 0));
    assert.ok(!may({ id: 1, p: 'a', text: 'Stop!' }, 60000));
    assert.ok(!may({ id: 2, p: 'a', text: 'Stop!' }, 61000), 'nor by a second guard of the same owner');
    assert.ok(may({ id: 3, p: 'b', text: 'Stop!' }, 61000));
    assert.ok(may({ id: 1, p: 'a', text: 'Good evening' }, 61000));
    assert.ok(may({ id: 1, p: 'a', text: 'Stop!' }, 91000));
    assert.ok(!may({ id: 9, p: 'a', text: 'Halt', guard: true }, 0));
    assert.ok(may({ id: 9, p: 'a', text: 'Halt', guard: true, mine: true }, 0));
    const house = [[-3, 0, -3, 3, 6, 3, 7]],
      eye = [0, 30, 25];
    assert.ok(X.behind(eye, [0, 1, -4.5], house));
    assert.ok(!X.behind(eye, [0, 1, 6], house));
    assert.ok(!X.behind(eye, [9, 1, -4.5], house));
    assert.ok(!X.behind(eye, [0, 1, -4.5], house, 7), 'a house does not hide its own name');
  });
};
