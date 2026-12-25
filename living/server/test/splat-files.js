// The files of a real place, read by the page: a small scan is made here by code, a yard with a wall and a house, and goes the same way as one from SuperSplat:
// pictures, splats, walls, ground, levels, order. Then the same files broken in thousands of ways: each ends with an Error or with a picture, never with
// a page that hangs. test/splat.js calls it.
'use strict';
const assert = require('assert'),
  fs = require('fs'),
  path = require('path');
const { webp } = require('../../client/webp.js'),
  Sog = require('../../client/sog.js'),
  Levels = require('../../client/scan-levels.js'),
  Vox = require('../../client/voxels.js'),
  Ground = require('../../client/scan-ground.js'),
  { Pages, PAGE } = require('../../client/scan-pages.js'),
  Heights = require('../../client/heights.js'),
  { Space, plot } = require('../../client/solid.js'),
  { inside } = require('./module.js');

const dice = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// ---------- making files ----------
// the plainest picture without loss: every sign has a code of eight bits
function picture(w, h, rgba) {
  const out = [];
  let at = 0;
  const put = (v, n) => {
      for (let i = 0; i < n; i++, at++) out[at >> 3] = (out[at >> 3] || 0) | (((v >>> i) & 1) << (at & 7));
    },
    sign = (v) => {
      for (let i = 7; i >= 0; i--) put((v >> i) & 1, 1);
    };
  put(0x2f, 8);
  put(w - 1, 14);
  put(h - 1, 14);
  put(1, 1);
  put(0, 6); // the version, nothing done to the colours, no memory of colours, one set of codes
  for (const n of [280, 256, 256, 256]) {
    put(0, 1);
    put(8, 4); // twelve lengths follow: of the signs 17 18 0 1 2 3 4 5 16 6 7 8
    for (const l of [0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1]) put(l, 3);
    put(0, 1);
    for (let i = 0; i < n; i++) put(i < 256 ? 1 : 0, 1);
  }
  put(1, 4); // how far back: never
  for (let i = 0; i < w * h * 4; i += 4) for (const k of [1, 0, 2, 3]) sign(rgba[i + k]);
  while (out.length % 2) out.push(0);
  const head = Buffer.alloc(20);
  head.write('RIFF', 0);
  head.writeUInt32LE(12 + out.length, 4);
  head.write('WEBPVP8L', 8);
  head.writeUInt32LE(out.length, 16);
  return new Uint8Array(Buffer.concat([head, Buffer.from(out)]));
}
// splats: [x, y, z (y up), size, red, green, blue, thick]. Gives the list and the bytes of its pictures
function scan(splats) {
  const n = splats.length,
    w = Math.ceil(Math.sqrt(n)),
    h = Math.ceil(n / w),
    sheets = Array.from({ length: 5 }, () => new Uint8Array(w * h * 4).fill(255)),
    log = (v) => Math.sign(v) * Math.log(1 + Math.abs(v)),
    book = Array.from({ length: 256 }, (_, i) => -6 + i / 32),
    tone = Array.from({ length: 256 }, (_, i) => (i / 255 - 0.5) / 0.28209479177387814);
  splats.forEach(([x, y, z, size, r, g, b, a], i) => {
    [-x, -y, z].forEach((v, k) => {
      const q = Math.round(((log(v) + 6) / 12) * 65535);
      sheets[0][i * 4 + k] = q & 255;
      sheets[1][i * 4 + k] = q >> 8;
      sheets[2][i * 4 + k] = Math.round((Math.log(size) + 6) * 32);
    });
    sheets[3].set([128, 128, 128, 255], i * 4); // not turned
    sheets[4].set([r, g, b, a], i * 4);
  });
  return {
    meta: {
      version: 2,
      count: n,
      means: { mins: [-6, -6, -6], maxs: [6, 6, 6], files: ['means_l.webp', 'means_u.webp'] },
      scales: { codebook: book, files: ['scales.webp'] },
      quats: { files: ['quats.webp'] },
      sh0: { codebook: tone, files: ['sh0.webp'] },
    },
    files: sheets.map((s) => picture(w, h, s)),
  };
}
// a street at height 2, 40 by 40, a wall 3 high at x = 6, and a roof 8 high from x = 10 on
function yard() {
  const l = [];
  for (let x = -20; x < 20; x += 0.4)
    for (let z = -20; z < 20; z += 0.4) l.push([x, x > 10 ? 10 : 2, z, 0.3, 90, 90, 90, 255]);
  for (let z = -20; z < 20; z += 0.4) {
    for (let y = 2; y < 5; y += 0.4) l.push([6, y, z, 0.3, 200, 40, 30, 255]);
    for (let y = 2; y < 10; y += 0.4) l.push([10, y, z, 0.3, 200, 200, 30, 255]);
  }
  return l;
}
const CAMERA = { at: [-10, 4, 0], to: [0, 3, 0] };
function read() {
  const s = scan(yard()),
    f = Sog.sog(Sog.list(s.meta), s.files);
  return { ...f, V: Ground.cubes([{ data: f.data, l: [[0, f.n]] }], CAMERA.at, 40, 0.4) };
}
const flat = { x: 0, y: 0, z: 0, turn: 0, scale: 1 };

// ---------- the checks ----------
async function pure(test) {
  await test('splat files: a picture comes out with the bytes that went in, and a scan with its places, sizes and colours', () => {
    const R = dice(5),
      dots = Uint8Array.from({ length: 13 * 7 * 4 }, () => R() * 256),
      p = webp(picture(13, 7, dots));
    assert.deepEqual([p.w, p.h], [13, 7]);
    assert.deepEqual(Buffer.from(p.data), Buffer.from(dots));
    const s = scan([
        [3, 7, -5, 0.5, 10, 20, 30, 200],
        [-40, 0.1, 90, 2, 255, 0, 128, 255],
      ]),
      { n, data } = Sog.sog(Sog.list(s.meta), s.files),
      at = new Float32Array(data.buffer);
    assert.equal(n, 2);
    [-3, -7, -5].forEach((v, i) => assert(Math.abs(at[i] - v) < 0.01, `${at[i]} for ${v}`));
    assert(Math.abs(at[10] - 90) < 0.05);
    assert.deepEqual([data[3] & 255, (data[3] >> 8) & 255, (data[3] >> 16) & 255, data[3] >>> 24], [10, 20, 30, 200]);
    const [a, b, c] = Sog.sides(data, 0).map((v) => Math.hypot(...v));
    for (const v of [a, b, c]) assert(Math.abs(v - 0.5) < 0.02, 'as big as ' + v);
  });

  await test('splat files: a list that lies about names, counts or numbers is refused', () => {
    const good = scan([[0, 0, 0, 1, 1, 1, 1, 255]]).meta,
      but = (f) => {
        const m = JSON.parse(JSON.stringify(good));
        f(m);
        return m;
      };
    assert.equal(Sog.list(good).n, 1);
    for (const m of [
      null,
      {},
      but((m) => (m.version = 9)),
      but((m) => (m.count = 1e9)),
      but((m) => (m.count = -1)),
      but((m) => (m.means.files[0] = 'https://evil.example/a.webp')),
      but((m) => (m.means.files[0] = '../a.webp')),
      but((m) => (m.means.mins[1] = null)),
      but((m) => (m.scales.codebook.length = 9)),
      but((m) => (m.sh0.codebook[3] = 'x')),
      but((m) => delete m.quats),
    ])
      assert.throws(() => Sog.list(m), /sog:/);
    const small = but((m) => (m.count = 50));
    assert.throws(() => Sog.sog(Sog.list(small), scan([[0, 0, 0, 1, 1, 1, 1, 255]]).files), /too small/);
    const tree = {
      lodLevels: 1,
      filenames: ['0_0/meta.json'],
      tree: { bound: { min: [0, 0, 0], max: [1, 1, 1] }, lods: { 0: { file: 0, offset: 0, count: 5 } } },
    };
    assert.equal(Levels.list(tree).pieces.length, 1);
    for (const f of ['https://evil.example/meta.json', '../0/meta.json', '//evil/meta.json', 'a/b.js', 5])
      assert.throws(() => Levels.list({ ...tree, filenames: [f] }), /names/);
    const round = { children: [] };
    round.children.push(round);
    assert.throws(() => Levels.list({ ...tree, tree: round }), /too big/);
  });

  await test('splat files: thousands of broken files end with an Error or a picture, and none takes long', () => {
    const R = dice(77),
      s = scan(yard().slice(0, 300)),
      from = Date.now();
    let worst = 0,
      errors = 0;
    const tries = (f) => {
      const t = Date.now();
      try {
        f();
      } catch (e) {
        assert.match(e.message, /^(webp|sog|voxels|levels): /, e.stack);
        errors++;
      }
      worst = Math.max(worst, Date.now() - t);
    };
    for (let i = 0; i < 4000; i++) {
      const b = s.files[i % 5].slice(0, R() < 0.2 ? (R() * s.files[i % 5].length) | 0 : undefined);
      for (let k = 0; k < 1 + (i % 4); k++) b[(R() * (R() < 0.6 ? Math.min(80, b.length) : b.length)) | 0] = R() * 256;
      tries(() => webp(b, 1 << 20));
    }
    const { V } = read(),
      list = {
        gridBounds: { min: V.min, max: V.min.map((v) => v + 80) },
        voxelResolution: V.size,
        leafSize: 4,
        treeDepth: V.deep,
        nodeCount: V.nodes.length,
        leafDataCount: V.leaves.length,
        version: '1.1',
      },
      all = Uint32Array.from([...V.nodes, ...V.leaves]);
    for (let i = 0; i < 1500; i++) {
      const b = all.slice();
      for (let k = 0; k < 3; k++) b[(R() * V.nodes.length) | 0] = R() * 2 ** 32;
      const m = { ...list, treeDepth: i % 3 ? V.deep : (R() * 16) | 0 };
      tries(() => {
        const W = new Vox.Voxels(Vox.open(Vox.list(m), b.buffer), flat);
        for (let k = 0; k < 5; k++) W.dist(R() * 60 - 30, R() * 20, R() * 60 - 30, 5);
      });
    }
    assert(errors > 1000, 'only ' + errors + ' were refused');
    assert(worst < 500, `one took ${worst} ms`);
    assert(Date.now() - from < 20000, 'all together took too long');
  });

  await test('splat files: walls from splats stop a drone and a shot, turned and made bigger too, and a file of voxels gives the same ones', () => {
    const { V } = read(),
      list = {
        gridBounds: { min: V.min, max: V.min.map((v) => v + 80) },
        voxelResolution: V.size,
        leafSize: 4,
        treeDepth: V.deep,
        nodeCount: V.nodes.length,
        leafDataCount: V.leaves.length,
        version: '1.1',
      },
      again = Vox.open(Vox.list(list), Uint32Array.from([...V.nodes, ...V.leaves]).buffer);
    assert.deepEqual([again.nodes, again.leaves], [V.nodes, V.leaves]);
    for (const at of [flat, { x: 50, y: 3, z: -20, turn: 1.1, scale: 2 }]) {
      const s = new Space(),
        c = Math.cos(at.turn),
        n = Math.sin(at.turn),
        out = (x, y, z) => [at.x + (x * c + z * n) * at.scale, at.y + y * at.scale, at.z + (-x * n + z * c) * at.scale];
      s.rock = new Vox.Voxels(V, at);
      s.ground = () => -100;
      const near = s.dist(...out(4, 4, 0));
      assert(Math.abs(near - 1.75 * at.scale) < 0.6 * at.scale, `the wall is ${near} away`);
      assert(s.dist(...out(-5, 8, 0)) > 3, 'something hangs in the air');
      const far = s.ray(...out(-2, 4, 0), c, 0, -n, 0.05, 40);
      assert(Math.abs(far - 7.8 * at.scale) < 0.7 * at.scale, 'a shot flies ' + far);
      const [x, y, z] = out(-5, 2.8, 3),
        f = s.floor(x, y, z, 0.5, {});
      assert(Math.abs(f.y - (at.y + 2.2 * at.scale)) < 0.4 * at.scale, 'the street is at ' + f.y);
      // the box that is named is as far as was said, and it can be left out
      const p = out(4, 4, 0),
        d = s.rock.dist(...p, 6),
        b = s.rock.node;
      assert(Math.abs(Space.to(b, ...p) - d) < 1e-6);
      assert(s.rock.dist(...p, 6, new Set([b])) >= d && s.rock.node !== b);
    }
  });

  await test('splat files: the nearest wall is really the nearest, for 400 places among 300 cubes', () => {
    const R = dice(3),
      cubes = new Map(),
      all = new Set();
    for (let i = 0; i < 300; i++) {
      const [x, y, z] = [R() * 40, R() * 40, R() * 40].map(Math.floor),
        k = (x >> 2) + (y >> 2) * Vox.SIDE + (z >> 2) * Vox.SIDE * Vox.SIDE,
        n = (x & 3) | ((y & 3) << 2) | ((z & 3) << 4),
        l = cubes.get(k) || [0, 0];
      l[n >> 5] = (l[n >> 5] | (1 << (n & 31))) >>> 0;
      cubes.set(k, l);
      all.add([x, y, z].join());
    }
    const V = new Vox.Voxels(Vox.build(cubes, [0, 0, 0], 1), flat),
      spots = [...all].map((s) => s.split(',').map(Number));
    for (const s of spots) assert(V.full(...s));
    for (let i = 0; i < 400; i++) {
      const p = [R() * 44 - 2, R() * 44 - 2, R() * 44 - 2],
        d = V.dist(...p, 6);
      let least = 6;
      for (const s of spots)
        least = Math.min(least, Math.hypot(...s.map((v, k) => Math.max(v - p[k], p[k] - v - 1, 0))));
      assert(Math.abs(Math.max(0, d) - least) < 1e-6, `${d} for ${least}`);
    }
  });

  await test('splat files: the ground is walked from the camera on: the street is open, the roof is not, and the server takes the grid', () => {
    const { V } = read(),
      W = new Vox.Voxels(V, flat),
      begin = Ground.start(W, CAMERA, CAMERA.at, 30);
    assert(Math.abs(begin[1] - 2.2) < 0.4, 'one starts at ' + begin[1]);
    assert.equal(begin[3], 90);
    const g = Ground.survey(W, begin, 20);
    for (const at of [flat, { x: 100, y: 5, z: 40, turn: 0.7, scale: 1.5 }]) {
      const grid = Ground.spread(g, at, begin),
        c = Math.cos(at.turn),
        s = Math.sin(at.turn),
        out = (x, z) => [at.x + (x * c + z * s) * at.scale, at.z + (-x * s + z * c) * at.scale];
      assert.equal(Heights.wrong(grid, -4000, -4000, 4000, 4000), '');
      assert(Heights.opens(grid, ...out(0, 5)) && !Heights.opens(grid, ...out(14, 5)));
      assert(Math.abs(Heights.rise(grid, ...out(0, 5)) - (at.y + 2.2 * at.scale)) < 0.6 * at.scale);
      assert(Heights.rise(grid, ...out(8.4, 5)) < at.y + 11 * at.scale);
    }
    assert(!Ground.start(new Vox.Voxels(Vox.build(new Map(), [0, 0, 0], 1), flat), null, [0, 0, 0], 9));
  });

  await test('splat files: near pieces are fine, far ones coarse, never more than the budget, and what is drawn goes from far to near', () => {
    const { data } = read(),
      { L, ready } = Levels.cut(data, Sog.grow),
      view = { eye: [-19, 4, -19], dir: [0.7, 0, 0.7], cos: 0.6 },
      { levels, sum } = Levels.choose(L, view, 9000, 0);
    assert(sum <= 9000 && sum > 5000, 'it uses ' + sum);
    assert(Math.min(...levels) < Math.max(...levels), 'every piece is as fine as the others');
    let wants = [];
    const sent = new Map(),
      P = new Pages(
        L,
        30 * 1024,
        (pages, d) => pages.forEach((p, i) => sent.set(p, d.slice(i * PAGE * 8, (i + 1) * PAGE * 8))),
        (l) => (wants = l),
      ),
      out = new Uint32Array(P.room);
    P.plan(view, 9000);
    assert(wants.length, 'nothing is asked for');
    P.got(wants[0], null); // this one can not be read
    for (let i = 0; i < 12; i++) {
      for (const f of wants) P.got(f, ready[f]);
      wants = [];
      P.plan({ ...view, eye: [i * 3 - 19, 4, i * 3 - 19] }, 9000);
      const n = P.sort({ ...view, eye: [i * 3 - 19, 4, i * 3 - 19] }, out);
      let before = Infinity;
      for (let k = 0; k < n; k++) {
        const at = new Float32Array(sent.get((out[k] / PAGE) | 0).buffer),
          o = (out[k] % PAGE) * 8,
          d = Math.hypot(-at[o] - i * 3 + 19, -at[o + 1] - 4, at[o + 2] - i * 3 + 19);
        assert(d <= before * 1.001 + 0.01, `${d} after ${before}`);
        before = d;
      }
      // while a file is on its way, or can not be read, a piece may stand in a finer level than it should
      assert(n <= 9000 * 1.3 && (i < 2 || n > 500), 'it draws ' + n);
      const used = P.now.flatMap((e) => (e ? e.pages : []));
      assert.equal(new Set([...used, ...P.free]).size, P.room / PAGE, 'pages are lost');
      assert.equal(used.length + P.free.length, P.room / PAGE, 'a page is used twice');
    }
  });

  await test('splat files: what stands on the ground stands on the street of the scan for a pilot too', () => {
    const def = () => ({ look: [[0, 0, 0, 1, 1, 1, '#fff']], up: 0 }),
      d = { cells: [[0, 'wall', 2, '#fff', [70, 4]]], still: [[1, 100, 100, 0, 0, 0]] };
    const boxes = [plot(0, 0, d, def, []), plot(0, 0, d, def, [], () => 7)];
    assert(boxes[0].length === 5, 'a wall of four squares and a thing are ' + boxes[0].length + ' boxes');
    boxes[0].forEach((b, i) => assert.equal(boxes[1][i].y, b.y + 7));
  });

  await store(test);
  await reader(test);
}
// scan-read.js without a browser: the scene comes in two files, the second one is slow
async function reader(test) {
  const run = async (spoil, levels = 1) => {
    const s = scan(yard()),
      n = s.meta.count,
      heard = [],
      self = { postMessage: (m) => heard.push(m) },
      sent = [],
      bound = { min: [-20, -12, -20], max: [20, 0, 20] },
      lod = {
        lodLevels: levels,
        filenames: Array.from({ length: levels * 2 }, (_, i) => `${i >> 1}_${i & 1}/meta.json`),
        tree: {
          bound,
          children: [0, 1].map((k) => ({
            bound,
            lods: Object.fromEntries(
              Array.from({ length: levels }, (_, l) => [l, { file: l * 2 + k, offset: 0, count: n >> (l * 3) }]),
            ),
          })),
        },
      },
      names = [];
    let asked = false;
    const port = {
        postMessage: (m, move) => {
          sent.push(move ? structuredClone(m, { transfer: move }) : m);
          // and once more at once: this is how the survey was left with an empty file
          if (sent.length === 2) port.onmessage({ data: [0] });
        },
      },
      folder = {
        sum: 0,
        json: async (name) => {
          if (name === 'lod-meta.json') return lod;
          if (name === 'settings.json') return {};
          names.push(name);
          // the sorting asks for the first file while the survey waits for the second one
          if (!asked) queueMicrotask(() => port.onmessage({ data: [0] }));
          asked = true;
          if (name.startsWith('0_1')) await new Promise((r) => setTimeout(r, 60));
          return s.meta;
        },
        get: async (name) =>
          s.files[s.meta.means.files.concat('scales.webp', 'quats.webp', 'sh0.webp').indexOf(name.slice(4))],
      };
    inside(
      'scan-read.js',
      { self, console, Uint32Array, setTimeout },
      {
        ...{
          start: Ground.start,
          measure: Ground.survey,
          Levels,
          Vox,
          list: Sog.list,
          sog: Sog.sog,
          grow: Sog.grow,
          WORDS: 8,
        },
        cubes: spoil ? () => JSON.parse('{') : Ground.cubes,
        ...{
          camera: () => CAMERA,
          MB: 1048576,
          Shut: Error,
          find: async () => ({ folder, kind: 'levels', walls: false }),
        },
      },
    );
    await self.onmessage({ data: { t: 'open', port, id: 'x', most: 9 } });
    return { heard, sent, names };
  };
  await test('splat files: the picture and the survey need the same file at the same time, and both get it whole', async () => {
    const { heard, sent } = await run(),
      walls = heard.find((m) => m.t === 'walls');
    assert(!heard.some((m) => m.t === 'shut'), JSON.stringify(heard.find((m) => m.t === 'shut')));
    assert(walls.V.nodes.length > 100 && walls.grid, 'the survey found nothing');
    assert(
      sent.some((m) => m.file === 0 && m.data.length > 1000),
      'the picture has no file',
    );
  });
  await test('splat files: the coarsest files of all pieces come first, so that the whole place is seen after little has come', async () => {
    const { names } = await run(false, 3);
    assert.deepEqual(names.slice(0, 2).sort(), ['2_0/meta.json', '2_1/meta.json'], names.join());
    assert(names.length > 2, 'the walls never came');
  });
  await test('splat files: a place that can not be measured is still shown', async () => {
    const { heard } = await run(true);
    assert(!heard.some((m) => m.t === 'shut'));
    assert.equal(heard.find((m) => m.t === 'walls').V.nodes.length, 0);
  });
}

// a made-up store: what lies there, and what is asked for
function shelf(files, broken = () => false) {
  const asked = [],
    answer = (status, body) => ({
      ok: status === 200,
      status,
      headers: { get: () => null },
      body: new Blob([body]).stream(),
    });
  return {
    asked,
    ...inside('scan-store.js', {
      URL,
      TextDecoder,
      Uint8Array,
      Response,
      Error,
      AbortController,
      AbortSignal,
      setTimeout,
      clearTimeout,
      fetch: async (url, o) => {
        asked.push([url, o]);
        if (broken(url)) throw new Error('no line');
        const f = files[url.replace(/^https:\/\/d28zzqy0iyovbz\.cloudfront\.net\//, '')];
        return f === undefined ? answer(403, '') : answer(200, f);
      },
    }),
  };
}
async function store(test) {
  const why = (p) =>
    p.then(
      () => 'open',
      (e) => e.why || e.stack,
    );
  await test('splat files: the newest version is found, and why a scene does not open is told apart', async () => {
    const id = '70b50d42',
      s = shelf({
        [id + '/v1/settings.json']: '{}',
        [id + '/v3/settings.json']: '{}',
        [id + '/v6/settings.json']: '{}',
        [id + '/v6/lod-meta.json']: '{"a":1}',
        [id + '/v6/bad.json']: '{',
      }),
      r = await s.find(id);
    assert.deepEqual([r.folder.at, r.kind, r.walls], [`${s.STORE}/${id}/v6/`, 'levels', false]);
    for (const [url, o] of s.asked) {
      assert(url.startsWith(s.STORE + '/' + id + '/v'), url);
      assert.deepEqual([o.credentials, o.redirect, o.referrerPolicy], ['omit', 'error', 'no-referrer']);
    }
    assert.equal((await r.folder.json('lod-meta.json')).a, 1);
    assert.equal(await why(r.folder.json('bad.json')), 'broken');
    assert.equal(await why(r.folder.get('lod-meta.json', 3)), 'big');
    assert.equal(await why(r.folder.get('none.webp')), 'broken');
    assert.equal(await why(shelf({}).find(id)), 'gone');
    const n = shelf({});
    assert.equal(await why(n.find('../../x')), 'gone');
    assert.equal(n.asked.length, 0, 'an address was made from words');
    assert.equal(await why(shelf({}, () => true).find(id)), 'net');
    const one = { [id + '/v1/settings.json']: '{}' };
    assert.equal(await why(shelf({ ...one, [id + '/v1/scene.compressed.ply']: '' }).find(id)), 'old');
    assert.equal(await why(shelf({ ...one, [id + '/v1/scene.gsaf']: '' }).find(id)), 'moves');
    assert.equal((await shelf({ ...one, [id + '/v1/meta.json']: '{}' }).find(id)).kind, 'one');
  });

  await test('splat files: where the camera of a scene stands is read, nonsense is not, and every reason has its sentence', () => {
    const s = shelf({}),
      eye = { position: [1, 2, 3], target: [4, 5, 6] };
    assert.deepEqual(JSON.parse(JSON.stringify(s.camera({ cameras: [{ initial: eye }] }))), {
      at: [1, 2, 3],
      to: [4, 5, 6],
    });
    for (const bad of [
      null,
      {},
      { cameras: 5 },
      { cameras: [{ initial: { position: ['a', 1, 2], target: [1, 2, 3] } }] },
    ])
      assert(!s.camera(bad), JSON.stringify(bad));
    for (const l of ['en', 'ru']) {
      const words = JSON.parse(
        fs.readFileSync(path.join(__dirname, '..', '..', 'client', 'lang', l + '.json'), 'utf8'),
      );
      for (const w of ['gone', 'net', 'old', 'moves', 'broken', 'big', 'card']) assert(words['sc_' + w], l + ' ' + w);
    }
  });
}

module.exports = { pure, picture, scan, yard };
