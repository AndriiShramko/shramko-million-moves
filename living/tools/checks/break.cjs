// Loaded before a check by broken.mjs: one place of the code reads differently, in the memory of this process and its children only. On the disk nothing
// is ever broken, so nothing broken can be left lying about.
//   BREAK = {"file": "living/server/x.js", "from": "text that stands there once", "to": "what stands there instead"}
'use strict';
const fs = require('fs'),
  { registerHooks } = require('module'),
  path = require('path'),
  { fileURLToPath } = require('url');

const { file, from, to } = JSON.parse(process.env.BREAK),
  FILE = path.resolve(__dirname, '../../..', file),
  same = (p) => {
    try {
      return path.resolve(p instanceof URL ? fileURLToPath(p) : String(p)).toLowerCase() === FILE.toLowerCase();
    } catch {
      return false;
    }
  },
  spoil = (v) => (typeof v === 'string' ? v.replace(from, () => to) : Buffer.from(spoil(v.toString('utf8'))));

const read = fs.readFileSync,
  promised = fs.promises.readFile;
fs.readFileSync = (p, ...o) => (same(p) ? spoil(read(p, ...o)) : read(p, ...o));
fs.promises.readFile = async (p, ...o) => (same(p) ? spoil(await promised(p, ...o)) : promised(p, ...o));
const later = fs.readFile;
fs.readFile = (p, ...o) => {
  const done = o.pop();
  later(p, ...o, (e, v) => done(e, e || !same(p) ? v : spoil(v)));
};
// a thread gets an environment of its own (cage.js gives it an empty one), so the break is handed on to it
const threads = require('worker_threads'),
  { Worker } = threads;
threads.Worker = class extends Worker {
  constructor(at, o = {}) {
    super(at, {
      ...o,
      env: { ...(typeof o.env === 'object' ? o.env : process.env), BREAK: process.env.BREAK, NODE_OPTIONS: '' },
      execArgv: [...(o.execArgv || []), '--require', __filename],
    });
  }
};
registerHooks({
  load(url, context, next) {
    const r = next(url, context);
    if (url.startsWith('file:') && r.source && same(new URL(url))) r.source = spoil(r.source);
    return r;
  },
});
