// The numbers around what players tell, and the small helpers that write a time or a quote. Nothing here does anything.
'use strict';
const MIN = 60000,
  DAY = 864e5,
  HALF = 30 * MIN,
  MANY = 5000,
  LINES = 300,
  OLD = 60 * DAY,
  KINDS = ['broken', 'private', 'opinion', 'wish', 'mechanic'];
const has = (o, k) => Object.prototype.hasOwnProperty.call(o || {}, k),
  q = (s) => JSON.stringify(String(s || '')),
  day = (t) => new Date(t).toISOString().slice(0, 10);
const ago = (ms) =>
  ms < 90000 ? Math.max(1, Math.round(ms / 1000)) + ' seconds ago' : Math.round(ms / MIN) + ' minutes ago';
const FILE = {
  broken: 'notes.jsonl',
  opinion: 'notes.jsonl',
  private: 'private.jsonl',
  wish: 'wishes.jsonl',
  mechanic: 'wishes.jsonl',
};

module.exports = { MIN, HALF, MANY, LINES, OLD, KINDS, has, q, day, ago, FILE };
