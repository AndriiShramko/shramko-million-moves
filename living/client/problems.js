// Problems that people have brought from their life, work or science. Two halves: cards(S) says what stands on the card of a problem and in
// the list "Who needs help" (facts go in, words come out, no page in here, so that the checks can read it), and page(o) puts it on the
// screen with the same card, the same line at the top and the same buttons that quiet.js has for the problems of the game's own characters.
// Everything here was written by other players: it goes to the page as text, never as markup.
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.PROBLEMS = make();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const SHOW = 4,
    NEW = 2,
    GAME = 3;
  // a card is written in English and may carry its words in the languages of those who read it. w: { ru: ..., pl: ... }; null: nothing nearer than English
  const near = (w, lang) => {
      const l = String(lang || 'en').toLowerCase(),
        h = (k) => (w && Object.prototype.hasOwnProperty.call(w, k) && w[k]) || null;
      return /^en\b/.test(l) ? null : h(l) || h(l.split('-')[0]);
    },
    abroad = (S) => !/^en\b/i.test(S.tongue || 'en');
  // the board of a problem as this page shows it: its title out of the card, and the sentences of the game out of the words of the page. Everything else stays as it was built
  const INK = '#2b2d42',
    TITLE = [26, 3],
    SIGNS = [
      [/^NOBODY HAS LOOKED AT IT YET$/, 'bd_new'],
      [/^ONE HAS LOOKED AT IT\. WHO ELSE\?$/, 'bd_one'],
      [/^WHO LOOKS FROM ANOTHER HOUSE\?$/, 'bd_house'],
      [/^WHO HELPS\?$/, 'bd_open'],
      [/^LOOKING FOR THE RIGHT WORDS$/, 'bd_back'],
      [/^RESTING\. WHO WAKES IT UP\?$/, 'bd_sleeping'],
      [/^KNOWN ALREADY$/, 'bd_known'],
      [/^SOLVED!$/, 'bd_solved'],
      [/^CLOSED$/, 'bd_closed'],
      [/^THIS BOARD RESTS$/, 'bd_hidden'],
      [/^THANK YOU, ALL OF YOU$/, 'bd_thanks'],
      [/^ABOUT (\d+) MINUTES$/, 'bd_min'],
      [/^WHAT IS MISSING HERE\?$/, 'bd_idea'],
      [/^TELL IT TO YOUR AI$/, 'bd_tell'],
      [/^IN YOUR OWN WORDS$/, 'bd_words'],
      [/^THEY MADE THE GAME BETTER$/, 'bd_better'],
      [/^YOUR AI CAN HELP HERE$/, 'bd_help'],
      [/^THE ANSWER STANDS ON ITS CARD$/, 'bd_answer'],
      [/^WHO BROUGHT IT TOOK IT BACK$/, 'bd_taken'],
      [/^(\d+) AT WORK ON IT NOW$/, 'bd_work'],
      [/^(.+) sent a result$/, 'bd_result'],
      [/^(.+) added a step$/, 'bd_step'],
      [/^(.+) said: it helps$/, 'bd_helps'],
      [/^(.+) tried it: the same$/, 'bd_same'],
      [/^(.+) tried it: not the same$/, 'bd_other'],
    ];
  function lines(s, n, max) {
    const out = [''];
    for (const w of String(s || '').split(' ')) {
      const l = out[out.length - 1];
      if (!l || l.length + 1 + w.length <= n) out[out.length - 1] = (l ? l + ' ' : '') + w.slice(0, 38);
      else out.push(w.slice(0, 38));
    }
    if (out.length > max) {
      out.length = max;
      out[max - 1] = out[max - 1].slice(0, 34) + ' ...';
    }
    return out;
  }
  function sign(d, S) {
    if (!d || !d.tr || !Array.isArray(d.look) || !abroad(S)) return d;
    const t = near(d.tr, S.tongue),
      title = (b) => b[7] === 'words' && b[6] === INK,
      look = [];
    const said = (s) => {
      for (const [re, k] of SIGNS) {
        const m = re.exec(s);
        if (m) return S.say(k, m[1] === undefined ? {} : { n: Number(m[1]) || 0, name: m[1] }) || s;
      }
      return s;
    };
    for (const b of d.look) {
      if (t && title(b)) {
        if (b !== d.look.find(title)) continue;
        const l = lines(t, TITLE[0], TITLE[1]);
        l.forEach((s, i) => {
          const c = b.slice();
          c[1] = 3.1 - i * 0.62 - (3 - l.length) * 0.05;
          c[8] = s;
          look.push(c);
        });
        continue;
      }
      if (b[7] === 'words' && b[8]) {
        const c = b.slice();
        c[8] = said(b[8]);
        look.push(c);
      } else look.push(b);
    }
    return Object.assign({}, d, { look, name: t || d.name });
  }

  // S: the words of the page (S.say(key, values))
  function cards(S) {
    // a card, a row of the list, or what somebody has taken, in the language of the page; foreign: it speaks English to somebody who reads something else
    const local = (o) => {
      const t = near(o.words, S.tongue),
        put = {};
      if (t) for (const k of ['title', 'wrong', 'who', 'known', 'solved']) if (t[k]) put[k] = t[k];
      if (t && t.steps && o.steps)
        put.steps = o.steps.map((x) => {
          const e = x.n && t.steps[x.n - 1];
          return e && e.what ? Object.assign({}, x, { what: e.what, out: e.out || x.out }) : x;
        });
      if (o.w) {
        for (const k of ['title', 'who']) if (o.w[k]) put[k] = o.w[k];
        if (o.step && o.w.what) put.step = Object.assign({}, o.step, { what: o.w.what });
      }
      return Object.assign({}, o, put, { foreign: abroad(S) && !(put.title && (put.wrong || !o.wrong)) });
    };
    const mine_ = (p) => (p ? Object.assign({}, p, near(p.w, S.tongue)) : p),
      en = (o) => (o.foreign ? ' ' + S.say('pEn') : '');
    const say = (k, v) => S.say(k, v),
      dot = (s) => (/[.!?\u2026]$/.test(s) ? s : s + '.'),
      told = (s) =>
        abroad(S)
          ? String(s || '').replace(/\(link(?: (\d{1,3}))?\)/g, (m, n) =>
              say('pLinkN', { n: n || '' }).replace(' )', ')'),
            )
          : s,
      line = (k, v, act) => ({ t: say(k, v), act }),
      some = (l, all) => {
        const n = (all || l.length) - Math.min(l.length, 6),
          names = l
            .slice(0, 6)
            .map((x) => x.name)
            .join(', ');
        return n > 0 ? say('e_and', { names, n }) : names;
      };
    // a question that somebody found somewhere and that is not their own trouble
    const from = (o) => ({ host: o.found.host, year: String(o.found.since || '').slice(0, 4) });
    const hub = (u) => /^https:\/\/github\.com\//.test(u || ''),
      link = (l) => ({ t: say('pLink'), href: l.url, a: l.host }),
      step = (x) => (x.n === 0 ? say('pFirst') : x.what),
      brought = (o) =>
        o.found
          ? o.mine
            ? say('pFoundMe', from(o))
            : o.finder
              ? say('pFound', Object.assign({ name: o.finder.name }, from(o)))
              : say('pFoundGone', from(o))
          : o.mine
            ? say('pByMe')
            : o.finder
              ? say('pBy', { name: o.finder.name })
              : say('pByGone');
    const mark = (x) =>
      x.mark === 'checked'
        ? say('pChecked')
        : x.mark === 'wrong'
          ? say('pWrong')
          : x.mark === 'known'
            ? say('pKnownYes')
            : x.kind === 'failed'
              ? say('pFailed')
              : x.kind === 'half'
                ? say('pHalf')
                : say('pUnchecked');
    const live = (o) => ['new', 'open', 'sleeping'].includes(o.state),
      what = (o) => ({ what: o.title, id: o.id });

    const num = (k, x, v) => say(x.n === 0 ? k + '0' : k, Object.assign({ n: x.n, what: step(x) }, v));
    // the one thing that a person can do here now, with its minutes: { do, t the words, x what it is about }. held: the step they have taken.
    // The one who brought it hears what waits for their word and who is at it; a result that waits goes before a step
    // What it is, the server says (problems.js, next), so that the page and the AI name the same thing
    function now(o, held) {
      const N = o.next || {};
      if (!live(o)) return { do: '', t: '' };
      if (held)
        return {
          do: 'held',
          t:
            held.step === undefined
              ? say('pCame', { what: o.title })
              : say('pYours', { what: held.step === 0 ? say('pFirst') : held.what }),
        };
      if (o.mine) {
        const l = (o.results || []).filter(
          (r) => r.kind !== 'failed' && r.mark !== 'wrong' && !(r.who && o.finder && r.who.id === o.finder.id),
        );
        return {
          do: 'mine',
          x: l[l.length - 1],
          t: l.length
            ? say('pMineWait', { n: l.length })
            : o.working
              ? say('pMineOn', { n: o.working })
              : say(o.found ? 'pMineFound' : 'pMine'),
        };
      }
      if (N.do === 'try' && o.trial)
        return {
          do: 'try',
          x: o.trial,
          t: o.trial.who ? say('pTryNow', { name: o.trial.who.name }) : say('pNowCheck'),
        };
      const f = N.do === 'take' && ((o.steps || []).find((s) => s.n === N.n) || o.step);
      return f
        ? { do: 'take', x: f, t: say('pNow', { n: f.min || 10, what: step(f) }) }
        : { do: N.do === 'end' ? 'end' : 'busy', t: say(N.do === 'end' ? 'pAllDone' : 'pBusy') };
    }
    const res = (x) =>
        say(x.who ? 'pRes' : 'pResGone', { name: x.who ? x.who.name : '', text: told(x.text), mark: mark(x) }),
      look = (o) => (o.looks ? say('pOneLooked') : o.house ? say('pHouse') : say('pNoLookYet'));
    // o: what /api/world/problem?id=r12 says; s: { chat: an AI is connected, me: the id of the player, pick: what they have taken }
    // First what it is, whom it helps, what is wrong, and the one thing to do with its button; everything else stands under "More"
    function card(o, s) {
      s = s || {};
      o = local(o);
      if (o.state === 'hidden' || o.state === 'gone')
        return {
          kind: 'problem',
          title: say('pRests'),
          who: '',
          text: [say('pHidden')],
          more: [],
          lines: [],
          buttons: [],
          links: [],
        };
      const held = s.pick && s.pick.problem && s.pick.task === o.id && s.pick.step !== undefined ? mine_(s.pick) : null,
        text = [],
        more = [],
        l = [],
        buttons = [],
        links = [],
        names = o.helpers || [],
        over = o.state === 'solved' || o.state === 'known',
        can = live(o) && !o.mine,
        n = now(o, held),
        about = Object.assign(what(o), { n: (n.x || {}).n, name: ((n.x || {}).who || {}).name || '' });
      if (o.state === 'solved') {
        const e = o.end || {};
        text.push(e.who ? say('pEnd', { name: e.who.name }) : say('pEndGone'));
        if (e.text) text.push(e.text);
        if (e.link) text.push(link(e.link));
      } else if (o.state === 'known') {
        text.push(say('pKnown'));
        if (o.link) text.push(link(o.link));
      } else if (o.state === 'back') text.push(o.why ? say('pBack', { text: o.why }) : say('pBackMe'));
      else if (o.state === 'closed') text.push(say('pClosed', { text: o.why || '' }));
      // what somebody built for a result, with the way to it
      const built = (x) => (x && x.thing ? [{ go: 'thing:' + x.n, t: say('pThing', { what: x.thing.name }) }] : []),
        front = n.x && ['try', 'mine'].includes(n.do) ? n.x.n : over && o.end ? o.end.res : undefined,
        shown = (o.results || []).find((e) => e.n === front);
      if (n.do === 'mine' && n.x) {
        text.push({ clip: res(n.x) });
        more.push(o.wrong);
      } else text.push({ clip: o.wrong });
      text.push(...built(shown)); // they know their trouble, what is new is the result
      // under "More": where it stands, when it is solved and who says so, the steps, what came out with the names of those who sent and tried it, what was known
      more.push(
        [brought(o), o.state === 'new' ? look(o) : o.state === 'sleeping' ? say('pSleep') : '']
          .filter(Boolean)
          .join(' '),
        dot(say('pSolvedWhen', { what: o.solved })) + (JUDGE[o.by] ? ' ' + say(JUDGE[o.by]) : ''),
      );
      if (o.working && n.do !== 'mine') more.push(say('pOn', { n: o.working }));
      if (o.found && live(o)) more.push(say(o.found.to === 'asker' ? 'jToAsker' : 'jToFolder'));
      if (names.length) more.push(say(over ? 'pDid' : 'pHelpers', { names: some(names) }));
      else if (can) more.push(say('pNobody'));
      if (can) text.push(say(s.gift ? 'pWorldGift' : 'pWorld'));
      if (o.land && live(o)) text.push(say(o.solo ? 'pPrizeSolo' : 'pPrize', { n: o.land }));
      else if (o.lands === 'wait') text.push(say(o.solo ? 'pPrizeSoloWait' : 'pPrizeWait', { n: o.land }));
      else if (o.lands === 'paid') text.push(say('pPrizePaid'));
      else if (o.lands === 'no') text.push(say('pPrizeNo'));
      if (o.coins && live(o)) text.push(say('pCoins', { coins: say('w_coins', { n: o.coins }) }));
      if (!o.place && live(o) && !o.found) more.push(say('pNoBoard'));
      for (const x of o.steps || [])
        more.push(
          x.done
            ? num('pStepDone', x)
            : x.taken && x.taken.name
              ? num('pStepTaken', x, { name: x.taken.name })
              : num('pStep', x),
        );
      for (const x of (o.results || []).slice(-12)) {
        const ok = x.checks.filter((c) => c.same && c.who).map((c) => c.who);
        more.push({ clip: res(x) });
        if (ok.length) more.push(say('pResBy', { names: some(ok) }));
        for (const c of x.checks.filter((e) => !e.same && e.who).slice(-3))
          more.push({ clip: say('pResNot', { name: c.who.name, text: told(c.how) }) });
        if (x !== shown) more.push(...built(x));
        for (const e of (x.links || []).slice(0, 3)) more.push(link(e));
        if (hub(x.git)) more.push({ t: say('pLink'), href: x.git, a: 'github.com' });
      }
      if (o.known) more.push(say('pKnew', { text: o.known }));
      for (const e of o.links || []) more.push(link(e));
      if (hub(o.git)) more.push({ t: say('pLink'), href: o.git, a: 'github.com' });
      if (held) {
        l.push(line('c_p_go', what(o), { problem: o.id }));
        buttons.push({ id: 'leave', t: say('tLeave') });
      } else if (o.mine) l.push(line('c_p_mine', what(o), { problem: o.id }));
      else if (n.do === 'try') {
        buttons.push({
          id: s.chat ? 'try' : 'tryConnect',
          t: about.name ? say('pTry', { name: about.name }) : say('pTryAny'),
          hot: 1,
          say: say('c_p_try', about),
        });
        if (s.chat) l.push(line('c_p_try', about, { problem: o.id }), line('c_p_help', what(o), { problem: o.id }));
      } else if (can && s.chat) {
        if (n.do === 'take') buttons.push({ id: 'take', t: say('tTake'), hot: 1 });
        l.push(line('c_p_help', what(o), { problem: o.id }));
      } else if (can) buttons.push({ id: 'takeConnect', t: say('tTakeConnect'), hot: 1 });
      if (can && s.chat && !held && o.state === 'new' && !o.looked)
        l.push(line('c_p_look', what(o), { problem: o.id }));
      if (o.place) links.push({ id: 'board', t: say('pBoard') });
      links.push({ id: 'link', t: say('pShare') });
      if (s.chat && !o.mine) links.push({ id: 'report', t: say('report') });
      return {
        kind: 'problem',
        fold: 1,
        over: over ? 1 : 0,
        title: o.title,
        who: say(WHOSE[o.state] || 'pWhose', { who: o.who }) + en(o),
        fact: n.t,
        text,
        quote: o.own ? [o.mine || !o.finder ? say('pOwnWords') : say('pOwn', { name: o.finder.name }), o.own] : null,
        more,
        lines: l,
        buttons,
        links,
        or: can && s.chat && !held && buttons.length ? say('tOr') : '',
      };
    }
    // one row of the list: whose trouble, what one can do in ten minutes, who already helps
    function row(o) {
      o = local(o);
      const dim = [
        brought(o),
        o.helpers && o.helpers.length
          ? say(o.state === 'solved' ? 'pDid' : 'pHelpers', { names: some(o.helpers, o.helped) })
          : '',
        o.working ? say('pOn', { n: o.working }) : '',
        o.coins && live(o) ? say('pCoinsRow', { coins: say('w_coins', { n: o.coins }) }) : '',
      ]
        .filter(Boolean)
        .join(' ');
      const p =
        o.state === 'solved'
          ? ''
          : o.trial && !o.mine
            ? o.trial.who
              ? say('pTryNow', { name: o.trial.who.name })
              : say('pNowCheck')
            : o.state === 'new' && !o.mine
              ? o.looks
                ? say('pOneLooked')
                : o.house
                  ? say('pHouse')
                  : say('pNoLook')
              : live(o) && !o.mine
                ? now(o).t
                : o.step
                  ? say('pNow', { n: o.step.min || 10, what: step(o.step) })
                  : live(o)
                    ? say('pBusy')
                    : '';
      return {
        id: o.id,
        title: o.title,
        who: say(WHOSE[o.state] || 'pWhose', { who: o.who }) + en(o),
        text: p,
        dim,
        b: say(live(o) && !o.mine ? 'pOpen' : 'pSee'),
      };
    }
    // the card after "I take it", and the line at the top as long as the step is mine
    const taken = (o) => ({
        kind: 'taken',
        title: say('tookHead'),
        who: '',
        text: [say('tookText') + ' ' + say('pTill')],
        lines: [line('c_go', {}, { problem: o.id })],
        buttons: [],
        links: [{ id: 'leave', t: say('tLeave') }],
      }),
      chip = (q, p = mine_(q)) =>
        p.step === undefined
          ? say('pCame', { what: p.title })
          : say('pTook', { what: p.step === 0 ? say('pFirst') : p.what });
    // does a problem fit the words somebody typed into the search
    const fits = (o, find) =>
      !find ||
      find
        .toLowerCase()
        .split(/\s+/)
        .every((w) =>
          [
            o.title,
            o.who,
            o.w && o.w.title,
            o.w && o.w.who,
            o.w && o.w.what,
            o.finder && o.finder.name,
            o.step && o.step.what,
            o.id,
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase()
            .includes(w),
        );
    return { card, row, taken, chip, fits, now, local };
  }
  const WHOSE = { solved: 'pWhoseDone', known: 'pWhoseDone', closed: 'pWhoseWas' },
    JUDGE = { count: 'pJudgeCount', asker: 'pJudgeAsker', repeat: 'pJudgeRepeat', official: 'pJudgeOfficial' };

  // o: { S, app, open(card, ctx), close(), wish(text, task), hint(text, ms), here(): is an AI connected, tasks(): the problems of the game's own characters, task(t): their card, facts(t): what stands on it }
  function page(o) {
    const { S, app } = o,
      C = cards(S),
      $ = (id) => document.getElementById(id),
      el = (tag, cls, text) => {
        const e = document.createElement(tag);
        if (cls) e.className = cls;
        if (text) e.textContent = text;
        return e;
      },
      me = () => (app.me && !app.me.guest ? app.me : null);
    const get = (id) => app.get('problem?id=' + encodeURIComponent(id)),
      life = () => ({
        chat: o.here(),
        gift: !app.me || !app.me.land || !!app.me.land.gift,
        me: (me() || {}).id,
        pick: (app.me && app.me.pick) || null,
      });
    let turnN = 0;
    async function open(id, a) {
      const n = ++turnN;
      let c;
      try {
        c = await get(id);
      } catch (e) {
        return null;
      }
      if (n !== turnN) return c;
      o.open(C.card(c, life()), { prob: c, a });
      return c;
    }
    // the board with its tower: the taller it is, the further away the eye stands
    // free: how much of the picture, from the top, the open card leaves; the board stands in the middle of that
    const show = (c, free = 1) => {
        const k = Math.min(12, (c.steps || []).length),
          tall = innerWidth < innerHeight,
          d = (tall ? 30 : 23) + k * 1.4;
        if (c.place)
          app.look(
            c.place.x + (tall ? 0 : 0.5),
            c.place.z + (tall ? 3 : 2) - k * 0.55 + (tall ? Math.max(0, 0.62 - free) * d * 0.5 : 0),
            d,
            c.place.lv,
          );
      },
      over = () => innerWidth < 721 || innerWidth < innerHeight;
    // the buttons of the card; true: it was one of ours
    async function act(id, e, x) {
      const c = x.prob,
        url = `${location.origin}/world/?problem=${c.id}`;
      if (id === 'board') {
        const at = c.place;
        if (over()) o.close();
        if (at) show(c);
      } else if (id.startsWith('thing:')) {
        const r = c.results.find((q) => 'thing:' + q.n === id),
          t = r && r.thing;
        if (over()) o.close();
        if (t) app.look(t.x + 0.5, t.z + 3, innerWidth < innerHeight ? 32 : 24, t.lv);
      } else if (id === 'link') app.copy(url, e, S.pShare);
      else if (id === 'report') window.TELL.report(e, c.id);
      else if (id === 'try' || id === 'tryConnect') {
        const t = C.card(c, life()).buttons.find((b) => b.say);
        if (id === 'try') app.copy(t.say, e);
        else o.wish(t.say, c.id);
      } else if (id === 'takeConnect') o.wish(S.say('c_p_came', { what: C.local(c).title, id: c.id }), c.id);
      else if (id === 'take' || id === 'leave') await choose(id, c, e);
    }
    async function choose(id, c, e) {
      if (e) e.disabled = true;
      let r;
      try {
        r = await app.post('pick', id === 'take' ? { problem: c.id } : { leave: 1 });
      } catch (err) {
        if (e && err.status < 500) e.textContent = err.message;
        else if (e) e.disabled = false;
        return;
      }
      if (id === 'leave') {
        o.close();
        return app.mine();
      }
      await app.mine();
      o.open(
        r && r.pick && r.pick.step === undefined && r.note ? Object.assign(C.taken(c), { text: [r.note] }) : C.taken(c),
        { prob: c },
      );
      return 0;
    }
    // the line at the top: my step. It went away: a result was sent, or it was put aside, and the board says which
    function turn(p, box) {
      const t = el('button', 'what', C.chip(p));
      t.type = 'button';
      t.onclick = () => open(p.task);
      box.className = '';
      box.replaceChildren(t);
      box.hidden = false;
    }
    async function ended(id) {
      let c;
      try {
        c = await get(id);
      } catch (e) {
        return;
      }
      const m = me(),
        sent = m && c.last && c.last.who && c.last.who.id === m.id && c.last.k === 'result';
      if (sent || c.aside) o.hint(sent ? S.pSent : S.tAside, 8000);
      /* solved, three days over or taken elsewhere: nobody put it aside */ if (
        o.card() &&
        o.card().ctx.prob &&
        o.card().ctx.prob.id === id &&
        sent
      )
        open(id);
    }

    // ---------- the list "Who needs help" in the window of the worlds: problems of people and the problems the game's own characters ask about ----------
    let kept = null,
      all = false;
    const load = async () => {
      try {
        kept = await app.get('problem?lang=' + encodeURIComponent(S.tongue || 'en'));
      } catch (e) {
        kept = kept || { list: [], solved: [] };
      }
      return kept;
    };
    function row(box, r, f, cls) {
      const d = el('div', 'w' + (cls ? ' ' + cls : '')),
        t = el('div');
      t.append(el('h3', '', r.title));
      if (r.who) t.append(el('p', '', r.who));
      if (r.text) t.append(el('p', 'now', r.text));
      if (r.dim) t.append(el('p', 'dim', r.dim));
      const b = el('button', '', r.b);
      b.type = 'button';
      b.onclick = f;
      d.append(t, b);
      box.append(d);
    }
    const head = (box, t) => box.append(el('h3', 'w-head', t));
    // the sentence for somebody who knows a problem: with an AI it is copied, without one it goes along with the line that connects it
    function know(box) {
      const p = el('p', 'know', S.pKnow),
        l = el('div', 'line'),
        t = el('span', '', S.say('c_p_new')),
        b = el('button', '', o.here() ? S.copy : S.ask);
      b.type = 'button';
      b.onclick = () => (o.here() ? app.copy(S.say('c_p_new'), b) : o.wish(S.say('c_p_new')));
      l.append(t, b);
      box.append(p, l);
    }
    function draw(box, find) {
      box.textContent = '';
      const L = kept || { list: [], solved: [] },
        own = L.list.filter((e) => C.fits(e, find)),
        open1 = own.filter((e) => e.state !== 'new' && e.state !== 'back' && e.state !== 'known'),
        fresh = own.filter((e) => e.state === 'new' || (e.mine && e.state === 'back')),
        games = o.tasks().filter((t) => {
          const f = !t.quiet && o.facts(t);
          return f && !f.over && C.fits({ title: f.title, who: f.who }, find);
        }),
        done = [...L.solved.filter((e) => C.fits(e, find)), ...own.filter((e) => e.state === 'known')],
        whole = all || !!find,
        go = (e) => () => open(e.id);
      const cut = (l, n) => (whole ? l : l.slice(0, n)),
        a = cut(open1, SHOW),
        b = cut(fresh, NEW),
        g = cut(games, open1.length ? 2 : GAME),
        rest = open1.length - a.length + fresh.length - b.length + games.length - g.length + (whole ? 0 : done.length);
      if (find && !open1.length && !fresh.length && !games.length && !done.length) return;
      head(box, S.pHelp);
      for (const e of a) row(box, C.row(e), go(e));
      if (b.length) {
        head(box, S.pNew);
        for (const e of b) row(box, C.row(e), go(e), 'fresh');
      }
      if (g.length) {
        if (a.length || b.length) head(box, S.pGames);
        for (const t of g) {
          const f = o.facts(t);
          row(box, { title: f.title, who: f.who, text: f.fact, b: S.pOpen }, () => o.task(t));
        }
      }
      /* real people first, then the characters of the game */ if (whole && done.length) {
        head(box, S.pSolvedHead);
        for (const e of done) row(box, C.row(e), go(e));
      }
      if (rest > 0) {
        const m = el('button', 'link', S.say('pAll', { n: rest }));
        m.type = 'button';
        m.onclick = () => {
          all = true;
          draw(box, find);
        };
        box.append(m);
      }
      if (!find) know(box);
    }
    // box: a place in the window that belongs to this list alone; it is filled at once with what is known and again when the answer comes
    let drawn = 0;
    async function list(box, find) {
      const n = ++drawn;
      if (!find) all = false;
      if (kept) draw(box, find);
      await load();
      if (n === drawn && box.isConnected) draw(box, find);
    }

    // /world/?problem=r12 : the board and the card for anybody, also without an AI. A visitor who connects one afterwards came for this
    async function came() {
      const m = /[?&]problem=(r\d{1,9})(?:&|$)/.exec(location.search);
      if (!m) return null;
      let c;
      try {
        c = await get(m[1]);
      } catch (e) {
        return null;
      }
      o.open(C.card(c, life()), { prob: c });
      const e = document.getElementById('card').getBoundingClientRect();
      show(c, e.width > innerWidth * 0.8 ? e.top / innerHeight : 1);
      return c;
    }
    return { open, act, turn, ended, list, came, C };
  }
  return { cards, page, near, sign };
});
