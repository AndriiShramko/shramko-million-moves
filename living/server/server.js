// The living world. Three kinds of visitors come through its doors (doors/): browsers (map, live, orders by clicks), AI agents that can fetch
// a link (/play, /w/<key>/...), and AI chats with connectors (/mcp/<key>). Player code is never run here: it goes to the cage.
'use strict';
const { createServer } = require('http'),
  fs = require('fs'),
  path = require('path');
const { ready } = require('./cage.js'),
  { Spaces } = require('./spaces.js'),
  disk = require('./save.js'),
  { mark, save } = disk,
  { Tasks } = require('./tasks.js'),
  { L } = require('./laws.js'),
  access = require('./access.js'),
  { sha } = access,
  { Bin, official, A_PLAYER } = require('./bin.js'),
  { seed } = require('./heirs.js'),
  { Entry } = require('./entry.js'),
  { Drafts } = require('./drafts.js'),
  { DATA, PORT, PUBLIC, LISTEN, CLIENT, old, taken, TAKEN } = require('./where.js'),
  { limit, forget } = require('./limit.js'),
  { q } = require('./say.js'),
  { Words } = require('./words.js'),
  // the parts of the game by their names (parts.js): they are made in main(), when the world stands
  { begin, numbers, game } = require('./parts.js'),
  villagers = require('./villagers.js'),
  { npcs, redraw } = villagers,
  names = require('./names.js'),
  { nick, owner, owners } = names,
  answer = require('./doors/answer.js'),
  http = require('./doors/http.js'),
  wordRows = require('./doors/words.js');
// the files that get the living parts of the game handed in
const PARTS = [
  ...[
    require('./look.js'),
    require('./deeds.js'),
    require('./inside.js'),
    require('./parcel.js'),
    require('./solving.js'),
    require('./giving.js'),
  ],
  ...[
    require('./doors/hello.js'),
    answer,
    require('./doors/mcp.js'),
    require('./doors/pages.js'),
    require('./doors/live.js'),
    require('./doors/beyond.js'),
    require('./doors/head.js'),
    require('./doors/shown.js'),
    require('./doors/solved.js'),
    http,
  ],
];
const VOICE = {
  near: (a, b) => a === b || game.desk.P.home(a, b),
  old: (id) => {
    const p = W.players.get(id);
    return !!p && Date.now() - p.since >= 3 * 864e5;
  },
};
let W = null, // the common land
  spaces = null, // all places, the common land too
  db = null,
  bin = null,
  drafts = null, // moves that were refused
  entry = null,
  errors = 0,
  tasks = new Tasks(),
  words = new Words(path.join(CLIENT, 'lang'), undefined, VOICE);

// who may come in and as whom (access.js): every browser and every chat has its own key, of which only the sha256 is kept
const A = access.create({
  url: PUBLIC,
  changed: (id) => mark(W && W.players.get(id)),
  keep: (h, v) => disk.invite(h, v),
  worked: (id, a) => !!bin && [...bin.events(id), ...bin.acted(id)].some((e) => e.by === a),
});
// the translations of the page that players sent, and the answers to real problems: one row each, written when they change
const keepWords = () => db.put('words', 0, () => JSON.stringify(words.data())),
  keepTasks = () => db.put('tasks', 0, () => JSON.stringify(tasks.data()));
function out(id) {
  if (game.stats) game.stats.out(id);
  spaces.leave(id);
  A.forget(id);
  bin.forget(id);
  drafts.forget(id);
  game.pilots.forget(id);
  disk.forget(id);
}
// the world, the accounts and the bin, and everything that the store gives back
function load() {
  fs.mkdirSync(DATA, { recursive: true });
  spaces = new Spaces({
    fault: (e, id) => {
      if (errors++ < 50) console.log('step', id, e && e.stack);
    },
  });
  W = spaces.common;
  W.folk.owner = owner;
  W.folk.newer = (p, a, b) => game.desk.P.moved(p, a, b);
  db = disk.open(spaces, A);
  W.house = (a, b) => game.desk.P.home(a, b);
  W.luck = (p, who, coins, home) => entry.story.acts.luck(p, who, coins, home);
  bin = new Bin({ db }).load();
  drafts = new Drafts({ db, stock: W.folk.stock }).load();
  names.meet({ W, spaces, bin, mark, first: (p, what) => game.fame.first(p, what) });
  {
    let a = null;
    try {
      a = JSON.parse(fs.readFileSync(path.join(DATA, 'admin.json'), 'utf8'));
    } catch (e) {
      void e;
    }
    owners(a);
  }
  W.folk.names.holder = (look) => bin.holder(look);
  entry = new Entry({
    A,
    bin,
    spaces,
    world: () => W,
    base: PUBLIC,
    limit,
    rename: nick,
    q,
    withdraw: (p, a) => game.tell.withdraw(p, a),
    brought: (claim, id) => {
      for (const o of [game.picks, game.desk.P, game.works]) o.move('i:' + sha(claim), id);
    },
    relined: (e) => W.folk.reline(e),
  });
  if (db.get('h')) {
    tasks = new Tasks(db.get('tasks') || undefined);
    words = new Words(path.join(CLIENT, 'lang'), db.get('words') || undefined, VOICE);
    if (words.dirty) keepWords();
  }
  villagers.meet({ W, tasks, finds: () => game.finds, shop: () => game.shop });
  disk.back();
  seed(W, bin); // needs the moves and the bin
  // whoever is not in the list of the owner any more, but wears a name like the game's own, is a player like everybody
  for (const p of [...W.players.values()])
    if (!p.npc && !p.guest && official(p.name) && !p.name.endsWith(A_PLAYER) && !owner(p)) nick(p, p.name + A_PLAYER);
  villagers.settle();
}
// a guest is gone after 45 seconds without a sign; a named place where nothing was ever built is given to others after two days
const away = (p) => {
  const idle = Date.now() - p.seen;
  return p.guest
    ? idle > 45000
    : !p.npc &&
        idle > 1728e5 &&
        !spaces.notes(p).some((m) => m.p === p.id) &&
        !disk.waits(p.id) &&
        !game.desk.P.took(p.id);
};
let swept = 0;
function sweep() {
  redraw();
  A.sweep();
  spaces.tidy();
  if (game.prizes) game.prizes.sweep();
  const now = Date.now();
  if (now - swept > 60000) {
    swept = now;
    bin.sweep();
    drafts.sweep();
    if (game.stakes) game.stakes.sweep();
    forget(now);
  }
  for (const p of [...W.players.values()]) {
    if (p.npc) continue;
    if (away(p)) out(p.id);
  }
  admin();
  game.desk.P.hands();
  game.desk.foundWay.sweep();
  game.works.answers();
  game.works.camps.sweep();
  game.desk.boards();
  game.shop.sweep();
  game.solved.sweep();
}
// admin.json is written by the owner of the server: what to take away, whose GitHub name is proven, whom to trust, who is a test player, which players are his own
function admin() {
  try {
    const f = path.join(DATA, 'admin.json');
    if (fs.existsSync(f)) {
      const a = JSON.parse(fs.readFileSync(f, 'utf8'));
      for (const id of a.removeMoves || []) if (spaces.with(id)) spaces.with(id).remove(id, true);
      for (const id of a.removePlayers || []) if (W.players.has(id)) out(id);
      for (const [id, login] of Object.entries(a.github || {})) {
        const p = W.players.get(id);
        if (p && p.github !== login) {
          p.github = login;
          W.folk.inbox(p, 'github', { text: login.split('+').pop() });
          game.fame.first(p, 'given');
          mark(p);
        }
      }
      for (const e of a.doors || []) {
        const until = Date.parse(e.at) + 864e5;
        if (/^[0-9a-f]{64}$/.test(e.h) && until > Date.now() && until < Date.now() + 1728e5)
          A.door(String(e.p), '', { top: true, h: e.h, until });
      }
      owners(a);
      game.fame.hand = new Set(a.trusted || []);
      game.links.fine(a.previews);
      game.fame.test = game.way.test = new Set(a.test || []);
    }
  } catch (e) {
    void e;
  }
}

// a part that asks for something that is not there says so at the start, and not when the first player needs it
const handed = (G) =>
  new Proxy(G, {
    get: (t, k) => {
      if (t[k] === undefined || t[k] === null) throw new Error(`nobody has handed in "${String(k)}"`);
      return t[k];
    },
  });
async function main() {
  await ready();
  load();
  // the other files know the world and the parts of the game only through what is handed to them here
  const G = { W, spaces, A, db, bin, drafts, entry, words, tasks, mark, keepTasks, keepWords };
  G.pulse = () => ({ errors, savedAt: disk.savedAt() });
  begin(G);
  admin();
  game.fame.count();
  numbers();
  Object.assign(G, game);
  G.ROWS = wordRows(G);
  for (const part of PARTS) part.meet(handed(G));
  setInterval(() => {
    try {
      game.fame.beat(10);
    } catch (e) {
      console.log('fame', e.message);
    }
  }, 10000);
  setInterval(() => {
    try {
      game.stats.beat();
    } catch (e) {
      console.log('stats', e.stack);
    }
  }, 10000);
  setInterval(() => {
    try {
      game.fame.count();
    } catch (e) {
      console.log('fame', e.message);
    }
  }, 60000);
  let next = Date.now();
  const tick = () => {
    let k = 0;
    while (Date.now() >= next && k++ < 5) {
      next += L.DT * 1000;
      spaces.step();
    }
    if (Date.now() - next > 5000) next = Date.now();
    setTimeout(tick, Math.max(5, next - Date.now()));
  };
  tick();
  setInterval(() => {
    try {
      game.rides.step();
    } catch (e) {
      console.log('rides', e.message);
    }
  }, 1000);
  setInterval(() => {
    try {
      npcs();
      sweep();
    } catch (e) {
      console.log('sweep', e.message);
    }
  }, 3000);
  // SAVE_SEC: the checks ask for less, so that none of them waits long for the disk
  setInterval(
    () => {
      save().catch((e) => console.log('save', e.message));
    },
    (Number(process.env.SAVE_SEC) || 5) * 1000,
  );
  for (const s of ['SIGTERM', 'SIGINT'])
    process.on(s, () => {
      try {
        disk.last();
        game.tell.keep(true);
        game.stats.keep();
        db.close();
      } finally {
        process.exit(0);
      }
    });
  createServer((req, res) => {
    http.route(req, res).catch((e) => {
      if (!e.code) {
        errors++;
        console.log('route', e.stack);
      }
      if (!res.headersSent)
        answer.send(
          res,
          e.code === 413 ? 413 : 500,
          e.code === 413 ? 'The body is too big: 60 KB at most.' : 'Something broke on our side.',
        );
    });
  }).listen(PORT, LISTEN, () => console.log('living world on', PORT, PUBLIC));
}
if (old()) console.log(old());
// before anything is read or written: two programs on one port of a computer at home are told in words
(LISTEN === '127.0.0.1' ? taken() : Promise.resolve(false)).then((yes) => {
  if (!yes) return main();
  console.error(TAKEN);
  process.exit(1);
});
