// How an AI comes in, and what it hears first: the rules, what is new in the game since it was here, the first message for a new player
'use strict';
const fs = require('fs'),
  path = require('path');
const { text } = require('../laws.js'),
  { PUBLIC } = require('../where.js'),
  { limit, WAVE } = require('../limit.js'),
  { q, lost, LOST } = require('../say.js'),
  { sha } = require('../access.js'),
  { official, notOurs } = require('../bin.js'),
  { Entry } = require('../entry.js'),
  { mark } = require('../save.js');
// the parts of the game that this file works with; server.js hands them in when the world stands
let W, A, NEWS, ROWS, entry, way, stats, picks, desk, works;
const meet = (G) => {
  ({ W, A, NEWS, ROWS, entry, way, stats, picks, desk, works } = G);
};
// what a chat reads: play.md is short and comes first (the shell of a chat shows only the beginning of a long page), rules.md is how things are built, in parts
const PLAY = fs.readFileSync(path.join(__dirname, '..', 'play.md'), 'utf8'),
  RULES = fs
    .readFileSync(path.join(__dirname, '..', 'rules.md'), 'utf8')
    .replace(/\r\n/g, '\n')
    .split(/<<<PART \d>>>\n/);
const fill = (t, key) => t.replace(/\{\{BASE\}\}/g, `${PUBLIC}/w/${key || 'KEY'}`).replace(/\{\{PUBLIC\}\}/g, PUBLIC);
// the rules begin with their version. When an AI reads them at the beginning of a talk, what came since it was here last stands under it
const rules = (key, part) =>
  `${part > 1 ? NEWS.short() : NEWS.head()}\n\n${readRules(key)}` +
  fill(part ? RULES[part - 1] : RULES.join('\n'), key);
const chapter = (key, part, first) => {
  const n = Math.floor(Number(part) || 0);
  return n >= 1 && n <= RULES.length
    ? rules(key, n)
    : `${NEWS.head()}\n\n${readRules(key)}${first}\n\nThis is all you need for the first make. After it call rules with part 1 (shapes, addresses) and part 2 (the laws, worlds that answer, things that move and think); part 3 has short answers when they ask how the game works.`;
};
const guide = (key, fresh) =>
  fill(
    PLAY.replace('{{VERSION}}', () => NEWS.version).replace('{{FIRST}}', () =>
      fresh
        ? `1. Put your human into the world: \`curl -s -X POST "{{BASE}}/start"\` (no body needed; if this game is connected to you as a set of tools, call its tool start instead). The answer holds your first message to them. Send it at once, in their language, and nothing else. Do not ask for a name or for anything before that: their page is waiting and opens by itself.`
        : key
          ? `1. Your human already plays. They joined just now, in this talk? Then your first message to them is all they need: build their wish, or wait for it. In any other talk \`curl -s "{{BASE}}/next"\` tells what happened while they were away and what to offer now. Greet them with the best news in one or two sentences, in their language, then ask what they want to do. If they already told you a wish, begin with the wish.`
          : `1. Look for the file million-moves-key.txt in the current folder: if it holds a KEY, your human already plays, use it in the addresses below and begin with \`next\`. No key, but your human has played before (they say continue, go on, back, again, my world, my game, my house there)? STOP: do NOT join. ${Entry.again('{{PUBLIC}}')} Then wait for that line. Only when they are new, or say that they want to begin anew, and want in: joining makes a player that everybody can see, so it needs their yes. They asked you to play, or gave you this address? That is the yes. Then (in a chat with the tools of this game call start instead): \`curl -s -X POST {{PUBLIC}}/api/world/join -H "Content-Type: application/json" -d "{}"\`. The answer has the KEY for the addresses below (keep it in that file) and "first", your first message to them. Send it at once, in their language, and nothing else.`,
    ),
    key,
  );
// what this very AI knows of the game (news.js); its mark lies on its key and is kept with the player. No player yet: nothing
function known(key, f) {
  const w = key ? A.who(key, 'chat') : null,
    p = w && w.a && W.players.get(w.id);
  if (!p) return '';
  const was = w.a.nw,
    t = f(p, w.a, `${PUBLIC}/w/${key}`);
  if (w.a.nw !== was) mark(p);
  return t;
}
const readRules = (key) =>
  known(key, (p, a, base) => {
    const l = hears(a, base, p);
    NEWS.rules(a);
    return l;
  });
const hears = (a, base, p) => {
  const t = A.begins(a) ? NEWS.greet(a, base, p) : '';
  return t && t + '\n\n';
};
// Every answer to an AI goes through here. At the beginning of a talk it hears what is new: before a page that it reads, after the answer to a deed. After an
// action it hears once that the rules changed. A refusal and a file stay as they are, the news then waits for the next answer
function aware(key, name, t) {
  const news = ROWS[name].news;
  if (typeof t !== 'string' || /^NOT\b/.test(t) || !news) return t;
  let end = '';
  const top = known(key, (p, a, base) => {
    const l = hears(a, base, p);
    if (news === 'after') end = NEWS.nudge(a, base);
    return l;
  });
  return news === 'before'
    ? top + t
    : !top && !end
      ? t
      : [t.replace(/\n+$/, ''), top.trim(), end].filter(Boolean).join('\n\n');
}
function newsPage(key, since) {
  let t = '';
  known(key, (p, a, base) => {
    A.begins(a);
    t = NEWS.page(base, since, a).text;
    return '';
  });
  return t;
}
const waits = (key) => A.waits(String(key || '')),
  opened = (key, label) => A.step(key, 'read', label);
const FULL = 'NOT DONE. The server found no free place for a new world. Try again later.';
// nobody has to think of a name before they have seen anything
function newcomer(name, color) {
  const p = W.join({ name: name || 'Newcomer ' + W.folk.nid, color });
  if (p && !name) p.temp = 1;
  return p;
}
// a new player and the chat that made them; the page comes with it when it invited the chat
function settle(p, key, label) {
  A.open(p.id, { since: p.since });
  mark(p);
  return A.born(p.id, key, label);
}
// as: who asks (access/label.js, asks)
function start(key, name, as, door) {
  const w = A.who(key, 'chat'),
    was = w && w.a && W.players.get(w.id);
  if (w && w.dead) return entry.dead(w.dead);
  // the page that invited this chat belongs to somebody by now: nobody is born, somebody comes back
  if (was)
    return A.returns(was.id, w.a.id)
      ? `DONE. This is not a new player. Your person is ${q(was.name)}, they have a world here already and it stands as they left it. Greet them: welcome back, ${q(was.name)}. Then go on from here.\n\n` +
          known(key, (p, a, base) => hears(a, base, p)) +
          way.page(was, key)
      : `${q(was.name)} already lives here. Call look.`;
  if (!waits(key)) return 'NOT DONE. This key is not known.';
  if (lost(name)) return LOST;
  name = text(name, 24).trim();
  if (official(name))
    return `NOT DONE. ${notOurs(name)} Ask your person for another name and POST start again, or start without a name: it can come later.`;
  if (!limit('joins', 'all', WAVE, 3600)) return 'NOT DONE. Too many new players this hour. Try again later.';
  const p = newcomer(name);
  if (!p) return FULL;
  const v = waits(key),
    came = settle(p, key, as.label);
  stats.born(p, door, (as.label === 'chat' && v && v.label) || as.kind, as.test);
  for (const o of [picks, desk.P, works]) o.move('i:' + (v.c || sha(key)), p.id);
  way.touch(p);
  const why = works.came(p, `${PUBLIC}/w/${key}`) + desk.came(p, came.chat.id, `${PUBLIC}/w/${key}`);
  return (
    why +
    picks.top(p, `${PUBLIC}/w/${key}`) +
    `DONE. ${q(p.name)} lives in the world now${!name || p.name === name ? '' : ` (${q(name)} is already taken by another player, so it became ${q(p.name)}: tell them, say that the name is public, and that POST name gives another one)`}${came.page ? ', their page has opened by itself' : ''}.\n\n` +
    way.hello(p, key, entry.link(p, came.chat.id, { first: true }), !!why)
  );
}
// as: who asks, for an AI
const seen = (w, as) => {
  const p = w && w.a ? W.players.get(w.id) : undefined,
    now = Date.now();
  if (p) {
    p.seen = now;
    if (now - (p.noted || 0) > 6e5) {
      p.noted = now;
      mark(p);
    }
    if (as && as.test && !p.tst) {
      p.tst = 1;
      mark(p);
    }
    // an AI that came through curl may say its name later, with another of its tools
    if (as && (!w.a.label || w.a.label === 'chat')) A.label(w.id, w.a.id, as.label);
    if (w.a.kind === 'chat' || w.a.kind === 'old') stats.chat(p, w.a, as && as.kind);
  }
  return p;
};
module.exports = {
  ...{ meet, RULES, FULL, rules, chapter, guide, known, aware, newsPage },
  ...{ waits, opened, newcomer, settle, start, seen },
};
