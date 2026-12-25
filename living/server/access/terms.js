// Times, limits and the small words that all parts of access.js use.
'use strict';
const crypto = require('crypto');
const MIN = 6e4,
  HOUR = 36e5,
  DAY = 864e5,
  SETTLE = 7 * DAY,
  YEAR = 400 * DAY,
  TALK = 2 * HOUR;
const T = {
  DOOR: 15 * MIN,
  START: DAY,
  UNUSED: DAY,
  INVITE: 7 * DAY,
  LINKED: 30 * DAY,
  DEAD: 30 * DAY,
  PROOF: 10 * MIN,
  CHALLENGE: 5 * MIN,
  NEWS: 7 * DAY,
  SETTLE,
  YEAR,
};
const MAX = {
  ACCESSES: 60,
  DEAD: 60,
  DOORS: 5,
  PASSES: 5,
  ALLPASSES: 40,
  INVITES: 10,
  ALLINVITES: 200000,
  TRIES: 10,
  ALLTRIES: 100000,
};
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789',
  PAPER = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
// a key of which kind opens which side of the server; "query" is the old way ?k=
// (keys from before, and guests on pages that were open during a deploy), "guest" the header of a page that nobody knows yet
const SIDES = { page: ['page'], chat: ['chat', 'old'], query: ['old', 'guest'], guest: ['guest'] };
const isWay = (a) => a.kind === 'pass' || a.kind === 'code',
  isChat = (a) => a.kind === 'chat' || a.kind === 'old';
const b64 = (s, max) =>
  typeof s === 'string' && s.length <= max && /^[\w-]+$/.test(s) ? Buffer.from(s, 'base64url') : null;

// a return code as people type it: small letters, spaces, a Russian keyboard, a one instead of an L
const TYPED = {
  А: 'A',
  В: 'B',
  С: 'C',
  Е: 'E',
  Н: 'H',
  К: 'K',
  М: 'M',
  Р: 'P',
  Т: 'T',
  У: 'Y',
  Х: 'X',
  З: '3',
  1: 'L',
  I: 'L',
  '|': 'L',
};
const typed = (s) =>
  [
    ...String(s || '')
      .slice(0, 80)
      .normalize('NFKC')
      .toUpperCase(),
  ]
    .map((c) => TYPED[c] || c)
    .filter((c) => PAPER.includes(c))
    .join('');
// one access of a player by its number
const at = (d, id) => (d && id ? d.l.find((a) => a.id === id) : undefined);
// the four kinds of secrets never meet: the number of a passkey is no secret and must not work as a key
const space = (kind) => (kind === 'pass' ? 'w' : kind === 'code' ? 'c' : 'k');

module.exports = {
  MIN,
  HOUR,
  DAY,
  SETTLE,
  YEAR,
  TALK,
  T,
  MAX,
  sha,
  LETTERS,
  PAPER,
  SIDES,
  isWay,
  isChat,
  b64,
  typed,
  at,
  space,
};
