// The characters of the game: who lives here from the first day on (living/seed/), what they do by themselves, and what they show of the players
'use strict';
const fs = require('fs'),
  path = require('path');
const { L } = require('./laws.js'),
  { SEED } = require('./where.js'),
  { code: stoneCode } = require('./finds.js');
let W, tasks, finds, shop; // handed in before they move in; finds and shop are functions, the answers in the world and the boards of the workshop are made later
const meet = (G) => {
  ({ W, tasks, finds, shop } = G);
};
// they move in at the start, each with the one move of their file
function settle() {
  for (const f of fs.existsSync(SEED)
    ? fs
        .readdirSync(SEED)
        .filter((n) => n.endsWith('.js'))
        .sort()
    : []) {
    const o = JSON.parse(/^\/\/ (\{.*\})/.exec(fs.readFileSync(path.join(SEED, f), 'utf8'))[1]),
      p = W.join({
        id: 'npc-' + f.replace(/\W.*$/, ''),
        name: o.name,
        color: o.color,
        npc: true,
        village: true,
        force: o.force || 200,
      });
    if (!p) continue;
    folk.push(p);
    p.treasure.name = o.treasure || 'old coin';
    if (o.look) p.treasure.look = o.look;
    const r = W.make(p, seed(f), { quiet: true, id: 's-' + f.replace(/\W.*$/, '') });
    if (r.error || (r.bad && r.bad.length) || r.notes.length)
      console.log('seed', f, r.error || '', r.bad, r.notes, r.move && r.move.cost);
  }
}
// the text of a villager; the cooper's barrels stand the way the best answer of the players puts them, the boards of the workshop show what is open now
const seed = (f) =>
  fs
    .readFileSync(path.join(SEED, f), 'utf8')
    .replace(/^\/\/.*\n/, '')
    .replace('BARRELS = null', () => 'BARRELS = ' + JSON.stringify(tasks.shown('cellar').view))
    .replace('BOARDS = null', () => 'BOARDS = ' + (shop() ? shop().json() : 'null'));
let drawn = 0;
function redraw() {
  if (!stale || Date.now() - drawn < 15000) return;
  const p = W.players.get('npc-cooper');
  stale = false;
  if (!p) return;
  drawn = Date.now();
  const old = W.mine(p.id)[0],
    r = W.make(p, seed('cooper.js'), { quiet: true, id: 's-cooper-' + drawn, replace: old && old.id });
  if (r.error) console.log('seed cooper', r.error);
}
// whoever found what is news for science stands in the village in the middle, where everybody walks by. Built by a villager, anew at every start
function stone(o) {
  const l = finds().boxesOf(o.name, o.what, o.day),
    id = 's-stone-' + o.key.replace(/\W/g, '-') + '-' + o.p;
  if (W.moves.has(id)) return id;
  for (const p of folk.filter((e) => e.id !== 'npc-cooper').sort((a, b) => far(a) - far(b))) {
    const s = finds().spot(p, l);
    if (s.error) continue;
    const r = W.make(
      p,
      stoneCode(`A stone for ${o.name}`, l, s.at, `${o.name} found what nobody in the world had found: ${o.what}`),
      { quiet: true, id },
    );
    if (!r.error) return id;
  }
  console.log('STONE', o.name, 'found no place');
}
const far = (p) => {
  const h = W.home(p);
  return Math.hypot(h[0] - L.WELL[0], h[1] - L.WELL[1]);
};
const folk = [];
function npcs() {
  for (const p of folk) {
    if (p.treasure.state !== 'safe') continue;
    p.rest = p.rest || W.t + 20;
    if (W.t < p.rest) continue;
    p.rest = 0;
    const bank = W.keepers(L.WELL[0], L.WELL[1], 40, (u) => {
      const o = W.players.get(u.p);
      return o && !o.npc && !o.guest;
    });
    if (bank.length && Math.random() < 0.5) {
      const u = bank[Math.floor(Math.random() * bank.length)],
        r = W.hide(p, { in: u.id });
      if (!r.error) {
        p.treasure.since -= 60000 * 60;
        p.coins = Math.max(p.coins, 3);
        W.pay(p, W.players.get(u.p), 3, u.T.name);
        continue;
      }
    }
    for (let k = 0; k < 50; k++) {
      const a = Math.random() * 6.28,
        r = 13 + Math.random() * 26,
        x = L.WELL[0] + Math.cos(a) * r,
        z = L.WELL[1] + Math.sin(a) * r;
      if (!W.free(x, z)) continue;
      const q = W.hide(p, { x, z });
      if (!q.error) {
        p.treasure.since -= 60000 * (90 + Math.random() * 60);
        break;
      }
    }
  }
}
// a better answer has come: what shows the best one is built anew soon
let stale = true;
const better = () => {
  stale = true;
};
module.exports = { meet, settle, folk, npcs, redraw, seed, stone, better };
