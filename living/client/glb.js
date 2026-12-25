// Reads a .glb (glTF 2.0 in one file) that a stranger has made: bytes in, plain lists of numbers out, nothing of the browser is touched here. Every index,
// place, length, count and type is looked at before it is used, and everything is counted before room is made for it. What is not as it has to be refuses the
// file with a sentence, { error }, and never throws. glb-mesh.js makes something to draw of the lists.
//
// A model stands still: animations and shapes that blend are left out, a body with bones stands as it was saved. All its parts are laid together, one mesh
// for each material, so a car of three hundred parts costs a weak graphics card a few calls. It comes out one step long (its longest side), standing on
// the ground, its middle over 0,0; whoever draws it says how large it is.

// for the sake of weak graphics cards (docs/beyond.md)
export const LIMITS = {
  bytes: 12 * 1024 * 1024,
  text: 2 * 1024 * 1024, // of the description inside
  corners: 100000,
  triangles: 100000,
  parts: 4000,
  bones: 512,
  paints: 60, // each is one call for the graphics card
  side: 4096, // of a picture as it lies in the file
  memory: 96 * 1024 * 1024, // on the graphics card, with the pictures made small
  work: 12000000, // numbers that are read or gone through all in all: a file may name the same ones again and again
};
class Refusal extends Error {}
const no = (why) => {
    throw new Refusal(why);
  },
  need = (ok, why) => ok || no(why),
  // a word of the file inside a sentence of ours
  word = (s) =>
    String(s)
      .replace(/[^\w.-]/g, '')
      .slice(0, 50) || 'without a name';

// ---------- the description: lists, numbers, places in lists ----------
const thing = (o) => !!o && typeof o === 'object' && !Array.isArray(o),
  part = (o, k, what) => (o[k] === undefined ? {} : (need(thing(o[k]), `${what}: ${k} is not as it has to be`), o[k])),
  list = (o, k, most = 20000) =>
    o[k] === undefined
      ? []
      : (need(Array.isArray(o[k]) && o[k].length <= most, `${k} is not a list, or too long`), o[k]),
  whole = (v, from, to, what) => (need(Number.isInteger(v) && v >= from && v <= to, `${what} is out of its range`), v),
  // the entry that a number points at
  at = (l, i, what) => (need(thing(l[whole(i, 0, l.length - 1, what)]), `${what} points at nothing`), l[i]),
  number = (v, usual, from, to, what) =>
    v === undefined
      ? usual
      : (need(Number.isFinite(v) && v >= from && v <= to, `${what} is no number between ${from} and ${to}`), v),
  numbers = (v, usual, from, to, what) =>
    v === undefined
      ? usual
      : (need(Array.isArray(v) && v.length === usual.length, `${what} has not ${usual.length} numbers`),
        usual.map((u, i) => (need(v[i] !== undefined, `${what} has a gap`), number(v[i], u, from, to, what))));
const FAR = 1e7;

const HEAD = 0x46546c67,
  JSON_PART = 0x4e4f534a,
  BIN_PART = 0x004e4942;
// the two parts of the file: { j, bin }
function open(buffer) {
  need(buffer instanceof ArrayBuffer, 'no bytes came');
  const size = buffer.byteLength;
  need(size >= 20, 'the file is too short');
  need(size <= LIMITS.bytes, 'the file is larger than 12 MB');
  const v = new DataView(buffer);
  need(v.getUint32(0, true) === HEAD, 'this is no .glb');
  need(v.getUint32(4, true) === 2, 'only version 2 of glTF is read');
  need(v.getUint32(8, true) === size, 'the file was cut, or something hangs behind it');
  let j = null,
    bin = null;
  for (let o = 12, n = 0; o < size; n++) {
    need(o + 8 <= size, 'a piece of the file was cut');
    const long = v.getUint32(o, true),
      kind = v.getUint32(o + 4, true);
    need(long % 4 === 0 && long <= size - o - 8, 'a piece of the file has a wrong length');
    if (!n) {
      need(kind === JSON_PART && long > 0, 'the file does not begin with its description');
      need(long <= LIMITS.text, 'the description in the file is too long');
      j = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(buffer, o + 8, long)));
    } else if (n === 1 && kind === BIN_PART) bin = new Uint8Array(buffer, o + 8, long);
    // the standard allows more pieces behind these two, and says to pass them by
    o += 8 + long;
  }
  need(thing(j), 'the description in the file is empty');
  need(bin, 'the file has no numbers in it');
  return { j, bin };
}

// ---------- what is asked of a file ----------
const DRAWN = [
    'KHR_materials_unlit',
    'KHR_materials_emissive_strength',
    'KHR_texture_transform',
    'KHR_mesh_quantization',
    'EXT_texture_webp',
  ],
  // known, and a model looks nearly the same without them: passed by, unless the file says that it is nothing without them
  PASSED =
    /^KHR_(materials_(ior|specular|clearcoat|sheen|transmission|volume|iridescence|anisotropy|dispersion|variants)|lights_punctual|xmp_json_ld)$/,
  SQUEEZED = /draco|meshopt|basisu/i;
function promises(j) {
  const a = part(j, 'asset', 'the file');
  need(/^2\.\d+$/.test(a.version) && (a.minVersion === undefined || a.minVersion === '2.0'), 'only glTF 2.0 is read');
  const must = list(j, 'extensionsRequired', 100);
  for (const e of new Set([...list(j, 'extensionsUsed', 100), ...must])) {
    if (DRAWN.includes(e) || (PASSED.test(e) && !must.includes(e))) continue;
    no(
      `it uses ${word(e)}, which is not read here${SQUEEZED.test(e) ? ': save the file without compression, and its skins as JPEG, PNG or WebP' : ''}`,
    );
  }
}

// ---------- numbers out of the bytes ----------
const SIZE = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 },
  WIDE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 },
  MOST = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535, 5125: 4294967295, 5126: 1 },
  GET = {
    5120: 'getInt8',
    5121: 'getUint8',
    5122: 'getInt16',
    5123: 'getUint16',
    5125: 'getUint32',
    5126: 'getFloat32',
  };
// a stretch of the bytes: [first, length, stride]
function stretch(c, i, what) {
  const w = at(c.views, i, `${what}: bufferView`),
    long = whole(w.byteLength, 1, c.long, `${what}: byteLength`),
    from = whole(w.byteOffset === undefined ? 0 : w.byteOffset, 0, c.long - long, `${what}: byteOffset`);
  need(w.buffer === 0, `${what} lies in another file`);
  if (w.byteStride !== undefined)
    need(whole(w.byteStride, 4, 252, `${what}: byteStride`) % 4 === 0, `${what}: byteStride is odd`);
  return [from, long, w.byteStride];
}
// how many there are of accessor i, when it is one of these types and kinds of numbers. Nothing is read yet
function count(c, i, types, kinds, what) {
  const a = at(c.lists, i, what);
  need(types.includes(a.type) && kinds.includes(a.componentType), `${what} has numbers of a wrong kind`);
  need(a.sparse === undefined, `${what} is written as a list of changes (sparse): save the file without that`);
  return whole(a.count, 1, 1e7, `${what}: count`);
}
// all numbers of accessor i, one after the other. Call count() before: it looks at the type
function pull(c, i, what) {
  if (c.read.has(i)) return c.read.get(i);
  const a = c.lists[i],
    k = a.componentType,
    n = WIDE[a.type],
    one = SIZE[k] * n,
    [from, long, stride] = stretch(c, a.bufferView, what),
    step = stride === undefined ? one : stride,
    skip = whole(a.byteOffset === undefined ? 0 : a.byteOffset, 0, long, `${what}: byteOffset`);
  need(skip % SIZE[k] === 0 && (from + skip) % SIZE[k] === 0, `${what} begins at an odd place`);
  need(step >= one && skip + step * (a.count - 1) + one <= long, `${what} reaches out of its bytes`);
  need(a.normalized === undefined || typeof a.normalized === 'boolean', `${what}: normalized is neither yes nor no`);
  c.work += a.count * n;
  need(c.work <= LIMITS.work, 'the file names the same numbers too often');
  const out = k === 5125 ? new Uint32Array(a.count * n) : new Float32Array(a.count * n),
    read = GET[k],
    max = a.normalized ? MOST[k] : 1;
  for (let e = 0, o = 0; e < a.count; e++)
    for (let q = 0, p = from + skip + e * step; q < n; q++, p += SIZE[k]) {
      const v = c.data[read](p, true);
      if (!(Math.abs(v) <= 4294967295)) no(`${what} has something in it that is no number`);
      out[o++] = max === 1 ? v : Math.max(-1, v / max);
    }
  c.read.set(i, out);
  return out;
}

// ---------- where the parts stand ----------
const ONE = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
// a after b, both as 16 numbers column by column
function times(a, b) {
  const o = new Array(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++)
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  need(
    o.every((v) => Math.abs(v) <= 1e12),
    'a part stands endlessly far away',
  );
  return o;
}
function stands(n) {
  if (n.matrix !== undefined) return numbers(n.matrix, ONE, -FAR, FAR, 'the matrix of a part');
  const [x, y, z] = numbers(n.translation, [0, 0, 0], -FAR, FAR, 'the place of a part'),
    [a, b, c] = numbers(n.scale, [1, 1, 1], -FAR, FAR, 'the size of a part'),
    q = numbers(n.rotation, [0, 0, 0, 1], -1.01, 1.01, 'the turn of a part'),
    l = Math.hypot(...q);
  need(l > 0.5, 'the turn of a part is nothing');
  const [i, j, k, w] = q.map((v) => v / l);
  return [
    ...[(1 - 2 * (j * j + k * k)) * a, 2 * (i * j + k * w) * a, 2 * (i * k - j * w) * a, 0],
    ...[2 * (i * j - k * w) * b, (1 - 2 * (i * i + k * k)) * b, 2 * (j * k + i * w) * b, 0],
    ...[2 * (i * k + j * w) * c, 2 * (j * k - i * w) * c, (1 - 2 * (i * i + j * j)) * c, 0],
    ...[x, y, z, 1],
  ];
}
// every part of the scene with its place in the whole: a Map, number of the part -> 16 numbers. One after the other, never one inside the other,
// and nobody is met twice, so a circle ends at once
function walk(j) {
  const all = list(j, 'nodes', LIMITS.parts),
    scenes = list(j, 'scenes', 100),
    where = new Map();
  let roots;
  if (scenes.length) roots = list(at(scenes, j.scene === undefined ? 0 : j.scene, 'the scene'), 'nodes', LIMITS.parts);
  else {
    const inner = new Set(all.flatMap((n) => (thing(n) ? list(n, 'children', LIMITS.parts) : [])));
    roots = all.map((n, i) => i).filter((i) => !inner.has(i));
  }
  // the last of the list is the next one, so what comes first in the file is put there last
  const todo = [...roots].reverse().map((i) => [i, ONE]);
  while (todo.length) {
    const [i, up] = todo.pop(),
      n = at(all, i, 'a part');
    need(!where.has(i), 'a part hangs at two others, or in a circle');
    const m = times(up, stands(n));
    where.set(i, m);
    const l = list(n, 'children', LIMITS.parts);
    need(todo.length + l.length <= LIMITS.parts, 'a part hangs at two others, or in a circle');
    for (const k of [...l].reverse()) todo.push([k, m]);
  }
  need(where.size, 'nothing stands in the file');
  return where;
}

// ---------- pictures: only how large they are, so that a small file can not become a huge picture ----------
const says = (b, o, s) => o + s.length <= b.length && [...s].every((c, i) => b[o + i] === c.charCodeAt(0));
function jpeg(b) {
  for (let o = 2; o + 9 <= b.length;) {
    if (b[o] !== 0xff) break;
    const k = b[o + 1];
    if (k === 0xff) {
      o++;
      continue;
    }
    if (k >= 0xc0 && k <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(k))
      return [b[o + 7] * 256 + b[o + 8], b[o + 5] * 256 + b[o + 6]];
    o += 2 + Math.max(2, b[o + 2] * 256 + b[o + 3]);
  }
  return null;
}
function webp(b) {
  const two = (o) => b[o] + b[o + 1] * 256;
  if (b.length < 30) return null;
  if (says(b, 12, 'VP8 ') && b[23] === 0x9d && b[24] === 1 && b[25] === 0x2a) return [two(26) & 16383, two(28) & 16383];
  if (says(b, 12, 'VP8L') && b[20] === 0x2f)
    return [1 + (two(21) & 16383), 1 + (((b[22] >> 6) | (b[23] << 2) | (b[24] << 10)) & 16383)];
  if (says(b, 12, 'VP8X')) return [1 + two(24) + b[26] * 65536, 1 + two(27) + b[29] * 65536];
  return null;
}
const KINDS = {
  'image/png': (b) =>
    b.length > 24 && b[0] === 0x89 && says(b, 1, 'PNG\r\n') && says(b, 12, 'IHDR')
      ? [b[16] * 16777216 + b[17] * 65536 + b[18] * 256 + b[19], b[20] * 16777216 + b[21] * 65536 + b[22] * 256 + b[23]]
      : null,
  'image/jpeg': (b) => (b.length > 9 && b[0] === 0xff && b[1] === 0xd8 ? jpeg(b) : null),
  'image/webp': (b) => (says(b, 0, 'RIFF') && says(b, 8, 'WEBP') ? webp(b) : null),
};
// a picture of the file: { type, bytes, w, h }, w and h as it lies there
function picture(c, i) {
  if (c.pictures.has(i)) return c.pictures.get(i);
  const p = at(c.images, i, 'a picture');
  need(p.uri === undefined, 'a picture lies in another file: save everything in one .glb');
  need(typeof p.mimeType === 'string' && Object.hasOwn(KINDS, p.mimeType), 'a picture is no PNG, JPEG or WebP');
  const [from, long] = stretch(c, p.bufferView, 'a picture'),
    bytes = c.bin.subarray(from, from + long),
    size = KINDS[p.mimeType](bytes);
  need(size, `a picture is no ${word(p.mimeType.slice(6))}`);
  need(
    size.every((v) => v > 0 && v <= LIMITS.side),
    `a picture has ${size.join(' by ')} dots, and ${LIMITS.side} by ${LIMITS.side} is the most: 1024 by 1024 is enough`,
  );
  const o = { type: p.mimeType, bytes, w: size[0], h: size[1] };
  c.pictures.set(i, o);
  return o;
}

// ---------- materials ----------
const WRAP = { 10497: 'repeat', 33071: 'clamp', 33648: 'mirror' };
// a picture on a material: its number in c.skins, or -1. shift: collects how the pictures of this material lie, all of them the same way
function skin(c, o, k, colour, shift) {
  if (o[k] === undefined) return -1;
  const r = part(o, k, 'a material'),
    t = at(c.textures, r.index, 'a texture'),
    ext = part(r, 'extensions', 'a texture'),
    move = part(ext, 'KHR_texture_transform', 'a texture');
  need(
    (move.texCoord ?? r.texCoord ?? 0) === 0,
    'a skin lies by a second set of places (TEXCOORD_1): save it with one',
  );
  shift.push([
    ...numbers(move.offset, [0, 0], -FAR, FAR, 'a texture'),
    ...numbers(move.scale, [1, 1], -FAR, FAR, 'a texture'),
    number(move.rotation, 0, -100, 100, 'a texture'),
  ]);
  const w = part(part(t, 'extensions', 'a texture'), 'EXT_texture_webp', 'a texture').source,
    s = t.sampler === undefined ? {} : at(c.samplers, t.sampler, 'a sampler'),
    wrap = (v) => {
      need(v === undefined || Object.hasOwn(WRAP, String(v)), 'a skin is laid in a way that is not known');
      return WRAP[v === undefined ? 10497 : v];
    },
    i = w === undefined ? t.source : w,
    p = picture(c, i),
    e = { picture: i, x: wrap(s.wrapS), y: wrap(s.wrapT), dots: s.magFilter === 9728, colour },
    key = JSON.stringify(e);
  let n = c.skins.findIndex((q) => q.key === key);
  if (n < 0) {
    n = c.skins.push({ key, ...e }) - 1;
    // four bytes for each dot, and a third more for its smaller copies
    const k1 = Math.min(1, c.skin / Math.max(p.w, p.h));
    c.memory += (p.w * k1 * p.h * k1 * 16) / 3;
    need(c.memory <= LIMITS.memory, 'its skins are too large together: 1024 by 1024 dots is enough, and fewer of them');
  }
  return n;
}
function material(c, i) {
  if (c.paints.has(i)) return c.paints.get(i);
  need(c.paints.size < LIMITS.paints, `it has more than ${LIMITS.paints} materials: join some of them`);
  const m = i < 0 ? {} : at(c.materials, i, 'a material'),
    p = part(m, 'pbrMetallicRoughness', 'a material'),
    ext = part(m, 'extensions', 'a material'),
    shift = [],
    color = numbers(p.baseColorFactor, [1, 1, 1, 1], 0, 1, 'the colour of a material'),
    strong = part(ext, 'KHR_materials_emissive_strength', 'a material').emissiveStrength,
    glow = numbers(m.emissiveFactor, [0, 0, 0], 0, 1, 'the light of a material');
  need([undefined, 'OPAQUE', 'MASK', 'BLEND'].includes(m.alphaMode), 'a material is clear in a way that is not known');
  const o = {
    color: color.slice(0, 3),
    clear: m.alphaMode || 'OPAQUE',
    alpha: color[3],
    cut: number(m.alphaCutoff, 0.5, 0, FAR, 'a material'),
    both: m.doubleSided === true,
    flat: ext.KHR_materials_unlit !== undefined,
    metal: number(p.metallicFactor, 1, 0, 1, 'a material'),
    rough: number(p.roughnessFactor, 1, 0, 1, 'a material'),
    glow: glow.map((v) => v * Math.min(8, number(strong, 1, 0, FAR, 'the light of a material'))),
    map: skin(c, p, 'baseColorTexture', true, shift),
    mapRough: skin(c, p, 'metallicRoughnessTexture', false, shift),
    mapNormal: skin(c, m, 'normalTexture', false, shift),
    deep: number(part(m, 'normalTexture', 'a material').scale, 1, -100, 100, 'a material'),
    mapGlow: skin(c, m, 'emissiveTexture', true, shift),
  };
  need(new Set(shift.map(String)).size < 2, 'the skins of one material lie in different ways (KHR_texture_transform)');
  o.shift = shift.length ? shift[0] : null;
  c.paints.set(i, o);
  return o;
}

// ---------- corners and triangles ----------
const FLOAT = [5126],
  SMALL = [5120, 5121, 5122, 5123, 5126],
  SHARE = [5121, 5123, 5126];
// the numbers of one kind for the corners of a piece, or null. n: how many corners it has
function kind(c, a, name, types, kinds, n) {
  if (a[name] === undefined) return null;
  need(count(c, a[name], types, kinds, name) === n, `${name} has not as many entries as there are corners`);
  const l = c.lists[a[name]];
  need(l.componentType === 5126 || l.normalized === true || c.small, `${name} has numbers of a wrong kind`);
  return { l: pull(c, a[name], name), wide: WIDE[l.type] };
}
// the bones of a body as it was saved: 16 numbers for each
function bones(c, i, where) {
  if (c.bones.has(i)) return c.bones.get(i);
  const s = at(c.bodies, i, 'the bones of a part'),
    l = list(s, 'joints', LIMITS.bones);
  need(l.length, 'a body has no bones');
  let back = null;
  if (s.inverseBindMatrices !== undefined) {
    need(count(c, s.inverseBindMatrices, ['MAT4'], FLOAT, 'bones') >= l.length, 'a body has bones without a place');
    back = pull(c, s.inverseBindMatrices, 'bones');
  }
  const out = l.map((k, q) => {
    need(where.has(k), 'a bone does not stand in the scene');
    return times(where.get(k), back ? Array.from(back.subarray(q * 16, q * 16 + 16)) : ONE);
  });
  c.bones.set(i, out);
  return out;
}
// the 16 numbers that move corner i, mixed of its bones
function mixed(all, J, S, i) {
  const o = new Array(16).fill(0);
  let sum = 0;
  for (let q = 0; q < 4; q++) {
    const s = S.l[i * 4 + q];
    if (!s) continue;
    const m = all[J.l[i * 4 + q]];
    need(m, 'a corner hangs at a bone that is not there');
    sum += s;
    for (let k = 0; k < 16; k++) o[k] += m[k] * s;
  }
  need(sum > 0.01, 'a corner hangs at no bone');
  return o.map((v) => v / sum);
}
// how directions turn when places go through m: the cofactors of its nine numbers, which need no division. In a mirror they come out the wrong way round
const mirrors = (m) =>
    m[0] * (m[5] * m[10] - m[9] * m[6]) - m[4] * (m[1] * m[10] - m[9] * m[2]) + m[8] * (m[1] * m[6] - m[5] * m[2]) < 0,
  turned = (m) => {
    const l = [
      ...[m[5] * m[10] - m[9] * m[6], m[8] * m[6] - m[4] * m[10], m[4] * m[9] - m[8] * m[5]],
      ...[m[9] * m[2] - m[1] * m[10], m[0] * m[10] - m[8] * m[2], m[8] * m[1] - m[0] * m[9]],
      ...[m[1] * m[6] - m[5] * m[2], m[4] * m[2] - m[0] * m[6], m[0] * m[5] - m[4] * m[1]],
    ];
    return mirrors(m) ? l.map((v) => -v) : l;
  };
const unit = (x, y, z) => {
  const l = Math.hypot(x, y, z);
  return l > 1e-30 && l < Infinity ? [x / l, y / l, z / l] : [0, 1, 0];
};
// one piece of a mesh is laid into the heap of its material. m: where it stands
function lay(c, p, m, all) {
  const a = part(p, 'attributes', 'a piece');
  need(p.mode === undefined || p.mode === 4, 'it has lines, dots or strips: only triangles are drawn');
  need(a.POSITION !== undefined, 'a piece has no corners');
  const n = count(c, a.POSITION, ['VEC3'], c.small ? SMALL : FLOAT, 'POSITION'),
    long = p.indices === undefined ? n : count(c, p.indices, ['SCALAR'], [5121, 5123, 5125], 'the triangles');
  need(long % 3 === 0, 'a triangle has not three corners');
  c.triangles += long / 3;
  need(c.triangles <= LIMITS.triangles, `it has more than ${LIMITS.triangles} triangles: make it simpler`);
  c.work += n; // the list below that says who is there already
  need(n * 3 + c.work <= LIMITS.work, 'it has too many corners: make it simpler');
  need(p.material !== -1, 'a material is out of its range');
  const paint = p.material === undefined ? -1 : p.material,
    look = material(c, paint),
    P = pull(c, a.POSITION, 'POSITION'),
    N = kind(c, a, 'NORMAL', ['VEC3'], c.small ? SMALL : FLOAT, n),
    dressed = [look.map, look.mapRough, look.mapNormal, look.mapGlow].some((s) => s >= 0),
    U = dressed ? kind(c, a, 'TEXCOORD_0', ['VEC2'], c.small ? SMALL : SHARE, n) : null,
    C = kind(c, a, 'COLOR_0', ['VEC3', 'VEC4'], SHARE, n),
    I = p.indices === undefined ? null : pull(c, p.indices, 'the triangles');
  if (I) for (const i of I) need(i < n, 'a triangle names a corner that is not there');
  let J = null,
    S = null;
  if (all) {
    need(a.JOINTS_0 !== undefined && a.WEIGHTS_0 !== undefined, 'a body does not say which bones move it');
    need(count(c, a.JOINTS_0, ['VEC4'], [5121, 5123], 'JOINTS_0') === n, 'JOINTS_0 has not as many entries as corners');
    J = { l: pull(c, a.JOINTS_0, 'JOINTS_0') };
    S = kind(c, a, 'WEIGHTS_0', ['VEC4'], SHARE, n);
  }
  let h = c.heaps.get(paint);
  if (!h) c.heaps.set(paint, (h = { paint: look, p: [], n: [], u: [], c: [], i: [], dressed, coloured: false }));
  if (C) h.coloured = true;
  const mine = N ? new Int32Array(n).fill(-1) : null,
    still = turned(m);
  // puts corner i into the heap and gives its number there. With directions of its own a corner is shared by its triangles; without them every
  // triangle is flat and has three corners for itself, as the standard wants it
  const put = (i) => {
    if (mine && mine[i] >= 0) return mine[i];
    const k = h.p.length / 3;
    if (++c.corners > LIMITS.corners)
      no(`it has more than ${LIMITS.corners} corners: make it simpler${N ? '' : ', and save it with normals'}`);
    const b = all ? mixed(all, J, S, i) : m,
      x = P[i * 3],
      y = P[i * 3 + 1],
      z = P[i * 3 + 2];
    for (let r = 0; r < 3; r++) h.p.push(b[r] * x + b[4 + r] * y + b[8 + r] * z + b[12 + r]);
    if (N) {
      const t = all ? turned(b) : still,
        [e, f, g] = [N.l[i * 3], N.l[i * 3 + 1], N.l[i * 3 + 2]];
      h.n.push(...unit(t[0] * e + t[1] * f + t[2] * g, t[3] * e + t[4] * f + t[5] * g, t[6] * e + t[7] * f + t[8] * g));
      mine[i] = k;
    } else h.n.push(0, 1, 0);
    if (dressed) h.u.push(...laid(U ? [U.l[i * 2], U.l[i * 2 + 1]] : [0, 0], look.shift));
    for (let q = 0; q < 3; q++) h.c.push(C ? C.l[i * C.wide + q] : 1);
    return k;
  };
  // seen in a mirror every triangle shows its back
  const back = !all && mirrors(m);
  for (let t = 0; t < long; t += 3) {
    const l = [0, back ? 2 : 1, back ? 1 : 2].map((q) => put(I ? I[t + q] : t + q));
    h.i.push(...l);
    if (N) continue;
    const [A, B, D] = l.map((k) => h.p.slice(k * 3, k * 3 + 3)),
      [e, f] = [B, D].map((q) => q.map((v, r) => v - A[r])),
      d = unit(e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]);
    for (const k of l) for (let r = 0; r < 3; r++) h.n[k * 3 + r] = d[r];
  }
}
// a place on a skin that is moved, turned and stretched
function laid([u, v], s) {
  if (!s) return [u, v];
  const [x, y, a, b, w] = s,
    co = Math.cos(w),
    si = Math.sin(w);
  return [co * u * a + si * v * b + x, -si * u * a + co * v * b + y];
}

// everything one step long, standing on the ground, its middle over 0,0. Gives how wide, high and deep it is then
function settle(heaps) {
  const lo = [Infinity, Infinity, Infinity],
    hi = [-Infinity, -Infinity, -Infinity];
  for (const h of heaps)
    for (let i = 0; i < h.p.length; i++) {
      const v = h.p[i];
      need(Math.abs(v) <= 1e12, 'a corner stands endlessly far away');
      if (v < lo[i % 3]) lo[i % 3] = v;
      if (v > hi[i % 3]) hi[i % 3] = v;
    }
  const size = hi.map((v, i) => v - lo[i]),
    long = Math.max(...size);
  need(long > 1e-9, 'it has no size');
  const from = [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2];
  for (const h of heaps) for (let i = 0; i < h.p.length; i++) h.p[i] = (h.p[i] - from[i % 3]) / long;
  return size.map((v) => v / long);
}

function sorted(buffer, skinSize) {
  const { j, bin } = open(buffer);
  promises(j);
  const files = list(j, 'buffers', 1);
  need(files.length === 1 && thing(files[0]), 'the file has no numbers in it');
  need(files[0].uri === undefined, 'its numbers lie in another file: save everything in one .glb');
  const long = whole(files[0].byteLength, 1, bin.length, 'the length of the numbers'),
    c = {
      bin,
      long,
      data: new DataView(bin.buffer, bin.byteOffset, bin.length),
      views: list(j, 'bufferViews'),
      lists: list(j, 'accessors'),
      images: list(j, 'images', 1000),
      textures: list(j, 'textures', 1000),
      samplers: list(j, 'samplers', 1000),
      materials: list(j, 'materials', 2000),
      bodies: list(j, 'skins', 200),
      small: list(j, 'extensionsUsed', 100).includes('KHR_mesh_quantization'),
      skin: skinSize,
      work: 0,
      corners: 0,
      triangles: 0,
      memory: 0,
      skins: [],
      pictures: new Map(),
      paints: new Map(),
      heaps: new Map(),
      bones: new Map(),
      read: new Map(),
    },
    meshes = list(j, 'meshes', 5000),
    parts = list(j, 'nodes', LIMITS.parts),
    where = walk(j);
  for (const [i, m] of where) {
    const n = parts[i];
    if (n.mesh === undefined) continue;
    const all = n.skin === undefined ? null : bones(c, n.skin, where),
      l = list(at(meshes, n.mesh, 'a mesh'), 'primitives', 5000);
    for (const p of l) {
      need(thing(p), 'a piece of a mesh is nothing');
      lay(c, p, m, all);
    }
  }
  const heaps = [...c.heaps.values()];
  need(heaps.length, 'there is nothing in it that can be drawn');
  const size = settle(heaps),
    pieces = heaps.map((h) => ({
      paint: h.paint,
      position: new Float32Array(h.p),
      normal: new Float32Array(h.n),
      uv: h.dressed ? new Float32Array(h.u) : null,
      color: h.coloured ? new Float32Array(h.c) : null,
      index: h.p.length / 3 > 65535 ? new Uint32Array(h.i) : new Uint16Array(h.i),
    }));
  for (const p of pieces) {
    for (const l of [p.position, p.normal, p.uv, p.color, p.index]) if (l) c.memory += l.byteLength;
    if (p.uv) need(p.uv.every(Number.isFinite), 'a skin lies endlessly far away');
  }
  need(c.memory <= LIMITS.memory, 'it needs too much memory of the graphics card');
  return {
    pieces,
    skins: c.skins.map(({ picture: i, x, y, dots, colour }) => ({ picture: i, x, y, dots, colour })),
    pictures: c.pictures,
    size,
    corners: c.corners,
    triangles: c.triangles,
    memory: Math.ceil(c.memory),
  };
}

// skin: how many dots the longer side of a skin has at most when it is drawn. { pieces, skins, pictures, size, corners, triangles, memory } or { error }
export function read(buffer, skinSize = 1024) {
  try {
    return sorted(buffer, skinSize);
  } catch (e) {
    // a sentence of ours; anything else was thrown by the language itself, about a text that is no description
    return { error: e instanceof Refusal ? e.message : 'the description in the file can not be read' };
  }
}
