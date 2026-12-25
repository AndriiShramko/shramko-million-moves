// Tap anything: what it is, whose it is, and what one can say about it to the own chat. Every line is a whole sentence with the name
// of the thing and of the world, so that it works in any chat, and only what the server allows is offered. No page in here: facts go
// in, a card comes out as { title, who, text, quote, lines, buttons, links }; quiet.js draws it. A line is { t: the words, act: what it asks for },
// act is there for the checks, which try every line on a real world.
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.CARDS = make();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  // S: the words of the page (S.say(key, values))
  // what lives and eats: by its kind or its name, in the languages people write most here
  const BEAST =
    /\b(dog|puppy|cat|kitten|fox|bird|duck|frog|horse|pony|cow|pig|sheep|goat|hen|rabbit|hare|bear|wolf|mouse|raccoon|snail|fish|dragon|unicorn|penguin|owl|gull|bee|dino\w*|pies|kot|kotek|lis|ko[nń]|ptak|kaczka|perro|gato|zorro|p[aá]jaro|pato|caballo|oso)\b|(^|[^а-яё])(п[её]с|соба[кч]|щен|кот|кош|лис|птиц|утк|уточк|лягуш|лошад|кон[ьи]|пони|коров|свин|овц|овеч|коз|куриц|кролик|заяц|зайч|медвед|волк|мыш|енот|улитк|рыб|дракон|единорог|пингвин|сов[аы]|чайк|пчел|динозавр|хомяк|[её]ж)/i;
  function cards(S) {
    const say = (k, v) => S.say(k, v),
      line = (k, v, act) => ({ t: say(k, v), act }),
      real = (o) => !!o && !o.npc && !o.guest;
    const what = (o, me) =>
      !o ? '' : me && o.id === me.id ? say('isMe') : o.npc ? say('isNpc') : o.guest ? say('isGuest') : say('isPlayer');
    const landName = (w) => (w ? w.name || w.by : '');

    // what a guest may do in a world, in one plain sentence
    function rights(w) {
      const b = w.let ? w.let.build : 'friends';
      if (w.own) return say('may_own');
      if (w.may && w.may.build && b !== 'all') return say('may_you', { who: w.by });
      return b === 'all'
        ? say('may_all')
        : b === 'nobody' || (Array.isArray(b) && !b.length)
          ? say('may_nobody', { who: w.by })
          : Array.isArray(b)
            ? say('may_some', { list: b.join(', ') })
            : say('may_friends', { who: w.by });
    }
    // may this person build or take there: the server says it for a connected player (w.may), a stranger may what everybody may
    const can = (w, act) => (!w ? false : w.own ? true : w.may ? !!w.may[act] : !!w.let && w.let[act] === 'all');

    // t: { name, id, own, item, soft, walks, seat, words, says, keeps, down }; o: its owner; w: { p, name, by, let, own, may, npc } the world it stands in
    function thing(t, o, w, me, more) {
      if (t.find) return find(t, o, w, me, more);
      const v = { thing: t.name, world: landName(w), who: o ? o.name : '' },
        l = [],
        buttons = [],
        links = [];
      if (t.own) {
        if (!w || w.own || can(w, 'build')) l.push(line('c_change', v, { change: t.id }));
        l.push(line('c_away', v, { remove: t.id }));
        if (more && more.give) l.push(line('c_give', v, { give: t.id }));
        buttons.push({ id: 'picture', t: say('picture') });
      } else {
        if (t.item && can(w, 'take')) l.push(line('c_take', v, { take: t.id }));
        else if (!t.item && t.soft && (t.walks || t.seat)) l.push(line('c_ride', v, { ride: t.id }));
        if (t.walks && !t.item && !t.seat && w)
          l.push(line(BEAST.test(t.name + ' ' + (t.kind || '')) ? 'c_feed' : 'c_meet', v, { meet: t.id, at: w.p }));
        if (w && w.own) l.push(line('c_out', v, { remove: t.id }));
        else if (!t.walks && can(w, 'build')) l.push(line('c_next', v, { build: w.p }));
        l.push(line('c_like', v, { build: 'home' }));
        if (real(o) && l.length < 3) l.push(line('c_write', v, { tell: o.id }));
        if (l.length < 3) l.push(line('c_for', v, { look: t.id }));
        links.push({ id: 'report', t: say('report') });
      }
      return {
        kind: 'thing',
        title: t.name,
        who: t.own ? say('own') : o ? say('madeBy', { who: o.name }) + ' ' + what(o, me) + '.' : '',
        text: [t.keeps ? say('keeps') : '', t.down ? say('back') : ''].filter(Boolean),
        quote: t.words ? [say('words'), t.words] : t.says ? [say('says'), t.says] : null,
        lines: l.slice(0, 3),
        buttons,
        links,
      };
    }
    // an answer that stands as a thing: what it is, how good and by whom, and one button for whoever wants to do better. f: { task, n, share, day: until
    // when it was the best one here, sure: nothing better exists } or, for a problem of people, { problem, title, did }; f.row: the problem as the page knows it
    function find(t, o, w, me, more) {
      const f = t.find,
        v = { who: o ? o.name : '', n: f.n, share: dec(f.share), day: f.day, thing: t.name },
        own = t.own ? [line('c_away', v, { remove: t.id })] : [],
        links = t.own ? [{ id: 'picture', t: say('picture') }] : [{ id: 'report', t: say('report') }];
      void w;
      void more;
      if (f.problem)
        return {
          kind: 'thing',
          title: f.title,
          who: '',
          text: [say('fPeople', v), f.did ? '' : say('fChecked')].filter(Boolean),
          quote: f.did ? [say('fDid'), f.did] : null,
          lines: own,
          buttons: [{ id: 'board', t: say('fBoard'), hot: 1 }],
          links,
        };
      const T = f.row,
        claim = T && T.judge === 'claim',
        best = !claim && f.share >= 100;
      return {
        kind: 'thing',
        title: T ? word(T, 'title') : t.name,
        who: '',
        text: [
          say('find:' + f.task, v),
          say(claim ? 'fClaim' : best ? 'fBest' : 'fGood', v) + (f.day ? ' ' + say('fUntil', v) : ''),
        ].filter(Boolean),
        quote: null,
        lines: own,
        buttons: T
          ? [{ id: me && !me.guest ? 'take' : 'takeConnect', t: say(f.sure ? 'fToo' : 'fBetter'), hot: 1 }]
          : [],
        links,
      };
    }
    function person(o, w, me) {
      const v = { who: o.name, world: landName(w) },
        l = [];
      if (me && o.id === me.id)
        return {
          kind: 'me',
          title: o.name,
          who: say('isMe') + '.',
          text: [say('meText')],
          lines: me.guest ? [] : [line('c_wear', v, { wear: 1 }), line('c_new', v, { look: 1 })],
          buttons: me.guest ? [{ id: 'connect', t: say('ai'), hot: 1 }] : [],
          links: [],
        };
      if (real(o))
        l.push(
          line('c_hello', v, { tell: o.id }),
          line('c_friend', v, { friend: o.id }),
          line('c_see', { who: o.name, world: o.name }, { visit: o.id }),
        );
      return {
        kind: 'person',
        title: o.name,
        who: what(o, me) + '.',
        text: o.guest ? [say('guestText')] : [],
        lines: l,
        buttons: [],
        links: [],
      };
    }
    // how big the own world is and what comes next; l: { fields: besides the home, which is field 1 and is counted here too, things, coins, next: price of the next field or 0, gift: the first one is still to come }
    const mine = (l) => {
      const n = [
        l.fields ? say('w_fields', { n: l.fields + 1 }) : '',
        say('w_things', { n: l.things }),
        say('w_coins', { n: l.coins }),
      ]
        .filter(Boolean)
        .join(', ');
      return (
        n +
        '. ' +
        (l.gift ? say('w_gift') : l.next ? say('w_next', { price: say('w_coins', { n: l.next }) }) : say('w_more'))
      );
    };
    // w: { p, n, name, by, about, let, own, may, npc }; more: { treasure, task: what is asked for there, s: what I have to do with it }. Somebody
    // asks for help: that is the one thing to do on this card, beside going there
    function world(w, me, more) {
      const v = { world: landName(w), who: w.by, thing: '' },
        l = [],
        buttons = [],
        links = [],
        o = { id: w.p, npc: w.npc, name: w.by },
        t = more && more.task,
        over = t && answered(t, more.s || {});
      if (w.own) {
        l.push(line('c_new', v, { look: 1 }), line('c_named', v, { build: 'home' }));
        links.push({ id: 'link', t: say('friendLink') }, { id: 'picture', t: say('picture') });
        if (more && more.treasure) links.push({ id: 'treasure', t: say('myTreasure') });
      } else if (t && !over)
        buttons.push(
          { id: 'task', t: say('tHelp', { what: word(t, 'title') }), hot: 1 },
          { id: 'visit', t: say('visit') },
        );
      else {
        if (can(w, 'build')) l.push(line('c_bench', v, { build: w.p }));
        l.push(line('c_see', v, { visit: w.p }));
        if (!w.npc) {
          if (!can(w, 'build')) l.push(line('c_ask', v, { tell: w.p }));
          l.push(line('c_nice', v, { tell: w.p }));
        }
        buttons.push({ id: 'visit', t: say('visit') });
        if (over) links.push({ id: 'task', t: say('tAnswer', { what: word(t, 'title') }) });
      }
      return {
        kind: 'world',
        fact: t && !over && !w.own ? fact(t) : '',
        title: landName(w),
        who: w.own ? say('own') : say('lives', { who: w.by }) + ' ' + what(o, me) + '.',
        text: [
          w.own && more && more.land ? mine(more.land) : '',
          w.own && more && more.land ? say('w_rule') : '',
          w.about || '',
          rights(w),
          w.own ? say('safeHere') : '',
        ].filter(Boolean),
        lines: l.slice(0, 3),
        buttons,
        links,
      };
    }
    function land(me) {
      const m = me && !me.guest;
      return {
        kind: 'land',
        title: say('landHead'),
        who: '',
        text: [say(m ? 'landMine' : 'landText')],
        lines: m ? [line('c_new', {}, { look: 1 })] : [],
        buttons: m ? [] : [{ id: 'connect', t: say('ai'), hot: 1 }],
        links: [],
      };
    }
    // e: a letter from the inbox { type: letter | thanks | sorry, who, text }
    function letter(e) {
      return {
        kind: 'letter',
        title: say(e.type === 'thanks' ? 'thanksFrom' : e.type === 'sorry' ? 'sorryFrom' : 'letterFrom', {
          who: e.who,
        }),
        who: '',
        text: [],
        quote: ['', e.text],
        lines: [
          ...(e.type === 'thanks' ? ['c_welcome'] : e.type === 'sorry' ? ['c_forgive'] : ['c_yes', 'c_no']).map((k) =>
            line(k, { who: e.who }, { tell: e.who }),
          ),
          line('c_letters', {}, { next: 1 }),
        ],
        buttons: [],
        links: [],
      };
    }
    // c: a circle { what, who, worth, level, p }; more: how many others are hidden at the same spot
    function treasure(c, w, more) {
      const v = { what: c.what, who: c.who, coins: S.worth(c.worth), world: landName(w) };
      return {
        kind: 'treasure',
        title: say('trHead'),
        who: say('trWhat', v),
        text: [say('trText') + (c.level ? ' ' + S.lvl(c.level) + '.' : '')],
        lines: [line(w ? 'c_find' : 'c_find_free', v, { dig: c.p })],
        buttons: [{ id: 'hunt', t: say('trGo') }],
        links: more ? [{ id: 'another', t: say('trMore', { n: more }) }] : [],
      };
    }

    // ---------- a real problem ----------
    // t: a row of /api/world/tasks; s: { chat: a chat is connected, pick: the task taken { task, share, again, done, last, tried, record, open }, did: what
    // I have answered so far { task: { share, top, proven, more, coins, door, open, lost: { by, share } } }, name: how I am called, other: another request of the same character }
    const word = (t, k) => {
      const s = say(`task:${t.id}:${k}`);
      return s || (k === 'title' ? t.title : k === 'story' ? t.asks : '');
    };
    const best = (t) => (t.sizes || []).filter((z) => z.by).sort((a, b) => b.share - a.share)[0] || null,
      dec = (x) => String(x).replace('.', say('dec') || '.'),
      pc = (x) => dec(Math.floor((x || 0) * 1000) / 10);
    const doing = (t, s) => (s.pick && s.pick.task === t.id && !s.pick.done ? s.pick : null),
      over = (t, s) => (s.pick && s.pick.task === t.id && s.pick.done ? s.pick : null),
      did = (t, s) => (s.did || {})[t.id] || null;
    // my part of it is over: an answer was counted, nobody took the first place from me since, and I am not trying again
    const answered = (t, s) => !doing(t, s) && !(did(t, s) || {}).lost && !!(did(t, s) || over(t, s));
    // what a character is asked about: what I am doing, the first place I lost, what I answered, then what the machine does alone, the quick one first
    function choose(l, s) {
      const r = (t) =>
        doing(t, s) ? 0 : did(t, s) ? (did(t, s).lost ? 1 : 2) : t.judge === 'door' ? 5 : t.quick ? 3 : 4;
      return (
        l
          .map((t, i) => [r(t), i, t])
          .sort((a, b) => a[0] - b[0] || a[1] - b[1])
          .map((e) => e[2])[0] || null
      );
    }
    // over the head: a check mark when my part is over; a calm "!" where my own eyes or hands are needed, and none of these before my first answer
    function sign(t, s) {
      if (!t) return null;
      if (did(t, s) && answered(t, s)) return { text: '✓', cls: 'help ok' };
      if (t.judge !== 'door') return { text: '!', cls: 'help' };
      return doing(t, s) || Object.keys(s.did || {}).length ? { text: '!', cls: 'help calm' } : null;
    }
    // the first line of a card, before any button: how long it takes and what I must be able to do
    const fact = (t) =>
        t.judge === 'door' ? say(`task:${t.id}:need`) : say(t.judge === 'filter' ? 'tSearch' : 'tCount'),
      got = (t) => say('got:' + String(t.home || '').replace('npc-', '')) || say('gotIt'),
      better = (t) => t.judge === 'number' || t.judge === 'filter';
    // two shares that look the same get more digits
    const pair = (a, b) =>
      pc(a) === pc(b) && a !== b ? [a, b].map((x) => dec(+(x * 100).toFixed(4))) : [pc(a), pc(b)];
    // as good as the best known answer; and what a try gave that was not better: the same variant, or another one of this problem
    const full = (p) => (p.share || 0) >= 0.9999,
      less = (p, share) =>
        say(p.other !== undefined ? 'chipOther' : 'chipLess', { last: pc(p.last), share: pc(share) });
    function done(t, s, title) {
      const d = did(t, s) || {},
        p = over(t, s) || {},
        share = Math.max(d.share || 0, p.share || 0),
        b = best(t),
        top = share >= 0.9999,
        coins = d.coins || p.coins || 0,
        text = [],
        buttons = [],
        links = [];
      let who = got(t) + '.';
      if (p.tried) {
        who = say('triedHead');
        text.push(say('triedText'));
      } else if (t.judge === 'door') {
        who = say('doorHead');
        text.push(say('doneDoor'));
      } else if (d.open || p.open) text.push(say('doneOpen'));
      else if (t.judge === 'claim') text.push(say('doneClaim'));
      else {
        if (p.last !== undefined) text.push(less(p, share));
        text.push(
          say('doneCount', { share: pc(share) }) +
            (top && !p.record && !p.hair ? ' ' + say(d.proven ? 'doneSure' : 'doneTop') : ''),
        );
        if (p.record) text.push(say('doneRecord'));
        else if (p.hair) text.push(say('doneHair'));
        if (d.top)
          text.push(/^Newcomer \d+$/.test(s.name || '') ? say('doneBoardNew', { who: s.name }) : say('doneBoard'));
        else if (b && b.share > share) {
          const [x] = pair(b.share, share);
          text.push(say('doneOther', { who: b.by, share: x }));
        }
      }
      if (coins) text.push(say('doneCoins', { n: coins }));
      else if (t.judge === 'number' && t.coins) text.push(say('doneNoCoins', { n: pc(t.coins) }));
      const use = word(t, 'use');
      if (use) text.push(use);
      if (t.judge === 'number' && !p.record && !top) text.push(say('doneWhat'));
      if (better(t) && !d.open && !p.open && (!top || d.more))
        buttons.push({ id: 'again', t: say(p.tried ? 'tSearchOn' : top ? 'tHarder' : 'tAgain'), hot: top ? 0 : 1 });
      if (over(t, s)) buttons.push({ id: 'good', t: say('good'), hot: buttons.some((b) => b.hot) ? 0 : 1 });
      if (s.other) links.push({ id: 'other', t: say('tOther', { what: word(s.other, 'title') }) });
      return { kind: 'task', over: 1, title, who, text, more: [], lines: [], buttons, links, or: '' };
    }
    function task(t, s) {
      const who = S.npc[t.face] || t.face || t.who,
        title = word(t, 'title'),
        v = { who, what: title },
        door = t.judge === 'door',
        b = best(t),
        mine = doing(t, s),
        lost = (did(t, s) || {}).lost,
        link = /https?:\/\/[^\s;,)]+/.exec(t.source || ''),
        l = [],
        buttons = [],
        links = [],
        more = [];
      if (answered(t, s)) return done(t, s, title);
      // first how long it takes and what one must be able to do, then what is asked and what one gets; where it comes from and who is best waits under "More about it"
      const text = [word(t, 'story')],
        again = !!mine && mine.again && mine.share,
        my = (did(t, s) || {}).share;
      if (lost) {
        const [x, y] = pair(lost.share, my);
        text.splice(0, 1, say('lostText', { who: lost.by, share: x, mine: y }));
      } else if (again) text.splice(0, 1, full(mine) ? say('againTop') : say('againText', { share: pc(mine.share) }));
      if (door) text.push(say('tDoor', { you: word(t, 'you') }), say('tGainDoor'));
      else
        text.push(
          t.judge === 'filter'
            ? say('tNoCoins')
            : say('tGain') + ' ' + (t.judge === 'claim' ? say('tCoinsClaim') : say('tCoins', { n: pc(t.coins) })),
        );
      if (['number', 'claim'].includes(t.judge)) text.push(say(s.gift ? 'tWorldGift' : 'tWorld'));
      // what a better answer than all known ones brings, before anybody begins
      const g = t.land || [];
      if (g.length)
        text.push(
          say(t.judge === 'filter' ? 'tPrizeRead' : g.length > 1 ? 'tPrizes' : 'tPrize', { n: g[g.length - 1] }),
        );
      more.push({ t: say('tTruth'), href: link ? link[0] : '', a: say('tSource') });
      if (t.judge === 'number')
        more.push(b ? say('tBest', { share: pc(b.share), who: b.by }) : say('tNobody'), say('tGainMore'));
      if (mine) {
        l.push(
          again
            ? line(full(mine) ? 'c_go_harder' : 'c_go_better', { what: title, share: pc(mine.share) }, { task: t.id })
            : line(better(t) ? 'c_go_on' : 'c_go_on_door', v, { task: t.id }),
        );
        links.push({ id: 'leave', t: say('tLeave') });
      } else if (lost) buttons.push({ id: 'again', t: say('tAgain'), hot: 1 });
      else if (s.chat) {
        buttons.push({ id: 'take', t: say('tTake'), hot: 1 });
        l.push(line('c_help', v, { task: t.id }));
      } else buttons.push({ id: 'takeConnect', t: say('tTakeConnect'), hot: 1 });
      if (s.other && !mine) links.push({ id: 'other', t: say('tOther', { what: word(s.other, 'title') }) });
      return {
        kind: 'task',
        title,
        who: say('tWho', { who }),
        fact: fact(t),
        text,
        more,
        lines: l,
        buttons,
        links,
        or: !mine && s.chat ? say('tOr') : '',
      };
    }
    // the card after "I take it": one word for the chat is enough
    function taken(t, pick) {
      return {
        kind: 'taken',
        title: say('tookHead'),
        who: '',
        text: [
          say('tookText') + (pick && pick.again && pick.share ? ' ' + say('tookSafe', { share: pc(pick.share) }) : ''),
        ],
        lines: [line('c_go', {}, { task: t.id })],
        buttons: [],
        links: [{ id: 'leave', t: say('tLeave') }],
      };
    }
    // the small line at the top: what I took, or that it is done, or that somebody has a better answer since, with two small choices. d: what I answered
    function chip(t, p, d) {
      const what = word(t, 'title'),
        g = got(t),
        share = pc(p.share),
        good = { id: 'good', t: say('good') };
      if (!p.done)
        return {
          text:
            p.again && full(p)
              ? say('chipHarder', { what })
              : p.again && p.share
                ? say('chipAgain', { share, what })
                : say('took', { what }),
          buttons: [],
        };
      if (d && d.lost)
        return {
          text: say('chipLost', { what, who: d.lost.by, share: pair(d.lost.share, d.share)[0] }),
          buttons: [{ id: 'again', t: say('tAgain') }, good],
        };
      if (t.judge === 'door') return { text: say('chipDoor', { what }), buttons: [good] };
      if (p.tried)
        return { text: say('triedHead'), buttons: better(t) ? [{ id: 'again', t: say('tSearchOn') }, good] : [good] };
      if (p.open) return { text: say('chipOpen', { got: g }), buttons: [good] };
      if (t.judge === 'claim') return { text: say('chipClaim', { got: g }), buttons: [good] };
      const more = [{ id: 'again', t: say('tBetter') }, good];
      if (p.record) return { text: say('chipRecord', { got: g }), buttons: [good] };
      if (p.last !== undefined) return { text: less(p, p.share), buttons: p.share >= 0.9999 ? [good] : more };
      return p.share >= 0.9999
        ? { text: say(d && d.proven ? 'chipSure' : 'chipTop', { got: g }), buttons: [good] }
        : { text: say('chipDone', { got: g, share }), buttons: more };
    }
    return {
      thing,
      person,
      world,
      land,
      letter,
      treasure,
      task,
      taken,
      chip,
      rights,
      can,
      choose,
      sign,
      answered,
      title: (t) => word(t, 'title'),
    };
  }

  // who stands with "!" over the head in the worlds of the game: the character with the name of the owner, or this one
  const FACE = { 'npc-music': 'The Conductor', 'npc-signs': 'The elder sister' };
  return { cards, FACE };
});
