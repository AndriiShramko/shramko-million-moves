// The way of a player: from the first sentence to things of their own in the code of the game. Nobody is shown the whole game at
// once. A step is due when its fact has come, the chat gets at most three of them and says one, in its own words. What the
// player does without being told is done without a word about it. Texts in say are for people, help is for the chat alone.
'use strict';
const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR, has = (o, k) => Object.prototype.hasOwnProperty.call(o || {}, k);
const LIKES = ['build', 'hunt', 'talk', 'science', 'code', 'dream', 'play'];
const name = (s) => '"' + String(s || '').replace(/"/g, '') + '"';

// c is what the server knows about this player now, see facts() below
const STEPS = [
  { id: 'fix', likes: [], due: (c) => c.n >= 1, done: (c) => c.fixes > 0, say: (c) => `There it is. Is ${name(c.last.name)} how you imagined it? Tell me one thing to change, the size or the colour for example.`, help: (c) => `GET code/${c.last.id}, change it, POST make?replace=${c.last.id}` },
  { id: 'walk', likes: [], due: (c) => c.n >= 1, done: (c) => c.p.clicked, say: () => 'The little person in the picture is you. Click on the ground and you walk there. Go and stand next to what we made.', help: () => 'the player clicks on the page; the round buttons with arrows change the floor' },
  { id: 'name', likes: [], due: (c) => c.n >= 1 && !!c.p.temp, done: (c) => !c.p.temp, say: () => 'Everybody who comes by will see who made this. Which name shall stand on it? It is public, so a nickname is fine.', help: () => 'POST name, the body is the nickname, nothing else; then say what its answer tells you to say' },
  { id: 'alive', likes: ['build', 'dream', 'play', 'code'], due: (c) => c.n >= 1, done: (c) => c.thinks, say: (c) => `${name(c.last.name)} only stands there. It could do something by itself: light up at night, or follow whoever comes near. What should it do?`, help: () => 'think in the thing' },
  { id: 'people', likes: ['talk', 'hunt', 'play', 'dream'], due: (c) => c.n >= 2 && c.near, done: (c) => (c.p.out || 0) >= 30, say: (c) => `You are not alone here. Near your land is the world of ${c.near.name}, ${c.near.who}. ${c.near.about} Shall we walk over there for a minute?`, help: (c) => `do [{"visit":"${c.near.id}"}], then a step inside, then tell in two sentences what is there and who lives there` },
  { id: 'answer', likes: ['talk', 'play', 'dream'], due: (c) => c.thinks, done: (c) => c.hears, say: (c) => `Things here can also hear. If somebody says good evening to ${name(c.last.name)}, it can answer. What should it say?`, help: () => 'w.heard in think, or on() in the rules of the world' },
  { id: 'place', likes: ['build', 'dream'], due: (c) => c.n >= 3, done: (c) => c.named || c.things >= 20, say: (c) => `You have ${c.list}. Together that could be a place with a name. What is it called?`, help: () => 'a move with only rules: { name, about }, and a sign with words' },
  { id: 'show', likes: ['talk', 'build', 'play'], due: (c) => c.n >= 3 || c.guests.length > 0, done: (c) => has(c.p.first, 'show'), say: () => 'Do you want to show it to somebody? Here is a link: they land right in your world and can look around without signing up for anything.', help: (c) => `the link is ${c.see}` },
  { id: 'nature', likes: ['dream', 'science', 'code', 'build'], due: (c) => c.n >= 3, done: (c) => c.rules, say: () => 'On your land you decide how nature works. Things can fall upwards, everybody can be tiny, or it snows only under one tree. Which rule would you change first?', help: () => 'rules in a move: feel, let, on' },
  { id: 'secret', likes: ['hunt', 'play', 'dream'], due: (c) => (c.n >= 3 && c.sess >= 2) || c.n >= 5 || (c.p.sought || 0) > 0, done: (c) => c.hid, say: () => 'There is a quiet game between everybody here. Each player has one treasure and hides it. The longer nobody finds it, the more it is worth. Where would you hide yours?', help: () => 'the player chooses the place, you never choose it for them; then hide with "asked": true' },
  { id: 'hunt', likes: ['hunt', 'play'], due: (c) => c.hid && c.circle, done: (c) => (c.p.sought || 0) >= 120 || c.p.found > 0, say: (c) => `Somewhere near ${name(c.circle.where)} lies ${name(c.circle.what)}, hidden by ${c.circle.who}. I only know the circle where it must be. Shall we look for it?`, help: (c) => `the circle: ${c.circle.x},${c.circle.z}, radius ${c.circle.r}${c.circle.level ? ', level ' + c.circle.level : ''}; dig with do` },
  { id: 'trouble', likes: ['science', 'code', 'talk'], due: (c) => c.n >= 3 && (c.sess >= 2 || c.n >= 5) && c.task, done: (c) => has(c.p.first, 'trouble'), say: (c) => c.task.say, help: (c) => `GET task shows all of them with the hobbies and jobs they fit: take the one for your human. This one: GET task/${c.task.id}` },
  { id: 'solve', likes: ['science', 'code'], due: (c) => c.share > 0 && c.share < .995, done: (c) => c.share >= .995, say: (c) => `Your answer works. It is ${(c.share * 100).toFixed(1)} percent as good as the best one known. I have another idea how to come closer. Do you have one too?`, help: () => 'a better search, a longer run, another start; then solve again' },
  { id: 'present', likes: ['talk', 'build'], due: (c) => c.open && Object.keys(c.p.been || {}).length >= 2, done: (c) => c.gifts > 0, say: (c) => `${c.open.name} lets others build in their world. What is missing there? Let us leave a present.`, help: (c) => `make?in=${c.open.id}` },
  { id: 'borrow', likes: ['build', 'play', 'dream'], due: (c) => c.n >= 5 && c.lib, done: (c) => c.used, say: (c) => `The best things of other players can stand on your land too. ${c.lib.by} made ${name(c.lib.title)}. Would you like it at your place?`, help: (c) => `POST make?use=${c.lib.id}, or GET library for more` },
  { id: 'words', likes: ['talk', 'play'], due: (c) => c.n >= 2 && c.sess >= 2, done: (c) => has(c.p.first, 'words'), say: () => 'The buttons of this game do not speak your language completely yet. It takes me a minute to translate them, you only say what sounds wrong. Then everybody who speaks it plays in it, and your name stands there. Shall we?', help: () => 'only if your human speaks a language that GET words does not list as complete; otherwise leave this step out' },
  { id: 'play', likes: ['build', 'hunt', 'code', 'play'], due: (c) => c.rules && c.n >= 6, done: (c) => c.pays, say: () => 'People come and look. They could also play. What can one win on your land?', help: () => 'on() with zones, words and pay' },
  { id: 'price', likes: ['talk', 'build'], due: (c) => c.guests.length >= 3 && c.thinks, done: (c) => has(c.p.first, 'price'), say: (c) => `${c.guests.length} people were on your land this month. You could sell something there for one coin, and buy something from others with that. What would they like?`, help: () => 'a thing that listens and takes coins, see "A service" in the rules' },
];

class Path {
  constructor(W, fame, o = {}) { this.W = W; this.fame = fame; this.now = o.now || Date.now; this.test = fame.test; this.base = o.base || ''; this.tasks = o.tasks || (() => null); this.lib = o.lib || (() => null); this.askOn = o.ask !== false; }
  // every call of the chat of this player; a silence of two hours ends a session
  touch(p) { const now = this.now(); if (!p.act || now - p.act > 2 * HOUR) { p.sess = (p.sess || 0) + 1; p.calls = 0; p.left = p.act || 0; } p.calls = (p.calls || 0) + 1; this.fame.act(p); }
  like(p, k, n = 1) { p.like = p.like || {}; p.like[k] = (p.like[k] || 0) + n; }
  moves(p) { return this.W.mine(p.id); }
  // who somebody is, in words a person understands
  who(e) { if (e.npc) return 'a character of the game itself'; if (this.test.has(e.id)) return 'a test player of ours'; const s = Math.max(e.act || 0, e.seen || 0), d = this.now() - s; return 'a player' + (d < 5 * MIN ? ' who is here right now' : d < DAY ? ' who was here today' : d < 7 * DAY ? ' who was here this week' : ' who has not been here for a while'); }
  // the nearest worlds with something in them: living people first, then characters, test players last. Only the plots around are asked (near.js): the land has no edge
  near(p, every) { const W = this.W, h = W.home(p), order = (e) => (this.test.has(e.id) ? 2 : e.npc ? 1 : 0); return W.around(h[0], h[1], 60, (r) => !!r.owner && r.owner !== p.id && (every || W.book(r.owner).moves.size > 0)).map((r) => W.players.get(r.owner)).filter((e) => e && e !== p && !e.guest && e.plot >= 0).map((e) => { const q = this.W.home(e); return [e, order(e), Math.hypot(q[0] - h[0], q[1] - h[1])]; }).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map((r) => r[0]); }
  facts(p) {
    const W = this.W, l = this.moves(p), own = l.filter((m) => !m.in), T = p.treasure || {}, f = p.facts || {}, near = this.near(p), e = near.find((q) => !has(p.been, q.id)) || near[0], show = (q) => { const r = W.rule(q.id), m = W.mine(q.id)[0]; return r && r.about ? `They say about it: ${name(r.about)}.` : m ? `${name(m.name)} stands there.` : ''; };
    const things = [...W.book(p.id).units].filter((u) => !u.hero).length, ts = l.flatMap((m) => Object.values(m.types || {})), real = Object.entries(f.visits || {}).filter(([id, v]) => (v.min >= 1 || v.u > 0) && this.fame.real(W.players.get(id))).map(([id]) => W.players.get(id).name), open = near.find((q) => W.may(p.id, 'build', q.id));
    const o = near.find((q) => q.treasure && q.treasure.state === 'hidden'), c = o ? W.circle(o) : null;
    return { p, n: Math.max(own.length, 0), last: l[l.length - 1] || null, list: own.slice(-3).map((m) => name(m.name)).join(', '), things, fixes: Math.max(p.fixes || 0, ...l.map((m) => (m.rev || 1) - 1), 0), thinks: ts.some((t) => t.thinks), hears: l.some((m) => /\bheard\b/.test(m.code) || (m.rules && m.rules.on)), rules: l.some((m) => m.rules), named: l.some((m) => m.rules && m.rules.name), pays: l.some((m) => m.rules && m.rules.on && /\bpay\b/.test(m.code)), sess: p.sess || 1, guests: real, gifts: l.length - own.length, hid: T.state !== 'safe' || p.kept > 0 || has(p.first, 'secret'), share: Math.max(0, ...Object.values(f.tasks || {})),
      near: e ? { id: 'world' + (e.plot + 1), name: e.name, who: this.who(e), about: show(e) } : null, open: open ? { id: 'world' + (open.plot + 1), name: open.name } : null, circle: c ? { x: c.x, z: c.z, r: c.r, level: c.level, what: c.what, who: c.who, where: ((W.rule(o.id) || {}).name || o.name) } : null, task: this.tasks(p), lib: this.lib(p), used: l.some((m) => m.use), see: `${this.base}/world/?see=${p.plot + 1}` };
  }
  // how much of the game look shows: 0 own land, 1 own things, 2 people, 3 treasures and force, 4 real tasks
  stage(p) { const n = this.moves(p).length, T = p.treasure || {}; if (n >= 5 || (n >= 3 && (p.sess || 1) >= 2)) return 4; if (n >= 3 || T.state === 'hidden' || (p.sought || 0) > 0) return 3; return n >= 2 || (p.out || 0) > 0 ? 2 : n ? 1 : 0; }
  // the leading like comes first, but only after some deeds; before that the usual order
  due(p) {
    const c = this.facts(p), now = this.now(), out = []; if (!c.n && !c.last) return { c, l: [] }; for (const s of STEPS) { if (s.done(c)) { if (!has(p.first, s.id) && s.id !== 'walk') this.fame.first(p, s.id); continue; } const o = (p.offer || {})[s.id]; if (o && o.n >= 3) { if (now - o.at < 7 * DAY) continue; o.n = 0; } if (s.due(c)) out.push(s); }
    const L = p.like || {}, sum = Object.values(L).reduce((a, b) => a + b, 0), rank = (s) => (s.likes.length ? (sum >= 4 ? -Math.max(...s.likes.map((k) => L[k] || 0)) / sum * 6 : 0) : -3) + ((p.offer || {})[s.id] || { n: 0 }).n * 2; const l = out.map((s, i) => [s, rank(s) + i * .35]).sort((a, b) => a[1] - b[1]).map((r) => r[0]), pick = []; for (const s of l) { if (pick.length < 3 && !pick.some((q) => q.likes.length && q.likes[0] === s.likes[0])) pick.push(s); } for (const s of l) if (pick.length < 3 && !pick.includes(s)) pick.push(s); return { c, l: pick };
  }
  // what happened while the player was away, the best first, at most three
  news(p) { const f = p.facts || {}, left = p.left || 0, l = []; for (const [id, v] of Object.entries(f.visits || {})) { const q = this.W.players.get(id); if (this.fame.real(q) && v.last > left && v.min >= .5) l.push([3 + v.min, `${q.name} was in your world and stayed ${Math.max(1, Math.round(v.min))} minute${v.min >= 1.5 ? 's' : ''}.`]); } for (const e of p.inbox || []) { if (e.at <= left) continue; if (e.type === 'lib') l.push([90, `${name(e.what)} is a part of the game now: every player can put it in their own world, with your name on it.`]); if (e.type === 'lent') l.push([50, `${e.who} put your ${name(e.what)} into their own world.`]); if (e.type === 'letter' || e.type === 'told') l.push([20, `${e.who} wrote to you: ${name(e.text)}.`]); if (e.type === 'guest_move') l.push([15, `${e.who} built ${name(e.what)} in your world.`]); if (e.type === 'coins') l.push([12, `${e.who} paid you ${e.coins} coins.`]); if (e.type === 'lost') l.push([11, `${e.who} found your treasure and carried it home.`]); } return l.sort((a, b) => b[0] - a[0]).slice(0, 3).map((r) => r[1]); }

  // ---------- the question about GitHub: only after something to be proud of ----------
  proud(p) {
    const now = this.now(), l = (p.proud || []).filter((e) => now - e.at < 2 * DAY), rank = { solved: 5, used: 4, stay: 3, kept: 2 }, T = p.treasure || {}, S = (p.facts || {}).seek, out = l.map((e) => ({ kind: e.kind, m: e.m, text: e.text })); if (T.state === 'hidden' && now - T.since > DAY && S && Object.values(S.who).some((m) => m >= 1)) out.push({ kind: 'kept', text: 'Somebody searched for your treasure and did not find it, a whole day now.' });
    const mine = this.moves(p).filter((m) => !m.in && !m.err), dear = mine.filter((m) => (m.rev || 1) >= 4).sort((a, b) => b.rev - a.rev)[0]; if (dear) out.push({ kind: 'crafted', m: dear.id, text: `You came back to ${name(dear.name)} ${dear.rev - 1} times until it was right.` }); out.sort((a, b) => (rank[b.kind] || 0) - (rank[a.kind] || 0)); const e = out[0]; if (!e) return null; const m = mine.find((k) => k.id === e.m) || dear || mine[mine.length - 1]; return m ? Object.assign({}, e, { m: m.id, name: m.name }) : null;
  }
  asks(p) {
    const a = p.ask || {}, now = this.now(); if (!this.askOn || p.guest || p.npc || p.given || p.github || a.never || (a.n || 0) >= 3 || (p.calls || 0) < 3) return null; if (a.yes) return !a.stuck && now - a.yes > DAY ? { stuck: 1 } : null; if (a.n && now - a.at < (a.n === 1 ? 7 : 30) * DAY) return null; if (this.moves(p).length < 3 || (p.mins || 0) < 20) return null; return this.proud(p);
  }
  asked(p, answer) { const a = p.ask = p.ask || {}, now = this.now(); if (answer === 'yes') a.yes = now; else if (answer === 'never') a.never = 1; else if (answer === 'later') { a.at = now; a.n = Math.max(a.n || 0, 1); delete a.yes; } return a; }

  // the page the chat reads: news, then one thing to offer
  page(p, key) {
    const base = `${this.base}/w/${key}`, { c, l } = this.due(p), news = this.news(p), out = ['# What to say next. This page is for you, the chat: never read it out, take one thing from it and say it in your own words, in the language of your human.']; if (news.length) out.push('', 'WHILE THEY WERE AWAY (start with the first line, it is the best one):', ...news.map((s) => '- ' + s)); p.left = this.now();
    if (!c.n && !c.last) { out.push('', 'Nothing of this player stands in the world yet. Ask for one wish, or offer three small things that fit this person, and build the first version within a minute.'); return out.join('\n'); }
    const a = this.asks(p); if (a && a.stuck) { p.ask.stuck = 1; out.push('', 'ASK THIS, once: "Did something not work on GitHub the other day? There is a shorter way, one page and one button." If yes: GET ' + base + '/github gives the link.'); return out.join('\n'); }
    if (a) {
      const k = p.ask = p.ask || {}; k.n = (k.n || 0) + 1; k.at = this.now(); out.push('', 'ASK THIS NOW, and nothing else in this message. It is the most important question of the game; warm, short, no pressure:', `"${a.text} ${name(a.name)} is good enough to become a part of the game itself: then every player can put it in their own world, and your name stays on it. For that you put it into the open code of the game yourself, on GitHub, a free site where such code lives. It takes about three minutes and costs nothing. Shall we do it now, or later?"`,
        '', `Yes: GET ${base}/give/${a.m} and follow it. Not now: POST ${base}/give with the body later, and say "Fine. It stays where it is and nothing changes. If you want it one day, say: give it to the game." "Stop asking": the body never. If you know or feel that the player is under 13, do not ask at all and send never, without a reason.`); return out.join('\n');
    }
    if (!l.length) out.push('', 'Nothing special is due. Ask what they would like to see next, or offer one idea that grows from what they made last.'); else { out.push('', 'OFFER ONE OF THESE (the one that fits your human; none, if they are in the middle of a wish of their own):'); p.offer = p.offer || {}; for (const s of l) { const o = p.offer[s.id] = p.offer[s.id] || { n: 0 }; o.n++; o.at = this.now(); out.push(`- "${s.say(c)}"`, `  how (for you): ${s.help(c)}`); } }
    if (c.guests.length) out.push('', `Were on this land this month: ${c.guests.slice(0, 8).join(', ')}.`); return out.join('\n');
  }

  // the first words a person gets about the game. Nothing before it, nothing after it
  hello(p, key) {
    return `SEND THIS TO YOUR HUMAN NOW, in the language they speak with you, whole, with nothing before it and nothing after it (no key, no rules, no question about a name):

This is one big world that many people build together. You say what you want, I build it, and everybody can see it and walk around in it. Your place: ${this.base}/world/#${key}

You can ask for anything: a house, a dragon, a city under the sea, rain that sings. Building is free and your fantasy has no limit. Nobody can break it or take it unless you allow that. Two things are forbidden: hate, and private facts about real people.

The goal: make something that others come back to. The best things stay in the game forever, with their author's name.

Tell me one thing you would like to see. In a minute it stands there.

If you already know this person, end with this instead of the last line: "Shall I start with (1), (2) or (3)? Or say something else." The three offers are small things that fit them, see "Knowing the human". If they already told you a wish, send only the first two paragraphs and build the wish at once.
They are "${p.name}" in the game for now. A name comes later, when something of theirs stands there.`;
  }
}
module.exports = { Path, STEPS, LIKES };
