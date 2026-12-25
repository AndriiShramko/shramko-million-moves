// Checks of the real models (docs/beyond.md, way 2): what a move may say about them, that they stand again after a restart, who sees which; the courier that
// fetches them; and the reader, which gets good files, broken ones and thousands spoiled by chance. pure(test) needs no server; the rest goes over HTTP with
// a server of its own. Alone: node test/models.js
'use strict';
const assert = require('assert'),
  crypto = require('crypto'),
  fs = require('fs'),
  os = require('os'),
  path = require('path'),
  vm = require('vm'),
  { spawn } = require('child_process');
const { Spaces } = require('../spaces.js'),
  Models = require('../models.js'),
  { ready } = require('../cage.js'),
  { Browser } = require('./entry.js'),
  { inside, CLIENT } = require('./module.js'),
  { pack, whole, png, Maker, box, car, sum } = require('./make-glb.js');
const { read, LIMITS } = require(path.join(CLIENT, 'glb.js'));

const SUM = 'ab'.repeat(32),
  GOOD = { url: 'https://name.github.io/things/car.glb', sha256: SUM, kb: 2400 },
  look = [[0, 0.7, 0, 2, 1.4, 4.5, '#d8b13a']],
  move = (o) => JSON.stringify({ name: 'Taxis', things: { taxi: { name: 'Taxi', at: [0, 5], look } }, ...o }),
  TAXI = { taxi: { name: 'Taxi', at: [0, 5], look, model: { name: 'car', size: 4.5, turn: 90 } } },
  file = (o) => whole(pack(o.j, o.bin)),
  // the car, changed by f before it is packed
  changed = (f) => {
    const o = car();
    return file(f(o.j, o) || o);
  };

// every way to break a file, each with a part of the sentence that has to come back
const BROKEN = {
  'nothing at all': [() => new ArrayBuffer(0), /too short/],
  'no buffer': [() => 'glTF', /no bytes/],
  'another kind of file': [() => whole(Buffer.concat([png(4, () => [1, 2, 3]), Buffer.alloc(40)])), /no \.glb/],
  'version 1': [() => bytes((v) => v.setUint32(4, 1, true)), /version 2/],
  'cut in the middle': [() => file(car()).slice(0, 3000), /cut/],
  'something behind the end': [() => whole(Buffer.concat([Buffer.from(file(car())), Buffer.alloc(8)])), /cut/],
  'a description longer than the file': [() => bytes((v) => v.setUint32(12, 0x7ffffffc, true)), /wrong length/],
  'an odd length': [() => bytes((v) => v.setUint32(12, 1001, true)), /wrong length/],
  'no description first': [() => bytes((v) => v.setUint32(16, 7, true)), /begin with its description/],
  'a description that is no JSON': [() => bytes((v) => v.setUint8(20, 0x5d)), /can not be read/],
  'letters that are no letters': [() => bytes((v) => v.setUint8(24, 0xff)), /can not be read/],
  'a list for a description': [() => whole(pack([], Buffer.alloc(4))), /empty/],
  'a list in a list in a list': [
    () => {
      const t = '['.repeat(400000) + ']'.repeat(400000),
        b = pack({ asset: 1 }, Buffer.alloc(4)),
        a = Buffer.from(t);
      b.writeUInt32LE(a.length, 12);
      const o = Buffer.concat([b.subarray(0, 20), a, b.subarray(b.length - 12)]);
      o.writeUInt32LE(o.length, 8);
      return whole(o);
    },
    /can not be read|empty/,
  ],
  'glTF 1.0 inside': [(j) => void (j.asset.version = '1.0'), /glTF 2\.0/],
  'numbers in another file': [(j) => void (j.buffers[0].uri = 'https://evil.example/a.bin'), /another file/],
  'numbers written into the text': [(j) => void (j.buffers[0].uri = 'data:;base64,AAAA'), /another file/],
  'a picture in another file': [(j) => void (j.images[0] = { uri: 'https://evil.example/a.png' }), /another file/],
  'a drawing with a program in it': [(j) => void (j.images[0].mimeType = 'image/svg+xml'), /no PNG, JPEG or WebP/],
  'a picture that is none': [(j) => void (j.images[0].bufferView = 0), /a picture is no png/],
  'a picture of 60000 dots': [
    (j, o) => {
      const from = j.bufferViews[j.images[0].bufferView].byteOffset;
      o.bin.writeUInt32BE(60000, from + 16);
    },
    /60000 by 64/,
  ],
  'an extension that nobody knows': [(j) => void (j.extensionsUsed = ['EVIL_script']), /EVIL_script/],
  'a squeezed file': [(j) => void (j.extensionsRequired = ['KHR_draco_mesh_compression']), /without compression/],
  'glass that must be glass': [(j) => void (j.extensionsRequired = ['KHR_materials_transmission']), /not read here/],
  'an extension that is a tag': [(j) => void (j.extensionsUsed = ['<img src=x>']), /it uses imgsrcx,/],
  'a part inside itself': [(j) => void (j.nodes[1].children = [0]), /in a circle/],
  'two parts inside each other': [
    (j) => {
      j.nodes[1].children = [2];
      j.nodes[2].children = [1];
      j.nodes[0].children = [1];
    },
    /in a circle/,
  ],
  'a part at two places': [
    (j) => void j.nodes[1].children?.push(3) || void (j.nodes[1].children = [3]),
    /at two others/,
  ],
  'a child that is not there': [(j) => void (j.nodes[0].children = [99]), /out of its range/],
  'a scene that is not there': [(j) => void (j.scene = 4), /out of its range/],
  'a scene with nothing': [(j) => void (j.scenes = [{}]), /nothing stands/],
  'a place of a part that is no number': [(j) => void (j.nodes[1].translation = [0, null, 0]), /no number/],
  'a matrix with 15 numbers': [(j) => void (j.nodes[1].matrix = Array(15).fill(1)), /16 numbers/],
  'a turn of nothing': [(j) => void (j.nodes[1].rotation = [0, 0, 0, 0]), /turn/],
  'a mesh that is not there': [(j) => void (j.nodes[1].mesh = -1), /out of its range/],
  'a mesh called constructor': [(j) => void (j.nodes[1].mesh = 'constructor'), /out of its range/],
  'lines instead of triangles': [(j) => void (j.meshes[0].primitives[0].mode = 1), /only triangles/],
  'a piece without corners': [(j) => void (j.meshes[0].primitives[0].attributes = {}), /no corners/],
  'a corner that is not there': [(j, o) => void o.bin.writeUInt16LE(24, view(j, 3) + 4), /not there/],
  'triangles as fractions': [(j) => void (j.accessors[3].componentType = 5126), /wrong kind/],
  'half a triangle': [(j) => void (j.accessors[3].count = 35), /three corners/],
  'a corner that is NaN': [(j, o) => void o.bin.writeFloatLE(NaN, view(j, 0) + 8), /is no number/],
  'an endless corner': [(j, o) => void o.bin.writeFloatLE(Infinity, view(j, 0)), /is no number/],
  'a thousand million corners': [(j) => void (j.accessors[0].count = 1e9), /out of its range/],
  'more corners than bytes': [(j) => void (j.accessors[0].count = 9000), /out of its bytes|many entries/],
  'less than one corner': [(j) => void (j.accessors[0].count = -3), /out of its range/],
  'two corners and a half': [(j) => void (j.accessors[0].count = 2.5), /out of its range/],
  'fewer directions than corners': [(j) => void (j.accessors[1].count = 20), /many entries/],
  'numbers that begin outside': [(j) => void (j.accessors[0].byteOffset = 1e6), /out of its range/],
  'numbers at an odd place': [(j) => void (j.accessors[0].byteOffset = 2), /odd place/],
  'a stretch behind the end': [(j) => void (j.bufferViews[0].byteOffset = 1e8), /out of its range/],
  'a stretch before the beginning': [(j) => void (j.bufferViews[0].byteOffset = -4), /out of its range/],
  'a stretch of a second file': [(j) => void (j.bufferViews[0].buffer = 1), /another file/],
  'steps too small': [(j) => void (j.bufferViews[0].byteStride = 8), /out of its bytes/],
  'numbers that are changes': [(j) => void (j.accessors[0].sparse = { count: 1 }), /sparse/],
  'a material that is not there': [(j) => void (j.meshes[0].primitives[0].material = 9), /out of its range/],
  'the material before the first': [(j) => void (j.meshes[0].primitives[0].material = -1), /out of its range/],
  'a colour brighter than bright': [
    (j) => void (j.materials[1].pbrMetallicRoughness.baseColorFactor = [9, 0, 0, 1]),
    /between 0 and 1/,
  ],
  'a skin that lies in an unknown way': [(j) => void (j.samplers[0].wrapS = 5), /not known/],
  'a skin by a second set of places': [
    (j) => void (j.materials[0].pbrMetallicRoughness.baseColorTexture.texCoord = 1),
    /TEXCOORD_1/,
  ],
  'a body without bones': [(j) => void ((j.nodes[1].skin = 0), (j.skins = [{ joints: [] }])), /no bones/],
  'everything in one point': [(j) => void (j.nodes[0].scale = [0, 0, 0]), /no size/],
  'too many corners': [
    () => {
      const m = new Maker(),
        n = LIMITS.corners + 2,
        l = new Float32Array(n * 3).map((_, i) => i % 7);
      const P = m.list(l, 'VEC3'),
        N = m.list(l, 'VEC3'),
        i = Uint32Array.from({ length: n - (n % 3) }, (_, k) => k);
      return file(one(m, { attributes: { POSITION: P, NORMAL: N }, indices: m.list(i, 'SCALAR') }));
    },
    /more than 100000 corners/,
  ],
  'a small file that says it all a thousand times': [
    (j) => {
      j.meshes[2].primitives = Array(4999).fill(j.meshes[2].primitives[0]);
    },
    /more than 100000 (corners|triangles)/,
  ],
  'a hundred materials': [
    (j) => {
      j.materials = Array.from({ length: 100 }, () => ({}));
      j.meshes[1].primitives = j.materials.map((_, material) => ({ ...j.meshes[1].primitives[0], material }));
    },
    /60 materials/,
  ],
};
const view = (j, a) => j.bufferViews[j.accessors[a].bufferView].byteOffset,
  one = (m, piece) => m.done({ nodes: [{ mesh: 0 }], meshes: [{ primitives: [piece] }] });
// the good car with one place of the packed file changed
function bytes(f) {
  const b = file(car());
  f(new DataView(b));
  return b;
}

async function reader(test) {
  await test('models: the reader makes one step of a whole car, joined by its materials, with skins, metal, light and directions', () => {
    const d = read(file(car()));
    assert.equal(d.error, undefined);
    assert.equal(d.pieces.length, 4, 'four materials are four calls, not eight parts');
    assert.equal(d.triangles, 12 + 12 + 4 * 64 + 2 * 12);
    assert.equal(d.corners, 24 + 24 + 4 * 192 + 2 * 24, 'corners are shared where the file gives directions');
    const [paint, metal, wheels, lamps] = d.pieces;
    assert.equal(Math.max(...d.size), 1);
    const lo = [9, 9, 9],
      hi = [-9, -9, -9];
    for (const p of d.pieces)
      p.position.forEach((v, i) => {
        lo[i % 3] = Math.min(lo[i % 3], v);
        hi[i % 3] = Math.max(hi[i % 3], v);
      });
    assert(
      Math.abs(lo[1]) < 1e-6 && Math.abs(lo[0] + hi[0]) < 1e-6 && Math.abs(lo[2] + hi[2]) < 1e-6,
      'not in the middle',
    );
    assert(paint.uv && !metal.uv && paint.paint.map === 0 && metal.paint.metal === 1 && lamps.paint.glow[2] === 0.6);
    assert.deepEqual(d.skins, [{ picture: 0, x: 'repeat', y: 'clamp', dots: true, colour: true }]);
    assert.deepEqual([d.pictures.get(0).w, d.pictures.get(0).h], [64, 64]);
    // directions are one long and look away from the middle, given or found
    for (const p of [paint, wheels])
      for (let t = 0; t < p.index.length; t += 3) {
        const [a, b, c] = [0, 1, 2].map((q) => [0, 1, 2].map((r) => p.position[p.index[t + q] * 3 + r])),
          [e, f] = [b, c].map((q) => q.map((v, r) => v - a[r])),
          face = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]],
          n = [0, 1, 2].map((r) => p.normal[p.index[t] * 3 + r]);
        assert(Math.abs(Math.hypot(...n) - 1) < 1e-5);
        assert(face[0] * n[0] + face[1] * n[1] + face[2] * n[2] > 0, 'a triangle shows its back');
      }
  });
  await test('models: the reader turns a mirrored part right side out, reads small numbers, moves skins and bends a body by its bones', () => {
    const plain = read(file(car())),
      side = (d) => {
        const p = d.pieces[0],
          at = (k) => [0, 1, 2].map((r) => p.position[p.index[k] * 3 + r]),
          [a, b, c] = [at(0), at(1), at(2)],
          n = p.normal[p.index[0] * 3];
        return ((b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1])) * n > 0;
      };
    assert(side(plain));
    assert(side(read(changed((j) => void (j.nodes[0].scale = [-1, 1, 1])))), 'in a mirror it is inside out');
    const moved = read(
      changed((j) => {
        j.extensionsUsed = ['KHR_texture_transform'];
        j.materials[0].pbrMetallicRoughness.baseColorTexture.extensions = {
          KHR_texture_transform: { offset: [0.5, 0], scale: [2, 1] },
        };
      }),
    );
    moved.pieces[0].uv.forEach((v, i) => assert.equal(v, plain.pieces[0].uv[i] * (i % 2 ? 1 : 2) + (i % 2 ? 0 : 0.5)));
    // places as numbers of one byte, colours on the corners
    const m = new Maker(),
      b = box(),
      P = m.list(new Uint8Array(Array.from(b.p, (v) => (v > 0 ? 255 : 0))), 'VEC3', { normalized: true }),
      C = m.list(new Uint8Array(24 * 4).fill(51), 'VEC4', { normalized: true }),
      o = one(m, { attributes: { POSITION: P, COLOR_0: C }, indices: m.list(b.i, 'SCALAR') });
    assert.match(read(file(o)).error, /wrong kind/, 'small numbers need their extension');
    o.j.extensionsUsed = ['KHR_mesh_quantization'];
    const s = read(file(o));
    assert.equal(s.error, undefined);
    assert.deepEqual(s.size, [1, 1, 1]);
    assert(s.pieces[0].color.every((v) => Math.abs(v - 0.2) < 1e-6));
    // a body: its bones lift the upper half one step higher
    const k = new Maker(),
      Q = k.list(b.p, 'VEC3'),
      J = k.list(
        new Uint8Array(Array.from({ length: 96 }, (_, i) => (i % 4 ? 0 : b.p[(i / 4) * 3 + 1] > 0 ? 1 : 0))),
        'VEC4',
      ),
      W = k.list(new Float32Array(Array.from({ length: 96 }, (_, i) => (i % 4 ? 0 : 1))), 'VEC4'),
      body = one(k, { attributes: { POSITION: Q, JOINTS_0: J, WEIGHTS_0: W }, indices: k.list(b.i, 'SCALAR') });
    Object.assign(body.j, {
      nodes: [{ mesh: 0, skin: 0 }, {}, { translation: [0, 1, 0] }],
      skins: [{ joints: [1, 2] }],
    });
    assert.deepEqual(read(file(body)).size, [0.5, 1, 0.5]);
    body.j.skins[0].joints.pop();
    assert.match(read(file(body)).error, /bone that is not there/);
  });
  await test(`models: the reader says why it refuses each of ${Object.keys(BROKEN).length} broken files, and throws at none`, () => {
    assert(Object.keys(BROKEN).length >= 25);
    for (const [name, [make, why]] of Object.entries(BROKEN)) {
      const b = make.length ? changed(make) : make(),
        t = Date.now(),
        d = read(b);
      assert(d.error, name + ': it was taken');
      assert.match(d.error, why, name);
      assert(d.error.length < 260 && !/[<>\n]/.test(d.error), name + ': ' + d.error);
      assert(Date.now() - t < 1500, name + ' took ' + (Date.now() - t) + ' ms');
    }
  });
  await test('models: four thousand files spoiled by chance end the reader every time, quickly and with a word', () => {
    let seed = 20261225;
    const dice = (n) => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return Math.floor((seed / 4294967296) * n);
      },
      good = Buffer.from(file(car())),
      long = good.readUInt32LE(12),
      text = good.subarray(20, 20 + long).toString(),
      bin = good.subarray(28 + long),
      WORDS = [-1, 0, 1e9, 2.5, 1e308, null, 'x', '__proto__', [], {}, [[]], true, 4294967296, -0],
      spoil = (o) => {
        // one value somewhere in the description becomes another one
        let at = o;
        for (let k = 0; k < 9; k++) {
          const keys = Object.keys(at),
            q = keys[dice(keys.length)];
          if (q === undefined) return;
          if (!at[q] || typeof at[q] !== 'object' || dice(6) === 0) {
            if (dice(5)) at[q] = WORDS[dice(WORDS.length)];
            else delete at[q];
            return;
          }
          at = at[q];
        }
      },
      begin = Date.now();
    let taken = 0,
      worst = 0;
    for (let n = 0; n < 4000; n++) {
      let b;
      if (n % 2) {
        const o = JSON.parse(text);
        for (let k = 0; k <= dice(3); k++) spoil(o);
        b = pack(o, bin);
      } else {
        b = Buffer.from(good);
        for (let k = 0; k <= dice(12); k++) b[dice(3) ? dice(b.length) : dice(20 + long)] = dice(256);
        if (!dice(8)) b = b.subarray(0, dice(b.length));
      }
      const t = performance.now(),
        d = read(whole(b));
      worst = Math.max(worst, performance.now() - t);
      if (d.error) assert.equal(typeof d.error, 'string');
      else {
        taken++;
        for (const p of d.pieces) {
          const c = p.position.length / 3;
          assert(
            p.position.every(Number.isFinite) && p.normal.every(Number.isFinite),
            'no number reaches the card, n ' + n,
          );
          assert(p.index.every((i) => i < c) && p.normal.length === c * 3 && (!p.uv || p.uv.length === c * 2));
        }
      }
    }
    assert(Date.now() - begin < 20000, 'it took ' + (Date.now() - begin) + ' ms');
    assert(worst < 1000, 'one file took ' + worst + ' ms');
    assert(taken > 100 && taken < 3900, taken + ' of 4000 were taken: the check spoils too much or too little');
  });
}

async function moves(test) {
  await ready();
  const game = () => {
    const s = new Spaces(),
      [A, B] = ['Anna', 'Boris'].map((name) => s.common.join({ name }));
    return { s, A, B, w: s.open(A.id) };
  };
  await test('models: a move may name real models, its things wear them, and the page hears where they lie and what their sum is', () => {
    const { A, w } = game(),
      r = w.make(A, `(${move({ models: { car: GOOD }, things: TAXI })})`);
    assert(!r.error, r.error);
    assert.deepEqual(w.defs[Object.values(r.move.types)[0].def].model, [SUM, 4.5, 90]);
    assert.deepEqual(w.defs[Object.values(r.move.types)[0].def].look, look, 'the boxes are what one hits');
    assert.deepEqual(Models.shown(w, true), [['car', SUM, GOOD.url, 2400, 1]]);
    // only hosts under jumps may send on
    const at = (url) => Models.read({ car: { ...GOOD, url } }).models.get('car').jumps;
    assert.deepEqual([at(GOOD.url), at('https://huggingface.co/a/b/resolve/main/car.glb')], [false, true]);
    assert(!r.notes.some((n) => /model/.test(n)), r.notes.join());
    // the size comes from the boxes when nobody says it, and nothing is larger than it may be
    const size = (m) => {
      const q = w.make(A, `(${move({ models: { car: GOOD }, things: { taxi: { ...TAXI.taxi, model: m } } })})`, {
        dry: 1,
      });
      return Object.values(q.made.types)[0].model;
    };
    assert.deepEqual(size('car'), [SUM, 4.5, 0]);
    assert.deepEqual(size({ name: 'car', size: 1e9, turn: 'x' }), [SUM, 60, 0]);
    w.remove(r.move.id);
    assert.equal(Models.shown(w, true), undefined);
  });
  await test('models: what is wrong with a model is said, and its thing stays its boxes', () => {
    const { A, w, s } = game(),
      BAD = [
        [{ ...GOOD, url: 'http://name.github.io/car.glb' }, /https/],
        [{ ...GOOD, url: 'https://127.0.0.1/car.glb' }, /number/],
        [{ ...GOOD, url: 'https://localhost/car.glb' }, /public/],
        [{ ...GOOD, url: 'https://moves.flyreelstudio.eu/world/car.glb' }, /game itself/],
        [{ ...GOOD, url: 'https://a:b@name.github.io/car.glb' }, /password/],
        [{ ...GOOD, url: 'https://name.github.io/car.gltf' }, /only a \.glb/],
        [{ ...GOOD, sha256: 'abc' }, /64 signs/],
        [{ ...GOOD, sha256: undefined }, /64 signs/],
        [{ ...GOOD, kb: 0 }, /kb is missing/],
        [{ ...GOOD, kb: 12289 }, /12288 at most.*elsewhere/],
        ['https://name.github.io/car.glb', /written like this/],
      ];
    for (const [m, why] of BAD) {
      const r = w.make(A, `(${move({ models: { car: m }, things: TAXI })})`, { dry: 1 });
      assert(!r.error, r.error);
      assert.match(r.made.notes.join('\n'), why, JSON.stringify(m));
      assert.match(r.made.notes.join('\n'), /taxi stays as its boxes/);
      assert.equal(Object.values(r.made.types)[0].model, undefined);
    }
    for (const models of [{ '__proto__ x': GOOD }, { '<b>': GOOD }, [], 'car']) {
      const r = w.make(A, `(${move({ models })})`, { dry: 1 });
      assert(!r.error && r.made.notes.length, JSON.stringify(models));
    }
    assert.match(w.make(A, `(${move({ models: { car: GOOD } })})`, { dry: 1 }).made.notes.join(), /no thing wears/);
    // on the common land everything stays as it was
    const r = s.common.make(A, `(${move({ models: { car: GOOD }, things: TAXI })})`);
    assert(!r.error, r.error);
    assert.match(r.notes.join(), /only in the inner world/);
    assert(!r.move.models && !Object.values(r.move.types)[0].model);
  });
  await test('models: one world holds only so many and so much, a file counts once, and what a move replaces does not count', () => {
    const { A, w } = game(),
      many = (n, kb, from = 0) =>
        Object.fromEntries(
          Array.from({ length: n }, (_, i) => [
            'm' + i,
            { ...GOOD, kb, sha256: (from + i).toString(16).padStart(64, '0') },
          ]),
        ),
      make = (models, o) => w.make(A, `(${move({ models })})`, o),
      a = make(many(5, 12000));
    assert(!a.error, a.error);
    assert.match(make(many(1, 12000, 90)).error, /6 models with 71 MB.*elsewhere/);
    assert(!make(many(5, 12000)).error, 'the same files count twice');
    const again = make(many(5, 12000, 50), { replace: a.move.id });
    assert.match(again.error, /MB/, 'the second move still stands');
    const { A: B, w: v } = game();
    assert(!v.make(B, `(${move({ models: many(40, 10) })})`).error);
    assert.match(v.make(B, `(${move({ models: many(1, 10, 80) })})`).error, /41 models/);
  });
  await test('models: a stranger in a world open to all sees only what lies on a host of the list, a friend sees everything', () => {
    const { A, w } = game(),
      own = { ...GOOD, url: 'https://models.anna.dev/car.glb', sha256: 'cd'.repeat(32) },
      r = w.make(A, `(${move({ models: { car: GOOD, own }, things: TAXI })})`);
    assert.match(r.notes.join('\n'), /models from models\.anna\.dev: a visitor is asked/);
    assert.deepEqual(
      Models.shown(w, true).map((e) => [e[0], e[4]]),
      [
        ['car', 1],
        ['own', 0],
      ],
    );
    assert.deepEqual(
      Models.shown(w, false).map((e) => e[0]),
      ['car'],
    );
  });
}

// the files of the page that fetch and check, in a made-up browser
async function page(test) {
  const wait = () => new Promise((r) => setTimeout(r, 5));
  await test('models: the courier gives away what it was asked for, stops at the promised size, and answers nobody but our page', async () => {
    const run = (parts, status = 200) => {
      const told = [],
        clock = [],
        parent = { postMessage: (m, to) => told.push([m, to]) },
        seen = {};
      let hear;
      const ctx = vm.createContext({
        parent,
        location: { href: 'https://moves.flyreelstudio.eu/world/courier.html' },
        URL,
        AbortController,
        Uint8Array,
        setTimeout: (f, ms) => (clock.push(ms), setTimeout(f, ms)),
        clearTimeout,
        addEventListener: (_, f) => (hear = f),
        fetch: async (url, o) => {
          Object.assign(seen, { url, o, read: 0 });
          return {
            ok: status === 200,
            status,
            body: {
              getReader: () => ({
                read: async () =>
                  seen.read < parts.length ? { value: new Uint8Array(parts[seen.read++]) } : { done: true },
              }),
            },
          };
        },
      });
      vm.runInContext(fs.readFileSync(path.join(CLIENT, 'courier.js'), 'utf8'), ctx);
      return {
        told,
        clock,
        seen,
        parent,
        ask: (e) => hear({ source: parent, origin: 'https://moves.flyreelstudio.eu', ...e }),
      };
    };
    const get = { smm: 1, t: 'get', n: 1, url: GOOD.url, most: 5 };
    let c = run([[1, 2], [3], [4, 5]]);
    assert.equal(c.told[0][0].t, 'ready');
    c.ask({ data: get });
    await wait();
    const [m, to] = c.told[1];
    assert.deepEqual([m.t, m.n, m.bytes.byteLength, to], ['here', 1, 5, 'https://moves.flyreelstudio.eu']);
    assert.deepEqual([c.seen.o.credentials, c.seen.o.referrerPolicy], ['omit', 'no-referrer']);
    // name.github.io sends on to any address its owner likes: that one would hear of the visitor, who was never asked
    assert.equal(c.seen.o.redirect, 'error', 'it goes on to an address nobody has looked at');
    c.ask({ data: { ...get, stay: false } });
    await wait();
    assert.equal(c.seen.o.redirect, 'follow');
    // a server that gives one byte now and then: it ends with the page's patience
    c = run([[1]]);
    c.ask({ data: get });
    assert(c.clock.includes(180000), 'nothing ends a file that never comes to its end');
    c = run([[1, 2, 3], [4, 5, 6], [7]]);
    c.ask({ data: get });
    await wait();
    assert.deepEqual([c.told[1][0].why, c.seen.read, c.seen.o.signal.aborted], ['big', 2, true], 'it read on');
    c = run([], 404);
    c.ask({ data: get });
    await wait();
    assert.deepEqual([c.told[1][0].why, c.told[1][0].code], ['http', 404]);
    c = run([[1]]);
    c.ask({ data: get, origin: 'https://evil.example' });
    c.ask({ data: get, source: {} });
    c.ask({ data: { ...get, url: 'http://name.github.io/a.glb' } });
    c.ask({ data: { ...get, most: 1e9 } });
    c.ask({ data: null });
    await wait();
    assert.equal(c.told.length, 1, 'it worked for a stranger');
    assert.equal(c.seen.url, undefined);
  });
  await test('models: the page takes bytes only from its courier, only with the right sum, and keeps them', async () => {
    const B = file(car()),
      S = sum(Buffer.from(B)),
      store = new Map(),
      asked = [];
    let hear,
      answer = () => ({ t: 'here', bytes: B.slice(0) });
    const win = {
        postMessage(m, to) {
          asked.push([m, to]);
          // others shout first: the same words from another window, and from this one with an origin
          const evil = { smm: 1, t: 'here', n: m.n, bytes: new ArrayBuffer(8) };
          hear({ source: {}, origin: 'null', data: evil });
          hear({ source: win, origin: 'https://moves.flyreelstudio.eu', data: evil });
          hear({ source: win, origin: 'null', data: { smm: 1, n: m.n, ...answer(m) } });
        },
      },
      name = (u) => new URL(u, 'https://x.y').pathname,
      box = {
        match: async (u) => store.get(name(u)),
        keys: async () => [...store.keys()].map((k) => ({ url: 'https://x.y' + k + '?n=9' })),
        put: async (u, r) => store.set(name(u), r.clone()),
        delete: async (u) => store.delete(name(u.url || u)),
      },
      made = [],
      { bytesOf } = inside('model-bytes.js', {
        console,
        crypto: crypto.webcrypto,
        ArrayBuffer, // the bytes of the check come from this side of the made-up browser
        Uint8Array,
        Response,
        URL,
        setTimeout,
        clearTimeout,
        caches: { open: async () => ({ ...box, match: async (u) => (store.get(name(u)) || { clone() {} }).clone() }) },
        addEventListener: (_, f) => (hear = f),
        document: {
          createElement: () => ({ contentWindow: win, setAttribute: (k, v) => made.push([k, v]) }),
          body: {
            append: () => setTimeout(() => hear({ source: win, origin: 'null', data: { smm: 1, t: 'ready' } }), 1),
          },
        },
      });
    const kb = Math.ceil(B.byteLength / 1024);
    assert.equal(sum(Buffer.from(await bytesOf(S, GOOD.url, kb))), S);
    assert.deepEqual(made, [['sandbox', 'allow-scripts']], 'the frame of the courier has more rights than one');
    assert.deepEqual({ ...asked[0][0] }, { smm: 1, t: 'get', n: 1, url: GOOD.url, most: kb * 1024, stay: false });
    await bytesOf(S, GOOD.url, kb);
    assert.equal(asked.length, 1, 'it is fetched again though it is here');
    // somebody changed the file behind the address
    await assert.rejects(bytesOf(SUM, GOOD.url, kb), /another file now/);
    assert.equal(store.size, 1, 'a wrong file is kept');
    answer = () => ({ t: 'no', why: 'big' });
    await assert.rejects(bytesOf(SUM, GOOD.url, kb), (e) => /larger than/.test(e.message) && !e.again);
    answer = () => ({ t: 'no', why: 'closed' });
    await assert.rejects(bytesOf(SUM, GOOD.url, kb), (e) => /Access-Control-Allow-Origin/.test(e.message) && e.again);
  });
  await test('models: before a visitor has said yes nothing is loaded, then the nearest comes first, and what goes gives its memory back', async () => {
    const node = () => ({
        dataset: {},
        hidden: false,
        append(...l) {
          this.l = l;
        },
        replaceChildren(...l) {
          this.l = l;
        },
      }),
      cards = [],
      loaded = [],
      stays = [],
      freed = [],
      keep = new Map(),
      later = [],
      kind = (sum) => ({ model: [sum, 2, 0] }),
      here = {
        ST: [
          { d: kind('far'), x: 50, z: 0 },
          { d: kind('near'), x: 5, z: 0 },
        ],
        me: { id: 'p2' },
        place: null,
      },
      far = (host, kb) =>
        ['far', 'near', 'unseen'].map((s) => [s, s, `https://${host}/${s}.glb`, kb, host === 'a.github.io' ? 1 : 0]);
    const page = {
      createElement: () => {
        const n = node();
        cards.push(n);
        return n;
      },
      body: { append() {} },
    };
    let now = 0;
    class G {
      constructor() {
        this.userData = {};
        this.scale = { setScalar: (k) => (this.k = k) };
        this.rotation = {};
        this.l = [];
      }
      add(o) {
        this.l.push(o);
      }
    }
    const M = inside(
        'models.js',
        {
          console,
          URL,
          performance: { now: () => now },
          setTimeout: (f) => later.push(f),
          localStorage: { getItem: (k) => keep.get(k) || null, setItem: (k, v) => keep.set(k, v) },
          document: page,
        },
        {
          ...inside('ask.js', { document: page }),
          made: async (d) => ({ parts: [{ geo: d.sum, mats: ['good', 'plain'] }], free: () => freed.push(d.sum) }),
          read: (b) => ({ sum: b, memory: 1000, triangles: 1e5 }),
          bytesOf: async (s, u, k, stay) => (loaded.push(s), stays.push(stay), s),
          Lost: Error,
          A: new Map(),
          here,
          target: { x: 0, z: 0 },
          T: { Group: G, Mesh: G },
          toast() {},
          S: { say: (k, o) => k + JSON.stringify(o) },
        },
      ),
      step = async () => {
        now += 500;
        const r = M.tend(0);
        await wait();
        return r;
      };
    // over 10 MB: the card first
    here.place = { id: 'p1', models: far('a.github.io', 5000) };
    await step();
    assert.deepEqual(loaded, []);
    const card = cards[0],
      press = (i) => card.l[3].l[i].onclick();
    assert(!card.hidden && /"mb":15/.test(card.l[1].textContent) && /a\.github\.io/.test(card.l[1].textContent));
    press(1);
    await step();
    assert(card.hidden && !loaded.length, 'a no is no no');
    // a small one of a host that a keeper knows needs no question; the near one comes first, and what stands nowhere is not loaded
    here.place = { id: 'p3', models: far('a.github.io', 100) };
    await step();
    await step();
    await step();
    assert.deepEqual(loaded, ['near', 'far']);
    assert.deepEqual(stays, [true, true], 'they may come from another address than the one that is known');
    assert(card.hidden);
    assert.equal(M.figure(kind('near')).l[0].k, 2);
    assert.equal(M.laid(kind('unseen')), null);
    // the near one stands there thousands of times now: too much for the card, its things are boxes again and it is not tried anew
    for (let i = 0; i < 200; i++) here.ST.push({ d: kind('near'), x: 5, z: i });
    assert.deepEqual([...(await step())], ['near']);
    await step();
    assert.deepEqual(
      [M.figure(kind('near')), loaded.length],
      [null, 2],
      'a model on thousands of things stops the card',
    );
    assert(M.figure(kind('far')));
    here.ST.length = 2;
    M.tend(3); // the same picture on a weak card
    later.splice(0).forEach((f) => f());
    assert.deepEqual(freed.splice(0), ['near']);
    here.place = { id: 'p5', models: undefined };
    assert.deepEqual([...(await step())].sort(), ['far'], 'the things are not drawn anew');
    for (const f of later.splice(0)) f();
    assert.deepEqual(freed.sort(), ['far'], 'the memory is not given back');
    // another host: asked once for this world, whatever its size
    here.place = { id: 'p4', models: far('b.dev', 100) };
    await step();
    assert(
      !card.hidden && loaded.length === 2,
      'a server that nobody has looked at hears of the visitor without a question',
    );
    press(0);
    await step();
    here.place = { id: 'p6', models: undefined };
    await step();
    here.place = { id: 'p4', models: far('b.dev', 100) };
    await step();
    assert(card.hidden && loaded.length === 4, 'the same question comes twice');
  });
  await test('models: only the courier may talk to the world, in the rules of the server and of nginx', () => {
    const conf = fs
        .readFileSync(path.join(__dirname, '..', '..', '..', 'deploy', 'nginx.conf'), 'utf8')
        .replace(/\r/g, ''),
      own = /location = \/world\/courier\.html \{([\s\S]*?)\n {4}\}/.exec(conf);
    assert(own, 'nginx has no place of its own for the courier');
    assert(/proxy_pass \$world_upstream;/.test(own[1]));
    assert(
      !/Content-Security-Policy|X-Frame-Options|Referrer-Policy/.test(own[1]),
      'nginx doubles a rule of the server',
    );
    assert(/proxy_set_header Cookie "";/.test(own[1]), 'the courier hears who the visitor is');
    assert(
      /default "default-src 'self';[^"]*connect-src 'self'\$moves_stores;/.test(conf),
      'the main page may talk to others',
    );
  });
}

async function pure(test) {
  await moves(test);
  await reader(test);
  await page(test);
}

async function server(test) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-models-')),
    port = 28400 + Math.floor(Math.random() * 300),
    base = 'http://localhost:' + port,
    KEY = 'v1ZBrf1k62AdtHjn', // Anna of the old save
    sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
    ask = async (u, b) => {
      const r = await fetch(base + u, b === undefined ? {} : { method: 'POST', body: b });
      return { s: r.status, h: r.headers, t: await r.text() };
    };
  let srv,
    log = '';
  fs.copyFileSync(path.join(__dirname, 'saved-world.jsonl'), path.join(dir, 'world.jsonl'));
  const start = async () => {
    srv = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
      env: { ...process.env, PORT: String(port), DATA_DIR: dir, PUBLIC_URL: base },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    for (const s of [srv.stdout, srv.stderr]) s.on('data', (d) => (log += d));
    for (let i = 0; i < 100; i++) {
      await sleep(100);
      try {
        if ((await ask('/api/world/health')).s === 200) return;
      } catch (e) {
        void e;
      }
    }
    throw new Error('the server did not start: ' + log.slice(-600));
  };
  try {
    await start();
    await test('models: over HTTP a move with a model comes to the page, and stands again after a restart', async () => {
      const done = async (u, b = '') => {
        const r = await ask(`/w/${KEY}/${u}`, b);
        assert(r.s === 200 && !/^NOT/.test(r.t), u + ': ' + r.t.slice(0, 400));
        return r.t;
      };
      await done('inside');
      const said = await done('make', `(${move({ models: { car: GOOD }, things: TAXI })})`);
      assert(!/left out/.test(said), said);
      const see = async () => {
        const b = new Browser(base);
        assert.equal((await b.go('move', { key: KEY })).s, 200);
        const map = (await b.ask('/api/world/map?x=4112&z=4112&r=60')).j,
          n = Math.max(...map.plots.flatMap((p) => p.still.map((u) => u[5]))),
          defs = (await b.ask('/api/world/defs?l=' + n)).t;
        assert(defs.includes(`"model":["${SUM}",4.5,90]`), defs.slice(0, 300));
        return map.place.models;
      };
      const want = [['car', SUM, GOOD.url, 2400, 1]];
      assert.deepEqual(await see(), want);
      const t = Date.now();
      while (JSON.parse((await ask('/api/world/health')).t).save.at <= t) await sleep(200);
      srv.kill('SIGKILL');
      await sleep(400);
      await start();
      assert.deepEqual(await see(), want);
    });
    await test('models: the courier comes with rules of its own and nobody else has them', async () => {
      const c = await ask('/world/courier.html'),
        csp = c.h.get('content-security-policy');
      assert.equal(c.s, 200);
      assert.match(
        csp,
        /^sandbox allow-scripts; default-src 'none'; script-src 'self'; connect-src https:; frame-ancestors 'self'/,
      );
      assert(!/allow-same-origin/.test(csp));
      const again = await fetch(base + '/world/courier.html', { headers: { 'if-none-match': c.h.get('etag') } });
      assert.deepEqual([again.status, again.headers.get('content-security-policy')], [304, csp]);
      for (const f of ['courier.js', 'index.html'])
        assert.equal((await ask('/world/' + f)).h.get('content-security-policy'), "frame-ancestors 'none'");
    });
  } finally {
    srv.kill('SIGKILL');
    await sleep(300);
    fs.rmSync(dir, { recursive: true, force: true });
  }
  return log;
}
module.exports = { pure, server };
if (require.main === module)
  (async () => {
    let bad = 0;
    const test = async (name, f) => {
      const t = Date.now();
      try {
        await f();
        console.log('ok  ', name, `(${Date.now() - t} ms)`);
      } catch (e) {
        bad++;
        console.log('FAIL', name, '\n     ', String(e.stack).slice(0, 1200));
      }
    };
    await pure(test);
    await server(test);
    process.exit(bad ? 1 : 0);
  })();
