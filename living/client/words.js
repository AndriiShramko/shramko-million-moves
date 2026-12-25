// Every word the page says. English is the language of the game (lang/en.json); every other language is made by players:
// they say to their chat "translate Million Moves into my language", the chat sends the words, the server keeps them.
// Names and phrases of players are shown as they wrote them. The page itself (app.js) starts when its words are here.
(function () {
  'use strict';
  const q = new URLSearchParams(location.search).get('lang'),
    keep = (v) => {
      try {
        if (v) localStorage.setItem('mm-lang', v);
        return localStorage.getItem('mm-lang');
      } catch (e) {
        return v;
      }
    };
  // the language of the page: 1. the one the person chose (?lang= or the language button, kept in this browser), 2. the one they chose
  // on the main site (cookie moves_lang), 3. the first language of the browser's own list that players have translated,
  // 4. English. Only a choice of the person is kept; the browser's language is asked again on every visit.
  const okCode = (v) => /^[a-z]{2,3}(-[a-z0-9]{1,8}){0,3}$/i.test(v || ''),
    site = (/(?:^|;\s*)moves_lang=([a-z]{2,3})(?:;|$)/.exec(document.cookie) || [])[1];
  const chosen = (okCode(q) ? keep(q) : keep()) || site || '',
    get = (u) =>
      fetch(u)
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null);
  const browser = (list) => {
    const ready = (list || []).filter((e) => e.share >= 0.5),
      langs = (
        navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || '']
      ).map((x) => String(x).toLowerCase());
    for (const b of langs) {
      const l =
        ready.find((e) => e.code.toLowerCase() === b) ||
        ready.find((e) => e.code.toLowerCase().split('-')[0] === b.split('-')[0]);
      if (l) return l.code;
    }
    return 'en';
  };
  const run = (src, then) => {
    const s = document.createElement('script');
    s.src = src;
    if (then) s.onload = then;
    document.body.append(s);
  };
  // the question about statistics and what follows a yes are one file with the main site (site/public/stat.js); a world without that site plays on without it. first: the address before entry.js takes a key out of it; stat.js gives nothing of it away but the words of a link (utm_*)
  const first = location.href,
    stat = (lang) =>
      run('/stat.js', () => {
        if (window.MMStat)
          window.MMStat.begin({
            page: 'world',
            lang,
            href: first,
            more: `/${/^(es|pl|ru)$/.test(lang) ? lang : 'en'}/privacy/`,
            put: (box) => document.getElementById('bar').prepend(box),
          });
      });

  function build(en, D, lang) {
    let rule;
    try {
      rule = new Intl.PluralRules(lang);
    } catch (e) {
      rule = new Intl.PluralRules('en');
    }
    // a word may be one sentence or its forms by number: {"one": "{n} coin", "few": ..., "other": "{n} coins"}
    const raw = (k, n) => {
      let v = D[k] || en[k] || '';
      if (typeof v === 'object') v = v[rule.select(Number(n) || 0)] || v.other || en[k].other || '';
      return v;
    };
    // a treasure that nobody has given a name has one in the language of the page
    const own = (x) => (x === 'treasure chest' ? raw('chest') : x);
    // a sentence for an AI: the names and titles in it are words of others, they stand in quotes and can not close them
    const mild = (k, v) =>
      v && k.startsWith('c_') && k !== 'c_wish'
        ? Object.fromEntries(
            Object.entries(v).map(([x, s]) => [
              x,
              typeof s === 'string' ? s.replace(/["“”„«»]/g, '’').replace(/\s+/g, ' ') : s,
            ]),
          )
        : v;
    const say = (k, u) => {
        const v = mild(k, u);
        return raw(k, v && v.n).replace(/\{([a-z]+)\}/g, (m, x) => (v && v[x] !== undefined ? own(v[x]) : ''));
      },
      html = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    // a line of the news: the values come already safe from the page, the sentence of the translator is made safe here
    const news = (k, v) =>
      html(raw(k, v.n)).replace(/\{([a-z]+)\}/g, (m, x) =>
        x === 'who' ? `<i>${v.who}</i>` : v[x] !== undefined ? (own(v[x]) === v[x] ? v[x] : html(own(v[x]))) : '',
      );
    const S = {},
      f = {},
      mine = {};
    for (const k of Object.keys(en)) if (typeof en[k] === 'string' && !k.startsWith('npc:')) S[k] = raw(k);
    // a stranger did it with a line of that player: the sentence says so, and names nobody else for it. A world that was put back: when, what is gone, what stands there again
    const other = (e, w) =>
        e.not ? Object.assign({}, e, { who: raw('f_not').replace('{who}', () => w || e.who) }) : e,
      turned = (e) =>
        news(e.undo ? 'f_turned_undo' : 'f_turned', e) +
        (e.gone ? ' ' + news('f_turned_gone', e) : '') +
        (e.came ? ' ' + news('f_turned_came', e) : '');
    const pc = (x) => ((x || 0) * 100).toFixed(2),
      actor = (e, n) => (e.hero ? e.who : n === 'grab' ? e.by : [e.by, e.who].filter(Boolean).join(', '));
    for (const k of Object.keys(en))
      if (k.startsWith('f_') && !['f_make_in', 'f_not', 'f_finds', 'f_cash_none'].includes(k)) {
        const n = k.slice(2);
        f[n] = (e) =>
          news(
            n === 'make' && e.to ? 'f_make_in' : n === 'cash' && !e.coins ? 'f_cash_none' : k,
            Object.assign(
              {},
              other(e),
              n === 'found' || n === 'grab' ? { who: actor(e, n) } : null,
              e.share === undefined ? null : { share: pc(e.share) },
            ),
          );
      }
    for (const k of Object.keys(en))
      if (k.startsWith('mine_'))
        mine[k.slice(5)] = (e) =>
          say(
            k === 'mine_prize' && !e.n && e.wait
              ? 'mine_prizewait'
              : k === 'mine_prizeno' && e.problem
                ? 'mine_prizenot'
                : k === 'mine_prizelate' && e.once
                  ? 'mine_prizeonce'
                  : k,
            e,
          );
    f.turned = turned;
    const found = f.found;
    f.found = (e) => (e.times > 1 ? news('f_finds', Object.assign({}, e, { who: actor(e, 'found') })) : found(e));
    for (const t of ['left', 'withdrawn'])
      mine[t] = (e) => say(`mine_${t}${e.own ? '_own' : ''}${t === 'withdrawn' && e.n > 1 ? '_n' : ''}`, e);
    mine.coins = (e) => say(e.not ? 'mine_coins_not' : 'mine_coins', e);
    mine.won = (e) => say('mine_won', Object.assign({}, e, { n: e.coins }));
    mine.fixed = (e) => say(e.who ? 'mine_fixed_by' : 'mine_fixed', e);
    // what a letter brought: fields, or fields that wait for room, or coins
    const gain = (e) => {
      if (e.nos) return e.n ? say('mp_land', { n: say('w_fields', { n: e.n }) }) : raw('mp_wait');
      return e.coins ? say('mp_got', { coins: say('w_coins', { n: e.coins }) }) : '';
    };
    // news of a problem that I brought or helped with; when it is solved, the line says what my part was
    // short: for the bell, without the words of others, which are often in another language
    mine.problem = (e, short) =>
      en['mp_' + e.what]
        ? say('mp_' + e.what, {
            who: e.who || '',
            what: ((window.PROBLEMS && window.PROBLEMS.near(e.w, lang)) || {}).title || e.title || '',
            text: short ? '' : e.text || '',
            coins: e.coins ? say('w_coins', { n: e.coins }) : '',
            gain: gain(e),
            did:
              (e.did || [])
                .map((d) => raw('pd_' + d))
                .filter(Boolean)
                .join(', ') || raw('pd_there'),
          })
            .trim()
            .replace(short ? /\s*[:：]$/ : /$^/, '')
            .replace(e.tower ? /([^.!?\u2026])$/ : /$^/, '$1.') + (e.tower ? ' ' + raw('mp_tower') : '')
        : '';
    const npc = {};
    for (const k of Object.keys(en)) if (k.startsWith('npc:') && D[k]) npc[k.slice(4)] = D[k];
    return Object.assign(S, {
      f,
      mine,
      npc,
      say,
      tongue: lang || 'en',
      let: { all: raw('let_all'), friends: raw('let_friends'), nobody: raw('let_nobody') },
      pop: (p, g) => [say('players', { n: p }), say('guests', { n: g })].join(', '),
      lvl: (n) => (n > 0 ? say('lvl_sky', { n }) : n < 0 ? say('lvl_under', { n: -n }) : raw('lvl_ground')),
      worth: (n) => say('worth', { n }),

      hid: (what, coins) => say('hid', { what, coins, n: coins }),
      hand: (what) => say('hand', { what }),
      ground: (what) => say('ground', { what }),
      lh: (who) => say('lh', { who }),
      ctext: (url) => say('ctext', { url }),
      sready: (who) => say('sready', { who }),
      inside: (n) => say('inside', { n }),
      wfound: (n, all) => (all > n ? say('w_found_of', { n, all }) : say('w_found', { n })),
      wall: (n) => say('w_all', { n }),
      wvisits: (n) => say('w_visits', { n }),
    });
  }

  // the list of languages behind the button with the short name of the language
  function menu(S, list, lang) {
    const b = document.getElementById('lang'),
      box = document.getElementById('langs'),
      into = document.getElementById('langs-in');
    if (!b || !box) return;
    b.textContent = lang.slice(0, 2).toUpperCase();
    b.title = S.language;
    b.setAttribute('aria-label', S.language);
    document.getElementById('langs-h').textContent = S.language;
    const go = (c) => {
      keep(c);
      const u = new URL(location.href);
      u.searchParams.delete('lang');
      if (u.href === location.href) location.reload();
      else location.replace(u.href);
    };
    into.replaceChildren(
      ...list.map((l) => {
        const a = document.createElement('button');
        a.type = 'button';
        a.lang = l.code;
        a.setAttribute('aria-pressed', String(l.code === lang));
        a.textContent = l.name + (l.share < 1 ? ` ${Math.floor(l.share * 100)} %` : '');
        if (l.by.length) a.title = S.say('lang_by', { who: l.by.join(', ') });
        a.onclick = () => go(l.code);
        return a;
      }),
    );
    const p = document.createElement('p');
    p.className = 'dim';
    p.textContent = S.lang_add;
    const ga = document.createElement('p');
    ga.className = 'dim';
    ga.dataset.consent = '';
    ga.hidden = true;
    into.append(p, ga);
    b.onclick = () => {
      box.hidden = !box.hidden;
    };
    for (const x of box.querySelectorAll('[data-close]'))
      x.onclick = () => {
        box.hidden = true;
      };
  }

  (async () => {
    const [en, list] = await Promise.all([get('lang/en.json'), get('/api/world/words')]),
      code = chosen || browser(list),
      D = code === 'en' ? null : await get('/api/world/words/' + code),
      lang = D ? code : 'en';
    document.documentElement.lang = lang;
    document.documentElement.dir = /^(ar|he|fa|ur|yi|dv|ps|sd|ug)\b/.test(lang) ? 'rtl' : 'ltr';
    window.WORDS = build(en || {}, D || {}, lang);
    menu(window.WORDS, list || [{ code: 'en', name: 'English', share: 1, by: [] }], lang);
    run('app.js');
    stat(lang);
  })();
})();
