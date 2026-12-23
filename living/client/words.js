// Every word the page says. English is the language of the game (lang/en.json); every other language is made by players:
// they say to their chat "translate Million Moves into my language", the chat sends the words, the server keeps them.
// Names and phrases of players are shown as they wrote them. The page itself (app.js) starts when its words are here.
(function () {
  'use strict';
  const q = new URLSearchParams(location.search).get('lang'), keep = (v) => { try { if (v) localStorage.setItem('mm-lang', v); return localStorage.getItem('mm-lang'); } catch (e) { return v; } };
  const code = (/^[a-z]{2,3}(-[a-z0-9]{1,8}){0,3}$/i.test(q || '') ? keep(q) : keep()) || 'en', get = (u) => fetch(u).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const run = (src) => { const s = document.createElement('script'); s.src = src; document.body.append(s); };

  function build(en, D, lang) {
    let rule; try { rule = new Intl.PluralRules(lang); } catch (e) { rule = new Intl.PluralRules('en'); }
    // a word may be one sentence or its forms by number: {"one": "{n} coin", "few": ..., "other": "{n} coins"}
    const raw = (k, n) => { let v = D[k] || en[k] || ''; if (typeof v === 'object') v = v[rule.select(Number(n) || 0)] || v.other || en[k].other || ''; return v; };
    const say = (k, v) => raw(k, v && v.n).replace(/\{([a-z]+)\}/g, (m, x) => (v && v[x] !== undefined ? v[x] : '')), html = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    // a line of the news: the values come already safe from the page, the sentence of the translator is made safe here
    const news = (k, v) => html(raw(k, v.n)).replace(/\{([a-z]+)\}/g, (m, x) => (x === 'who' ? `<i>${v.who}</i>` : v[x] !== undefined ? v[x] : ''));
    const S = {}, f = {}, mine = {}; for (const k of Object.keys(en)) if (typeof en[k] === 'string' && !k.startsWith('npc:')) S[k] = raw(k);
    const pc = (x) => ((x || 0) * 100).toFixed(2), actor = (e, n) => (e.hero ? e.who : n === 'grab' ? e.by : [e.by, e.who].filter(Boolean).join(', '));
    for (const k of Object.keys(en)) if (k.startsWith('f_') && k !== 'f_make_in') { const n = k.slice(2); f[n] = (e) => news(n === 'make' && e.to ? 'f_make_in' : k, Object.assign({}, e, n === 'found' || n === 'grab' ? { who: actor(e, n) } : null, e.share === undefined ? null : { share: pc(e.share) })); }
    for (const k of Object.keys(en)) if (k.startsWith('mine_')) mine[k.slice(5)] = (e) => say(k, e);
    const npc = {}; for (const k of Object.keys(en)) if (k.startsWith('npc:') && D[k]) npc[k.slice(4)] = D[k];
    return Object.assign(S, { f, mine, npc, say, let: { all: raw('let_all'), friends: raw('let_friends'), nobody: raw('let_nobody') },
      pop: (p, g) => [say('players', { n: p }), say('guests', { n: g })].join(', '), lvl: (n) => (n > 0 ? say('lvl_sky', { n }) : n < 0 ? say('lvl_under', { n: -n }) : raw('lvl_ground')), worth: (n) => say('worth', { n }),
      cellar: (t) => say('cellar', { n: t.n, share: pc(t.share) }) + (t.by ? ' · ' + t.by : ''), barrels: (n) => say('barrels', { n }), task: { title: raw('task_title'), asks: raw('task_asks'), truth: raw('task_truth'), how: raw('task_how'), src: raw('task_src') },
      hid: (what, coins) => say('hid', { what, coins }), hand: (what) => say('hand', { what }), ground: (what) => say('ground', { what }), lh: (who) => say('lh', { who }), ctext: (url) => say('ctext', { url }), sready: (who) => say('sready', { who }), inside: (n) => say('inside', { n }), wfound: (n, all) => (all > n ? say('w_found_of', { n, all }) : say('w_found', { n })), wall: (n) => say('w_all', { n }), wvisits: (n) => say('w_visits', { n }), person: (p) => say('person', { coins: p.coins, n: p.found }) });
  }

  // the list of languages behind the button with the short name of the language
  function menu(S, list, lang) {
    const b = document.getElementById('lang'), box = document.getElementById('langs'), into = document.getElementById('langs-in'); if (!b || !box) return;
    b.textContent = lang.slice(0, 2).toUpperCase(); b.title = S.language; b.setAttribute('aria-label', S.language); document.getElementById('langs-h').textContent = S.language;
    const go = (c) => { keep(c); const u = new URL(location.href); u.searchParams.delete('lang'); if (u.href === location.href) location.reload(); else location.replace(u.href); };
    into.replaceChildren(...list.map((l) => { const a = document.createElement('button'); a.type = 'button'; a.lang = l.code; a.setAttribute('aria-pressed', String(l.code === lang)); a.textContent = l.name + (l.share < 1 ? ` ${Math.floor(l.share * 100)} %` : ''); if (l.by.length) a.title = S.say('lang_by', { who: l.by.join(', ') }); a.onclick = () => go(l.code); return a; }));
    const p = document.createElement('p'); p.className = 'dim'; p.textContent = S.lang_add; into.append(p); b.onclick = () => { box.hidden = !box.hidden; }; for (const x of box.querySelectorAll('[data-close]')) x.onclick = () => { box.hidden = true; };
    // the first visit of a person whose own language is ready here: one quiet hint, never a language they did not choose
    const own = String(navigator.language || '').slice(0, 2).toLowerCase(), l = list.find((e) => e.code.slice(0, 2) === own && e.share > .6); let seen = 1; try { seen = localStorage.getItem('mm-lang-seen'); localStorage.setItem('mm-lang-seen', '1'); } catch (e) { void e; } if (l && lang === 'en' && own !== 'en' && !seen) box.hidden = false;
  }

  (async () => {
    const [en, list, D] = await Promise.all([get('lang/en.json'), get('/api/world/words'), code === 'en' ? null : get('/api/world/words/' + code)]), lang = D ? code : 'en';
    document.documentElement.lang = lang; document.documentElement.dir = /^(ar|he|fa|ur|yi|dv|ps|sd|ug)\b/.test(lang) ? 'rtl' : 'ltr';
    window.WORDS = build(en || {}, D || {}, lang); menu(window.WORDS, list || [{ code: 'en', name: 'English', share: 1, by: [] }], lang); run('app.js');
  })();
})();
