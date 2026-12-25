// Something is broken, missing, or somebody has an opinion: the part of the page. It notices faults of the page by itself and tells the
// server short facts about them, never a text that a person typed, never a name, an address or a key in a fault. It shows something only
// when the page is really broken for the person: one calm line with one button. And it puts one small line, "Something wrong or missing?",
// to the end of the window of the chat, of the news and of the list of the worlds.
// It is loaded first, so that it also sees when the page itself does not start. quiet.js calls join() once: the only thread between them.
(function () {
  'use strict';
  const API = '/api/world/',
    MOST = 10,
    SLOW = 20000,
    own = window.fetch.bind(window),
    now = () => performance.now(),
    el = (tag, cls, text) => {
      const e = document.createElement(tag);
      if (cls) e.className = cls;
      if (text !== undefined) e.textContent = text;
      return e;
    };
  const kept = (k) => {
    try {
      return localStorage.getItem(k) || '';
    } catch (e) {
      return '';
    }
  };
  // when not even the words of the page came, it still has to be able to say this much
  const BARE = {
    en: {
      oops: 'Something is broken here. Tell your AI: "{what}"',
      oopsSay: 'Repair what is broken',
      oopsGuest: 'Something is broken here. Please load the page once more.',
      oopsLoad: 'Load again',
      copy: 'Copy',
      copied: 'Copied',
    },
    ru: {
      oops: 'Что-то сломалось у меня. Скажи своему ИИ: «{what}»',
      oopsSay: 'Почини, что сломалось',
      oopsGuest: 'Что-то сломалось у меня. Загрузи страницу ещё раз.',
      oopsLoad: 'Загрузить',
      copy: 'Скопировать',
      copied: 'Скопировано',
    },
  };
  const bare = BARE[/^ru/i.test(kept('mm-lang') || navigator.language || '') ? 'ru' : 'en'],
    word = (k) => {
      const v = window.WORDS && window.WORDS[k];
      return typeof v === 'string' ? v : bare[k];
    };
  let q = null,
    version = '',
    faults = [],
    timer = 0,
    sent = 0,
    good = now(),
    bad = 0,
    line = null,
    why = '',
    till = 0;

  // ---------- noticing ----------
  function note(k, m, at) {
    m = String(m || '').slice(0, 300);
    const old = faults.find((f) => f.k === k && f.m === m && f.at.split(':')[0] === at.split(':')[0]);
    if (old) old.n++;
    else {
      if (faults.length >= MOST) return;
      faults.push({ k, m, at, n: 1, told: 0 });
    }
    if (!timer) timer = setTimeout(send, old && old.told ? 60000 : 2500);
  }
  // only the page's own scripts: a mistake of an extension of the browser is not ours
  const place = (s) => {
    const r = new RegExp(
      `${location.origin.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/[^\\s:?#)]*?([\\w.-]+\\.js)(?:\\?[^\\s:)]*)?(?::(\\d+))?(?::(\\d+))?`,
    ).exec(String(s || ''));
    return r ? [r[1], r[2], r[3]].filter(Boolean).join(':') : '';
  };
  addEventListener('error', (e) => {
    const at = e.filename ? place(`${e.filename}:${e.lineno}:${e.colno}`) : '';
    if (at) note('script', e.message, at);
  });
  addEventListener('unhandledrejection', (e) => {
    const r = e.reason,
      at = r && r.stack ? place(r.stack) : '';
    if (
      at &&
      !r.status &&
      !/^(AbortError|NotAllowedError)$/.test(r.name) &&
      !/fetch|network|load failed/i.test(r.message)
    )
      note('script', r.message, at);
  });
  // every question to the server passes here: what was answered, and since when nothing is
  window.fetch = async (u, o) => {
    let p = '';
    try {
      const a = new URL(typeof u === 'string' ? u : u.url, location.href);
      p = a.origin === location.origin && a.pathname.startsWith(API) ? a.pathname.slice(API.length).split('/')[0] : '';
    } catch (e) {
      p = '';
    }
    if (!p) return own(u, o);
    const press = !!o && o.method === 'POST' && ['order', 'pick', 'report', 'invite'].includes(p);
    let r;
    try {
      r = await own(u, o);
    } catch (e) {
      if (e && e.name === 'AbortError') throw e;
      bad++;
      if (bad === 3) note('network', p, '');
      if (press) failed(p, 'no answer');
      throw e;
    }
    if (r.status >= 500) {
      bad++;
      if (press) failed(p, r.status);
      else note('refused', `${p} ${r.status}`, '');
    } else {
      if (bad > 2) {
        hello();
        if (timer) {
          clearTimeout(timer);
          send();
        }
      }
      bad = 0;
      good = now();
      if (press && why === 'button') calm('');
    }
    return r;
  };
  function failed(p, s) {
    note('button', `${p} ${s}`, '');
    till = now() + 45000;
    calm('button');
  }

  // ---------- telling the server ----------
  // the browser sends the cookie of the player by itself. Only a guest has a key that the page knows, and it goes in a header
  const guest = () => (q && q.app.guest ? q.app.guest() : {});
  async function post(l) {
    const b = { v: version || undefined, w: innerWidth, h: innerHeight, lang: navigator.language, l };
    const r = await own(API + 'fault', {
      method: 'POST',
      headers: Object.assign({ 'Content-Type': 'application/json' }, guest()),
      body: JSON.stringify(b),
    });
    if (!r.ok) throw new Error('http ' + r.status);
    const j = await r.json();
    if (!version) version = String(j.v || '');
  }
  async function send() {
    timer = 0;
    const l = faults.filter((f) => f.n > f.told);
    if (!l.length || sent >= 30) return;
    sent++;
    const pack = l.map((f) => ({
        k: f.k,
        m: f.m,
        at: f.at || undefined,
        n: f.n - f.told,
        first: f.told ? undefined : 1,
      })),
      was = l.map((f) => f.n);
    try {
      await post(pack);
      l.forEach((f, i) => {
        f.told = was[i];
      });
    } catch (e) {
      timer = setTimeout(send, 20000);
    }
  }
  // which version of the game this page is: asked at the beginning, told again when the server was away. It may be a new one
  function hello() {
    if (sent < 30) {
      sent++;
      post([]).catch(() => {});
    }
  }

  // ---------- one calm line, only when it is really broken ----------
  function calm(w) {
    why = w;
    if (!w) {
      if (line) {
        line.remove();
        line = null;
        if (q) q.room();
      }
      return;
    }
    if (line) return;
    const guest = !(q ? q.app.me && !q.app.me.guest : kept('mm-home') || kept('mm-key')),
      say = word('oopsSay'),
      b = el('button', 'small', word(guest ? 'oopsLoad' : 'copy'));
    line = el('div', '', guest ? word('oopsGuest') : word('oops').replace('{what}', say));
    line.id = 'oops';
    line.setAttribute('role', 'status');
    b.type = 'button';
    b.onclick = async () => {
      if (guest) {
        location.reload();
        return;
      }
      if (q) q.app.copy(say, b);
      else
        try {
          await navigator.clipboard.writeText(say);
          b.textContent = word('copied');
        } catch (e) {
          void e;
        }
    };
    line.append(' ', b);
    (document.getElementById('top') || document.body).append(line);
    if (q) q.room();
  }
  // a hidden page asks rarely, so its silence says nothing; when it comes back it gets the same time again
  document.addEventListener('visibilitychange', () => {
    good = now();
  });
  let lost = 0,
    started = 0,
    whom = '';
  setInterval(() => {
    const me = q && q.app.me,
      w = me ? (me.guest ? 'guest' : me.id) : '';
    if (w && w !== whom) {
      if (whom) hello();
      whom = w;
    } // the visitor has become a player: the server knows nothing of the page of this player yet
    if (document.hidden) return;
    const t = now(),
      net = bad > 2 && t - good > SLOW,
      blind =
        (lost && t - lost > 5000) ||
        (!q && started && t - started > (faults.some((f) => f.k === 'script') ? 6000 : SLOW));
    if (blind && !q && why !== 'picture') note('picture', 'the page did not start', '');
    if (blind) {
      if (why !== 'picture') {
        calm('');
        calm('picture');
      }
    } else if (net) {
      if (!why) calm('net');
    } else if (why === 'net' || why === 'picture' || (why === 'button' && t > till)) calm('');
  }, 1000);
  addEventListener('load', () => {
    started = now() || 1;
  });
  const canvas = document.getElementById('c');
  if (canvas) {
    canvas.addEventListener('webglcontextlost', () => {
      lost = now() || 1;
      note('picture', 'the picture was lost', '');
    });
    canvas.addEventListener('webglcontextrestored', () => {
      lost = 0;
    });
  }

  // ---------- "Something wrong or missing?" ----------
  function card() {
    const S = q.S,
      guest = !(q.app.me && !q.app.me.guest),
      site = `/${['en', 'es', 'pl', 'ru'].includes(document.documentElement.lang) ? document.documentElement.lang : 'en'}/#fb`;
    for (const id of ['panel', 'worlds', 'news']) document.getElementById(id).hidden = true;
    q.open(
      {
        kind: 'tell',
        title: S.tellAsk,
        who: '',
        text: guest ? [{ t: S.tellForm, href: site, a: S.tellFormGo }, S.tellConnect] : [S.tellOwn],
        lines: guest ? [] : ['tell1', 'tell2', 'tell3'].map((k) => ({ t: S[k] })),
        buttons: guest ? [{ id: 'connect', t: S.ai, hot: 1 }] : [],
        links: [],
        moreT: S.tellMine,
        more: guest
          ? []
          : (q.app.me.told || []).map((e) => `${S.tellN.replace('{n}', e.n)} «${e.t}»: ${S['told_' + e.s]}`),
      },
      {},
    );
  }
  function foot(id) {
    const box = document.getElementById(id);
    if (!box || box.querySelector(':scope > .tell')) return;
    const p = el('p', 'tell'),
      b = el('button', 'link', q.S.tellAsk);
    b.type = 'button';
    b.onclick = card;
    p.append(b);
    box.append(p);
  }

  window.TELL = {
    // o: { S the words, app, open(card, context), room(), COVER the things that no text of the world may cover }
    join(o) {
      q = o;
      o.COVER.push('oops');
      hello();
      for (const id of ['panel', 'news', 'worlds']) {
        foot(id);
        const box = document.getElementById(id);
        if (box) new MutationObserver(() => foot(id)).observe(box, { childList: true });
      }
      if (why === 'picture' && !lost) calm('');
    },
    // "Report" on the card of a thing: one tap more says what is wrong with it
    report(e, id) {
      const S = q.S,
        box = el('span', 'why', S.repWhat);
      e.replaceWith(box);
      const prob = /^r\d+$/.test(String(id));
      for (const [k, t] of prob
        ? [
            ['rude', S.repRude],
            ['private', S.repPrivate],
            ['untrue', S.repUntrue],
          ]
        : [
            ['rude', S.repRude],
            ['broken', S.repBroken],
            ['way', S.repWay],
          ]) {
        const b = el('button', 'link', t);
        b.type = 'button';
        b.onclick = async () => {
          for (const x of box.querySelectorAll('button')) x.disabled = true;
          try {
            const r = await q.app.post('report', Object.assign({ why: k }, prob ? { problem: id } : { id }));
            box.textContent = r && r.problem ? (r.hidden ? S.pRepHid : S.pRepOne) : S.reported;
          } catch (err) {
            if (err.status < 500) box.textContent = err.message;
            else for (const x of box.querySelectorAll('button')) x.disabled = false;
          }
        };
        box.append(' ', b);
      }
    },
  };
})();
