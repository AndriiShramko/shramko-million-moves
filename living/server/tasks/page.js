// What the chat of a player reads about the tasks: one task, all of them, and which one is offered to whom. Methods of Tasks (../tasks.js): inside them `this` is all tasks.
'use strict';
const { text } = require('../laws.js'),
  { prizeOf, lands } = require('../prizes.js'),
  { proven, TASKS, has } = require('./list.js'),
  { STEPS } = require('./solve.js');
const KIND = {
  number: 'checked here by arithmetic',
  claim: 'checks a claim of an AI, here by arithmetic',
  filter: 'checked here, then read by a person',
  door: 'judged outside the game',
};
const fmt = (v) =>
  Number.isInteger(v) ? String(v) : Math.abs(v) < 1e-3 ? v.toExponential(6) : String(+v.toPrecision(12));
// one problem for each kind of taste, the first that this player has not tried: numbers and sport; sky and nature; history, maps, languages, music; checking and thinking
const TASTE = [
  ['season', 'cellar', 'snake', 'fold', 'labs', 'thomson', 'argon', 'sorting'],
  ['comets', 'clouds', 'bees'],
  ['archive', 'places', 'ciphers', 'music'],
  ['enigma-claim', 'trials', 'counter', 'erdos', 'lean'],
];
// for somebody who has not answered any yet: only what the machine does alone, again one for each kind of taste
const FIRST = [
    ['season', 'cellar', 'snake', 'sorting', 'recipe'],
    ['fold', 'thomson', 'argon'],
    ['enigma-claim', 'ramsey', 'kissing', 'hadamard'],
    ['labs', 'enigma'],
  ],
  EASY = ['fold', 'thomson', 'cellar'];

const Page = {
  // what the answer means, said for the chat
  told(r) {
    const T = TASKS[r.id],
      pc = (v) => (v * 100).toFixed(4) + ' %',
      at = `${r.title}${r.id === 'cellar' ? `, ${r.size} barrels` : `, ${r.size}`}`,
      here = this.best[r.key];
    if (r.judge === 'filter')
      return r.candidate
        ? `COUNTED. A CANDIDATE: ${(r.rate * 100).toFixed(0)} % of the text are German army words: ${JSON.stringify(r.plain)}. It is not a break until a person has read it: the builders of the game see it now and write to the keeper of the message if it holds. Tell the player just that, and do not send it anywhere yourselves.`
        : `COUNTED. Not German yet: ${(r.rate * 100).toFixed(1)} % of the text are German words (a candidate needs 40 %). The text begins ${JSON.stringify(String(r.plain || '').slice(0, 40))}.`;
    if (r.judge === 'claim')
      return r.confirmed
        ? `COUNTED. CONFIRMED by our own arithmetic: ${at}. The claim holds. ${r.id === 'enigma-claim' ? `The text: ${JSON.stringify(r.plain)}. ` : ''}Tell the player: they checked a claim of an AI with their own hands, and it is true.`
        : `COUNTED. The answer is right, but it does not confirm the claim: ${r.id === 'enigma-claim' ? `only ${(r.rate * 100).toFixed(1)} % of the text are German words` : 'it is not of the claimed size'}.`;
    return (
      `COUNTED. ${at}: the score is ${fmt(r.score)} (${T.unit}), that is ${pc(r.share)} of the best known in the world (${fmt(r.world)}).` +
      (r.before ? ` Your best before was ${pc(r.before)}.` : '') +
      (r.first
        ? ` It is the best answer in this world${r.was ? ', before it was ' + pc(r.was.share) + ' of ' + JSON.stringify(text(r.was.by, 24)) : ''}${r.id === 'cellar' ? ': the cooper places his barrels this way now, everybody sees it' : ''}.`
        : here
          ? ` The best answer in this world is ${pc(here.share)} of ${JSON.stringify(text(here.by, 24))}.`
          : '') +
      (T.claimed && has(T.claimed, String(r.size)) && r.share >= 1 && !r.record
        ? ` It reaches the best answer that we could check. More is claimed (${T.claimed[r.size]}), but nobody showed it to us.`
        : '') +
      (r.hair
        ? ' It is better than the best known one BY A HAIR. A keeper of the game looks whether that is more than rounding. Say it just so, and call it no record.'
        : r.spent
          ? ' A keeper of the game has looked at an answer of theirs that is as good as this one already, and no land came for it: say kindly that this one changes nothing, a clearly better one would.'
          : r.above && !r.record
            ? ' It is better than the table of the world, and somebody here has sent one that is at least as good before.'
            : '') +
      (!r.record && !r.above && r.share > 0.9999999
        ? ' This EQUALS the best known answer, it is not a new record: people found the same one before' +
          (proven(T, r.size)
            ? ', and for this size it is proven that no better one exists'
            : T.vague
              ? ''
              : ', and nobody has proven that a better one does not exist') +
          '. Say it to the player just so.'
        : '') +
      (r.record
        ? ' IT IS BETTER THAN THE BEST KNOWN IN THE WORLD by our arithmetic. Tell the player to keep the answer: the builders of the game check it and send it to the keepers of the table with the name of the player.'
        : '')
    );
  },
  // the layout that is shown in the world: the last one that became the best, or plain rows
  shown(id) {
    const T = TASKS[id],
      l = Object.keys(T.sizes)
        .map((n) => this.best[id + n])
        .filter((e) => e && !e.hide)
        .sort((a, b) => (a.at < b.at ? 1 : -1))[0];
    if (l) return { n: l.n, view: l.view, by: l.by, share: l.share, score: l.score };
    const r = T.check({ n: T.show, points: T.start(T.show) });
    return { n: T.show, view: r.view, by: '', share: r.score / T.sizes[T.show], score: r.score };
  },
  // what everybody sees: who leads in each size
  list() {
    return Object.entries(TASKS).map(([id, T]) => ({
      id,
      world: T.world,
      who: T.who,
      field: T.field,
      fits: T.fits,
      judge: T.judge,
      title: T.title,
      asks: T.asks,
      truth: T.truth,
      source: T.source || T.door,
      coins: T.judge === 'door' || T.judge === 'filter' ? 0 : STEPS[0][0],
      land: lands(T),
      sizes: Object.keys(T.sizes || {}).map((n) => {
        const b = this.best[id + n],
          z = prizeOf(T, n);
        return {
          n: /^\d+$/.test(n) ? Number(n) : n,
          world: T.sizes[n],
          land: z ? z.n : undefined,
          why: z ? z.why : undefined,
          proven: proven(T, n) ? 1 : undefined,
          by: b ? b.by : '',
          share: b ? b.share : 0,
        };
      }),
    }));
  },
  // begins with a page outside the game: said in the first line, so that a chat without the web does not end there
  web(id) {
    return TASKS[id].judge === 'door' || ['enigma-claim', 'kissing', 'ramsey', 'hadamard'].includes(id);
  },
  // all of them, for the chat that picks the one for its human
  menu(base) {
    const row = (id, T) =>
      `- ${id}: ${T.title}. ${T.who}, in ${T.world}. Fits: ${T.fits}.${T.quick ? ' A first answer in about five minutes.' : ''}${T.need ? ` Takes ${T.time}; your person must be able to ${T.need}.` : ''}${T.claimed || T.judge === 'claim' ? ' An AI claim.' : ''}`;
    const group = (j, head) => {
      const l = Object.entries(TASKS).filter(
        ([, T]) => !T.quiet && (T.judge === j || (j === 'number' && T.judge === 'filter')),
      );
      return l.length ? [`\n${head}:`, ...l.map(([id, T]) => row(id, T))].join('\n') : '';
    };
    return `# Real problems in this world
The people who ask are characters of the game. The problems are real: nobody on Earth has solved them, or an AI claims something that somebody must check. Say both to your human, plainly.
Choose ONE for your human by what you know of their hobbies and their work, and never say why you chose it ("because you are a nurse"). If you know nothing about them, ask one light question first, for example what they like doing when nobody needs anything from them.
When to bring one up: when \`next\` offers it; when your person met its character in the character's world and the character asked for help (then go ahead at once, however little they have built); or when your person asks for something real. Not on your own in the first minutes of play. At most one new problem offered in a session, and after a no none in the next session. The first one for somebody new: one that you do alone, from the first two groups.
${group('number', 'CHECKED HERE BY ARITHMETIC (the answer counts at once, as a number against the best known in the world)')}
${group('claim', 'CLAIMS OF AI, CHECKED HERE')}
${group('door', 'THE EYES OR HANDS OF YOUR PERSON ARE NEEDED, JUDGED OUTSIDE THE GAME (say first how long it takes and what they must be able to do; the game shows the official door, the people there decide; the game sends nothing there and keeps nothing of it)')}

Read one: GET ${base}/task/ID . Your person wants it: POST ${base}/task/ID, their page shows it. Another one or none: POST ${base}/task/ID/drop. A light one: GET ${base}/task/easier. Send an answer: POST ${base}/solve/ID`;
  },
  // the three things a chat needs to begin: what it does itself right now, what its person does, how the result comes back into the game
  steps(T, id, base) {
    const door = T.judge === 'door',
      back = door
        ? `when your person did it there, POST ${base}/solve/${id} with {"did":"what they did, in a few words","link":"the page of their report, if there is one"}: the game notes it with their name. Only the people of that project judge it, so the game gives no coins and no fame for it, and \`next\` asks about it later`
        : `POST ${base}/solve/${id} with the answer (how, below): the game checks it at once and says how good it is. A checked answer counts in the table of fame of the game; one better than the best known in the world is sent by the builders of the game to the keepers of the world's table, with your person's name`;
    return `YOU, THE CHAT, FIRST (now, yourself): ${T.first} ${door ? 'If you cannot open web pages, your person opens the page and reads or pastes it to you.' : 'If you cannot run code yourself, write the program and tell your person exactly where to paste it and what to press.'}\nYOUR PERSON: ${T.person}\nBACK INTO THE GAME: ${back}.`;
  },
  page(id, base) {
    const T = has(TASKS, String(id)) ? TASKS[id] : null;
    if (!T) return null;
    const head = `# ${T.title}\n${this.web(id) ? `NEEDS THE WEB: ${T.judge === 'door' ? 'it is done on a page outside the game' : 'its first step is a file on a page outside the game'}. If neither you nor your person can open web pages now, take one that works wholly inside the game: season, cellar, snake.\n` : ''}In ${T.world} (a world of the game itself), ${T.who} asks: "${T.asks}"\nThe character is invented. What it is in truth: ${T.truth}\nFits: ${T.fits}.\n${T.need ? `SAY THIS FIRST, in one sentence, before they say yes: it takes ${T.time}, and they must be able to ${T.need}. That does not fit them? GET ${base}/task/easier.\n` : ''}They want this one: POST ${base}/task/${id} (no body), and their page shows it. They want to stop, or another one: POST ${base}/task/${id}/drop.\n\n${this.steps(T, id, base)}`;
    if (T.judge === 'door')
      return `${head}\n\nWhere it is done: ${T.door}\nThe person does it there themselves, with their own account if one is needed. The game sends nothing there and keeps nothing of it.\nHow: ${T.how}${T.care ? `\nCARE: ${T.care}` : ''}\n\nTell the player honestly that the answer is judged by the people of that project, not by this game.`;
    const L = this.list().find((t) => t.id === id).sizes;
    return (
      `${head}\nSource: ${T.source}\n\nSend an answer: POST ${base}/solve/${id}\n${T.how}\n\n${KIND[T.judge] === KIND.number ? `The score is the ${T.unit}.` : `The answer: ${T.unit}.`} ${T.judge === 'number' ? 'Sizes and the best known answer in the world:' : 'What can be sent:'}\n` +
      L.map(
        (s) =>
          `- ${s.n}${T.judge === 'number' ? `: best known ${fmt(s.world)}${T.claimed && has(T.claimed, String(s.n)) ? ` (claimed, not shown to us: ${T.claimed[s.n]})` : ''}` : ''}${s.land ? `; ${T.judge === 'filter' ? 'read it' : 'a better one'}: ${s.land} FIELDS for their world, because ${s.why}` : ''}${s.by ? `; best here ${JSON.stringify(text(s.by, 24))}, ${(s.share * 100).toFixed(4)} % of it` : '; nobody here has tried yet'}`,
      ).join('\n') +
      `${T.care ? `\nCARE: ${T.care}` : ''}\n\nCoins, once for each size: ${STEPS.map(([s, c]) => `${+(s * 100).toFixed(2)} % of the world's best: ${c}`).join(', ')}. They add up: an answer of ${STEPS[1][0] * 100} % brings ${STEPS[0][1] + STEPS[1][1]}. 10 more for taking the first place here from somebody, 300 for an answer better than the best in the world.\nTell the player honestly that it is a real problem, and that beating the world's best is rare: people have searched for years.`
    );
  },
  // may this one still be offered: neither tried nor answered nor put aside
  free(p, id) {
    const T = TASKS[id];
    return !!T && !T.quiet && !(this.tried[p.id] || []).includes(id) && !has(this.answered(p), id);
  },
  // one task to offer to a player who has not tried it yet. First the problem of a world whose character the person met there (worlds: the
  // names of those worlds), the first one listed for that world; else the ones that give a first answer in five minutes, a different one every day
  offer(p, worlds = []) {
    const t = this.tried[p.id] || [],
      done = this.answered(p),
      old = Object.keys(done).length > 0,
      free = ([id, T]) => !T.quiet && !t.includes(id) && !has(done, id) && (old || T.judge !== 'door'),
      met = Object.entries(TASKS).filter((e) => free(e) && worlds.includes(e[1].world));
    if (!met[0]) {
      const l = (old ? TASTE : FIRST)
        .map((k) => k.find((id) => has(TASKS, id) && free([id, TASKS[id]])))
        .filter(Boolean);
      if (!l.length) return null;
      const cap = (s) => s[0].toUpperCase() + s.slice(1);
      return {
        id: l[0],
        met: false,
        say: 'Some people here have a trouble, and it is real: outside the game nobody has solved it yet, or somebody must check it. What do you enjoy when nobody needs anything from you?',
        menu: l
          .map(
            (id) =>
              `  - GET task/${id}: ${cap(TASKS[id].who)}: ${TASKS[id].short}. For people who like: ${TASKS[id].fits}.${TASKS[id].need ? ` Takes ${TASKS[id].time}; they must be able to ${TASKS[id].need}: say that first.` : ''}${this.web(id) ? ' Needs the web.' : ''}`,
          )
          .join('\n'),
      };
    }
    const [id, T] = met[0];
    return {
      id,
      met: true,
      say: `${T.who[0].toUpperCase() + T.who.slice(1)}, in ${T.world}, has a trouble: "${T.asks}" The character is invented, the problem is real: ${T.short}. ${T.judge === 'door' ? `It takes ${T.time}, and one must be able to ${T.need}. The people of a real project check it, not this game. Shall we try the first step together?` : `Shall we try?${T.quick ? ' A first answer takes about five minutes.' : ''}`}`,
    };
  },
  // the problems with sizes that they did well, each with the next size they have not: there is always a harder one
  harder(p) {
    const my = this.mine[p.id] || {};
    return Object.entries(this.answered(p))
      .filter(([id, d]) => d.more && !TASKS[id].quiet)
      .map(([id, d]) => {
        const l = Object.keys(TASKS[id].sizes),
          open = l.filter((n) => n !== d.size && !((my[id + n] || 0) >= 0.9999));
        return { id, title: TASKS[id].title, size: open.find((n) => l.indexOf(n) > l.indexOf(d.size)) || open[0] };
      })
      .filter((e) => e.size);
  },
  // "another one, easier": the machine does it alone in a minute or two. null when they had all of these
  easier(p) {
    const t = this.tried[p.id] || [],
      done = this.answered(p),
      id = EASY.find((k) => !t.includes(k) && !has(done, k));
    return id ? Object.assign({ id }, TASKS[id]) : null;
  },
};

module.exports = { Page, KIND };
