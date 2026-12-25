// The smallest WebSocket that a game needs (RFC 6455): short texts in one piece, ping and goodbye. Everything else ends the line.
'use strict';
const crypto = require('crypto');
const MAGIC = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11',
  MOST = 4096; // bytes of one message of a visitor

function frame(kind, data) {
  const n = data.length,
    head = n < 126 ? Buffer.from([128 | kind, n]) : n < 65536 ? Buffer.alloc(4) : Buffer.alloc(10);
  if (n >= 126) {
    head[0] = 128 | kind;
    head[1] = n < 65536 ? 126 : 127;
    if (n < 65536) head.writeUInt16BE(n, 2);
    else head.writeBigUInt64BE(BigInt(n), 2);
  }
  return Buffer.concat([head, data]);
}

class Line {
  // on: { word() for everything that comes, text(s), end() }
  constructor(socket, rest, on) {
    this.socket = socket;
    this.on = on;
    this.left = rest;
    this.over = false;
    socket.setNoDelay(true);
    socket.on('data', (d) => {
      if (this.over) return;
      this.left = Buffer.concat([this.left, d]);
      this.read();
    });
    for (const e of ['close', 'error', 'end']) socket.on(e, () => this.end());
    if (rest.length) setImmediate(() => this.read());
  }
  read() {
    while (!this.over && this.left.length >= 2) {
      const b = this.left,
        kind = b[0] & 15,
        short = b[1] & 127,
        at = short === 126 ? 4 : 2;
      // whole messages only, masked as a browser does it, and never a long one
      if (!(b[0] & 128) || !(b[1] & 128) || short === 127) return this.end();
      if (b.length < at + 4) return;
      const n = short === 126 ? b.readUInt16BE(2) : short;
      if (n > MOST) return this.end();
      if (b.length < at + 4 + n) return;
      const mask = b.subarray(at, at + 4),
        data = Buffer.from(b.subarray(at + 4, at + 4 + n));
      for (let i = 0; i < n; i++) data[i] ^= mask[i & 3];
      this.left = b.subarray(at + 4 + n);
      this.on.word();
      if (this.over) return;
      if (kind === 8) return this.end();
      if (kind === 9) this.send(data, 10);
      else if (kind === 1) this.on.text(data.toString('utf8'));
      else if (kind !== 10) return this.end();
    }
  }
  // whoever reads too slowly misses pictures of the others and answers to pings, the server never piles them up
  send(text, kind = 1) {
    if (this.over || this.socket.writableLength > 200000) return;
    this.socket.write(frame(kind, Buffer.from(text)));
  }
  ping() {
    this.send('', 9);
  }
  end() {
    if (this.over) return;
    this.over = true;
    // the last words still arrive; whoever does not hang up then is cut off
    if (this.socket.writable) this.socket.end(frame(8, Buffer.alloc(0)));
    setTimeout(() => this.socket.destroy(), 1000).unref();
    this.on.end();
  }
}
// answers a request for a WebSocket; what comes then goes to on
function open(req, socket, rest, on) {
  const key = req.headers['sec-websocket-key'];
  if (String(req.headers.upgrade).toLowerCase() !== 'websocket' || !/^[\w+/]{22}==$/.test(key || '')) {
    socket.destroy();
    return null;
  }
  const sum = crypto
    .createHash('sha1')
    .update(key + MAGIC)
    .digest('base64');
  socket.write(
    `HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${sum}\r\n\r\n`,
  );
  return new Line(socket, rest, on);
}
module.exports = { open };
