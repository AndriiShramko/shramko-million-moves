// What waits for a helper in the game itself, and the problems of the world that its keepers have found. Two halves like problems.js: cards(S) says
// what stands on a card and in the list (facts go in, words come out, no page in here, so that the checks can read it), and page(o) puts it on the
// screen with the card and the line at the top that quiet.js has. Whoever reads it need not know where the game is kept or how a change comes in:
// that part belongs to their AI (living/server/works.js). Everything goes to the page as text, never as markup.
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.JOBS = make();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const SHOW = 3,
    REF = /^(?:known|job|task)\/[a-z0-9][a-z0-9-]{0,39}$/,
    JUDGE = {
      keeper: 'jKeeper',
      second: 'jSecond',
      official: 'jOfficial',
      count: 'jCount',
      document: 'jDocument',
      looks: 'jLooks',
    },
    TO = { asker: 'jToAsker', folder: 'jToFolder' },
    AREAS = ['maths', 'computing', 'sky', 'earth', 'nature', 'language', 'history', 'places', 'society', 'arts'];
  // work that is never over (living/server/standing.js) has its words in the language of the page, under door:find:title and so on
  const PARTS = ['title', 'what', 'first', 'done'];
  const near = (w, lang) => {
    const l = String(lang || 'en').toLowerCase(),
      h = (k) => (w && Object.prototype.hasOwnProperty.call(w, k) && w[k]) || null;
    return /^en\b/.test(l) ? null : h(l) || h(l.split('-')[0]);
  };
  const host = (u) => {
    const m = /^https:\/\/([a-z0-9.-]{3,80})(?:[/?#]|$)/i.exec(String(u || ''));
    return m ? m[1].replace(/^www\./, '') : '';
  };

  // S: the words of the page (S.say(key, values))
  function cards(S) {
    const say = (k, v) => S.say(k, v),
      door = (o) => Object.fromEntries(PARTS.map((k) => [k, say(`door:${o.door}:${k}`)])),
      local = (o) => {
        if (o.door) return Object.assign({}, o, door(o));
        const t = near(o.said, S.tongue),
          abroad = !/^en\b/i.test(S.tongue || 'en');
        const own =
          /^known\//.test(o.ref || '') && o.first
            ? {
                first: say(o.game ? 'jStartWords' : 'jStart'),
                done: o.done && /^Do what stands above/.test(o.done) ? say('jAgain') : o.done,
              }
            : null;
        /* the same two sentences for every fault: the page has them in its own language */ return Object.assign(
          {},
          o,
          own,
          t,
          { foreign: abroad && !(t && t.title && (t.what || !o.what)) },
        );
      };
    const en = (o) => (o.foreign ? ' ' + say('pEn') : ''),
      what = (o) => ({ what: o.title, id: o.ref }),
      line = (k, o) => ({ t: say(k, what(o)), act: { job: o.ref } }),
      over = (o) => o.state !== 'open';
    const area = (o) => {
        const k = 'a_' + o.field;
        return AREAS.includes(o.field) ? say(k) : '';
      },
      year = (o) => (/^\d{4}/.exec(String(o.since || '')) || [''])[0];
    // the minutes are those to a first result that counts; its first ten minutes stand on the card. In a list the field and the time are enough, the head above it says the rest
    const time = (n) => (n < 90 ? say('jMins', { n }) : say('jHours', { n: Math.round(n / 60) }));
    const short = (o, list) =>
      o.door
        ? say('jDoor', { time: time(o.minutes) })
        : (area(o) ? area(o) + '. ' : '') +
          (o.kind === 'game'
            ? say('jGame', { n: o.minutes })
            : o.kind === 'check'
              ? say('jCheck', { time: time(o.minutes) })
              : say(list ? 'jTime' : 'jWorld', { time: time(o.minutes) }));
    // where it stands for me: in the game already, with the keepers, in my hands, or free for anybody
    const mark = (o) =>
      o.state === 'repaired'
        ? say(o.by ? 'jInBy' : 'jIn', { who: o.by })
        : o.state === 'stays'
          ? say('jStays')
          : o.sent === 'in'
            ? say('jYes')
            : o.sent === 'more'
              ? say('jMore')
              : o.sent
                ? say('jSent')
                : o.mine
                  ? say('jMine')
                  : '';
    // o: what /api/world/job?id= says; s: { chat: an AI is connected }
    function card(o, s) {
      s = s || {};
      o = local(o);
      const text = [{ clip: o.what }],
        more = [],
        l = [],
        buttons = [],
        links = [],
        game = o.kind === 'game',
        free = !over(o) && !o.mine && !o.sent;
      if (!over(o) && game) more.push(say('jFree'));
      if (o.done) more.push(say('jDone', { what: o.done }));
      if (JUDGE[o.judge]) more.push(say(JUDGE[o.judge]));
      if (year(o)) more.push(say('jSince', { year: year(o) }));
      if (!over(o) && TO[o.to]) more.push(say(TO[o.to]));
      if (!over(o)) more.push(say(o.door ? `door:${o.door}:gain` : game ? 'jGain' : 'jGainWorld'));
      if (o.who) more.push(say('pWhose', { who: String(o.who).replace(/\.$/, '') }));
      if (!over(o) && o.hands - (o.mine ? 1 : 0) > 0) more.push(say('jHands', { n: o.hands - (o.mine ? 1 : 0) }));
      if (!over(o) && o.there) more.push(say('jThere', { n: o.there }));
      if (over(o) && o.why) more.push(o.why);
      for (const u of (o.source || []).slice(0, 3))
        if (host(u)) more.push({ t: say('tSource') + ':', href: u, a: host(u) });
      if (!over(o)) {
        if (s.chat && o.door) l.push({ t: say('c_door_' + o.door, { id: o.ref }), act: { job: o.ref } });
        else if (s.chat) {
          if (free) buttons.push({ id: 'take', t: say('tTake'), hot: 1 });
          l.push(line(o.mine || o.sent ? 'c_j_go' : 'c_j_help', o));
        } else buttons.push({ id: 'takeConnect', t: say('tTakeConnect'), hot: 1 });
        if (o.mine && !o.sent) links.push({ id: 'leave', t: say('tLeave') });
      }
      links.push({ id: 'link', t: say('jShare') });
      return {
        kind: 'job',
        fold: 1,
        over: over(o) ? 1 : 0,
        title: o.title,
        who: short(o) + en(o),
        fact: mark(o) || (o.first ? say('jFirst', { what: o.first }) : ''),
        text,
        quote: null,
        more,
        lines: l,
        buttons,
        links,
        or: s.chat && free && !o.door ? say('tOr') : '',
      };
    }
    // the board where everybody can say what is missing
    const idea = (s) => ({
      kind: 'job',
      title: say('jIdea'),
      who: '',
      fact: '',
      text: [say('jKnow')],
      quote: null,
      more: [],
      lines: s.chat ? [{ t: say('c_j_new') }] : [],
      buttons: s.chat ? [] : [{ id: 'tellConnect', t: say('tTakeConnect'), hot: 1 }],
      links: [],
    });
    const row = (o) => {
      o = local(o);
      return {
        ref: o.ref,
        title: o.title,
        who: short(o, 1) + en(o),
        text: mark(o),
        dim: !o.mine && o.hands ? say('jHands', { n: o.hands }) : '',
        b: say(over(o) || o.sent ? 'pSee' : 'pOpen'),
      };
    };
    const taken = (o) => {
      o = local(o);
      return {
        kind: 'taken',
        title: say('tookHead'),
        who: '',
        text: [say('tookText') + ' ' + say('jTill')],
        lines: [line('c_j_go', o)],
        buttons: [],
        links: [{ id: 'leave', t: say('tLeave') }],
      };
    };
    const chip = (o) => say('took', { what: local(o).title }),
      fits = (o, find) => {
        const t = near(o.said, S.tongue) || {};
        return (
          !find ||
          find
            .toLowerCase()
            .split(/\s+/)
            .every((w) =>
              [o.title, o.what, t.title, t.what, area(o), o.ref].filter(Boolean).join(' ').toLowerCase().includes(w),
            )
        );
      };
    // the fields that stand in a list, when there are enough of them to choose from
    const fields = (l) => {
      const a = AREAS.filter((k) => l.some((o) => o.field === k));
      return a.length > 2 && l.length > 2 * SHOW ? a : [];
    };
    return { card, row, taken, chip, fits, fields, local, idea };
  }

  // o: { S, app, open(card, ctx), close(), wish(text, task), here(): is an AI connected }
  function page(o) {
    const { S, app } = o,
      C = cards(S),
      el = (tag, cls, text) => {
        const e = document.createElement(tag);
        if (cls) e.className = cls;
        if (text) e.textContent = text;
        return e;
      },
      life = () => ({ chat: o.here() });
    const get = (ref) => app.get('job?id=' + encodeURIComponent(ref));
    let turnN = 0,
      kept = null,
      all = false,
      drawn = 0,
      field = '';
    async function open(ref) {
      const n = ++turnN;
      let j;
      try {
        j = await get(ref);
      } catch (e) {
        return null;
      }
      if (n === turnN) o.open(C.card(j, life()), { job: j });
      return j;
    }
    // the buttons of the card (quiet.js, act)
    async function act(id, e, x) {
      const j = x.job;
      if (id === 'tellConnect') o.wish(S.say('c_j_new'));
      else if (id === 'link') app.copy(`${location.origin}/world/?job=${j.ref}`, e, S.jShare);
      else if (id === 'takeConnect') o.wish(S.say('c_j_came', { what: C.local(j).title, id: j.ref }), j.ref);
      else if (id === 'take' || id === 'leave') await choose(id, j, e);
    }
    async function choose(id, j, e) {
      if (e) e.disabled = true;
      let r;
      try {
        r = await app.post('pick', id === 'take' ? { job: j.ref } : { leave: 1, job: j.ref });
      } catch (err) {
        if (e && err.status < 500) e.textContent = err.message;
        else if (e) e.disabled = false;
        return;
      }
      kept = null;
      await app.mine();
      if (id === 'leave') {
        o.close();
        return;
      }
      o.open(C.taken(j), { job: j });
    }
    // the line at the top, when no problem stands there: what I took here, it leads back to its card
    function turn(j, box) {
      const t = el('button', 'what', C.chip(j));
      t.type = 'button';
      t.onclick = () => open(j.ref);
      box.className = '';
      box.replaceChildren(t);
      box.hidden = false;
    }

    // a board of the workshop was tapped (living/server/workshop.js); false: this thing is no board
    function board(kind) {
      const n = /^job([1-9])$/.exec(kind);
      if (kind === 'idea') {
        turnN++;
        o.open(C.idea(life()), { job: { ref: '' } });
        return true;
      }
      if (!n) return false;
      load().then((l) => {
        const ref = l.boards[n[1] - 1];
        if (ref) open(ref);
      });
      return true;
    }
    // the part "The game itself" of the window with the worlds
    // the troubles of people and of the characters have their own place above it (problems.js)
    const ours = (l) => (l || []).filter((j) => /^(?:known|job)\//.test(j.ref)),
      load = async () => {
        try {
          const r = await app.get('jobs');
          kept = { list: ours(r.list), done: ours(r.done), boards: r.boards || [], shop: r.shop };
        } catch (e) {
          kept = kept || { list: [], done: [], boards: [] };
        }
        return kept;
      };
    function put(box, j) {
      const r = C.row(j),
        d = el('div', 'w'),
        t = el('div');
      t.append(el('h3', '', r.title), el('p', '', r.who));
      if (r.text) t.append(el('p', 'now', r.text));
      if (r.dim) t.append(el('p', 'dim', r.dim));
      const b = el('button', '', r.b);
      b.type = 'button';
      b.onclick = () => open(j.ref);
      d.append(t, b);
      box.append(d);
    }
    // the workshop itself, where the first of them stand as boards
    function place(box, at) {
      const d = el('div', 'w'),
        t = el('div'),
        b = el('button', '', S.visit);
      t.append(el('h3', '', S.jShop), el('p', '', S.jShopText));
      b.type = 'button';
      b.onclick = () => {
        app.visit(at);
        if (!o.here() && innerWidth < innerHeight) app.look(at.x, at.z + 4, 85);
      };
      /* on an upright phone the boards stand left and right of the picture */ d.append(t, b);
      box.append(d);
    }
    // many at once are no choice: a row of fields, one tap leaves only what somebody likes, the same tap again brings back the others
    function pick(areas, one, then) {
      const d = el('div', 'w-areas');
      d.setAttribute('role', 'group');
      d.setAttribute('aria-label', S.jLike);
      for (const a of areas) {
        const b = el('button', '', S['a_' + a]);
        b.type = 'button';
        b.setAttribute('aria-pressed', String(a === one));
        b.onclick = () => then(a === one ? '' : a);
        d.append(b);
      }
      return d;
    }
    function draw(box, find) {
      box.textContent = '';
      const L = kept || { list: [], done: [] },
        whole = all || !!find,
        l = L.list
          .filter((j) => C.fits(j, find))
          .sort((a, b) => (b.mine || 0) - (a.mine || 0) || (b.door ? 1 : 0) - (a.door ? 1 : 0)),
        done = L.done.filter((j) => C.fits(j, find)),
        game = l.filter((j) => j.kind === 'game'),
        wide = l.filter((j) => j.kind !== 'game'),
        areas = find ? [] : C.fields(wide),
        one = areas.includes(field) ? field : '',
        world = one ? wide.filter((j) => j.field === one) : wide,
        head = (t) => box.append(el('h3', 'w-head', t));
      if (!l.length && !(find && done.length)) return;
      let rest = 0;
      for (const [k, part] of [
        ['jWorldHead', world],
        ['jHead', game],
      ]) {
        const few = whole || (one && part === world) ? part : part.slice(0, SHOW);
        rest += part.length - few.length;
        if (few.length) head(S[k]);
        if (part === world && areas.length)
          box.append(
            pick(areas, one, (a) => {
              field = a;
              draw(box, find);
            }),
          );
        if (part === game && few.length && L.shop && !find) place(box, L.shop);
        for (const j of few) put(box, j);
      }
      if (whole && done.length) {
        head(S.jDoneHead);
        for (const j of done) put(box, j);
      }
      if (rest > 0) {
        const m = el('button', 'link', S.say('pAll', { n: rest + (whole ? 0 : done.length) }));
        m.type = 'button';
        m.onclick = () => {
          all = true;
          draw(box, find);
        };
        box.append(m);
      }
      if (!find) {
        const p = el('p', 'know', S.jKnow),
          d = el('div', 'line'),
          t = el('span', '', S.say('c_j_new')),
          b = el('button', '', o.here() ? S.copy : S.ask);
        b.type = 'button';
        b.onclick = () => (o.here() ? app.copy(S.say('c_j_new'), b) : o.wish(S.say('c_j_new')));
        d.append(t, b);
        box.append(p, d);
      }
    }
    async function list(box, find) {
      const n = ++drawn;
      if (!find) all = false;
      if (kept) draw(box, find);
      await load();
      if (n === drawn && box.isConnected) draw(box, find);
    }

    // /world/?job=known/old-name : the card for anybody, also without an AI; whoever connects one afterwards came for this
    async function came() {
      const m = /[?&]job=([^&]{1,120})/.exec(location.search),
        ref = m && decodeURIComponent(m[1]);
      if (!ref || !REF.test(ref)) return null;
      const j = await open(ref);
      return j;
    }
    return { open, act, turn, list, came, board, C };
  }
  return { cards, page, near, REF };
});
