// The names of the players: a new one, and which names only the one who made the game may wear (bin.js knows them)
'use strict';
const { text } = require('./laws.js'),
  { limit } = require('./limit.js'),
  { q, LOST, lost } = require('./say.js'),
  { official, notOurs, A_PLAYER } = require('./bin.js');
let W, spaces, bin, mark, first; // handed in before the players come back: their names are looked at then
const meet = (G) => {
  ({ W, spaces, bin, mark, first } = G);
};
// a name of the player, asked when something of theirs stands there
// the nick is changed; what it was stays with the player for a while (bin.js)
function nick(p, nm) {
  for (const e of W.folk.renamed(p.id, p.name, nm)) W.folk.reline(e);
  /* and in the boxes of the others: who paid or wrote has one name, the present one */ if (nm !== p.name)
    for (const o of W.players.values()) {
      let hit = false;
      for (const e of o.inbox || [])
        if (e.who === p.name) {
          e.who = nm;
          hit = true;
        }
      if (hit) mark(o);
    }
  W.folk.names.delete(p.name.toLowerCase());
  p.name = nm;
  W.folk.names.set(nm.toLowerCase(), p.id);
  if (/^newcomer \d+$/i.test(nm)) p.temp = 1;
  else delete p.temp;
  const w = spaces.of(p.place),
    u = w && w.body(p);
  if (u) {
    const T = Object.assign({}, u.T, { name: nm });
    w.undef(u.T);
    w.def(T);
    u.T = T;
    w.stir(u.reg);
  }
  W.stir(W.homeOf(p));
  mark(p);
}
// the players of the one who made the game may wear his own name: "owner": [ids] in admin.json (or OWNER_PLAYERS, a list with commas). Read before the names are looked at (load)
let OWNERS = new Set();
function owners(a) {
  OWNERS = new Set(
    []
      .concat((a && a.owner) || [], (process.env.OWNER_PLAYERS || '').split(','))
      .map((s) => String(s).trim())
      .filter(Boolean),
  );
  for (const id of OWNERS) {
    const p = W.players.get(id);
    if (p && p.name.endsWith(A_PLAYER)) nick(p, p.name.slice(0, -A_PLAYER.length));
  }
}
function owner(p) {
  return (
    OWNERS.has(p.id) ||
    /^AndriiShramko$/i.test(
      String(p.github || '')
        .split('+')
        .pop(),
    )
  );
}
function rename(p, s, by) {
  if (lost(s)) return LOST;
  const name = text(s, 24).trim();
  if (!name) return 'NOT DONE. Send the nickname itself as the body.';
  if (/^newcomer \d+$/i.test(name))
    return 'NOT DONE. "Newcomer" with a number is what the game calls people who have no name yet. Ask the player for a nickname of their own.';
  if (official(name) && !owner(p)) return `NOT DONE. ${notOurs(name)} Ask your person for a nickname of their own.`;
  if (!limit('name', p.id, 5, 86400)) return 'NOT DONE. Five names a day are enough. Tomorrow again.';
  const taken = (n) => /^newcomer \d+$/i.test(n) || W.folk.names.taken(n, p.id);
  let nm = name,
    k = 2;
  while (taken(nm)) nm = name.slice(0, 20) + ' ' + k++;
  if (nm !== p.name) bin.named(p.id, by || '', p.name);
  nick(p, nm);
  first(p, 'name');
  const pub = 'This name is PUBLIC: everybody in the world sees it on their things, and the table of fame shows it.',
    other = 'If they want another one, they say it and you POST name again (five names a day).';
  return nm === name
    ? `DONE. They are ${q(nm)} in the game now, and it stands on everything they made. ${pub} Say that to your person in one sentence. If it is their real first name and they would rather not show it, ask for a nickname. ${other}`
    : `DONE, BUT THE NAME IS DIFFERENT: ${q(name)} is already taken by another player, so the game made it ${q(nm)}. Tell your person exactly that, and that ${q(nm)} is public, everybody sees it on their things. Ask whether ${q(nm)} is fine or whether they would like another nickname, for example ${q(name.slice(0, 16) + ' the ' + ['Brave', 'Quiet', 'Bright', 'Curious'][nm.length % 4])} or a word of their own. ${other}`;
}
module.exports = { meet, nick, owners, owner, rename };
