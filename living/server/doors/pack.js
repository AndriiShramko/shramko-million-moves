// An answer that is packed once for many: gzip out of pieces. What everybody gets is packed as a piece of its own, once; what belongs to one person
// stands around it as it is, or packed for that person alone. A piece never looks back into another one, so nothing of one person can be read in the
// length of what all get, and nothing personal is ever in a piece that is kept. The web server in front sends packed answers on as they come.
//
// How it holds together: every piece ends on a whole byte (Z_SYNC_FLUSH), so pieces laid side by side are one stream (RFC 1951). The sum at the end
// (CRC-32) of two texts follows from the two sums and the length of the second one, without reading it again
'use strict';
const zlib = require('zlib');
const POLY = 0xedb88320,
  LEAST = 600, // a personal piece shorter than this is not worth the packing
  MOST = 65535, // so long can a piece be that stands as it is
  HEAD = Buffer.from([31, 139, 8, 0, 0, 0, 0, 0, 0, 255]),
  END = Buffer.from([1, 0, 0, 255, 255]),
  TABLE = new Uint32Array(256).map((_, i) => {
    for (let k = 0; k < 8; k++) i = i & 1 ? (i >>> 1) ^ POLY : i >>> 1;
    return i;
  });
const crc = (b, was = 0) => {
  let c = ~was;
  for (let i = 0; i < b.length; i++) c = TABLE[(c ^ b[i]) & 255] ^ (c >>> 8);
  return ~c >>> 0;
};
// two sums as polynomials, multiplied; x to the power of n bytes; both as in zlib (crc32_combine)
const times = (a, b) => {
  let p = 0;
  for (let m = 1 << 31; m; m >>>= 1) {
    if (a & m) p ^= b;
    b = b & 1 ? (b >>> 1) ^ POLY : b >>> 1;
  }
  return p >>> 0;
};
const power = (n) => {
  let r = 1 << 31;
  for (let q = 1 << 23; n; n >>>= 1) {
    if (n & 1) r = times(q, r);
    q = times(q, q);
  }
  return r;
};
// a text that many get. It is packed when the second one asks for it: for one alone the web server in front does it as always
class Piece {
  constructor(text) {
    this.text = text;
    this.asked = 0;
  }
  // true: from now on it is worth to be sent packed
  many() {
    return ++this.asked > 1;
  }
  get ready() {
    if (!this.done) {
      const b = Buffer.from(this.text);
      this.done = { zip: squeeze(b), size: b.length, sum: crc(b), on: power(b.length) };
    }
    return this.done;
  }
}
const squeeze = (b) => zlib.deflateRawSync(b, { level: 5, finishFlush: zlib.constants.Z_SYNC_FLUSH });
// texts and pieces one after the other, as one gzip
function pack(parts) {
  const out = [HEAD];
  let sum = 0,
    size = 0;
  for (const p of parts) {
    if (p instanceof Piece) {
      const { zip, size: n, sum: s, on } = p.ready;
      out.push(zip);
      sum = (times(on, sum) ^ s) >>> 0;
      size += n;
      continue;
    }
    const b = Buffer.from(p);
    sum = crc(b, sum);
    size += b.length;
    if (b.length >= LEAST) out.push(squeeze(b));
    else if (b.length) {
      const h = Buffer.alloc(5);
      h.writeUInt16LE(b.length, 1);
      h.writeUInt16LE(b.length ^ MOST, 3);
      out.push(h, b);
    }
  }
  const last = Buffer.alloc(8);
  last.writeUInt32LE(sum, 0);
  last.writeUInt32LE(size >>> 0, 4);
  out.push(END, last);
  return Buffer.concat(out);
}
// does whoever asks take it packed? gzip;q=0 says that they do not
const takes = (req) => /\bgzip\b(?!\s*;\s*q=0(?:\.0*)?\s*(?:,|$))/i.test(req.headers['accept-encoding'] || '');
module.exports = { Piece, pack, takes };
