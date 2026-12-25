// The memory of the world on the disk: one file that only grows at its end. Every player, every move and every little list is a line of its
// own; only what changed is written again, and a line that would be the same is left out. A save ends with a line "c": what stands
// after the last such line was cut off by a crash and is thrown away at the next start, so the state before is never lost. When more
// than half of the file is old lines, the live ones are copied into a new file, which takes the place of the old one in a single step.
'use strict';
const fs = require('fs'),
  CHUNK = 1 << 20,
  SLICE = 6; // milliseconds that a save may hold the world at a time
const rest = () => new Promise(setImmediate);
// a number of 53 bits that stands for a row (cyrb53): two rows with the same one are the same row
const sign = (b, n) => {
  let x = 0xdeadbeef,
    y = 0x41c6ce57;
  for (let i = 0; i < n; i++) {
    x = Math.imul(x ^ b[i], 2654435761);
    y = Math.imul(y ^ b[i], 1597334677);
  }
  x = Math.imul(x ^ (x >>> 16), 2246822507) ^ Math.imul(y ^ (y >>> 13), 3266489909);
  y = Math.imul(y ^ (y >>> 16), 2246822507) ^ Math.imul(x ^ (x >>> 13), 3266489909);
  return 4294967296 * (2097151 & y) + (x >>> 0);
};

class Store {
  constructor(file) {
    this.file = file;
    this.at = new Map();
    this.end = 0;
    this.live = 0;
    this.fd = -1;
    this.todo = new Map();
    this.batch = null;
    this.busy = null;
    this.last = { ms: 0, bytes: 0, n: 0, hold: 0 };
    this.bad = 0;
  }
  // reads only where the lines are; the lines themselves are read one by one with get
  load() {
    const old = fs.existsSync(this.file);
    this.fd = fs.openSync(this.file, old ? 'r+' : 'w+');
    const size = fs.fstatSync(this.fd).size,
      buf = Buffer.alloc(CHUNK * 4);
    let pos = 0,
      head = Buffer.alloc(0),
      wait = [];
    while (pos < size) {
      const n = fs.readSync(this.fd, buf, 0, buf.length, pos);
      if (!n) break;
      let b = head.length ? Buffer.concat([head, buf.subarray(0, n)]) : buf.subarray(0, n),
        base = pos - head.length,
        a = 0;
      for (let i = b.indexOf(10, 0); i >= 0; i = b.indexOf(10, a)) {
        this.line(b, a, i, base, wait);
        a = i + 1;
      }
      head = Buffer.from(b.subarray(a));
      pos += n;
    }
    if (this.end < size) {
      console.log('store: the last save was cut off, back to the one before,', size - this.end, 'bytes');
      fs.ftruncateSync(this.fd, this.end);
    }
    return this;
  }
  line(b, a, i, base, wait) {
    if (b[a] === 123 && b[a + 2] === 99) {
      for (const [k, v] of wait) this.note(k, v);
      wait.length = 0;
      this.end = base + i + 1;
      return;
    } // {"c":...}
    const s = b.toString('utf8', a, Math.min(i, a + 160)),
      m = /^\{"k":"([^"]+)","o":(\d+),"v":/.exec(s);
    if (!m || b[i - 1] !== 125) {
      if (i > a) this.bad++;
      return;
    }
    wait.push([
      m[1],
      { o: base + a, l: i - a, n: +m[2], h: Buffer.byteLength(m[0]), gone: s.startsWith('null}', m[0].length) },
    ]);
  }
  note(k, v) {
    const w = this.at.get(k);
    if (w) this.live -= w.l;
    if (v.gone) this.at.delete(k);
    else {
      this.at.set(k, v);
      this.live += v.l;
    }
  }
  // the keys of one kind in the order of their number
  keys(kind) {
    return [...this.at]
      .filter(([k]) => k.startsWith(kind))
      .sort((a, b) => a[1].n - b[1].n)
      .map((e) => e[0]);
  }
  get(k) {
    const v = this.at.get(k);
    if (!v) return null;
    const b = Buffer.alloc(v.l - v.h - 1);
    fs.readSync(this.fd, b, 0, b.length, v.o + v.h);
    try {
      return JSON.parse(b.toString('utf8'));
    } catch (e) {
      this.bad++;
      console.log('store: a broken line', k);
      return null;
    }
  }
  // text is a function that gives the JSON when the time to write comes, or null when the thing is gone
  put(k, n, text) {
    this.todo.set(k, [n, text]);
  }
  del(k) {
    if (this.at.has(k) || (this.batch && this.batch.has(k))) this.todo.set(k, [0, null]);
    else this.todo.delete(k);
  }
  // Does this row stand there already, sign for sign? Then nothing has to be written. Read is only what has the same length, and only once
  same(k, b) {
    const v = this.at.get(k);
    if (!v) return b.length < 200 && b.toString('utf8').endsWith('"v":null}\n');
    if (v.l !== b.length - 1) return false;
    if (v.s === undefined) {
      const old = Buffer.allocUnsafe(v.l);
      fs.readSync(this.fd, old, 0, v.l, v.o);
      v.s = sign(old, v.l);
    }
    return v.s === sign(b, v.l);
  }
  row(k, n, text) {
    const v = text ? text() : null;
    return Buffer.from(`{"k":"${k}","o":${n},"v":${v || 'null'}}\n`);
  }
  take(k, n, b, at) {
    return [
      k,
      {
        o: at,
        l: b.length - 1,
        n,
        h: Buffer.byteLength(`{"k":"${k}","o":${n},"v":`),
        gone: b.length < 200 && b.toString('utf8').endsWith('"v":null}\n'),
      },
    ];
  }
  // writes what waits, in small pieces, so that the world goes on between them
  flush() {
    if (!this.busy)
      this.busy = this.write()
        .catch((e) => {
          console.log('save', e.message);
          if (this.batch) for (const [k, v] of this.batch) if (!this.todo.has(k)) this.todo.set(k, v);
          this.batch = null;
        })
        .finally(() => {
          this.busy = null;
          if (this.shut) fs.closeSync(this.fd);
        });
    return this.busy;
  }
  async write() {
    if (!this.todo.size) return true;
    const t0 = performance.now(),
      jobs = (this.batch = this.todo),
      notes = [];
    this.todo = new Map();
    let at = this.end,
      hold = 0,
      list = [],
      len = 0,
      t = performance.now();
    const out = async () => {
      hold = Math.max(hold, performance.now() - t);
      const b = Buffer.concat(list);
      list = [];
      len = 0;
      if (b.length) await this.append(b, at - b.length);
      else await rest();
      t = performance.now();
    };
    for (const [k, [n, text]] of jobs) {
      const b = this.row(k, n, text);
      if (!this.same(k, b)) {
        notes.push(this.take(k, n, b, at));
        at += b.length;
        list.push(b);
        len += b.length;
      }
      if (len > CHUNK || performance.now() - t > SLICE) await out();
      if (this.shut) return;
    }
    if (notes.length) {
      const c = Buffer.from(`{"c":${notes.length}}\n`);
      at += c.length;
      list.push(c);
      await out();
      await new Promise((ok, no) => fs.fsync(this.fd, (e) => (e ? no(e) : ok())));
    }
    if (this.shut) return;
    for (const [k, v] of notes) this.note(k, v);
    const bytes = at - this.end;
    this.end = at;
    this.batch = null;
    this.last = { ms: Math.round(performance.now() - t0), bytes, n: notes.length, hold: +hold.toFixed(1) };
    if (this.end > 2 * this.live + 8 * CHUNK) await this.compact();
    return true;
  }
  append(b, at) {
    this.tail = at + b.length;
    return new Promise((ok, no) => {
      const go = (o) =>
        fs.write(this.fd, b, o, b.length - o, at + o, (e, n) => (e ? no(e) : o + n < b.length ? go(o + n) : ok()));
      go(0);
    });
  }
  async compact() {
    const t0 = performance.now(),
      tmp = this.file + '.tmp',
      fd = fs.openSync(tmp, 'w'),
      next = new Map();
    let to = 0,
      list = [],
      len = 0;
    const out = () =>
      new Promise((ok, no) => {
        const b = Buffer.concat(list),
          at = to - b.length;
        list = [];
        len = 0;
        const go = (o) =>
          fs.write(fd, b, o, b.length - o, at + o, (e, n) => (e ? no(e) : o + n < b.length ? go(o + n) : ok()));
        go(0);
      });
    try {
      for (const [k, v] of this.at) {
        const b = Buffer.alloc(v.l + 1);
        await new Promise((ok, no) => fs.read(this.fd, b, 0, b.length, v.o, (e) => (e ? no(e) : ok())));
        next.set(k, Object.assign({}, v, { o: to }));
        to += b.length;
        list.push(b);
        len += b.length;
        if (len > CHUNK) await out();
        if (this.shut) return;
      }
      const c = Buffer.from(`{"c":${next.size}}\n`);
      to += c.length;
      list.push(c);
      await out();
      await new Promise((ok, no) => fs.fsync(fd, (e) => (e ? no(e) : ok())));
    } finally {
      fs.closeSync(fd);
    }
    // from here to the end nothing else runs: the new file takes the place of the old one
    if (this.shut) return;
    fs.closeSync(this.fd);
    try {
      fs.renameSync(tmp, this.file);
      this.at = next;
      this.end = to;
    } finally {
      this.fd = fs.openSync(this.file, 'r+');
    }
    this.packs = (this.packs || 0) + 1;
    this.last.pack = Math.round(performance.now() - t0);
  }
  // the server is told to stop: all that waits is written at once, and what a save was just writing is written again
  close() {
    if (this.shut) return;
    this.shut = true;
    const jobs = new Map([...(this.batch || []), ...this.todo]);
    if (jobs.size) {
      const l = [Buffer.from('\n')];
      for (const [k, [n, text]] of jobs) l.push(this.row(k, n, text));
      l.push(Buffer.from(`{"c":${jobs.size}}\n`));
      const b = Buffer.concat(l),
        at = Math.max(this.end, this.tail || 0, fs.fstatSync(this.fd).size);
      fs.writeSync(this.fd, b, 0, b.length, at);
      fs.fsyncSync(this.fd);
    }
    if (!this.busy) fs.closeSync(this.fd);
  }
}
module.exports = { Store };
