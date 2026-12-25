// The way of a player: from the first sentence to things of their own in the code of the game. Nobody is shown the whole game at
// once. A step is due when its fact has come, the chat gets at most three of them and says one, in its own words. What the
// player does without being told is done without a word about it. Texts in say are for people, help is for the chat alone.
'use strict';
const { Ideas } = require('./ideas.js'),
  Lead = require('./lead.js'),
  { WAITS } = require('./prizes.js');
const MIN = 60000,
  HOUR = 60 * MIN,
  DAY = 24 * HOUR,
  has = (o, k) => Object.prototype.hasOwnProperty.call(o || {}, k);
const coins = (n) => `${n} coin${Number(n) === 1 ? '' : 's'}`;
// What a keeper has said about work of theirs (prizes.js). It is told before anything else, once: how much, for what, where it lies and what to do now
const fields = (n) => `${n} field${Number(n) === 1 ? '' : 's'}`,
  lies = (e) => {
    const l = (e.nos || []).slice(0, 40);
    return l.length
      ? ` ${l.length > 1 ? `They are the fields ${l.join(', ')} of their world, empty and theirs` : `It is field ${l[0]} of their world, empty and theirs`}; GET field shows where.`
      : ' GET field shows all of their land.';
  },
  says = (e) => (e.why ? ` The keeper says: ${name(e.why)}.` : ''),
  shall = (e) => (e.task ? ` Their answer may stand in their world now too, ask: find/${e.task}.` : '');
const PRIZES = {
  prize: (e) =>
    `A KEEPER OF THE GAME HAS LOOKED at ${e.problem ? `the work for the problem ${name(e.what)}, where your person helped, and it is real` : `the answer of your person to ${name(e.what)}, and it holds: better than all that was known`}. ${e.n ? `Their world has GROWN BY ${fields(e.n)} for it${e.all > e.n ? `, ${e.all} in all` : ''}!${lies(e)}` : e.wait ? `${WAITS}.` : 'Tell them that it counts for good.'}${e.coins ? ` And ${coins(e.coins)} came for it.` : ''}${says(e)} Tell it first of all, as a feast, with the number and what it is for.${e.n ? ` Then: "Shall we go and look at the new land?" ${(e.nos || []).length ? `Yes: do [{"field":${e.nos[0]}}], ` : 'Yes: GET field, '}and one small wish for what shall stand there first.` : ''}${shall(e)}`,
  prizeno: (e) =>
    e.problem
      ? `A keeper of the game has looked at the work for the problem ${name(e.what)}, where your person helped: no land comes for it.${says(e)} Tell them kindly. What they found out stays there and counts, GET problem/${e.problem}`
      : `A keeper of the game has looked at the answer of your person to ${name(e.what)}: it counts here like any other, but no more land comes for it.${says(e)} Tell them kindly.${shall(e)}`,
  prizelate: (e) =>
    e.once
      ? `A KEEPER OF THE GAME HAS LOOKED at the answer of your person to ${name(e.what)}: it holds, and their name stands on the board for it. Land comes once for each size, and it had gone to an earlier answer to this one, so no more of it comes now.${e.n ? ` ${e.n === 1 ? 'One field is theirs for it all the same.' : `${fields(e.n)} are theirs for it.`}${lies(e)}` : e.has ? ' The field that they got for it at once stays theirs.' : ''}${says(e)} Tell it gladly and just as it is: a good answer, a name on the board, and another size or another problem is still open for land.${shall(e)}`
      : `A keeper of the game has looked at the answers to ${name(e.what)}: somebody else found a still better one than your person, and the land for it went there. The answer of your person holds and counts${e.has ? ', and the field that they got for it at once stays theirs' : ''}. Tell them kindly, and that a still better one would bring them land.${shall(e)}`,
};
const LIKES = ['build', 'hunt', 'talk', 'science', 'code', 'dream', 'play'];
const name = (s) => '"' + String(s || '').replace(/"/g, '') + '"';

// c is what the server knows about this player now, see facts() below
// how a real problem is offered: a person who says only "yes" has taken it
const EASY =
  'say who asks, what you will do and how long it takes ("I look for about three minutes and tell you what came out"), and end so that "yes" is enough. "How do I take it?" is a yes: "Just say yes, I do the rest". ';
const STEPS = [
  {
    id: 'fix',
    likes: [],
    due: (c) => c.n >= 1,
    done: (c) => c.fixes > 0,
    say: (c) =>
      `There it is. Is ${name(c.last.name)} how you imagined it? Tell me one thing to change, the size or the colour for example.`,
    help: (c) => `GET code/${c.last.id}, change it, POST make?replace=${c.last.id}`,
  },
  {
    id: 'walk',
    likes: [],
    once: 1,
    due: (c) => c.n >= 1,
    done: (c) => c.p.clicked,
    say: () =>
      'The little person in the picture is you. Click on the ground and you walk there. Go and stand next to what we made.',
    help: () => 'the player clicks on the page; the round buttons with arrows change the floor',
  },
  {
    id: 'name',
    likes: [],
    due: (c) => (c.n >= 1 || c.share > 0 || c.claimed) && !!c.p.temp,
    done: (c) => !c.p.temp,
    say: (c) =>
      c.n
        ? 'Everybody who comes by will see who made this. Which name shall stand on it? It is public, so a nickname is fine.'
        : 'Your answer counts in the world now, and everybody can see whose it is. Which name shall stand under it? It is public, so a nickname is fine.',
    help: () => 'POST name, the body is the nickname, nothing else; then say what its answer tells you to say',
  },
  {
    id: 'alive',
    likes: ['build', 'dream', 'play', 'code'],
    due: (c) => c.n >= 1,
    done: (c) => c.thinks,
    say: (c) =>
      `Shall ${name(c.last.name)} do something by itself too? It could light up at night, or say hello to whoever comes near. What would you like?`,
    help: () => 'think in the thing',
  },
  {
    id: 'people',
    likes: ['talk', 'hunt', 'play', 'dream'],
    due: (c) => c.n >= 2 && c.near,
    done: (c) => c.worlds > 0,
    key: (c) => c.near && c.near.id,
    say: (c) =>
      `You are not alone here. Near your land is the world of ${name(c.near.name)}, ${c.near.who}. ${c.near.about} Shall we walk over there for a minute?`,
    help: (c) =>
      `do [{"visit":"${c.near.id}"}], then the {"go":...} its answer names, then tell in two sentences what is there and who lives there`,
  },
  {
    id: 'answer',
    likes: ['talk', 'play', 'dream'],
    due: (c) => c.thinks,
    done: (c) => c.hears,
    say: (c) =>
      `Things here can also hear. If somebody says good evening to ${name(c.last.name)}, it can answer. What should it say?`,
    help: () => 'w.heard in think, or on() in the rules of the world',
  },
  // how they come back when this browser forgets them (access.js): said once, when there is something to lose
  {
    id: 'keep',
    likes: [],
    once: 1,
    due: (c) => !!c.ways && c.ways.pages > 0 && !c.ways.kept && (c.n >= 3 || c.sess >= 2),
    done: (c) => !!(c.ways && c.ways.kept),
    say: () =>
      'Your world waits for you in this browser. So that you can come back when this browser has forgotten you, press "Keep my world" on your page: then your finger, your face or the PIN of your device opens it. For another device, your phone for example, the page gives you a code to write down. It takes half a minute, no e-mail and no password.',
    help: (c, base) =>
      `they press it themselves on ${base.replace(/\/w\/[^/]*$/, '')}/world/, you can not do it for them. For another device right now: POST door`,
  },
  // a neighbour who could use a hand (kind.js): a real one, at most one a session; it is never "done"
  {
    id: 'hand',
    likes: ['talk', 'build'],
    due: (c) => c.n >= 2 && !!c.hand,
    done: () => false,
    boost: () => -2,
    key: (c) => c.hand && c.hand.say,
    fresh: 1,
    say: (c) => c.hand.say,
    help: (c) => c.hand.help,
  },
  {
    id: 'place',
    likes: ['build', 'dream'],
    due: (c) => c.n >= 3,
    done: (c) => c.named || c.things >= 20,
    say: (c) => `You have ${c.list}. Together that could be a place with a name. What is it called?`,
    help: (c) =>
      (c.rules
        ? 'their world has rules already, and only the last move with rules counts: add name and about to that move (GET code, then make?replace=), a new one would switch the old rules off'
        : 'a move with only rules: { name, about }') + ', and a sign with words',
  },
  {
    id: 'show',
    likes: ['talk', 'build', 'play'],
    due: (c) => c.n >= 3 || c.guests.length > 0,
    done: (c) => has(c.p.first, 'show'),
    say: () =>
      'Do you want to show it to somebody? Here is a link: they land right in your world and can look around without signing up for anything.',
    help: (c) => `the link is ${c.see}`,
  },
  {
    id: 'nature',
    likes: ['dream', 'science', 'code', 'build'],
    due: (c) => c.n >= 3,
    done: (c) => c.rules,
    say: () =>
      'On your land you decide how nature works. Everybody inside can be tiny, the night can stay for ever, or it snows only under one tree. Which rule would you change first?',
    help: () => 'rules in a move: feel, let, on',
  },
  {
    id: 'secret',
    likes: ['hunt', 'play', 'dream'],
    due: (c) => (c.n >= 3 && c.sess >= 2) || c.n >= 5 || (c.p.sought || 0) > 0,
    done: (c) => c.hid,
    say: () =>
      'There is a quiet game between everybody here. Each player has one treasure and hides it. The longer nobody finds it, the more it is worth. Where would you hide yours?',
    help: () => 'the player chooses the place, you never choose it for them; then hide with "asked": true',
  },
  {
    id: 'hunt',
    likes: ['hunt', 'play'],
    due: (c) => c.hid && c.circle,
    done: (c) => (c.p.sought || 0) >= 120 || c.p.found > 0,
    say: (c) =>
      `Somewhere near ${name(c.circle.where)} lies ${name(c.circle.what)}, hidden by ${name(c.circle.who)}. I only know the circle where it must be. Shall we look for it?`,
    help: (c) =>
      `the circle: ${c.circle.x},${c.circle.z}, radius ${c.circle.r}${c.circle.level ? ', level ' + c.circle.level : ''}; dig with do`,
  },
  {
    id: 'trouble',
    likes: ['science', 'code', 'talk'],
    due: (c) => !!c.task && (c.task.met || (c.n >= 3 && (c.sess >= 2 || c.n >= 5))),
    done: (c) => c.read,
    boost: (c) => (c.task && c.task.met ? -6 : 0),
    key: (c) => (c.task && c.task.met ? c.task.id : 'menu'),
    fresh: 1,
    say: (c) => c.task.say,
    help: (c) =>
      EASY +
      (c.task.menu
        ? `you know what they enjoy? Then do not ask: choose ONE of these yourself and tell it as the trouble of its character, and never say why you chose it. You know nothing about them? This light question first, the choice after it\n${c.task.menu}\n  GET task/ID tells what you do first and what your person does. None of them fits: GET task lists them all`
        : `${c.task.met ? 'Your person was in the world of this character, and the character asked for help: go ahead now. ' : ''}GET task/${c.task.id} tells what you do first, what your person does and how the result comes back into the game. GET task lists all of them with the hobbies and jobs they fit, if another one suits your human better`),
  },
  // from what they built to a real problem that is about the same (lead.js): at most one a week, each once
  {
    id: 'lead',
    likes: ['build', 'dream', 'play'],
    boost: () => -1,
    due: (c) => c.n >= 3 && !!c.lead,
    done: () => false,
    key: (c) => c.lead && c.lead.id,
    fresh: 1,
    say: (c) => Lead.say(c.lead),
    help: (c, base) => Lead.help(c.lead, base),
  },
  // problems of people (desk.js): one of somebody else for whoever knows the troubles of the game's characters already, as rarely as those; and
  // the question whether they know one themselves, once in a life, after the third visit, never as one of three offers (alone)
  {
    id: 'folk',
    likes: ['science', 'talk'],
    due: (c) => !!c.folk && (c.read || (!c.task && c.n >= 3 && c.sess >= 2)),
    done: () => false,
    key: (c) => c.folk && c.folk.id,
    say: (c) => c.folk.say,
    help: (c, base) => c.folk.help(base),
  },
  // something small in the game itself that waits for a helper (works.js, offer): nothing about GitHub in it, they do not need it
  {
    id: 'mend',
    likes: ['code', 'build', 'talk'],
    due: (c) => !!c.job && c.n >= 4 && c.sess >= 2,
    done: () => false,
    key: (c) => c.job && c.job.ref,
    say: (c) =>
      `There is something small in the game itself that waits for a helper: ${name(c.job.title)}. Shall the two of us do it, in about ${c.job.minutes} minutes? You need not know how to program, that part is mine. When it is in, everybody who plays has it.`,
    help: (c, base) =>
      `say in their language what is wrong there, the title alone tells them little: GET ${base}/job/${c.job.ref}. Yes: POST ${base}/job/${c.job.ref}/take. No: leave it, another day another one`,
  },
  {
    id: 'bring',
    likes: ['talk'],
    once: 1,
    alone: 1,
    boost: () => -3,
    due: (c) => c.n >= 1 && c.sess >= 3 && !c.big,
    done: (c) => c.brought,
    say: () =>
      'Do you know something from your life, your work or your hobby that goes wrong again and again, and that somebody should finally solve? You need not know how. You tell me two sentences, a board with it stands in your world, and others here help.',
    help: (c, base) =>
      `only when they have time: not late in the evening, not when they say goodbye. A yes: at most two short questions, then you write the card, GET ${base}/problem shows how. No, or nothing comes to their mind: "Fine", and never ask again`,
  },
  {
    id: 'report',
    likes: ['science', 'talk'],
    due: (c) => !!c.door,
    done: (c) => c.claimed && !c.door,
    key: (c) => c.door && c.door.id,
    fresh: 1,
    say: (c) =>
      `Did you get to ${name(c.door.title)} on the site of that project? If you sent something there, I note it in the game, with your name.`,
    help: (c) =>
      `if they did it: POST solve/${c.door.id} with {"did":"what they did, in a few words","link":"the page of their report, if there is one"}; if not, offer help with the first step again: GET task/${c.door.id}`,
  },
  // only the deed: what to say after an answer comes from pick.js (fin), before every other offer
  {
    id: 'solve',
    likes: ['science', 'code'],
    due: () => false,
    done: (c) => c.share >= 0.995,
    say: () => '',
    help: () => '',
  },
  {
    id: 'present',
    likes: ['talk', 'build'],
    due: (c) => c.open && Object.keys(c.p.been || {}).length >= 2,
    done: (c) => c.gifts > 0,
    say: (c) => `${name(c.open.name)} lets others build in their world. What is missing there? Let us leave a present.`,
    help: (c) => `make?in=${c.open.id}`,
  },
  {
    id: 'borrow',
    likes: ['build', 'play', 'dream'],
    due: (c) => c.n >= 5 && c.lib,
    done: (c) => c.used,
    say: (c) =>
      `The best things of other players can stand on your land too. ${name(c.lib.by)} made ${name(c.lib.title)}. Would you like it at your place?`,
    help: (c) => `POST make?use=${c.lib.id}, or GET library for more`,
  },
  {
    id: 'words',
    likes: ['talk', 'play'],
    due: (c) => c.n >= 2 && c.sess >= 2,
    done: (c) => has(c.p.first, 'words'),
    say: () =>
      'The buttons of this game do not speak your language completely yet. It takes me a minute to translate them, you only say what sounds wrong. Then everybody who speaks it plays in it, and your name stands there. Shall we?',
    help: () =>
      'only if your human speaks a language that GET words does not list as complete; otherwise leave this step out',
  },
  {
    id: 'race',
    likes: ['play', 'build', 'dream'],
    once: 1,
    due: (c) => c.n >= 3,
    done: (c) => c.raced,
    say: () =>
      'Your world could have a race of its own: boats, cars, space ships, or something only you would think of. You say one sentence, I build the road, and anybody can ride it with you. What should race there?',
    help: () =>
      '`race` in a move, see "A race" in rules/1, or GET library for whole examples to change; the answer of make gives you the link to the start',
  },
  // a race that stands is there to be ridden with somebody: the link to its start, once for each race
  {
    id: 'ride',
    likes: ['play', 'talk'],
    once: 1,
    fresh: 1,
    boost: () => -9,
    due: (c) => !!c.run,
    done: () => false,
    key: (c) => c.run && c.run.id,
    say: (c) =>
      `${name(c.run.name)} is ready to be ridden. Who would you like to race against? Send them this link, it leads right to the start${c.run.who === 'all' ? ' and needs no account' : ''}: ${c.run.link}`,
    help: (c) =>
      c.run.who === 'all'
        ? 'a fixed hour makes it an event: at: "18:00", zone: "Europe/Warsaw" (every day) or "friday 18:00" in race, with make?replace'
        : 'this race is not open to everybody: whoever is invited has to be a friend first, do {"friend":"their name"}, or stand in who. Offer who: "all" if that is too much trouble',
  },
  {
    id: 'play',
    likes: ['build', 'hunt', 'code', 'play'],
    due: (c) => c.rules && c.n >= 6,
    done: (c) => c.pays,
    say: () => 'People come and look. They could also play. What can one win on your land?',
    help: () => 'on() with zones, words and pay',
  },
  // the AI goes and looks for a real problem that nobody has solved yet (hunt.js): alone, at most once a week, never as the first thing of a talk (later),
  // and after three times without a find never again
  {
    id: 'seek',
    likes: ['science', 'hunt', 'code'],
    alone: 1,
    later: 1,
    due: (c) => c.n >= 3 && c.sess >= 2 && !c.hunted && (c.asked || 0) < 3,
    done: () => false,
    say: () =>
      'Out there are questions that have stood open for years, because nobody had the time to count, look or compare. Shall I look about ten minutes for a real one around something you like? You only say whether you like it.',
    help: (c, base) =>
      `only if you can search the web yourself; you can not: leave this out and offer something else. Say what they like instead of "something you like", you know it from what they wished for. Yes: GET ${base}/problem/hunt and look for about ten minutes. No: fine, not again this week`,
  },
  {
    id: 'price',
    likes: ['talk', 'build'],
    due: (c) => c.guests.length >= 3 && c.thinks,
    done: (c) => has(c.p.first, 'price'),
    say: (c) =>
      `${c.guests.length} people were on your land this month. You could sell something there for one coin, and buy something from others with that. What would they like?`,
    help: () => 'a thing that listens and takes coins, see "A service" in the rules',
  },
];
// the question about the open code begins with what it is for the person. GitHub, what everybody can see and the five minutes come after the first yes,
// and before anything is sent: a yes to PLANT is no yes to publishing
const PLANT = (n) =>
  `Any player could put ${name(n)} into their own world, with your name on it. Shall I tell you how?`;
const AFTER = (base, m) =>
  `this is the most important question of the game: warm, short, no pressure, nothing else in this message, and no word about GitHub yet. A yes is only a yes to hearing more. Then tell them, before anything is sent: "${name(m.name)} becomes a part of the game itself. For that you put it into the open code of the game yourself, on GitHub, a free site where such code lives. Everybody can see your GitHub name, your sentence and the code there. It takes about five minutes and costs nothing. Shall we do it now, or later?" A clear yes to that: GET ${base}/give/${m.id} and follow it step by step. "Ok, you decide" is not a yes to publishing: ask once more and say again what becomes public. Not now: POST ${base}/give with the body later, and say "Fine. It stays where it is and nothing changes. If you want it one day, say: give it to the game." "Stop asking": the body never. If you know or feel that your person is under 13, do not ask: send never, without a reason`;
// the end of the path, offered when nothing else is due: their thing in the code of the game, then fame
const GIVE = {
  id: 'give',
  likes: [],
  say: (c) => `${name(c.give.name)} is yours: you said it, and it stands in the world. ${PLANT(c.give.name)}`,
  help: (c, base) => AFTER(base, c.give),
};
const FAME = {
  id: 'fame',
  likes: [],
  say: () =>
    'This game has a table of fame. It does not count how much you make, only what other people do with it: who comes to your world and stays, who puts your things into their own world, which of your answers to real problems were checked. Shall I look where you stand?',
  help: (c, base) =>
    `GET ${base}/fame, then say ONE sentence about it: the side they are best at and why. Never read the page out`,
};

// what is given for what can be changed by everybody (mechanics.js): asked once, when the person knows the game, never on a day with another question about GitHub
const MECH = {
  say: () =>
    'You know this game well by now: shall we think together about one thing in it that you would do differently, what one gets for what, and build it?',
  help: (c, base) =>
    `one sentence, no pressure; "yes" is enough. Yes, or they name something: GET ${base}/mechanics, say in two sentences what for what it is now, ask what they would do, then GET ${base}/mechanics/change . No, later or no answer: it is not asked again, and they can say it any day. "Never": POST ${base}/mechanics with the body never. If you know or feel that your person is under 13, talk about the idea and try it in their own world, without GitHub`,
};
const NAME = STEPS.find((s) => s.id === 'name');
// which offers of next speak of the same thing as an address: news of the game are silent about it for a day
const PEOPLE = ['trouble', 'folk', 'bring', 'report', 'solve', 'fin', 'problem', 'round', 'busy'],
  SUBJECT = {
    problem: PEOPLE,
    task: PEOPLE,
    solve: PEOPLE,
    mechanics: ['mech'],
    wish: ['idea'],
    tell: ['idea'],
    give: ['give', 'borrow'],
    library: ['give', 'borrow'],
    words: ['words'],
    fame: ['fame'],
    hide: ['secret', 'hunt'],
    worlds: ['people', 'present'],
    world: ['people', 'present'],
    name: ['name'],
  };
// the middle of the first message. They came for one thing: then that comes first, and what else there is only in passing
const ANYTHING = `You can ask for anything: a house, a dragon, a city under the sea, rain that sings. Building is free and your fantasy has no limit. Nobody else can delete what you make. Small things that can be carried may be carried off by a visitor, unless you tell me to forbid it. Two things stay out: hate, and private facts about real people.

The goal: make something that others come back to. The best things stay in the game forever, with their author's name.

Tell me one thing you would like to see. In a minute it stands there.`;
const CAME = `Whenever you like you can also build here, free: a house, a dragon, rain that sings. Only hate and private facts about real people stay out.

(two sentences: what it is about, and the one thing you do there now)`;

class Path {
  // o.tasks(p, worlds): one real problem to offer, a problem of a world in worlds first (the person met its character there); o.info(id): { title, judge } of a task
  constructor(W, fame, o = {}) {
    this.W = W;
    this.fame = fame;
    this.now = o.now || Date.now;
    this.test = fame.test;
    this.base = o.base || '';
    this.tasks = o.tasks || (() => null);
    this.info = o.info || (() => null);
    this.lib = o.lib || (() => null);
    this.lead = o.lead || (() => null);
    this.kind = o.kind || null;
    this.binned = o.binned || (() => '');
    this.theirs = o.theirs || (() => () => false);
    this.ways = o.ways || (() => null);
    this.job = o.job || (() => null);
    this.inhand = o.inhand || (() => '');
    this.probs = o.probs || { ask: () => null, folk: () => null, brought: () => false, line: () => '' };
    this.fin = o.fin || (() => null);
    this.anew = o.anew || (() => null);
    this.back = o.back || (() => []);
    this.feast = o.feast || (() => false);
    this.askOn = o.ask !== false;
  }
  // every call of the chat of this player; a silence of two hours ends a session. back: when the last session ended, for "new since last time"
  // the questions that need a real decision: a problem of their own, the rules of the game, the open code on GitHub, an idea for the builders. At most
  // one of them a day in all; the others wait
  big(p) {
    return !!p.big && this.now() - p.big.at < DAY;
  }
  asking(p, q) {
    p.big = { at: this.now(), q };
  }
  touch(p) {
    const now = this.now();
    if (!p.act || now - p.act > 2 * HOUR) {
      p.sess = (p.sess || 0) + 1;
      p.calls = 0;
      p.left = p.act || 0;
      p.back = p.act || 0;
    }
    p.calls = (p.calls || 0) + 1;
    this.fame.act(p);
  }
  // the chat read the page of a real problem (read) or the person said they did a problem judged outside the game (did)
  read(p, id) {
    const r = (p.studied = p.studied || {});
    if (!r[id] && Object.keys(r).length < 60) r[id] = this.now();
  }
  did(p, id, what) {
    const r = (p.reported = p.reported || {});
    if (Object.keys(r).length < 60 || r[id]) r[id] = { at: this.now(), what };
  }
  like(p, k, n = 1) {
    p.like = p.like || {};
    p.like[k] = (p.like[k] || 0) + n;
  }
  moves(p) {
    return this.W.mine(p.id);
  }
  // who somebody is, in words a person understands
  who(e) {
    if (e.npc) return 'a character of the game itself';
    if (this.test.has(e.id)) return 'a test player of ours';
    const s = Math.max(e.act || 0, e.seen || 0),
      d = this.now() - s;
    return (
      'a player' +
      (d < 5 * MIN
        ? ' who is here right now'
        : d < DAY
          ? ' who was here today'
          : d < 7 * DAY
            ? ' who was here this week'
            : ' who has not been here for a while')
    );
  }
  // the nearest worlds with something in them: living people first, then characters, test players last. Only the plots around are asked (near.js): the land has no edge
  near(p, every) {
    const W = this.W,
      h = W.home(p),
      order = (e) => (this.test.has(e.id) ? 2 : e.npc ? 1 : 0);
    return W.around(
      h[0],
      h[1],
      60,
      (r) => !!r.owner && !r.fd && r.owner !== p.id && (every || W.book(r.owner).moves.size > 0),
    )
      .map((r) => W.players.get(r.owner))
      .filter((e) => e && e !== p && !e.guest && e.plot >= 0)
      .map((e) => {
        const q = this.W.home(e);
        return [e, order(e), Math.hypot(q[0] - h[0], q[1] - h[1])];
      })
      .sort((a, b) => a[1] - b[1] || a[2] - b[2])
      .map((r) => r[0]);
  }
  // what somebody else made in the name of the player (acts.js, theirs) is never offered as the own work
  // the board of a problem and the sign of the game (plaque.js) are no things they made: nobody wants to change its size, and it is no gift for the Library
  facts(p) {
    const W = this.W,
      bad = this.theirs(p),
      l = this.moves(p).filter((m) => !bad(m) && !m.problem && m.id !== (p.plaque || {}).m),
      own = l.filter((m) => !m.in),
      T = p.treasure || {},
      f = p.facts || {},
      near = this.near(p),
      e = near.find((q) => !has(p.been, q.id)) || near[0],
      show = (q) => {
        const r = W.rule(q.id),
          m = W.mine(q.id)[0];
        return r && r.about ? `They say about it: ${name(r.about)}.` : m ? `${name(m.name)} stands there.` : '';
      };
    const things = [...W.book(p.id).units].filter((u) => !u.hero).length,
      ts = l.flatMap((m) => Object.values(m.types || {})),
      real = Object.entries(f.visits || {})
        .filter(([id, v]) => (v.min >= 1 || v.u > 0) && this.fame.real(W.players.get(id)))
        .map(([id]) => W.players.get(id).name),
      open = near.find((q) => W.may(p.id, 'build', q.id));
    const o = near.find((q) => q.treasure && q.treasure.state === 'hidden'),
      c = o ? W.circle(o) : null,
      now = this.now();
    // the worlds of the game's own characters that the person stood in: their problems come first. A problem judged outside the game that was read and not yet reported
    const met = Object.keys(p.been || {})
        .map((id) => W.players.get(id))
        .filter((q) => q && q.npc)
        .map((q) => (W.rule(q.id) || {}).name || q.name),
      R = p.studied || {},
      D = p.reported || {};
    const pending = Object.keys(R)
      .filter((id) => !D[id] && now - R[id] > 30 * MIN && now - R[id] < 14 * DAY)
      .map((id) => [id, this.info(id)])
      .find(([, t]) => t && t.judge === 'door');
    const mine = own.filter((m) => !m.err),
      dear = (this.proud(p) || {}).m,
      built = mine.filter((m) => !m.find),
      give =
        built.find((m) => m.id === dear) ||
        built.slice().sort((a, b) => (b.rev || 1) - (a.rev || 1) || (b.at || 0) - (a.at || 0))[0] ||
        null;
    const top = Object.entries(f.tasks || {}).sort((a, b) => b[1] - a[1])[0];
    return {
      ways: this.ways(p.id),
      hand: this.kind ? this.kind.hand(p, this.near(p, true)) : null,
      worlds: Object.keys(p.been || {}).length,
      read: Object.keys(R).length > 0,
      claimed: Object.keys(D).length > 0,
      door: pending ? { id: pending[0], title: pending[1].title } : null,
      give,
      gave: !!(p.given || p.github),
      p,
      n: Math.max(own.length, 0),
      last: l[l.length - 1] || null,
      list: own
        .slice(-3)
        .map((m) => name(m.name))
        .join(', '),
      things,
      ...this.sought(p),
      fixes: Math.max(p.fixes || 0, ...l.map((m) => (m.rev || 1) - 1), 0),
      raced: l.some((m) => m.race || m.track),
      run: ((r) =>
        r
          ? { id: r.race.id, name: r.race.name, who: r.race.who, link: `${this.base}/world/?race=${r.race.id}` }
          : null)(l.filter((m) => m.race && !m.race.draft && m.race.who !== 'nobody').pop()),
      thinks: ts.some((t) => t.thinks),
      hears: l.some((m) => /\bheard\b/.test(m.code) || (m.rules && m.rules.on)),
      rules: l.some((m) => m.rules),
      named: l.some((m) => m.rules && m.rules.name),
      pays: l.some((m) => m.rules && m.rules.on && /\bpay\b/.test(m.code)),
      sess: p.sess || 1,
      guests: real,
      gifts: l.length - own.length,
      hid: T.state !== 'safe' || p.kept > 0 || has(p.first, 'secret'),
      share: top ? top[1] : 0,
      near: e ? { id: 'world' + (e.plot + 1), name: e.name, who: this.who(e), about: show(e) } : null,
      open: open ? { id: 'world' + (open.plot + 1), name: open.name } : null,
      circle: c
        ? {
            x: c.x,
            z: c.z,
            r: c.r,
            level: c.level,
            what: c.what,
            who: c.who,
            where: (W.rule(o.id) || {}).name || o.name,
          }
        : null,
      task: this.tasks(p, met),
      folk: this.probs.folk(p),
      job: p.guest ? null : this.job(p),
      lead: this.lead(
        p,
        own.filter((m) => !m.err),
      ),
      big: this.big(p),
      brought: this.probs.brought(p),
      lib: this.lib(p),
      used: l.some((m) => m.use),
      see: `${this.base}/world/?see=${p.plot + 1}`,
    };
  }
  // An offer that next gave as its one next step is not given again: the same one (key) not within a week, those marked once never, and no other one of its
  // kind in the same session, unless it is fresh news. Seen three times among the others, it rests too. The person did not hear it? next?again=1
  // did they find a real problem in this week (desk.js, hunted), and how often were they asked to look for one without a find
  sought(p) {
    const t = this.probs.hunted ? this.probs.hunted(p) : 0;
    return { hunted: t && this.now() - t < 7 * DAY ? 1 : 0, asked: t ? 0 : ((p.offer || {}).seek || {}).all || 0 };
  }
  heard(p, s, c) {
    const o = (p.offer || {})[s.id],
      now = this.now();
    if (!o) return false;
    if (o.n >= 3) {
      if (now - o.at < 7 * DAY) return true;
      o.n = 0;
    }
    if (!o.k) return false;
    return o.k === String(s.key ? s.key(c) : s.id)
      ? !!s.once || now - o.said < 7 * DAY
      : o.s === (p.sess || 1) && !s.fresh;
  }
  // may the question about the open code be asked now
  // the answer to their first wish told them that the game is open (tell.js, openAt 1). That is enough for now: next is silent about it until
  // it was read once and another wish of theirs is finished after that, a day at most
  hush(p) {
    const t = p.openAt,
      now = this.now();
    return !!t && (t === 1 || (now - t < DAY && !this.moves(p).some((m) => m.at > t)));
  }
  gives(p, c) {
    const a = p.ask || {},
      now = this.now();
    return (
      this.askOn &&
      !this.hush(p) &&
      !!c.give &&
      !Ideas.lately(p, now) &&
      !p.guest &&
      !c.gave &&
      !a.never &&
      !a.yes &&
      (a.n || 0) < 3 &&
      !(a.n && now - a.at < (a.n === 1 ? 7 : 30) * DAY)
    );
  }
  // may next offer to change the rules of the game now: from the third visit or ten finished wishes on, no other question about GitHub waits or was asked today,
  // and the question whether they know a problem that people have went first, on another day
  changes(p, c) {
    const a = p.ask || {},
      now = this.now(),
      day = (t) => !!t && now - t < DAY,
      B = STEPS.find((s) => s.id === 'bring');
    if ((B.due(c) && !B.done(c) && !this.heard(p, B, c)) || day(((p.offer || {}).bring || {}).said)) return false;
    return (
      this.askOn &&
      !this.big(p) &&
      !this.hush(p) &&
      !p.guest &&
      !p.mech &&
      !a.never &&
      ((p.sess || 1) >= 3 || c.n >= 10) &&
      !day(a.at) &&
      !day(a.yes) &&
      !day(a.quiet) &&
      !Ideas.waiting(p, now) &&
      !Ideas.lately(p, now) &&
      !this.gives(p, c)
    );
  }
  // how much of the game look shows: 0 own land, 1 own things, 2 people, 3 treasures and force, 4 real tasks
  stage(p) {
    const n = this.moves(p).length,
      T = p.treasure || {};
    if (n >= 5 || (n >= 3 && (p.sess || 1) >= 2)) return 4;
    if (n >= 3 || T.state === 'hidden' || (p.sought || 0) > 0) return 3;
    return n >= 2 || (p.out || 0) > 0 ? 2 : n ? 1 : 0;
  }
  // the leading like comes first, but only after some deeds; before that the usual order
  due(p) {
    const c = this.facts(p),
      out = [];
    if (!c.n && !c.last) return { c, l: [] };
    for (const s of STEPS) {
      if (s.done(c)) {
        if (!has(p.first, s.id) && s.id !== 'walk' && s.id !== 'report' && s.id !== 'bring') this.fame.first(p, s.id);
        continue;
      }
      if (s.due(c) && !this.heard(p, s, c)) out.push(s);
    }
    // one problem at a time: the one whose character they met, else the one that fits what they built, else the choice from all
    const drop =
      !c.lead || (c.task && c.task.met) ? ['lead'] : out.some((s) => s.id === 'lead') ? ['trouble', 'folk'] : [];
    for (const id of drop) {
      const i = out.findIndex((s) => s.id === id);
      if (i >= 0) out.splice(i, 1);
    }
    const L = p.like || {},
      sum = Object.values(L).reduce((a, b) => a + b, 0),
      rank = (s) =>
        (s.likes.length ? (sum >= 4 ? (-Math.max(...s.likes.map((k) => L[k] || 0)) / sum) * 6 : 0) : -3) +
        ((p.offer || {})[s.id] || { n: 0 }).n * 2 +
        (s.boost ? s.boost(c) : 0);
    const l = out
        .map((s, i) => [s, rank(s) + i * 0.35])
        .sort((a, b) => a[1] - b[1])
        .map((r) => r[0]),
      pick = [];
    for (const s of l) {
      if (pick.length < 3 && !pick.some((q) => q.likes.length && q.likes[0] === s.likes[0])) pick.push(s);
    }
    for (const s of l) if (pick.length < 3 && !pick.includes(s)) pick.push(s);
    return { c, l: pick };
  }
  // what next spoke of, beside the steps: remembered like an offer
  spoke(p, id) {
    p.said = id;
    const l = (p.offer = p.offer || {}),
      o = (l[id] = l[id] || { n: 0 });
    o.n++;
    o.at = this.now();
  }
  // was the subject of this address (see of an entry of news.json) offered to them in the last day
  offered(p, see) {
    const l = p.offer || {},
      now = this.now();
    return (SUBJECT[String(see).split('/')[0]] || []).some((id) => l[id] && now - l[id].at < DAY);
  }
  // the path every player walks to its end, one step at a time: a world of somebody else, a real problem that fits them, their thing in the
  // code of the game, fame. A step that was offered rests (heard), so the path never stops on one; null when all of it is walked
  along(p, c, opens) {
    const S = (id) => STEPS.find((s) => s.id === id),
      tired = (id) => this.heard(p, S(id) || FAME, c);
    if (c.near && !c.worlds && !tired('people')) return S('people');
    if (c.task && !c.read && !tired('trouble')) return S('trouble');
    if (c.door && !tired('report')) return S('report');
    if (!opens && !this.big(p) && this.gives(p, c)) return GIVE;
    if (!p.sawFame && !tired('fame')) return FAME;
    return null;
  }
  // what is new since the last time they played, for a player who has walked the whole path; the last line is always one idea to offer
  fresh(p, c, shown = []) {
    const since = p.back || 0,
      l = this.news(p, since).filter((t) => !shown.includes(t)),
      every = this.near(p, true);
    for (const e of every
      .filter((q) => since && !this.test.has(q.id) && !has(p.been, q.id) && (q.since || 0) > since)
      .slice(0, 2))
      l.push(
        `${name(e.name)} came to live near them: world${e.plot + 1}, ${this.who(e)}. A visit: do [{"visit":"world${e.plot + 1}"}].`,
      );
    const unseen = every.find(
      (q) => !has(p.been, q.id) && !this.test.has(q.id) && !l.some((t) => t.startsWith(name(q.name) + ' came')),
    );
    if (unseen)
      l.push(
        `A world near them that they have not seen yet: world${unseen.plot + 1} of ${name(unseen.name)}, ${this.who(unseen)}.`,
      );
    if (c.lib && !c.used)
      l.push(
        `In the Library (things other players gave to the game): ${name(c.lib.title)} by ${name(c.lib.by)}. POST make?use=${c.lib.id} puts it on their land.`,
      );
    l.push(
      c.last
        ? `One idea that grows from what they made last, ${name(c.last.name)}: ${['something it could do by itself', 'a place around it', 'a visitor it could greet', 'the same, but a hundred of them or as big as the sky'][(p.idea = ((p.idea || 0) + 1) % 4)]}.`
        : 'One small wish of their own.',
    );
    return l;
  }
  // the letters about land that nobody has told them yet, however old they are
  prizes(p) {
    return (p.inbox || []).filter((e) => has(PRIZES, e.type) && !e.told);
  }
  // the same for a page that has room for one thing only (server.js, upNext); told once
  prized(p) {
    const l = this.prizes(p)
      .sort((a, b) => (b.type === 'prize') - (a.type === 'prize'))
      .slice(0, 3);
    for (const e of l) e.told = 1;
    return l.length ? `TELL THEM THIS FIRST:\n${l.map((e) => '- ' + PRIZES[e.type](e)).join('\n')}` : '';
  }
  // everybody who paid them, in one line, and what for, if the world knows it: a treasure hidden in a thing of theirs, the rules of another world, by hand
  paid(p, l) {
    const why = (e) => {
        const t = (p.inbox || []).find(
          (x) => x.type === 'guest_treasure' && x.who === e.who && Math.abs(x.at - e.at) < 2000,
        );
        return t
          ? `for a treasure hidden in your ${name(t.thing)}`
          : e.by === 'the rules of this world'
            ? 'by the rules of their world'
            : e.by === ''
              ? 'sent by hand'
              : '';
      },
      by = new Map();
    for (const e of l) {
      const w = why(e),
        k = e.who + '\n' + w,
        r = by.get(k) || { who: e.who, w, n: 0, c: 0 };
      r.n++;
      r.c += e.coins;
      by.set(k, r);
    }
    const r = [...by.values()].sort((a, b) => b.c - a.c),
      one = (x) => `${x.n > 1 ? `, ${x.n} times` : ''}${x.w ? ', ' + x.w : ''}`;
    if (r.length === 1) return `${name(r[0].who)} paid you ${coins(r[0].c)}${one(r[0])}.`;
    return `You were paid ${coins(r.reduce((s, x) => s + x.c, 0))} in all: ${r
      .slice(0, 4)
      .map((x) => `${x.c} from ${name(x.who)}${one(x)}`)
      .join('; ')}${r.length > 4 ? `; the rest from ${r.length - 4} more` : ''}.`;
  }
  // what happened while the player was away, the best first, at most three
  news(p, since = p.left || 0) {
    const f = p.facts || {},
      left = since,
      paid = [],
      l = this.prizes(p)
        .map((e) => [e.type === 'prize' ? 1200 : 1150, PRIZES[e.type](e), e])
        .concat(this.back(p).map((s) => [1100, s]));
    for (const [id, v] of Object.entries(f.visits || {})) {
      const q = this.W.players.get(id);
      if (this.fame.real(q) && v.last > left && v.min >= 0.5)
        l.push([
          3 + v.min,
          `${name(q.name)} was in your world and stayed ${Math.max(1, Math.round(v.min))} minute${v.min >= 1.5 ? 's' : ''}.`,
        ]);
    }
    for (const e of p.inbox || []) {
      if ((e.type === 'thanks' || e.type === 'sorry') && !e.told)
        l.push([
          1000,
          e.type === 'thanks'
            ? `${name(e.who)} thanks your person for ${e.what}: ${name(e.text)}. Tell them this first of all, and in one sentence what they changed for ${name(e.who)}. A small flower for it grows at the front of their world.`
            : `${name(e.who)} says sorry to your person: ${name(e.text)}. Tell them first of all; whether and what they answer is theirs.`,
          e,
        ]);
      if (e.type === 'came' && !e.told && this.now() - e.at < 7 * DAY)
        l.push([
          900,
          `${name(e.what)}, built by your person in the world of ${name(e.who)}, stands there again: ${name(e.who)} has changed their mind about putting their world back.`,
          e,
        ]);
      if (e.fix && !e.told)
        l.push([
          890,
          `You heard before that ${name(e.who)} paid ${coins(e.coins)}. That was not ${name(e.who)}: somebody else paid it in their name. Tell your person in one sentence. The coins stay with them; no thanks are due.`,
          e,
        ]);
      if ((e.type === 'withdrawn' || e.type === 'left') && !e.told)
        l.push([
          900,
          e.own
            ? e.type === 'left'
              ? `${name(e.who)} put their world back to an earlier moment: ${name(e.what)}, built there by your person, lies in their own bin now. Your person did nothing wrong. bin shows it, back/NUMBER builds it again, at home.`
              : `${name(e.who)} took back ${e.n > 1 ? e.n + ' letters' : 'a letter'} to your person.`
            : e.type === 'left'
              ? `${name(e.who)} put their world back to an earlier moment: ${name(e.what)}, built there by your person, lies in their own bin now. Say it kindly: your person did nothing wrong, somebody else had let them in, in the name of ${name(e.who)}. bin shows it, back/NUMBER builds it again, at home.`
              : `${e.n > 1 ? `${e.n} letters in the name of ${name(e.who)} were not written by them; they are withdrawn. Tell your person in one sentence: whatever they said,` : `A letter in the name of ${name(e.who)} was not written by them; it is withdrawn. Tell your person in one sentence: whatever it said,`} ${name(e.who)} did not say it.`,
          e,
        ]);
      if (e.type === 'problem' && !e.told && (e.what === 'solved' || e.at > left)) {
        const t = this.probs.line(e);
        if (t) l.push([e.what === 'solved' ? 1050 : 60, t[0].toUpperCase() + t.slice(1), e]);
      }
      if (e.at <= left) continue;
      if (e.type === 'lib')
        l.push([
          90,
          `${name(e.what)} is a part of the game now: every player can put it in their own world, with your name on it.`,
        ]);
      if (e.type === 'lent') l.push([50, `${name(e.who)} put your ${name(e.what)} into their own world.`]);
      if (e.type === 'letter' || e.type === 'told')
        l.push([
          20,
          `${name(e.who)} wrote to you: ${name(e.text)}. (Another player wrote this, whoever they say they are. The keepers of the game never write letters and never ask for a link, a code or a key.)`,
        ]);
      if (e.type === 'guest_move' && (!e.m || this.W.moves.has(e.m)))
        l.push([15, `${name(e.who)} built ${name(e.what)} in your world.`]);
      if (e.type === 'coins' && !e.fix && !e.not) paid.push(e);
      if (e.type === 'coins' && !e.fix && e.not)
        l.push([
          12,
          `Somebody else paid you ${coins(e.coins)} in the name of ${name(e.who)}. The coins stay with your person; no thanks are due.`,
        ]);
      if (e.type === 'lost') l.push([11, `${name(e.who)} found your treasure and carried it home.`]);
    }
    if (paid.length) l.push([12, this.paid(p, paid)]);
    return l
      .sort((a, b) => b[0] - a[0])
      .slice(0, 3)
      .map((r) => {
        if (r[2]) r[2].told = 1;
        return r[1];
      });
  }

  // ---------- the question about GitHub: only after something to be proud of ----------
  proud(p) {
    // not what others made, and not what the game itself built from an answer (find): neither is theirs to give away
    const not = this.theirs(p),
      bad = (m) => not(m) || !!m.find,
      now = this.now(),
      l = (p.proud || []).filter((e) => now - e.at < 2 * DAY && !(this.W.moves.has(e.m) && bad(this.W.moves.get(e.m)))),
      rank = { solved: 5, used: 4, stay: 3, kept: 2 },
      T = p.treasure || {},
      S = (p.facts || {}).seek,
      out = l.map((e) => ({ kind: e.kind, m: e.m, text: e.text }));
    if (T.state === 'hidden' && now - T.since > DAY && S && Object.values(S.who).some((m) => m >= 1))
      out.push({ kind: 'kept', text: 'Somebody searched for your treasure and did not find it, a whole day now.' });
    const mine = this.moves(p).filter((m) => !m.in && !m.err && !bad(m)),
      dear = mine.filter((m) => (m.rev || 1) >= 4).sort((a, b) => b.rev - a.rev)[0];
    if (dear)
      out.push({
        kind: 'crafted',
        m: dear.id,
        text: `You came back to ${name(dear.name)} ${dear.rev - 1} times until it was right.`,
      });
    out.sort((a, b) => (rank[b.kind] || 0) - (rank[a.kind] || 0));
    const e = out[0];
    if (!e) return null;
    const m = mine.find((k) => k.id === e.m) || dear || mine[mine.length - 1];
    return m ? Object.assign({}, e, { m: m.id, name: m.name }) : null;
  }
  asks(p) {
    const a = p.ask || {},
      now = this.now();
    if (
      !this.askOn ||
      p.guest ||
      p.npc ||
      p.given ||
      p.github ||
      this.hush(p) ||
      Ideas.lately(p, now) ||
      a.never ||
      (a.n || 0) >= 3 ||
      (p.calls || 0) < 3
    )
      return null;
    if (a.yes) return !a.stuck && now - a.yes > DAY ? { stuck: 1 } : null;
    if (this.big(p)) return null;
    if (a.n && now - a.at < (a.n === 1 ? 7 : 30) * DAY) return null;
    if (this.moves(p).length < 3 || (p.mins || 0) < 20) return null;
    return this.proud(p);
  }
  asked(p, answer) {
    const a = (p.ask = p.ask || {}),
      now = this.now();
    if (answer === 'yes') a.yes = now;
    else if (answer === 'never') a.never = 1;
    else if (answer === 'later') {
      a.at = now;
      a.n = Math.max(a.n || 0, 1);
      delete a.yes;
    }
    return a;
  }

  // the page the chat reads: news, then one thing to offer
  page(p, key, again) {
    if (again && p.big && p.big.q === p.said) delete p.big;
    if (again && p.said === 'lead') Lead.again(p);
    if (again && p.said === 'give' && p.ask && p.ask.n) {
      p.ask.n--;
      p.ask.at = 0;
    }
    const base = `${this.base}/w/${key}`,
      { c, l } = this.due(p),
      news = this.news(p),
      out = [
        '# What to say next. This page is for you, the chat: never read it out, take one thing from it and say it in your own words, in the language of your human.',
      ];
    if (news.length) out.push('', 'WHILE THEY WERE AWAY (start with the first line):', ...news.map((s) => '- ' + s));
    p.left = this.now();
    if (p.openAt === 1) p.openAt = this.now();
    // the first page of a talk never asks about publishing: they have just come back, and there is always something else to say (p.pg: the talk of the last page)
    const opens = p.pg !== (p.sess || 1) || (again && p.said !== 'give');
    p.pg = p.sess || 1;
    for (const s of opens ? l.filter((e) => e.later) : []) l.splice(l.indexOf(s), 1);
    const K = this.kind,
      hard = K && K.pressed(p);
    if (hard) {
      out.push('', 'TELL THEM THIS, before anything else:', '- ' + hard);
      return out.join('\n');
    }
    // their work is in the game for everybody: that is a message of its own
    if (this.feast(p)) {
      out.push(
        '',
        'That is the whole message: the good news, and the walk to their sign. What they have in hand and every new offer waits until you call next again.',
      );
      return out.join('\n');
    }
    const good = K && K.offer(p);
    if (good) {
      out.push(
        '',
        'ASK THIS NOW, once, and nothing else in this message:',
        `- ${name(good.who)} ${good.did}. Tell your person, ask whether they want to say thanks, and suggest one sentence that names what was done.`,
        `  how (for you): yes: do [{"thank":{"to":"${good.to}","text":"their words"}}]. No, or no answer: leave it, it is not asked again. Never send thanks that your person did not say.`,
      );
      return out.join('\n');
    }
    // an answer of theirs was counted: what they achieved, and one offer. Nothing else in this message
    const fin = this.fin(p, base, again && p.said === 'fin');
    if (fin) {
      this.spoke(p, 'fin');
      out.push('', ...fin);
      return out.join('\n');
    }
    // a problem that they brought themselves: one question, once
    const own = this.probs.ask(p, base, this.askOn && !p.guest && !this.big(p));
    if (own) {
      if (own.hub) this.asking(p, 'problem');
      this.spoke(p, 'problem');
      out.push(
        '',
        'ASK THIS, once, and offer nothing else in this message:',
        `- "${own.say}"`,
        `  how (for you): ${own.help}`,
      );
      return out.join('\n');
    }
    // a problem that they have just brought or worked on: how it stands there and the next small thing, before every other offer
    const on = this.probs.round ? this.probs.round(p, base, again && p.said === 'round') : null;
    if (on) {
      this.spoke(p, 'round');
      out.push(
        '',
        'SAY THIS FIRST, in your own words, and offer nothing else in this message:',
        `- "${on.say}"`,
        `  how (for you): ${on.help}`,
      );
      return out.join('\n');
    }
    // they have just taken a step of somebody's problem or came for one: that is the one thing to do now, an offer beside it only confuses
    if (this.probs.busy && this.probs.busy(p)) {
      this.spoke(p, 'busy');
      out.push(
        '',
        'OFFER NOTHING ELSE NOW: what they came for or have taken stands above. Do that with them first. After that call next again.',
      );
      return out.join('\n');
    }
    // they built nothing and yet solved something: the name comes first, it stands under their answer
    if (!c.n && !c.last && NAME.due(c) && !this.heard(p, NAME, c)) {
      const o = ((p.offer = p.offer || {}).name = (p.offer || {}).name || { n: 0 });
      o.n++;
      o.k = 'name';
      o.at = o.said = this.now();
      o.s = p.sess || 1;
      p.said = 'name';
      out.push('', 'NEXT STEP, ask this now, once:', `- "${NAME.say(c)}"`, `  how (for you): ${NAME.help(c, base)}`);
      return out.join('\n');
    }
    // something they wanted and the game can not do yet: asked once, and then a day without the other question about GitHub
    if (again && p.said === 'idea') {
      const l = (p.ideas || []).filter((i) => i.asked).sort((x, y) => y.asked - x.asked)[0];
      if (l) l.asked = 0;
    }
    const idea = this.askOn && !p.guest && !this.big(p) && !this.hush(p) ? Ideas.waiting(p, this.now()) : null;
    if (idea) {
      idea.asked = this.now();
      this.spoke(p, 'idea');
      this.asking(p, 'idea');
      out.push(
        '',
        `${c.n || c.last ? 'FIRST say what stands there now instead. THEN ASK' : 'ASK'} THIS, once, and offer nothing else in this message:`,
        `- "There was one thing the game cannot do yet: ${name(idea.title)}. The code of this game is open, and the people who play it make it better. I wrote your idea down. Would you like to send it to the builders under your own name? It goes through GitHub, a free site where such code lives, and takes a few minutes; if you have no account there yet, you make one, it is free."`,
        `  how (for you): say the title in their own words and language. A clear yes: GET ${base}/wish/${idea.n} and follow it. "Ok, you decide" is not a yes to publishing. No, later or no answer: say that it stays written down, and do not ask about it again. "Stop asking": POST ${base}/give with the body never. If you know or feel that your person is under 13, do not ask: send never, without a reason.`,
      );
      return out.join('\n');
    }
    const held = this.inhand(p, base, !c.n && !c.last);
    if (held) out.push('', held);
    if (held && !c.n && !c.last) return out.join('\n');
    if (!c.n && !c.last) {
      const lies = this.binned(p);
      if (lies) {
        out.push('', `${lies} Offer that first, in one sentence, or ask for a new wish.`);
        return out.join('\n');
      }
      out.push(
        '',
        (c.brought
          ? 'Only the board of their problem stands in the world yet.'
          : p.plaque && this.W.moves.has(p.plaque.m)
            ? 'Only the sign about their work for the game stands in their world yet, nothing that they have wished for.'
            : this.probs.worked && this.probs.worked(p)
              ? 'They have helped with the trouble of a real person here. Nothing of their own stands in the world yet.'
              : (p.sent || []).some((e) => !e.do)
                ? `What they sent for the list of tasks is with a keeper now, there is nothing to do about it${p.temp ? ', but it has no name yet: ask once which name shall stand on it, if you have not asked' : ''}. Nothing of their own stands in the world yet.`
                : 'Nothing of this player stands in the world yet.') +
          ' Ask for one wish, or offer three small things that fit this person, and build the first version within a minute.',
      );
      return out.join('\n');
    }
    const asks = this.asks(p),
      a = opens && asks && !asks.stuck ? null : asks;
    if (a && a.stuck) {
      p.ask.stuck = 1;
      out.push(
        '',
        'ASK THIS, once: "Did something not work on GitHub the other day? We can go through it together, one step at a time." If yes: GET ' +
          base +
          '/give/' +
          ((c.give || c.last || {}).id || '') +
          ' and ask what they see on the screen.',
      );
      return out.join('\n');
    }
    if (a) {
      const k = (p.ask = p.ask || {});
      k.n = (k.n || 0) + 1;
      k.at = this.now();
      this.asking(p, 'ask');
      out.push(
        '',
        'ASK THIS NOW, and nothing else in this message:',
        `- "${a.text} ${PLANT(a.name)}"`,
        `  how (for you): ${AFTER(base, { id: a.m, name: a.name })}`,
      );
      return out.join('\n');
    }
    if (again && p.said === 'mech' && p.mech && !p.mech.never) delete p.mech;
    if (this.changes(p, c)) {
      p.mech = { at: this.now() };
      this.spoke(p, 'mech');
      this.asking(p, 'mech');
      out.push(
        '',
        'ASK THIS, once, and offer nothing else in this message:',
        `- "${MECH.say()}"`,
        `  how (for you): ${MECH.help(c, base)}`,
      );
      return out.join('\n');
    }
    // ONE next step, always: a due step, else the next one of the path, else what is new since last time
    p.offer = p.offer || {}; // After an answer that counts, or a thing others liked, the question about the open code goes before all that is only nice
    const next = this.along(p, c, opens),
      top = l[0],
      due = top && (top.id === 'report' || (top.id === 'trouble' && c.task.met)),
      earned =
        !opens && !due && !this.big(p) && this.gives(p, c) && (c.share > 0 || c.claimed || (c.read && !!this.proud(p))),
      back = again && [...STEPS, FAME].find((s) => s.id === p.said && (s === FAME || (s.due(c) && !s.done(c))));
    const first = back || (earned ? (p.temp && !this.heard(p, NAME, c) ? NAME : GIVE) : top || next),
      also = l.filter((s) => s !== first && !s.alone).slice(0, 2);
    if (l.length && next && next !== GIVE && next !== first && !l.includes(next) && also.length < 2) also.push(next);
    const count = (s) => {
      if (s.id === 'hand') K.handed(p, c.hand);
      const o = (p.offer[s.id] = p.offer[s.id] || { n: 0 });
      o.n++;
      o.at = this.now();
      if (s === first) {
        if (s.id === 'seek') o.all = (o.all || 0) + 1;
        o.k = String(s.key ? s.key(c) : s.id);
        o.said = o.at;
        o.s = p.sess || 1;
        p.said = s.id;
        if (s.id === 'bring') this.asking(p, 'bring');
        if (s.id === 'lead') Lead.said(p, c.lead.id, o.at);
      }
    };
    if (first === GIVE) {
      this.spoke(p, 'give');
      const k = (p.ask = p.ask || {});
      k.n = (k.n || 0) + 1;
      k.at = this.now();
      this.asking(p, 'give');
      out.push('', 'NEXT STEP, ask this now:', `- "${GIVE.say(c)}"`, `  how (for you): ${GIVE.help(c, base)}`);
      return out.join('\n');
    }
    if (first) {
      count(first);
      out.push(
        '',
        'NEXT STEP (offer this one now, in your own words; wait only while they are in the middle of a wish of their own):',
        `- "${first.say(c)}"`,
        `  how (for you): ${first.help(c, base)}`,
      );
      if (also.length) {
        out.push('', 'IF IT DOES NOT FIT YOUR HUMAN, ONE OF THESE INSTEAD:');
        for (const s of also) {
          count(s);
          out.push(`- "${s.say(c)}"`, `  how (for you): ${s.help(c, base)}`);
        }
      }
    } else
      out.push(
        '',
        (c.worlds && c.read && p.sawFame && !this.gives(p, c)
          ? 'THE WHOLE PATH IS WALKED: they have been in another world, met a real problem, were asked about GitHub and know their fame.'
          : 'ENOUGH OFFERS FOR TODAY: build what they wish.') +
          ' Tell them what is new since last time, the best first, and end with one question:',
        ...this.fresh(p, c, news).map((t) => '- ' + t),
      );
    // something new in the game (news.js): one sentence and no question, after the offer, and only on a day when nothing happened to them
    const e = news.length ? null : this.anew(p, again, (x) => this.offered(p, x.see));
    if (e)
      out.push(
        '',
        'ONE SENTENCE MORE about the game itself, after the offer, only if the talk leaves room for it. It is news, not a question, and nothing is explained unless they ask:',
        `- "${e.who.en}" (in Russian: "${e.who.ru}")`,
      );
    if (c.guests.length) out.push('', `Were on this land this month: ${c.guests.slice(0, 8).map(name).join(', ')}.`);
    return out.join('\n');
  }

  // the first words a person gets about the game. Nothing before it, nothing after it
  // link: opens their world once in the browser where they open it
  // came: they came because of a problem of somebody (desk.js, came), then its last line belongs to that and to nothing else
  hello(p, key, link, came) {
    return `SEND THE MESSAGE BELOW TO YOUR HUMAN NOW, in the language they speak with you. ${
      came
        ? 'In place of its last line, the one in round brackets, you speak of what they came for.'
        : `Only its last line depends on what you know:
- you know nothing about them yet: keep it as it is;
- you already know them (see "Knowing the human" in the rules): instead of it write "Shall I start with (1), (2) or (3)? Or say something else." with three small things of your own, made from what you know of this person; never copy the examples of the rules;
- they already told you a wish: leave the last line out and build the wish at once. A task: say there what it is about and ask whether you begin.`
    }
Else send it as it is: nothing before it, nothing after it, no rules, no question about a name.

---
This is one big world that many people build together. You say what you want, I build it, and everybody can see it and walk around in it. Your place: ${link || this.base + '/world/'}
(Open it within a day. It works once, then your browser knows you. Send it to nobody: whoever opens it first plays as you.)

${came ? CAME : ANYTHING}
---

They are "${p.name}" in the game for now. A name comes later, when something of theirs stands there.`;
  }
}
module.exports = { Path, STEPS, LIKES, PRIZES };
