// No checks: makes small .glb files by code, whole ones and every kind of broken one, for models.js.
//   node living/server/test/make-glb.js car.glb     writes the little car and says its sum and size, ready for a move
'use strict';
const zlib = require('zlib'),
  crypto = require('crypto');

// a file out of its description and its numbers
function pack(j, bin) {
  const text = Buffer.from(JSON.stringify(j)),
    a = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 32)]),
    b = Buffer.concat([bin, Buffer.alloc((4 - (bin.length % 4)) % 4)]),
    head = Buffer.alloc(20),
    mid = Buffer.alloc(8);
  head.writeUInt32LE(0x46546c67, 0);
  head.writeUInt32LE(2, 4);
  head.writeUInt32LE(28 + a.length + b.length, 8);
  head.writeUInt32LE(a.length, 12);
  head.write('JSON', 16);
  mid.writeUInt32LE(b.length, 0);
  mid.write('BIN\0', 4);
  return Buffer.concat([head, a, mid, b]);
}
const whole = (b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.length);

// a picture of n by n dots: at(x, y) gives red, green, blue
function png(n, at) {
  const crc = (b) => {
      let c = ~0;
      for (const v of b) {
        c ^= v;
        for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
      }
      return ~c >>> 0;
    },
    piece = (name, body) => {
      const b = Buffer.concat([Buffer.from(name), body]),
        o = Buffer.alloc(b.length + 8);
      o.writeUInt32BE(body.length, 0);
      b.copy(o, 4);
      o.writeUInt32BE(crc(b), b.length + 4);
      return o;
    },
    head = Buffer.alloc(13),
    rows = Buffer.alloc(n * (n * 3 + 1));
  head.writeUInt32BE(n, 0);
  head.writeUInt32BE(n, 4);
  head[8] = 8;
  head[9] = 2;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) rows.set(at(x, y), y * (n * 3 + 1) + 1 + x * 3);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    piece('IHDR', head),
    piece('IDAT', zlib.deflateSync(rows)),
    piece('IEND', Buffer.alloc(0)),
  ]);
}

// puts numbers and pictures one behind the other and names them the way glTF does
class Maker {
  constructor() {
    this.parts = [];
    this.at = 0;
    this.j = { asset: { version: '2.0' }, buffers: [{}], bufferViews: [], accessors: [] };
  }
  view(b) {
    const pad = (4 - (this.at % 4)) % 4;
    this.parts.push(Buffer.alloc(pad), b);
    this.j.bufferViews.push({ buffer: 0, byteOffset: this.at + pad, byteLength: b.length });
    this.at += pad + b.length;
    return this.j.bufferViews.length - 1;
  }
  list(l, type, more) {
    const n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[type],
      kind = { Uint8Array: 5121, Uint16Array: 5123, Uint32Array: 5125, Float32Array: 5126 }[l.constructor.name];
    this.j.accessors.push({
      bufferView: this.view(Buffer.from(l.buffer, l.byteOffset, l.byteLength)),
      componentType: kind,
      count: l.length / n,
      type,
      ...more,
    });
    return this.j.accessors.length - 1;
  }
  done(more) {
    const bin = Buffer.concat(this.parts);
    this.j.buffers[0].byteLength = bin.length;
    return { j: Object.assign(this.j, more), bin };
  }
}
// the six sides of a box around 0,0,0, one step long each way: places, directions, places on the skin, triangles
function box() {
  const p = [],
    n = [],
    u = [],
    i = [];
  for (let a = 0; a < 3; a++)
    for (const s of [1, -1]) {
      const k = p.length / 3;
      for (const [x, y] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        const v = [0, 0, 0],
          d = [0, 0, 0];
        v[a] = s / 2;
        v[(a + 1) % 3] = (x * s) / 2;
        v[(a + 2) % 3] = y / 2;
        d[a] = s;
        p.push(...v);
        n.push(...d);
        u.push((x + 1) / 2, (1 - y) / 2);
      }
      i.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
  return { p: new Float32Array(p), n: new Float32Array(n), u: new Float32Array(u), i: new Uint16Array(i) };
}
// a little car: a painted body with a chequered skin, a cabin of metal, four dark wheels without normals, two lamps that glow
function car() {
  const m = new Maker(),
    b = box(),
    P = m.list(b.p, 'VEC3'),
    N = m.list(b.n, 'VEC3'),
    U = m.list(b.u, 'VEC2'),
    I = m.list(b.i, 'SCALAR'),
    image = m.view(png(64, (x, y) => (((x >> 3) + (y >> 3)) % 2 ? [220, 40, 40] : [250, 240, 230]))),
    ring = [];
  for (let k = 0; k < 16; k++) {
    const [a, e] = [k, k + 1].map((q) => (q / 16) * Math.PI * 2),
      at = (w, x) => [x, Math.sin(w) / 2, Math.cos(w) / 2];
    for (const x of [-0.5, 0.5])
      ring.push(...(x < 0 ? [[x, 0, 0], at(e, x), at(a, x)] : [[x, 0, 0], at(a, x), at(e, x)]).flat());
    ring.push(...[at(a, -0.5), at(e, -0.5), at(e, 0.5), at(a, -0.5), at(e, 0.5), at(a, 0.5)].flat());
  }
  const W = m.list(new Float32Array(ring), 'VEC3'),
    cube = (material) => ({
      primitives: [{ attributes: { POSITION: P, NORMAL: N, TEXCOORD_0: U }, indices: I, material }],
    }),
    wheel = (x, z) => ({ mesh: 2, translation: [x, 0.35, z], scale: [0.25, 0.7, 0.7] }),
    lamp = (x) => ({ mesh: 3, translation: [x, 0.7, 2.02], scale: [0.35, 0.2, 0.1] });
  return m.done({
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [
      { name: 'car', children: [1, 2, 3, 4, 5, 6, 7, 8] },
      { mesh: 0, translation: [0, 0.75, 0], scale: [1.8, 0.7, 4] },
      { mesh: 1, translation: [0, 1.35, -0.3], scale: [1.5, 0.6, 1.9] },
      ...[wheel(-0.9, 1.3), wheel(0.9, 1.3), wheel(-0.9, -1.3), wheel(0.9, -1.3), lamp(-0.6), lamp(0.6)],
    ],
    meshes: [cube(0), cube(1), { primitives: [{ attributes: { POSITION: W }, material: 2 }] }, cube(3)],
    materials: [
      { pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: 0.4 } },
      { pbrMetallicRoughness: { baseColorFactor: [0.5, 0.6, 0.7, 1], metallicFactor: 1, roughnessFactor: 0.25 } },
      { pbrMetallicRoughness: { baseColorFactor: [0.02, 0.02, 0.02, 1], metallicFactor: 0, roughnessFactor: 0.9 } },
      { pbrMetallicRoughness: { baseColorFactor: [1, 1, 0.8, 1] }, emissiveFactor: [1, 0.9, 0.6] },
    ],
    textures: [{ source: 0, sampler: 0 }],
    samplers: [{ wrapS: 10497, wrapT: 33071, magFilter: 9728 }],
    images: [{ bufferView: image, mimeType: 'image/png' }],
  });
}
const sum = (b) => crypto.createHash('sha256').update(b).digest('hex');

module.exports = { pack, whole, png, Maker, box, car, sum };

if (require.main === module) {
  const { j, bin } = car(),
    f = pack(j, bin);
  require('fs').writeFileSync(process.argv[2] || 'car.glb', f);
  console.log(`sha256: '${sum(f)}', kb: ${Math.ceil(f.length / 1024)}`);
}
