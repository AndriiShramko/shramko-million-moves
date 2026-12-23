// Tap anything: what it is, whose it is, and what one can say about it to the own chat. Every line is a whole sentence with the name
// of the thing and of the world, so that it works in any chat, and only what the server allows is offered. No page in here: facts go
// in, a card comes out as { title, who, text, quote, lines, buttons, links }; quiet.js draws it. A line is { t: the words, act: what it asks for },
// act is there for the checks, which try every line on a real world.
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.CARDS = make(); })(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  // S: the words of the page (S.say(key, values))
  // what lives and eats: by its kind or its name, in the languages people write most here
  const BEAST = /\b(dog|puppy|cat|kitten|fox|bird|duck|frog|horse|pony|cow|pig|sheep|goat|hen|rabbit|hare|bear|wolf|mouse|raccoon|snail|fish|dragon|unicorn|penguin|owl|gull|bee|dino\w*|pies|kot|kotek|lis|ko[nń]|ptak|kaczka|perro|gato|zorro|p[aá]jaro|pato|caballo|oso)\b|(^|[^а-яё])(п[её]с|соба[кч]|щен|кот|кош|лис|птиц|утк|уточк|лягуш|лошад|кон[ьи]|пони|коров|свин|овц|овеч|коз|куриц|кролик|заяц|зайч|медвед|волк|мыш|енот|улитк|рыб|дракон|единорог|пингвин|сов[аы]|чайк|пчел|динозавр|хомяк|[её]ж)/i;
  function cards(S) {
    const say = (k, v) => S.say(k, v), line = (k, v, act) => ({ t: say(k, v), act }), real = (o) => !!o && !o.npc && !o.guest;
    const what = (o, me) => (!o ? '' : me && o.id === me.id ? say('isMe') : o.npc ? say('isNpc') : o.guest ? say('isGuest') : say('isPlayer'));
    const landName = (w) => (w ? w.name || w.by : '');

    // what a guest may do in a world, in one plain sentence
    function rights(w) {
      const b = w.let ? w.let.build : 'friends'; if (w.own) return say('may_own'); if (w.may && w.may.build && b !== 'all') return say('may_you', { who: w.by });
      return b === 'all' ? say('may_all') : b === 'nobody' || (Array.isArray(b) && !b.length) ? say('may_nobody', { who: w.by }) : Array.isArray(b) ? say('may_some', { list: b.join(', ') }) : say('may_friends', { who: w.by });
    }
    // may this person build or take there: the server says it for a connected player (w.may), a stranger may what everybody may
    const can = (w, act) => (!w ? false : w.own ? true : w.may ? !!w.may[act] : !!w.let && w.let[act] === 'all');

    // t: { name, id, own, item, soft, walks, seat, words, says, keeps, down }; o: its owner; w: { p, name, by, let, own, may, npc } the world it stands in
    function thing(t, o, w, me, more) {
      const v = { thing: t.name, world: landName(w), who: o ? o.name : '' }, l = [], buttons = [], links = [];
      if (t.own) {
        if (!w || w.own || can(w, 'build')) l.push(line('c_change', v, { change: t.id })); l.push(line('c_away', v, { remove: t.id })); if (more && more.give) l.push(line('c_give', v, { give: t.id })); buttons.push({ id: 'picture', t: say('picture') });
      } else {
        if (t.item && can(w, 'take')) l.push(line('c_take', v, { take: t.id })); else if (!t.item && t.soft && (t.walks || t.seat)) l.push(line('c_ride', v, { ride: t.id }));
        if (t.walks && !t.item && !t.seat && w) l.push(line(BEAST.test(t.name + ' ' + (t.kind || '')) ? 'c_feed' : 'c_meet', v, { meet: t.id, at: w.p }));
        if (w && w.own) l.push(line('c_out', v, { remove: t.id })); else if (!t.walks && can(w, 'build')) l.push(line('c_next', v, { build: w.p }));
        l.push(line('c_like', v, { build: 'home' })); if (real(o) && l.length < 3) l.push(line('c_write', v, { tell: o.id })); if (l.length < 3) l.push(line('c_for', v, { look: t.id })); links.push({ id: 'report', t: say('report') });
      }
      return { kind: 'thing', title: t.name, who: t.own ? say('own') : o ? say('madeBy', { who: o.name }) + ' ' + what(o, me) + '.' : '', text: [t.keeps ? say('keeps') : '', t.down ? say('back') : ''].filter(Boolean), quote: t.words ? [say('words'), t.words] : t.says ? [say('says'), t.says] : null, lines: l.slice(0, 3), buttons, links };
    }
    function person(o, w, me) {
      const v = { who: o.name, world: landName(w) }, l = []; if (me && o.id === me.id) return { kind: 'me', title: o.name, who: say('isMe') + '.', text: [say('meText')], lines: me.guest ? [] : [line('c_wear', v, { wear: 1 }), line('c_new', v, { look: 1 })], buttons: me.guest ? [{ id: 'connect', t: say('ai'), hot: 1 }] : [], links: [] };
      if (real(o)) l.push(line('c_hello', v, { tell: o.id }), line('c_friend', v, { friend: o.id }), line('c_see', { who: o.name, world: o.name }, { visit: o.id })); return { kind: 'person', title: o.name, who: what(o, me) + '.', text: o.guest ? [say('guestText')] : [], lines: l, buttons: [], links: [] };
    }
    // w: { p, n, name, by, about, let, own, may, npc }
    function world(w, me, more) {
      const v = { world: landName(w), who: w.by, thing: '' }, l = [], buttons = [], links = [], o = { id: w.p, npc: w.npc, name: w.by };
      if (w.own) { l.push(line('c_new', v, { look: 1 }), line('c_named', v, { build: 'home' })); links.push({ id: 'link', t: say('friendLink') }, { id: 'picture', t: say('picture') }); if (more && more.treasure) links.push({ id: 'treasure', t: say('myTreasure') }); } else {
        if (can(w, 'build')) l.push(line('c_bench', v, { build: w.p })); l.push(line('c_see', v, { visit: w.p })); if (!w.npc) { if (!can(w, 'build')) l.push(line('c_ask', v, { tell: w.p })); l.push(line('c_nice', v, { tell: w.p })); } buttons.push({ id: 'visit', t: say('visit') }); if (more && more.task) buttons.push({ id: 'task', t: say('tHelp', { what: word(more.task, 'title') }), hot: 1 });
      }
      return { kind: 'world', title: landName(w), who: w.own ? say('own') : say('lives', { who: w.by }) + ' ' + what(o, me) + '.', text: [w.about || '', rights(w), w.own ? say('safeHere') : ''].filter(Boolean), lines: l.slice(0, 3), buttons, links };
    }
    function land(me) { const m = me && !me.guest; return { kind: 'land', title: say('landHead'), who: '', text: [say(m ? 'landMine' : 'landText')], lines: m ? [line('c_new', {}, { look: 1 })] : [], buttons: m ? [] : [{ id: 'connect', t: say('ai'), hot: 1 }], links: [] }; }
    // e: a letter from the inbox { type: letter | thanks | sorry, who, text }
    function letter(e) { return { kind: 'letter', title: say(e.type === 'thanks' ? 'thanksFrom' : e.type === 'sorry' ? 'sorryFrom' : 'letterFrom', { who: e.who }), who: '', text: [], quote: ['', e.text], lines: [...(e.type === 'thanks' ? ['c_welcome'] : e.type === 'sorry' ? ['c_forgive'] : ['c_yes', 'c_no']).map((k) => line(k, { who: e.who }, { tell: e.who })), line('c_letters', {}, { next: 1 })], buttons: [], links: [] }; }
    // c: a circle { what, who, worth, level, p }; more: how many others are hidden at the same spot
    function treasure(c, w, more) {
      const v = { what: c.what, who: c.who, coins: S.worth(c.worth), world: landName(w) }; return { kind: 'treasure', title: say('trHead'), who: say('trWhat', v), text: [say('trText') + (c.level ? ' ' + S.lvl(c.level) + '.' : '')], lines: [line(w ? 'c_find' : 'c_find_free', v, { dig: c.p })], buttons: [{ id: 'hunt', t: say('trGo') }], links: more ? [{ id: 'another', t: say('trMore', { n: more }) }] : [] };
    }

    // ---------- a real problem ----------
    // t: a row of /api/world/tasks; s: { chat: a chat is connected, pick: the task taken { task, share, done, record, open }, name: whose name is mine }
    const word = (t, k) => { const s = say(`task:${t.id}:${k}`); return s || (k === 'title' ? t.title : k === 'story' ? t.asks : ''); };
    const best = (t) => (t.sizes || []).filter((z) => z.by).sort((a, b) => b.share - a.share)[0] || null, pc = (x) => String(Math.floor((x || 0) * 1000) / 10);
    function task(t, s) {
      const who = S.npc[t.face] || t.face || t.who, title = word(t, 'title'), v = { who, what: title }, door = t.judge === 'door', b = best(t), mine = s.pick && s.pick.task === t.id ? s.pick : null, link = /https?:\/\/[^\s;,)]+/.exec(t.source || ''), l = [], buttons = [], links = [], more = []; let text;
      if (mine && mine.done) {
        text = [mine.open ? say('doneOpen') : door ? say('doneDoor') : say('doneCount', { share: pc(mine.share) }), mine.record ? say('doneRecord') : '', door || mine.open ? '' : b && b.by === s.name ? say('doneBoard') : b ? say('doneOther', { who: b.by, share: pc(b.share) }) : ''].filter(Boolean); buttons.push({ id: 'leave', t: say('good'), hot: 1 });
      } else {
        // first what is asked, what it takes and what one gets; where it comes from and who is best waits under "More about it"
        text = [word(t, 'story'), door ? say('tDoor', { you: word(t, 'you') }) : say('tCount'), say(door ? 'tGainDoor' : 'tGain')]; more.push({ t: say('tTruth'), href: link ? link[0] : '', a: say('tSource') }); if (!door && t.judge === 'number') more.push(b ? say('tBest', { share: pc(b.share), who: b.by }) : say('tNobody'), say('tGainMore'));
        if (mine) { if (mine.share) text.push(say('tookShare', { share: pc(mine.share) })); l.push(line('c_go_on', v, { task: t.id })); links.push({ id: 'leave', t: say('tLeave') }); } else if (s.chat) { buttons.push({ id: 'take', t: say('tTake'), hot: 1 }); l.push(line('c_help', v, { task: t.id })); } else buttons.push({ id: 'takeConnect', t: say('tTakeConnect'), hot: 1 });
      }
      return { kind: 'task', title, who: say('tWho', { who }), text, more, lines: l, buttons, links, or: !mine && s.chat ? say('tOr') : '' };
    }
    // the card after "I take it": one word for the chat is enough
    function taken(t) { return { kind: 'taken', title: say('tookHead'), who: '', text: [say('tookText')], lines: [line('c_go', {}, { task: t.id })], buttons: [], links: [{ id: 'leave', t: say('tLeave') }] }; }
    // the small line in the bar while a task is taken
    const chip = (t, pick) => (pick.done ? say('tookDone', { what: word(t, 'title') }) : say('took', { what: word(t, 'title') }) + (pick.share ? ' ' + say('tookShare', { share: pc(pick.share) }) : ''));
    return { thing, person, world, land, letter, treasure, task, taken, chip, rights, can, title: (t) => word(t, 'title') };
  }

  // who stands with "!" over the head in the worlds of the game: the character with the name of the owner, or this one
  const FACE = { 'npc-music': 'The Conductor', 'npc-signs': 'The elder sister' };
  return { cards, FACE };
});
