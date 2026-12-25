// How a person comes into their own world and back into it: the first question, the chat, the finger or the code on paper, who else is
// connected. The key of this page is a cookie that no script can read, so nothing here ever holds, shows or stores it. app.js gives the
// page (h) and asks: enter() at the start, open() for the button of the chat, tick() after every answer about the own player.
(function () {
  'use strict';
  const HOUR = 36e5,
    BESIDE = [
      'unfriend',
      'friend',
      'shut',
      'open',
      'leave',
      'come',
      'notes',
      'home',
      'hide',
      'wore',
      'land',
      'poor',
      'unland',
      'acre',
      'probs',
      'probsback',
    ],
    API = '/api/world/entry/',
    $ = (id) => document.getElementById(id);
  const store = (k, v) => {
    try {
      if (v === undefined) return localStorage.getItem(k) || '';
      if (v === null) localStorage.removeItem(k);
      else localStorage.setItem(k, v);
    } catch (e) {
      /* a private window: the page works without it */
    }
    return '';
  };
  // every step goes by POST; {s: status, ...answer}
  const go = async (word, b) => {
    try {
      const r = await fetch(API + word, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(b || {}),
        }),
        j = await r.json().catch(() => ({}));
      return Object.assign({ error: r.ok ? undefined : 'net' }, j, { s: r.status });
    } catch (e) {
      return { error: 'net', s: 0 };
    }
  };
  const bytes = (s) => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)),
    text = (b) =>
      btoa(String.fromCharCode(...new Uint8Array(b)))
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');
  const device = () => !!(window.PublicKeyCredential && navigator.credentials && navigator.credentials.get);

  window.MMEntry = function (h) {
    const S = h.S,
      say = S.say,
      me = () => {
        const m = h.me();
        return m && !m.guest ? m : null;
      };
    let state = '',
      line = '',
      view = '',
      shut = {},
      busy = false,
      dead = null,
      want = null;
    // What the person chose on a card before their chat was there, {say, task, at}: for ten minutes every line that they copy carries it,
    // and a task is taken on the server too, so that the chat hears of it even when only the bare line was sent
    const wish = () => (want && Date.now() - want.at < 6e5 ? want : null),
      carries = (t) => (wish() && want.say ? `${t} ${want.say}` : t);
    async function carry() {
      const w = wish(),
        task = w && w.task;
      if (!task) return;
      w.task = '';
      try {
        await h.post(
          'pick',
          /^r\d+$/.test(task) ? { problem: task } : /^[a-z]+\/[a-z0-9-]+$/.test(task) ? { job: task } : { task },
        );
        if (me()) await h.mine();
      } catch (e) {
        w.task = task;
      }
    }
    // Was this person away? Only when this browser has not shown the game for an hour. Loading the page anew is no absence
    let last = Number(store('mm-last')) || 0,
      away = false;
    const here = () => {
      const t = Date.now();
      if (document.hidden) return;
      if (Math.abs(t - last) > HOUR) away = true;
      if (Math.abs(t - last) > 6e4) store('mm-last', String((last = t)));
    };
    // said once: either the line over the buttons says it, together with the way on, or the small box does
    const hi = (m) => {
      if (m.chat > Date.now() - HOUR) h.toast(say('e_in', { who: m.name }), 4000);
      else if (shut.back) h.toast(say(away ? 'e_hi' : 'e_in', { who: m.name }), 4000);
    };
    // who is this page now? key: of a guest, or '' for the cookie
    const be = async (key) => {
      let r = await h.be(key);
      dead = (r && r.dead) || null;
      if (dead && dead.back) {
        const d = dead;
        dead = null;
        r = await h.be('');
        if (r && r.id) fell(d);
      }
      return r && r.id ? r : null;
    };
    // put out of the world that was open here, and the one from before is open again: said once, nothing to do
    const fell = (d) => {
      state = '';
      line = '';
      h.toast(d.from ? say('e_fell', { who: d.back, from: d.from }) : say('e_in', { who: d.back }), 12000);
    };
    // the reminder to keep the world was closed: it comes back after three days, not after every loading of the page. Only this one is remembered
    const later = () => {
      const t = Date.now() - (Number(store('mm-later')) || 0);
      return t >= 0 && t < 72 * HOUR;
    };
    const HM = { hour: '2-digit', minute: '2-digit' },
      lang = () => document.documentElement.lang || undefined,
      clock = (t, o) => {
        try {
          return new Date(t).toLocaleString(lang(), o);
        } catch (e) {
          return new Date(t).toLocaleString();
        }
      };
    // the hour alone for today, else the day too (full: always the day)
    const when = (t, full) =>
      clock(
        t,
        Object.assign(
          {},
          HM,
          !full && new Date(t).toDateString() === new Date().toDateString() ? {} : { day: 'numeric', month: 'long' },
          Math.abs(Date.now() - t) > 7200 * HOUR ? { year: 'numeric' } : {},
        ),
      );
    // ---------- small pieces of the window ----------
    const el = (tag, o, ...kids) => {
      const e = document.createElement(tag);
      for (const [k, v] of Object.entries(o || {}))
        if (k === 'on') e.onclick = v;
        else if (k === 'cls') e.className = v;
        else if (v !== undefined && v !== false) e.setAttribute(k, v === true ? '' : v);
      e.append(...kids.filter((x) => x !== null && x !== undefined && x !== false));
      return e;
    };
    const p = (t, cls) => (t ? el('p', { cls }, t) : null),
      h3 = (t) => el('h3', {}, t),
      row = (...l) => el('div', { cls: 'row' }, ...l),
      /* buttons that stay at the lower edge of the window, however long the list over them is */ stay = (...l) =>
        el('div', { cls: 'row en-stay' }, ...l),
      btn = (t, on, cls) => el('button', { type: 'button', cls, on }, t),
      link = (t, on) => btn(t, on, 'as-link');
    const copied = (t) => {
        const b = btn(S.copy, () => h.copy(t, b), 'big hot');
        return b;
      },
      quote = (t) => el('pre', {}, t);
    const box = $('panel'),
      bar = el('div', { id: 'en-bar', role: 'status', hidden: true });
    $('bar').prepend(bar);
    const mine = btn(S.e_have, () => have());
    mine.id = 'en-mine';
    mine.hidden = true;
    $('ai').parentNode.before(mine); /* above the row: whatever comes later must not move the main button */
    const close = () => {
      if (ctl) ctl.abort();
      if (view === 'dead') store('mm-dead', null);
      box.hidden = true;
      view = '';
      box.replaceChildren();
    };
    function show(name, title, ...kids) {
      view = name;
      h.alone('panel');
      box.replaceChildren(
        el('button', { type: 'button', cls: 'x', 'aria-label': 'Close', on: close }, '×'),
        el('h2', { id: 'en-h' }, title),
        ...kids.filter(Boolean),
      );
      box.classList.toggle('en-fix', name === 'story' || !!box.querySelector(':scope > .en-stay'));
      box.hidden = false;
      alarm();
      box.scrollTop = 0;
      box.focus({ preventScroll: true });
    }
    const note = (t, bad) => {
      let n = $('en-s');
      if (!n) {
        n = el('p', { id: 'en-s', role: 'status' });
        const f = box.querySelector(':scope > .en-stay');
        if (f) f.prepend(n);
        else box.append(n);
      }
      n.textContent = t || '';
      n.className = bad ? 'err' : '';
      if (t) n.scrollIntoView({ block: 'nearest' });
    };
    addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !box.hidden) close();
    });
    // one thing at a time, so that a second press does not ask the device or the server twice
    let ctl = null,
      asking = null;
    const once = (f) => async () => {
      if (busy) return;
      busy = true;
      try {
        await (asking = f());
      } finally {
        busy = false;
      }
    };
    // a question of the device (finger, face, PIN) is open and the person presses something else instead: the question ends
    const free = async () => {
      if (!ctl) return;
      ctl.abort();
      try {
        await asking;
      } catch (e) {
        /* it has said so already */
      }
      await null;
    };

    // ---------- the chat ----------
    // The line for a new chat. Its key is only in the memory of this page; a new window makes a new line, and all lines lead to one player
    async function fresh() {
      if (line) return line;
      const r = await h.post('invite', {});
      if (!r.known) state = 'new';
      line = r.key;
      hud();
      return line;
    }
    const linker = (k) =>
      `https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=${encodeURIComponent('Million Moves')}&connectorUrl=${encodeURIComponent(`${location.origin}/mcp/${k}`)}`;
    // not every AI can come in by itself: first which one it is, then only the words that are true for it, right above the sentence
    const AIS = [
      ['claude', 'Claude'],
      ['gpt', 'ChatGPT'],
      ['other', S.e_ai_other],
    ];
    function which(k) {
      const how = el('p', { id: 'en-how' }),
        row = el('div', { cls: 'row', id: 'en-ai', role: 'group', 'aria-label': S.oh }),
        now = AIS.some((a) => a[0] === store('mm-ai')) ? store('mm-ai') : 'claude';
      const pick = (id) => {
        store('mm-ai', id);
        [...row.children].forEach((b, i) => b.setAttribute('aria-pressed', String(AIS[i][0] === id)));
        how.replaceChildren(
          ...(id === 'claude'
            ? [el('a', { href: linker(k), target: '_blank', rel: 'noopener' }, S.mgo), ' ' + S.md]
            : [id === 'gpt' ? S.gp : S.e_ai_o]),
        );
      };
      row.append(...AIS.map(([id, name]) => btn(name, () => pick(id))));
      pick(now);
      return [row, how];
    }
    async function chat(again) {
      if (window.MMStat) window.MMStat.step('connect_shown');
      // the connector is there and nobody talks yet: only the words that are missing now, nothing to copy twice
      if (state === 'linked' && !me() && again !== true) {
        const t = carries(S.e_play);
        carry();
        return show(
          'chat',
          S.e_linked,
          p(S.e_linked_p),
          quote(t),
          copied(t),
          el(
            'div',
            {},
            link(S.oh, () => chat(true)),
          ),
          link(S.e_have, have),
        );
      }
      let k;
      try {
        k = await fresh();
      } catch (e) {
        return show('chat', S.jh, p(S.e_x_net, 'err'));
      }
      const m = me(),
        t = carries(say(m ? 'e_ctext' : 'ctext', { url: `${location.origin}/play/${k}` }));
      carry();
      show(
        'chat',
        !m ? S.jh : m.chat > Date.now() - HOUR ? say('lh', { who: m.name }) : S.e_go_on,
        p(m ? S.e_go_p : S.cp),
        h3(S.oh),
        ...which(k),
        quote(t),
        copied(t),
        m ? null : p(S.e_secret, 'dim'),
        el('p', { id: 'en-c', cls: 'wait', role: 'status' }),
        m
          ? el('div', { cls: 'row en-foot' }, btn(S.e_keep, keep), btn(S.e_who, who), btn(S.e_story, story))
          : link(S.e_have, have),
      );
      told();
    }
    function told() {
      const c = $('en-c');
      if (c) c.textContent = me() || !state ? '' : state === 'read' ? S.sread : S.snew;
    }
    // before a new world is made: perhaps there is one already
    const ask = () => show('ask', S.e_q, p(S.e_q_p), row(btn(S.e_no, chat, 'big hot'), btn(S.e_yes, have, 'big')));
    function open(o) {
      if (o) want = Object.assign({ at: Date.now() }, o);
      if (me() || state) return chat();
      return ask();
    }

    // ---------- the ways back ----------
    function have() {
      const input = el('input', {
          type: 'text',
          id: 'en-code',
          maxlength: '40',
          autocomplete: 'off',
          autocapitalize: 'characters',
          spellcheck: 'false',
          placeholder: 'XXXX-XXXX-XXXX-XXXX',
          'aria-label': S.e_have_code,
        }),
        code = async () => {
          await free();
          await tryCode();
        },
        tryCode = once(async () => {
          const r = await go('code', { code: input.value });
          if (r.error) return failed(r, 'code', { code: input.value });
          await inside(r);
        });
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') code();
      });
      show(
        'have',
        S.e_have,
        h3(S.e_have_chat),
        p(S.e_have_chat_p),
        quote(S.e_have_line),
        copied(S.e_have_line),
        device() ? h3(S.e_have_pass) : null,
        device() ? p(S.e_have_pass_p) : null,
        device() ? btn(S.e_have_pass_b, once(finger), 'big hot') : null,
        h3(S.e_have_code),
        p(S.e_have_code_p),
        row(input, btn(S.e_open, code, 'big')),
        p(S.e_none, 'dim'),
      );
    }
    async function sign() {
      const o = await go('ask');
      if (o.error) return o;
      let c = null;
      ctl = new AbortController();
      try {
        c = await navigator.credentials.get({
          signal: ctl.signal,
          publicKey: Object.assign({}, o, {
            challenge: bytes(o.challenge),
            allowCredentials: [],
            error: undefined,
            s: undefined,
          }),
        });
      } catch (e) {
        return { error: e && e.name === 'AbortError' ? 'stop' : 'device' };
      } finally {
        ctl = null;
      }
      if (!c) return { error: 'device' };
      const r = c.response;
      return go('pass', {
        id: text(c.rawId),
        clientDataJSON: text(r.clientDataJSON),
        authenticatorData: text(r.authenticatorData),
        signature: text(r.signature),
        userHandle: r.userHandle && r.userHandle.byteLength ? text(r.userHandle) : undefined,
      });
    }
    async function finger() {
      const r = await sign();
      if (r.error === 'stop') return;
      if (r.error) return note(r.error === 'net' ? S.e_x_net : S.e_x_pass, true);
      await inside(r);
    }
    // in: the page is somebody's now
    async function inside(r) {
      close();
      state = '';
      line = '';
      const m = await be('');
      if (!m) return;
      store('mm-home', '1');
      store('mm-dead', null);
      if (r.next) paper(r.next, S.e_next_code);
      else if (wish() && !r.warn) chat();
      if (r.warn) h.toast(S.e_x_copy, 8000);
      else if (box.hidden && !wish()) hi(m);
    }
    // what went wrong, in words, always with the next step
    function failed(r, way, body) {
      if (r.error === 'other') {
        // what becomes of the world that is open here now; one without a way back is kept first, and then the door opens by itself
        const into = async () => {
          const a = await go(way, Object.assign({}, body, { sure: true }));
          if (a.error) failed(a, way, body);
          else {
            if (way === 'move') store('mm-key', null);
            await inside(a);
          }
        };
        into.who = r.name;
        return show(
          'other',
          say('e_other', { me: r.me, who: r.name }),
          p(
            say(r.kept ? 'e_other_kept' : r.alone ? 'e_other_alone' : r.chats ? 'e_other_ai' : 'e_other_page', {
              me: r.me,
              who: r.name,
            }),
            r.alone ? 'err' : '',
          ),
          row(
            r.kept ? null : btn(S.e_keep_first, () => keep(into), 'big hot'),
            btn(say('e_go_in', { who: r.name }), once(into), 'big'),
            btn(say('e_stay', { me: r.me }), close, r.kept ? 'big hot' : 'big'),
          ),
        );
      }
      if (way === 'code')
        return note(
          r.error === 'used'
            ? say('e_x_code_used', { when: when(r.at) })
            : r.error === 'slow'
              ? S.e_x_slow
              : r.error === 'net'
                ? S.e_x_net
                : S.e_x_code,
          true,
        );
      have();
      box
        .querySelector('h2')
        .after(
          p(
            r.error === 'used'
              ? S.e_x_used
              : r.error === 'old'
                ? S.e_x_old
                : r.error === 'net'
                  ? S.e_x_net
                  : S.e_x_link,
            'err',
          ),
        );
    }

    // ---------- keep my world ----------
    // It says what is kept already, and gives a new code at any time: also while the device still asks for the finger
    // then: what comes after it (the door of another world), with the name of that world
    async function keep(then) {
      if (typeof then !== 'function') then = null;
      const m = me() || {},
        r = m.kept ? await go('who') : {},
        ways = (r.list || []).filter((a) => isWay(a) && !a.ends),
        pass = ways.some((a) => a.kind === 'pass'),
        mine = (r.list || []).find((a) => a.me) || {},
        code = ways.some((a) => a.kind === 'code' && a.from === mine.id),
        can = device() && m.passkeys;
      show(
        'keep',
        S.e_keep,
        p(ways.length ? S.e_keep_has : S.e_keep_p),
        ...ways.map((a) => p(`${title(a)}, ${say('e_since', { when: when(a.made) })}`, 'en-has')),
        pass ? p(S.e_kept_else) : null,
        can
          ? btn(
              pass ? S.e_keep_more : S.e_keep_b,
              once(async () => {
                const o = await go('options');
                if (o.error) return note(S.e_x_net, true);
                let c = null;
                ctl = new AbortController();
                try {
                  c = await navigator.credentials.create({
                    signal: ctl.signal,
                    publicKey: {
                      rp: o.rp,
                      user: Object.assign({}, o.user, { id: bytes(o.user.id) }),
                      challenge: bytes(o.challenge),
                      pubKeyCredParams: o.pubKeyCredParams,
                      timeout: o.timeout,
                      attestation: o.attestation,
                      authenticatorSelection: o.authenticatorSelection,
                      excludeCredentials: o.excludeCredentials.map((x) => ({ type: x.type, id: bytes(x.id) })),
                    },
                  });
                } catch (e) {
                  if (e && e.name === 'AbortError') return;
                  return note(
                    e && e.name === 'InvalidStateError' ? S.e_kept_here : S.e_x_device,
                    !(e && e.name === 'InvalidStateError'),
                  );
                } finally {
                  ctl = null;
                }
                const a = c && c.response,
                  key = a && a.getPublicKey && a.getPublicKey();
                if (!key) return note(S.e_x_device, true);
                const k = await go('keep', {
                  id: text(c.rawId),
                  clientDataJSON: text(a.clientDataJSON),
                  authenticatorData: text(a.getAuthenticatorData()),
                  publicKey: text(key),
                  alg: a.getPublicKeyAlgorithm(),
                });
                if (k.error) return note(S.e_x_device, true);
                await h.mine();
                if (then) return then();
                show(
                  'kept',
                  S.e_keep,
                  p(S.e_kept_here),
                  p(S.e_kept_else),
                  row(
                    btn(S.e_fine, close, 'big hot'),
                    btn(S.e_paper_b, () => onPaper(), 'big'),
                  ),
                );
              }),
              pass ? 'big' : 'big hot',
            )
          : null,
        h3(S.e_paper),
        p(code ? S.e_paper_new : S.e_paper_p),
        btn(code ? S.e_paper_more : S.e_paper_b, () => onPaper(then), can && !pass ? 'big' : 'big hot'),
      );
    }
    const onPaper = async (then) => {
      await free();
      await once(async () => {
        const r = await go('paper');
        if (r.error) return note(S.e_x_net, true);
        await h.mine();
        paper(r.code, '', then);
      })();
    };
    const paper = (code, first, then) =>
      show(
        'paper',
        S.e_paper,
        p(first),
        el('pre', { cls: 'code' }, code),
        copied(code),
        p(S.e_paper_once),
        p(S.e_keep_ok),
        row(then ? btn(say('e_paper_on', { who: then.who }), once(then), 'big hot') : btn(S.e_fine, close, 'big')),
      );

    // ---------- who is connected ----------
    // everybody has a number and a face, so that two chats or two browsers are never one and the same in the eyes of the person
    const hands = {},
      isChat = (a) => a.kind === 'chat' || a.kind === 'old',
      isWay = (a) => a.kind === 'pass' || a.kind === 'code',
      idle = (a) => a.kind === 'chat' && !a.seen && !a.me && !a.ends,
      know = (l) => {
        for (const a of l) hands[a.id] = a;
      };
    const kind = (a) =>
        ({ page: S.e_k_page, chat: S.e_k_chat, old: S.e_k_old, pass: S.e_k_pass, code: S.e_k_code })[a.kind] ||
        S.e_k_gone,
      name = (a) =>
        a.no
          ? `${kind(a)} ${a.no}`
          : /* a line for an AI gets its number when it is used */ a.kind === 'chat'
            ? S.e_k_idle
            : kind(a),
      title = (a) => [name(a), a.label === 'chat' ? '' : a.label, a.me ? S.e_this : ''].filter(Boolean).join(' · '),
      named = (id) => name(hands[id] || {});
    const face = (a) => {
      const e = el(
        'span',
        { cls: 'en-face' + (isChat(a) ? ' chat' : ''), 'aria-hidden': 'true' },
        a.no ? String(a.no) : isWay(a) ? '★' : '?',
      );
      e.style.background = ['#5b6470', '#1f5fa8', '#b4531f', '#2f7a43', '#7a3f9d', '#a32b4e', '#0f7177'][
        a.no ? 1 + ((a.no + (isChat(a) ? 0 : 3)) % 6) : 0
      ];
      return e;
    };
    // one change in words
    const deed = (x) => {
      const t =
        x.what === 'short'
          ? say('e_d_short', { name: x.name, at: when(x.at), til: when(x.til) })
          : say(x.what === 'changed' && x.to ? 'e_d_new' : 'e_d_' + (x.home ? 'home' : x.what), {
              name: x.name,
              to: x.to || '',
              text: x.text || '',
              n: x.count || x.coins || 1,
              names: x.things ? some(x.things) : '',
            });
      return x.off ? say('e_d_off', { what: t }) : x.not ? say('e_d_not', { what: t }) : t;
    };
    async function who() {
      const r = await go('who');
      if (r.error) {
        if (r.s === 410) return h.mine();
        return show('who', S.e_who, p(S.e_x_net, 'err'));
      }
      know(r.list);
      const alone = !r.ways.kept && r.list.filter((a) => !isWay(a) && !a.me && a.seen).length === 0;
      const item = (a) =>
        el(
          'div',
          { cls: 'w' + (a.fresh ? ' new' : '') },
          face(a),
          el(
            'div',
            { cls: 'en-what' },
            h3(title(a)),
            p(
              [
                say('e_since', { when: when(a.made) }),
                a.seen && !a.me ? say('e_seen', { when: when(a.seen) }) : '',
                a.ends ? say('e_ends', { when: when(a.ends) }) : '',
              ]
                .filter(Boolean)
                .join(', '),
              'dim',
            ),
            a.did ? p(say('e_did', { what: deed(a.did), when: when(a.did.at) }), 'dim') : null,
            !a.me && !a.can && a.when ? p(say('e_when', { when: when(a.when) }), 'dim') : null,
          ),
          a.me
            ? null
            : el(
                'div',
                { cls: 'en-do' },
                a.fresh && a.can
                  ? btn(
                      S.e_was_me,
                      once(async () => {
                        await go('mine', { id: a.id });
                        await h.mine();
                        await who();
                      }),
                    )
                  : null,
                a.can && !a.ends ? btn(S.e_cut, () => sure(a, r.list), 'hot') : null,
              ),
        );
      const list = r.list.filter((a) => !idle(a)),
        spare = r.list.filter(idle),
        dead = spare.filter((a) => a.can),
        pals = r.friends || [];
      show(
        'who',
        S.e_who,
        p(S.e_who_p),
        ...[...list.filter((a) => a.fresh), ...list.filter((a) => !a.fresh)].map(item),
        list.some((a) => !a.me && !a.can && !a.when) ? p(S.e_earlier, 'dim') : null,
        device() && r.passkeys && r.ways.kept && r.list.some((a) => !a.can && !a.me)
          ? btn(
              S.e_prove,
              once(async () => {
                const x = await sign();
                if (x.error) return x.error === 'stop' ? 0 : note(x.error === 'net' ? S.e_x_net : S.e_x_pass, true);
                if (!x.same) {
                  await inside(x);
                }
                await who();
              }),
            )
          : null,
        // lines that this page showed and nobody used are no chats: one quiet sentence, and one button for all of them
        spare.length
          ? el(
              'div',
              { cls: 'en-line en-idle' },
              el('span', { cls: 'dim' }, say('e_idle', { n: spare.length })),
              dead.length
                ? btn(
                    S.e_idle_b,
                    once(async () => {
                      for (const a of dead) await go('cut', { id: a.id });
                      line = '';
                      await who();
                    }),
                  )
                : null,
            )
          : null,
        pals.length
          ? el(
              'div',
              { cls: 'en-pals' },
              el('h4', {}, S.e_pals),
              p(S.e_pals_p, 'dim'),
              ...pals.map((f) =>
                el(
                  'div',
                  { cls: 'en-line' },
                  el('span', {}, f.name),
                  btn(
                    S.e_pals_b,
                    once(async () => {
                      const x = await go('unfriend', { id: f.id });
                      if (x.error) return note(S.e_x_net, true);
                      await who();
                    }),
                    '',
                  ),
                ),
              ),
            )
          : null,
        r.locked && !r.bin ? p(say('e_empty_no', { n: r.locked }), 'dim') : null,
        el(
          'div',
          { cls: 'row en-foot' },
          btn(S.e_story, story),
          btn(S.e_keep, keep),
          r.bin
            ? btn(say('e_empty', { n: r.bin }), () =>
                show(
                  'empty',
                  S.e_empty_q,
                  p(S.e_empty_p),
                  row(
                    btn(
                      S.e_empty_do,
                      once(async () => {
                        await go('empty');
                        await who();
                      }),
                      'big',
                    ),
                    btn(S.e_back, who, 'big hot'),
                  ),
                ),
              )
            : null,
        ),
        link(S.e_leave, () =>
          show(
            'leave',
            S.e_leave,
            p(S.e_leave_p),
            alone ? p(S.e_leave_alone, 'err') : null,
            row(
              btn(
                S.e_cut,
                once(async () => {
                  const x = await go('leave');
                  if (x.error) return note(S.e_x_net, true);
                  if (x.back) return gone({ back: x.back, from: (me() || {}).name });
                  store('mm-home', null);
                  location.replace(location.pathname);
                }),
                'big',
              ),
              alone ? btn(S.e_keep, keep, 'big hot') : null,
              btn(S.e_back, who, 'big'),
            ),
          ),
        ),
      );
    }
    // "not me": straight to the question about just that one
    async function stranger(id) {
      const r = await go('who'),
        a = r.list && r.list.find((x) => x.id === id);
      if (!a || !a.can || a.ends) return who();
      know(r.list);
      sure(a, r.list);
    }
    // Before somebody is thrown out. Whoever has the line that let them in comes back with it, so that chat goes too, unless the person says no
    let lost = false; // a chat was disconnected, perhaps the own one: the page offers a new line for it
    function sure(a, l) {
      const mine = l.find((x) => x.me) || {},
        /* the chat that this page came from, or that has its line from here, is most likely the own one */ up =
          a.from && l.find((x) => x.id === a.from && !x.me && !isWay(x)),
        both = up && up.can && !up.ends ? el('input', { type: 'checkbox', id: 'en-both' }) : null,
        tree = (id) => l.filter((x) => x.from === id && !x.me).flatMap((x) => [x, ...tree(x.id)]),
        all = () => {
          const t = both && both.checked ? up : a;
          return [t, ...tree(t.id)];
        },
        /* called "not me" as something new: then the first offer begins when it came in */ not = () =>
          a.fresh || (both && both.checked) ? a.id : undefined,
        along = el('div', {});
      const tell = () => {
        const q = all().filter((x) => x !== a && x !== up);
        along.replaceChildren(
          ...(q.length
            ? [
                p(S.e_along),
                el(
                  'div',
                  { cls: 'en-lines' },
                  ...q.map((x) => p(`${title(x)}, ${say('e_since', { when: when(x.made) })}`)),
                ),
                p(S.e_along_q),
              ]
            : []),
        );
      };
      if (both) {
        both.checked = true;
        both.onchange = tell;
      }
      tell();
      show(
        'sure',
        say('e_cut_q', { what: title(a) }),
        p(S.e_cut_p),
        both
          ? el(
              'label',
              {},
              both,
              ' ' +
                say(isChat(up) && (!up.from || mine.from === up.id || up.from === mine.id) ? 'e_host_own' : 'e_host', {
                  who: name(up),
                }),
            )
          : up
            ? p(say('e_host_no', { who: name(up) }), 'dim')
            : null,
        along,
        stay(
          btn(
            S.e_cut,
            once(async () => {
              const q = all(),
                r = await go('cut', { id: q[0].id, not: not() });
              if (r.error)
                return note(
                  r.error === 'earlier' ? (r.when ? say('e_when', { when: when(r.when) }) : S.e_earlier) : S.e_x_net,
                  true,
                );
              line = '';
              lost = lost || q.some(isChat);
              await h.mine();
              out(r);
            }),
            'big hot',
          ),
          btn(S.e_back, who, 'big'),
        ),
      );
    }
    const fresher = () =>
      lost && me()
        ? link(S.e_new_line, () => {
            lost = false;
            chat(true);
          })
        : null;
    // They are out. If they had changed something, that comes now by itself, with the button that takes it back
    function out(r) {
      const d = r.did,
        q = d && d.plan,
        late = r.later && r.later.length ? p(say('e_ends', { when: when(r.later[0].when) })) : null;
      if (!q || !(moves(q) || q.paid || q.found || q.grown || q.short))
        return show(
          'out',
          S.e_cut_ok,
          late,
          fresher(),
          stay(btn(S.e_fine, close, 'big hot'), btn(S.e_story, story, 'big')),
        );
      // one list: every line says what happened and, in bold, what becomes of it. Only what no line says comes after it
      const f = fates(q),
        many = new Set(d.lines.map((x) => x.by)).size > 1,
        list = d.lines.map((x) => {
          const t = moves(q) || x.what === 'paid' || x.what === 'grown' ? f.of(x) : '';
          return el(
            'p',
            {},
            `${x.what === 'short' ? '' : when(x.at) + ' · '}${many ? named(x.by) + ' · ' : ''}${deed(x)}${t ? '. ' : ''}`,
            t ? el('b', {}, t) : null,
            x.e ? bring(x) : null,
          );
        });
      show(
        'out',
        S.e_cut_ok,
        late,
        p(moves(q) ? S.e_out_both : S.e_out_p),
        el('div', { cls: 'en-lines' }, ...list),
        ...will(Object.assign(f.rest, { short: undefined }), 'e_w_').slice(1),
        q.short ? p(S.e_short_p, 'dim') : null,
        d.since ? p(say('e_out_stay', { when: when(d.since) })) : null,
        fresher(),
        stay(
          moves(q)
            ? btn(
                S.e_undo_theirs,
                once(() => take({ n: d.n, who: d.who }, q, () => out(r))),
                'big hot',
              )
            : null,
          btn(S.e_other_time, story, 'big'),
          btn(moves(q) ? S.e_keep_so : S.e_fine, close, 'big'),
        ),
      );
    }

    // ---------- what changed, and back to a moment ----------
    const some = (l) =>
        l.length > 8 ? say('e_and', { names: l.slice(0, 7).join(', '), n: l.length - 7 }) : l.join(', '),
      moves = (q) =>
        !!(q.back.length || q.gone.length || q.same.length || q.name || BESIDE.some((k) => q[k]) || q.letters);
    // what goes back beside the things: the names under each of these words (acts.js). Coins never come back, and the page says so
    const coins = (l) => l.map((x) => say('e_coins', { n: x.coins, name: x.name })).join('; '),
      beside = (q, k) => [
        ...BESIDE.map((w) =>
          q[w] ? p(say(k + w, { names: some(q[w].map((x) => (x.who ? `${x.name} (${x.who})` : x.name || x))) })) : null,
        ),
        q.letters
          ? p(
              say(k + 'letters', {
                names: q.letters.map((x) => say('e_letters', { n: x.n, name: x.name })).join('; '),
              }),
            )
          : null,
        q.found ? p(say(k + 'found', { names: q.found.map((x) => `${x.name}, +${x.coins}`).join('; ') })) : null,
        q.paid ? p(say(k + 'paid', { names: coins(q.paid) })) : null,
        q.grown ? p(say(k + 'grown', { n: q.grown[0].coins })) : null,
      ];
    // Built and taken away again in one go: it comes back alone, with one press, and only then
    const bring = (x) => {
      const b = btn(
        S.e_turn,
        once(async () => {
          const r = await go('back', { e: x.e });
          if (r.error)
            return note(r.error === 'slow' ? S.e_x_turns : r.error === 'gone' ? S.e_x_gone : S.e_x_net, true);
          await h.mine();
          b.replaceWith(el('b', {}, S.e_f_stands));
        }),
        'en-one',
      );
      return b;
    };
    // What becomes of every line when it is taken back: of(line) says it in a few words, and rest keeps what no line has said
    function fates(q) {
      const rest = Object.assign({}, q),
        thing = ['back', 'gone', 'same', 'left'],
        told = new Set(),
        nm = (x) => x.name || x,
        has = (k, n) => {
          const l = rest[k] || [],
            i = l.findIndex((x) => nm(x) === n);
          if (i < 0) return !thing.includes(k) && told.has(k + n);
          told.add(k + n);
          rest[k] = l.filter((x, j) => j !== i);
          if (!rest[k].length && !thing.includes(k)) delete rest[k];
          return true;
        },
        one = (k, n, w, o) => (has(k, n) ? say('e_f_' + w, o) : '');
      const old = (x) =>
          has('back', x.name)
            ? (has('gone', x.to || x.name), say('e_f_again', { name: x.name }))
            : one('same', x.name, 'same'),
        kept = (x) => {
          const e = rest.left.find((y) => y.name === (x.to || x.name) || y.name === x.name);
          return e ? one('left', e.name, e.lost || e.why ? 'lost' : 'left') : '';
        },
        chest = () => {
          const a = [
            one('home', (q.home || [])[0], 'home') || one('hide', (q.hide || [])[0], 'hide'),
            rest.found ? say('e_w_found', { names: rest.found.map((x) => `${x.name}, +${x.coins}`).join('; ') }) : '',
          ].filter(Boolean);
          delete rest.found;
          return a.join(' ');
        };
      const F = {
        made: (x) => one('gone', x.name, 'gone') || kept(x),
        back: (x) => one('gone', x.name, 'gone') || kept(x),
        removed: (x) => one('back', x.name, 'back') || kept(x),
        changed: (x) => old(x) || one('gone', x.to || x.name, 'gone') || kept(x),
        painted: (x) => one('same', x.name, 'same') || kept(x),
        name: () => {
          const n = rest.name;
          rest.name = undefined;
          return n ? say('e_f_again', { name: n }) : '';
        },
        friend: (x) => one('unfriend', x.name, 'unfriend'),
        unfriend: (x) => one('friend', x.name, 'friend'),
        shut: (x) => one('open', x.name, 'open'),
        open: (x) => one('shut', x.name, 'shut'),
        letter: (x) => one('letters', x.name, 'letter'),
        noted: (x) => one('notes', x.name, 'noted'),
        paid: (x) => {
          has('paid', x.name);
          return S.e_f_paid;
        },
        grown: () => {
          delete rest.grown;
          return S.e_f_paid;
        },
        pnew: (x) => one('probs', x.name, 'noted'),
        pwork: (x) => one('probs', x.name, 'noted'),
        wore: () => {
          const w = rest.wore;
          delete rest.wore;
          return w ? S.e_f_wore : '';
        },
        hid: chest,
        dug: () => {
          const g = (rest.dug || [])[0],
            t = chest();
          delete rest.dug;
          return [t, g ? dug(g, 'e_w_') : ''].filter(Boolean).join(' ');
        },
      };
      return { rest, of: (x) => (F[x.what] && !x.off ? F[x.what](x) : '') };
    }
    // the coins of a treasure that was dug out go off again, as far as they are there; an undo brings them back
    const dug = (g, k) =>
      g.coins < 0
        ? say(k + 'dug_back', { n: -g.coins })
        : say(k + (g.coins < g.of ? 'dug_less' : 'dug'), { n: g.coins, of: g.of });
    // who may do more in this world afterwards than now
    const rights = (q, k) => {
      const m = new Map();
      for (const r of q.rights || []) {
        const who = r.all ? S.e_all : some(r.names);
        m.set(who, (m.get(who) || []).concat(S['e_may_' + r.act]));
      }
      return [...m].map(([names, acts]) => p(say(k + 'rights', { names, acts: acts.join(', ') }), 'en-warn'));
    };
    // what will happen (e_w_) or has happened (e_r_), by names
    // many deeds of one kind are one line: built: A, B, C and 9 more
    const alike = (l) => {
      const m = new Map();
      for (const x of l) {
        const k = x.what === 'made' || x.what === 'removed' ? x.what : m.size;
        m.set(k, (m.get(k) || []).concat(x));
      }
      return [...m.values()]
        .map((g) => deed(g.length > 1 ? { what: g[0].what, name: some(g.map((x) => x.name)) } : g[0]))
        .join('; ');
    };
    const will = (q, k) => {
      const others = q.left.filter((x) => !x.lost && !x.why),
        no = q.left.filter((x) => x.lost || x.why),
        /* what the warning names already is not named a second time */ told = new Set(
          k === 'e_w_' ? (q.foul || []).filter((x) => x.what === 'made').map((x) => x.name) : [],
        ),
        back = q.back.filter((n) => !told.has(n));
      return [
        k === 'e_w_' ? p(q.undo ? S.e_w_undo : q.at ? say('e_w_to', { when: when(q.at) }) : '') : null,
        q.still && k === 'e_w_'
          ? p([q.still.out ? S.e_w_still : '', q.still.letters ? S.e_w_unsent : ''].filter(Boolean).join(' '))
          : null,
        ...rights(q, k),
        q.foul && k === 'e_w_' ? p(say('e_w_foul', { what: alike(q.foul) }), 'en-warn') : null,
        back.length ? p(say(k + 'back', { names: some(back) })) : null,
        q.same.length ? p(say(k + 'same', { names: some(q.same) })) : null,
        q.gone.length ? p(say(k + 'gone', { names: some(q.gone) })) : null,
        q.name ? p(say('e_w_name', { name: q.name })) : null,
        ...beside(q, k),
        q.dug ? p(dug(q.dug[0], k)) : null,
        others.length
          ? p(
              say('e_w_left', {
                names: some(others.map((x) => (hands[x.by] ? `${x.name} (${named(x.by)})` : x.name))),
              }),
              'dim',
            )
          : null,
        no.length ? p(say('e_w_lost', { names: some(no.map((x) => x.name)) }), 'dim') : null,
        q.short && q.short.length
          ? el(
              'div',
              { cls: 'en-lines' },
              ...q.short.map((x) => el('p', {}, deed(Object.assign({ what: 'short' }, x)), bring(x))),
            )
          : null,
        q.short && q.short.length ? p(S.e_short_p, 'dim') : null,
      ];
    };
    // the day of a change by its name
    const today = (t) => {
      const o = (x) => new Date(x).setHours(0, 0, 0, 0),
        n = Math.min(0, Math.round((o(t) - o(Date.now())) / 864e5));
      /* the clock of the server may be a little ahead */ let s = '';
      try {
        s =
          n > -2
            ? new Intl.RelativeTimeFormat(lang(), { numeric: 'auto' }).format(n, 'day')
            : clock(t, { weekday: 'long', day: 'numeric', month: 'long' });
      } catch (e) {
        s = clock(t, { day: 'numeric', month: 'long' });
      }
      return s.charAt(0).toUpperCase() + s.slice(1);
    };
    let seen = [];
    async function story(more) {
      const old = more === true,
        r = await go('story', { skip: old ? seen.length : 0 });
      if (r.error) {
        if (r.s === 410) return h.mine();
        return show('story', S.e_story, p(S.e_x_net, 'err'));
      }
      for (const [id, a] of Object.entries(r.hands)) hands[id] = Object.assign({ id }, a);
      seen = old ? seen.concat(r.groups) : r.groups;
      const top = box.scrollTop,
        list = [];
      let d = '';
      for (const g of seen) {
        const t = today(g.at);
        if (t !== d) {
          d = t;
          list.push(el('h4', {}, t));
        }
        list.push(group(g));
      }
      show(
        'story',
        S.e_story,
        p(S.e_story_p),
        ...list,
        seen.length ? null : p(S.e_story_none),
        seen.some((g) => !g.can && !g.over && !g.past && !g.host && g.lines.length) ? p(S.e_story_no, 'dim') : null,
        row(
          r.more
            ? btn(
                S.e_older,
                once(() => story(true)),
              )
            : null,
          btn(S.e_who, who),
        ),
      );
      if (old) box.scrollTop = top;
    }
    // One hand in one go. The button goes back to before all of it; with several changes a finer choice opens, one button for each
    function group(g) {
      const a = hands[g.by] || {},
        back = (n) => () => turn({ n }, story),
        fine = g.can && !g.b && g.lines.length > 1,
        card = el(
          'div',
          { cls: 'w en-g' },
          face(a),
          el(
            'div',
            { cls: 'en-what' },
            h3(g.host ? clock(g.at, HM) : `${clock(g.at, HM)} · ${title(a)}`),
            g.host
              ? p(
                  say(g.lines.some((x) => x.what === 'back' || x.what === 'made') ? 'e_g_host_back' : 'e_g_host', {
                    who: g.host,
                  }),
                )
              : g.came && isWay(a)
                ? p(S.e_g_way)
                : g.came
                  ? p(g.from && hands[g.from] ? say('e_g_in', { who: named(g.from) }) : S.e_g_new)
                  : g.gone
                    ? p(S.e_g_out)
                    : g.re
                      ? p(g.bt ? say('e_g_redo', { when: when(g.bt) }) : S.e_g_back0)
                      : g.bu
                        ? p(S.e_g_undo)
                        : g.b
                          ? p(g.bt ? say('e_g_back', { when: when(g.bt) }) : S.e_g_back0)
                          : null,
            ...g.lines.map((x, i) =>
              el(
                'p',
                { cls: 'en-line' },
                el(
                  'span',
                  {},
                  g.over && x.what === 'paid'
                    ? say('e_r_paid', { names: coins([x]) })
                    : g.over && x.what === 'grown'
                      ? say('e_r_grown', { n: x.coins })
                      : deed(x),
                ),
                fine && i ? btn(S.e_from, back(x.n)) : null,
                x.e ? bring(x) : null,
              ),
            ),
            g.more ? p(say('e_more', { n: g.more }), 'dim') : null,
            g.over ? p(S.e_g_over, 'dim') : g.past ? p(S.e_g_past, 'dim') : null,
            !g.can || !(g.b || g.n)
              ? null
              : el(
                  'div',
                  { cls: 'en-act' },
                  btn(g.b ? S.e_undo_it : S.e_turn_to, g.b ? () => turn({ b: g.b }, story) : back(g.n)),
                  fine ? link(S.e_finer, () => card.classList.toggle('fine')) : null,
                ),
          ),
        );
      return card;
    }
    // first the plan, by names; then the deed; and that can be taken back too
    async function turn(o, back, plan) {
      const q = plan || (await go('plan', o));
      if (q.error)
        return q.s === 410
          ? h.mine()
          : show(
              'turn',
              S.e_turn_q,
              p(q.error === 'passed' ? S.e_g_past : S.e_x_net, 'err'),
              stay(btn(S.e_back, back, 'big')),
            );
      const any = moves(q);
      show(
        'turn',
        S.e_turn_q,
        plan ? p(S.e_w_new, 'err') : null,
        ...(any ? will(q, 'e_w_') : [p(S.e_w_none), ...will(q, 'e_w_').slice(1)]),
        stay(
          any
            ? btn(
                S.e_turn,
                once(() => take(o, q, back)),
                'big hot',
              )
            : null,
          btn(S.e_back, back, any ? 'big' : 'big hot'),
        ),
      );
    }
    async function take(o, q, back) {
      const r = await go('take', Object.assign({ mark: q.mark }, o));
      if (r.error === 'changed') return turn(o, back, r.plan);
      if (r.error) return note(r.error === 'slow' ? S.e_x_turns : r.error === 'passed' ? S.e_g_past : S.e_x_net, true);
      await h.mine();
      show(
        'turned',
        S.e_done,
        ...will(r, 'e_r_'),
        fresher(),
        stay(btn(S.e_fine, close, 'big hot'), btn(S.e_story, story, 'big')),
      );
    }
    // the first line behind the bell, for somebody who has a world
    const changed = () => (me() ? el('li', { cls: 'en-first' }, btn(S.e_story, story)) : null);

    // ---------- the line over the buttons: news first, then the way on, then the offer to keep the world ----------
    const said = (n) => say('e_news', { what: title(n), when: when(n.at) });
    // A window lies over that line. Whoever is looking at it hears of the newcomer all the same: then the news are the first line of the window
    function alarm() {
      const n = ((me() || {}).news || [])[0],
        old = $('en-alarm'),
        w = ['panel', 'worlds', 'give', 'langs', 'card'].map($).find((x) => x && !x.hidden);
      if (
        !n ||
        !w ||
        (w === box && ['who', 'sure', 'out', 'turn', 'turned'].includes(view)) ||
        getComputedStyle(bar).visibility !== 'hidden'
      ) {
        if (old) old.remove();
        return;
      }
      if (old && old.dataset.k === n.id && w.contains(old)) return;
      if (old) old.remove();
      const e = el(
        'div',
        { id: 'en-alarm', role: 'alert' },
        el('span', {}, said(n)),
        el(
          'span',
          { cls: 'en-two' },
          btn(S.e_was_me, async () => {
            await free();
            await once(async () => {
              await go('mine', { id: n.id });
              await h.mine();
              strip();
            })();
          }),
          btn(
            S.e_not_me,
            async () => {
              await free();
              await once(() => stranger(n.id))();
            },
            'hot',
          ),
        ),
      );
      e.dataset.k = n.id;
      const t = w.querySelector('h2, h3');
      if (t && t.parentNode === w) t.before(e);
      else w.prepend(e);
    }
    function strip() {
      alarm();
      here();
      const m = me(),
        news = m && (m.news || [])[0];
      let k = '',
        kids = [],
        called = '';
      mine.hidden = !(h.me() || {}).guest || !!state;
      if (news) {
        k = 'new ' + news.id;
        kids = [
          el('span', {}, said(news)),
          el(
            'span',
            { cls: 'en-two' },
            btn(
              S.e_was_me,
              once(async () => {
                const r = await go('mine', { id: news.id });
                if (r.error) shut[k] = 1;
                await h.mine();
                strip();
              }),
            ),
            btn(
              S.e_not_me,
              once(() => stranger(news.id)),
              'hot',
            ),
          ),
        ];
      } else if (m && !(m.chat > Date.now() - HOUR)) {
        k = 'back';
        called = m.name;
        kids = [el('span', {}, away ? say('e_hi', { who: m.name }) : S.e_silent), btn(S.e_go_on, chat, 'hot')];
      } else if (m && !m.kept && m.own > 0 && !later()) {
        k = 'keep';
        kids = [el('span', {}, S.e_offer), btn(S.e_keep, keep, 'hot')];
      }
      if (shut[k]) k = '';
      if (bar.dataset.k === k && bar.dataset.who === called && k !== '') return;
      bar.dataset.k = k;
      bar.dataset.who = called;
      bar.hidden = !k;
      if (k && !news)
        kids.push(
          el(
            'button',
            {
              type: 'button',
              cls: 'en-x',
              'aria-label': 'Close',
              on: () => {
                shut[k] = 1;
                if (k === 'keep') store('mm-later', String(Date.now()));
                strip();
              },
            },
            '×',
          ),
        );
      bar.replaceChildren(...(k ? kids : []));
    }
    // the chat has made the player: whoever hears it first, this question or the regular look at the own player, opens the world once
    function ready(m) {
      state = '';
      line = '';
      want = null;
      store('mm-home', '1');
      store('mm-dead', null);
      if (view === 'chat' || view === 'ask') close();
      h.hint(m.pick && m.pick.problem ? S.pHere : S.first);
      h.toast(/^newcomer \d+$/i.test(m.name) ? S.sready_new : say('sready', { who: m.name }), 5000);
    }
    function hud() {
      const m = me();
      if (m && state) ready(m);
      $('ai').textContent = m
        ? S.aiOn
        : state === 'linked'
          ? S.e_linked
          : state === 'read'
            ? S.e_reading
            : state
              ? S.e_wait
              : S.ai;
      $('ai').classList.toggle('calm', !m && (state === 'new' || state === 'read'));
      strip();
    }

    // ---------- the page begins, waits, and hears that it is not welcome any more ----------
    async function wait() {
      if (!state || me() || document.hidden) return;
      let r;
      try {
        r = await h.get('invite');
      } catch (e) {
        return;
      }
      if (r.state === state) return;
      if (r.state === 'ready') {
        await be('');
        return;
      }
      state = r.state;
      hud();
      if (state === 'linked' && view === 'chat' && !box.hidden) chat();
      else told();
    }
    setInterval(wait, 2500);
    async function guest() {
      try {
        const r = await h.post('guest', { name: S.guest });
        await be(r.key);
      } catch (e) {
        h.hint(S.full, true);
      }
    }
    // The address is cleaned before anything else: neither a code nor a key from before may stay in it
    async function enter() {
      const hash = location.hash.slice(1),
        code = (/^in=([\w-]{8,64})$/.exec(hash) || [])[1],
        asked = hash === 'have',
        old = !code && !asked && /^\w{8,40}$/.test(hash) ? hash : store('mm-key');
      if (hash) history.replaceState(null, '', location.pathname + location.search);
      store('mm-invite', null);
      let r = null,
        way = '',
        body = null;
      if (code) {
        way = 'enter';
        body = { code };
      } else if (old) {
        way = 'move';
        body = { key: old };
      }
      if (way) {
        r = await go(way, body);
        if (r.error === 'net' && way === 'move') store('mm-key', old);
        else if (way === 'move' && r.error !== 'other') store('mm-key', null);
      }
      const m = await be('');
      if (m) {
        store('mm-home', '1');
        store('mm-dead', null);
      } else if (dead && !(r && r.error)) return gone(dead);
      else {
        try {
          state = (await h.get('invite')).state || '';
        } catch (e) {
          state = '';
        }
        await guest();
      }
      hud();
      if (r && r.error) {
        if (r.error === 'other' || way === 'enter' || r.error === 'net') failed(r, way, body);
        else if (!m) failed({ error: 'unknown' }, way, body);
      } else if (r && m && r.home) h.toast(S.e_home, 4000);
      else if (r && m && !r.same) hi(m);
      if (m || (r && r.error)) return;
      if (asked) return have();
      try {
        const was = JSON.parse(store('mm-dead') || 'null');
        if (was && !state) farewell(was);
      } catch (e) {
        store('mm-dead', null);
      }
    }
    // this browser was disconnected (dead: {at, why}) or its player is not there any more
    async function gone(dead) {
      if (dead && dead.back) {
        close();
        const m = await be('');
        if (m) {
          fell(dead);
          return hud();
        }
        dead = null;
      }
      store('mm-home', null);
      state = '';
      line = '';
      hud();
      await guest();
      if (!dead) return;
      store('mm-dead', JSON.stringify({ at: dead.at, why: dead.why }));
      farewell(dead);
    }
    // it says so every time the page is opened, until the person has closed this window or is back
    function farewell(dead) {
      have();
      view = 'dead';
      const t = box.querySelector('h2');
      t.textContent = S.e_dead;
      t.after(
        p(say(dead.why === 'idle' ? 'e_dead_idle' : 'e_dead_p', { when: when(dead.at, true) }), 'err'),
        p(S.e_dead_back),
      );
    }
    // a visitor who came through the link of a problem: the line for their AI carries it, whenever they take it
    const came = (o) => {
      if (!me() && !want) want = Object.assign({ at: Infinity }, o);
    };
    return { enter, open, came, close, lost: gone, tick: hud, story, changed, when };
  };
})();
