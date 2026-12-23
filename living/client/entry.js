// How a person comes into their own world and back into it: the first question, the chat, the finger or the code on paper, who else is
// connected. The key of this page is a cookie that no script can read, so nothing here ever holds, shows or stores it. app.js gives the
// page (h) and asks: enter() at the start, open() for the button of the chat, tick() after every answer about the own player.
(function () {
  'use strict';
  const HOUR = 36e5, API = '/api/world/entry/', $ = (id) => document.getElementById(id);
  const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k) || ''; if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* a private window: the page works without it */ } return ''; };
  // every step goes by POST; {s: status, ...answer}
  const go = async (word, b) => { try { const r = await fetch(API + word, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b || {}) }), j = await r.json().catch(() => ({})); return Object.assign({ error: r.ok ? undefined : 'net' }, j, { s: r.status }); } catch (e) { return { error: 'net', s: 0 }; } };
  const bytes = (s) => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)), text = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const device = () => !!(window.PublicKeyCredential && navigator.credentials && navigator.credentials.get);

  window.MMEntry = function (h) {
    const S = h.S, say = S.say, me = () => { const m = h.me(); return m && !m.guest ? m : null; }; let state = '', line = '', view = '', shut = {}, busy = false, dead = null, want = null;
    // What the person chose on a card before their chat was there, {say, task, at}: for ten minutes every line that they copy carries it,
    // and a task is taken on the server too, so that the chat hears of it even when only the bare line was sent
    const wish = () => (want && Date.now() - want.at < 6e5 ? want : null), carries = (t) => (wish() && want.say ? `${t} ${want.say}` : t);
    async function carry() { const w = wish(), task = w && w.task; if (!task) return; w.task = ''; try { await h.post('pick', { task }); if (me()) await h.mine(); } catch (e) { w.task = task; } }
    // said once: either the line over the buttons welcomes them, together with the way on, or the small box does
    const hi = (m) => { if (m.chat > Date.now() - HOUR || shut.back) h.toast(say('e_hi', { who: m.name }), 4000); };
    // who is this page now? key: of a guest, or '' for the cookie
    const be = async (key) => { const r = await h.be(key); dead = (r && r.dead) || null; return r && r.id ? r : null; };
    const when = (t) => { const d = new Date(t), o = Date.now() - t < 20 * HOUR && t <= Date.now() ? { hour: '2-digit', minute: '2-digit' } : { dateStyle: 'medium', timeStyle: 'short' }; try { return d.toLocaleString(document.documentElement.lang || undefined, o); } catch (e) { return d.toLocaleString(); } };
    // ---------- small pieces of the window ----------
    const el = (tag, o, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(o || {})) if (k === 'on') e.onclick = v; else if (k === 'cls') e.className = v; else if (v !== undefined && v !== false) e.setAttribute(k, v === true ? '' : v); e.append(...kids.filter((x) => x !== null && x !== undefined && x !== false)); return e; };
    const p = (t, cls) => (t ? el('p', { cls }, t) : null), h3 = (t) => el('h3', {}, t), row = (...l) => el('div', { cls: 'row' }, ...l), btn = (t, on, cls) => el('button', { type: 'button', cls, on }, t), link = (t, on) => btn(t, on, 'as-link');
    const copied = (t) => { const b = btn(S.copy, () => h.copy(t, b), 'big hot'); return b; }, quote = (t) => el('pre', {}, t);
    const box = $('panel'), bar = el('div', { id: 'en-bar', role: 'status', hidden: true }); $('bar').prepend(bar);
    const close = () => { box.hidden = true; view = ''; box.replaceChildren(); };
    function show(name, title, ...kids) { view = name; h.alone('panel'); box.replaceChildren(el('button', { type: 'button', cls: 'x', 'aria-label': 'Close', on: close }, '×'), el('h2', { id: 'en-h' }, title), ...kids.filter(Boolean)); box.hidden = false; box.scrollTop = 0; box.focus({ preventScroll: true }); }
    const note = (t, bad) => { let n = $('en-s'); if (!n) { n = el('p', { id: 'en-s', role: 'status' }); box.append(n); } n.textContent = t || ''; n.className = bad ? 'err' : ''; if (t) n.scrollIntoView({ block: 'nearest' }); };
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && !box.hidden) close(); });
    // one thing at a time, so that a second press does not ask the device or the server twice
    const once = (f) => async () => { if (busy) return; busy = true; try { await f(); } finally { busy = false; } };

    // ---------- the chat ----------
    // The line for a new chat. Its key is only in the memory of this page; a new window makes a new line, and all lines lead to one player
    async function fresh() { if (line) return line; const r = await h.post('invite', {}); if (!r.known) state = 'new'; line = r.key; hud(); return line; }
    const linker = (k) => `https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=${encodeURIComponent('Million Moves')}&connectorUrl=${encodeURIComponent(`${location.origin}/mcp/${k}`)}`;
    async function chat(again) {
      // the connector is there and nobody talks yet: only the words that are missing now, nothing to copy twice
      if (state === 'linked' && !me() && again !== true) { const t = carries(S.e_play); carry(); return show('chat', S.e_linked, p(S.e_linked_p), quote(t), copied(t), el('div', {}, link(S.oh, () => chat(true))), link(S.e_have, have)); }
      let k; try { k = await fresh(); } catch (e) { return show('chat', S.jh, p(S.e_x_net, 'err')); } const m = me(), t = carries(say(m ? 'e_ctext' : 'ctext', { url: `${location.origin}/play/${k}` })); carry();
      show('chat', !m ? S.jh : m.chat > Date.now() - HOUR ? say('lh', { who: m.name }) : S.e_go_on, p(m ? S.e_go_p : S.cp), quote(t), copied(t), el('p', { id: 'en-c', cls: 'wait', role: 'status' }), h3(S.oh), el('p', {}, el('a', { href: linker(k), target: '_blank', rel: 'noopener' }, S.mgo), ' ' + (S.md || '')), p(S.gp),
        m ? el('div', { cls: 'row en-foot' }, m.kept ? null : btn(S.e_keep, keep), btn(S.e_who, who)) : link(S.e_have, have)); told();
    }
    function told() { const c = $('en-c'); if (c) c.textContent = me() || !state ? '' : state === 'read' ? S.sread : S.snew; }
    // before a new world is made: perhaps there is one already
    const ask = () => show('ask', S.e_q, p(S.e_q_p), row(btn(S.e_no, chat, 'big hot'), btn(S.e_yes, have, 'big')));
    function open(o) { if (o) want = Object.assign({ at: Date.now() }, o); if (me() || state) return chat(); return ask(); }

    // ---------- the ways back ----------
    function have() {
      const input = el('input', { type: 'text', id: 'en-code', maxlength: '40', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', placeholder: 'XXXX-XXXX-XXXX-XXXX', 'aria-label': S.e_have_code }), code = once(async () => { const r = await go('code', { code: input.value }); if (r.error) return failed(r, 'code', { code: input.value }); await inside(r); });
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') code(); });
      show('have', S.e_have, h3(S.e_have_chat), p(S.e_have_chat_p), quote(S.e_have_line), copied(S.e_have_line), device() ? h3(S.e_have_pass) : null, device() ? p(S.e_have_pass_p) : null, device() ? btn(S.e_have_pass_b, once(finger), 'big hot') : null, h3(S.e_have_code), p(S.e_have_code_p), row(input, btn(S.e_open, code, 'big')), p(S.e_none, 'dim'));
    }
    async function sign() { const o = await go('ask'); if (o.error) return o; let c = null; try { c = await navigator.credentials.get({ publicKey: Object.assign({}, o, { challenge: bytes(o.challenge), allowCredentials: [], error: undefined, s: undefined }) }); } catch (e) { return { error: 'device' }; } if (!c) return { error: 'device' }; const r = c.response; return go('pass', { id: text(c.rawId), clientDataJSON: text(r.clientDataJSON), authenticatorData: text(r.authenticatorData), signature: text(r.signature), userHandle: r.userHandle && r.userHandle.byteLength ? text(r.userHandle) : undefined }); }
    async function finger() { const r = await sign(); if (r.error) return note(r.error === 'net' ? S.e_x_net : S.e_x_pass, true); await inside(r); }
    // in: the page is somebody's now
    async function inside(r) {
      close(); state = ''; line = ''; const m = await be(''); if (!m) return; store('mm-home', '1'); if (r.next) paper(r.next, S.e_next_code); else if (wish() && !r.warn) chat(); if (r.warn) h.toast(S.e_x_copy, 8000); else if (box.hidden && !wish()) hi(m);
    }
    // what went wrong, in words, always with the next step
    function failed(r, way, body) {
      if (r.error === 'other') return show('other', say('e_other', { me: r.me, who: r.name }), r.alone ? p(say('e_other_alone', { me: r.me }), 'err') : null, row(btn(say('e_go_in', { who: r.name }), once(async () => { const a = await go(way, Object.assign({}, body, { sure: true })); if (a.error) failed(a, way, body); else { if (way === 'move') store('mm-key', null); await inside(a); } }), 'big'), btn(say('e_stay', { me: r.me }), close, 'big hot'), r.alone && !(me() || {}).kept ? btn(S.e_keep, keep) : null));
      if (way === 'code') return note(r.error === 'used' ? say('e_x_code_used', { when: when(r.at) }) : r.error === 'slow' ? S.e_x_slow : r.error === 'net' ? S.e_x_net : S.e_x_code, true);
      have(); box.querySelector('h2').after(p(r.error === 'used' ? S.e_x_used : r.error === 'old' ? S.e_x_old : r.error === 'net' ? S.e_x_net : S.e_x_link, 'err'));
    }

    // ---------- keep my world ----------
    function keep() { show('keep', S.e_keep, p(S.e_keep_p), device() && (me() || {}).passkeys ? btn(S.e_keep_b, once(async () => {
      const o = await go('options'); if (o.error) return note(S.e_x_net, true); let c = null; try { c = await navigator.credentials.create({ publicKey: { rp: o.rp, user: Object.assign({}, o.user, { id: bytes(o.user.id) }), challenge: bytes(o.challenge), pubKeyCredParams: o.pubKeyCredParams, timeout: o.timeout, attestation: o.attestation, authenticatorSelection: o.authenticatorSelection, excludeCredentials: o.excludeCredentials.map((x) => ({ type: x.type, id: bytes(x.id) })) } }); } catch (e) { return note(e && e.name === 'InvalidStateError' ? S.e_keep_ok : S.e_x_device, !(e && e.name === 'InvalidStateError')); }
      const a = c && c.response, key = a && a.getPublicKey && a.getPublicKey(); if (!key) return note(S.e_x_device, true); const r = await go('keep', { id: text(c.rawId), clientDataJSON: text(a.clientDataJSON), authenticatorData: text(a.getAuthenticatorData()), publicKey: text(key), alg: a.getPublicKeyAlgorithm() }); if (r.error) return note(S.e_x_device, true); await h.mine(); show('kept', S.e_keep, p(S.e_keep_ok), row(btn(S.e_fine, close, 'big hot')));
    }), 'big hot') : null, h3(S.e_paper), p(S.e_paper_p), btn(S.e_paper_b, once(async () => { const r = await go('paper'); if (r.error) return note(S.e_x_net, true); await h.mine(); paper(r.code); }), device() && (me() || {}).passkeys ? 'big' : 'big hot')); }
    const paper = (code, first) => show('paper', S.e_paper, p(first), el('pre', { cls: 'code' }, code), copied(code), p(S.e_paper_once), p(S.e_keep_ok), row(btn(S.e_fine, close, 'big')));

    // ---------- who is connected ----------
    const kind = (a) => ({ page: S.e_k_page, chat: S.e_k_chat, old: S.e_k_old, pass: S.e_k_pass, code: S.e_k_code })[a.kind] || a.kind, title = (a) => (a.label ? `${kind(a)}: ${a.label}` : kind(a));
    async function who() {
      const r = await go('who'); if (r.error) { if (r.s === 410) return h.mine(); return show('who', S.e_who, p(S.e_x_net, 'err')); } const alone = !r.ways.kept && r.list.filter((a) => a.kind !== 'pass' && a.kind !== 'code' && !a.me && a.seen).length === 0;
      const item = (a) => el('div', { cls: 'w' + (a.fresh ? ' new' : '') }, el('div', {}, h3(title(a) + (a.me ? ` (${S.e_this})` : '')), p([say('e_since', { when: when(a.made) }), a.seen && !a.me ? say('e_seen', { when: when(a.seen) }) : '', a.ends ? say('e_ends', { when: when(a.ends) }) : ''].filter(Boolean).join(', '), 'dim'), !a.me && !a.can && a.when ? p(say('e_when', { when: when(a.when) }), 'dim') : null), a.me ? null : el('div', { cls: 'en-do' }, a.fresh && a.can ? btn(S.e_was_me, once(async () => { await go('mine', { id: a.id }); await h.mine(); await who(); })) : null, a.can && !a.ends ? btn(S.e_cut, () => sure(a), 'hot') : null));
      show('who', S.e_who, p(S.e_who_p), ...[...r.list.filter((a) => a.fresh), ...r.list.filter((a) => !a.fresh)].map(item), r.list.some((a) => !a.me && !a.can && !a.when) ? p(S.e_earlier, 'dim') : null, device() && r.passkeys && r.ways.kept && r.list.some((a) => !a.can && !a.me) ? btn(S.e_prove, once(async () => { const x = await sign(); if (x.error) return note(x.error === 'net' ? S.e_x_net : S.e_x_pass, true); if (!x.same) { await inside(x); } await who(); })) : null,
        el('div', { cls: 'row en-foot' }, (me() || {}).kept ? null : btn(S.e_keep, keep), r.bin ? btn(say('e_empty', { n: r.bin }), () => show('empty', S.e_empty_q, p(S.e_empty_p), row(btn(S.e_empty_do, once(async () => { await go('empty'); await who(); }), 'big'), btn(S.e_back, who, 'big hot')))) : null), link(S.e_leave, () => show('leave', S.e_leave, p(S.e_leave_p), alone ? p(S.e_leave_alone, 'err') : null, row(btn(S.e_cut, once(async () => { const x = await go('leave'); if (x.error) return note(S.e_x_net, true); store('mm-home', null); location.replace(location.pathname); }), 'big'), alone ? btn(S.e_keep, keep, 'big hot') : null, btn(S.e_back, who, 'big')))));
    }
    function sure(a) {
      const undo = el('input', { type: 'checkbox', id: 'en-undo' }); undo.checked = !!a.fresh;
      show('sure', say('e_cut_q', { what: title(a) }), p(S.e_cut_p), a.kind === 'pass' || a.kind === 'code' ? null : el('label', {}, undo, ' ' + (a.took ? say('e_undo_n', { n: a.took }) : S.e_undo)), row(btn(S.e_cut, once(async () => {
        const r = await go('cut', { id: a.id, undo: undo.checked }); if (r.error) return note(r.error === 'earlier' ? (r.when ? say('e_when', { when: when(r.when) }) : S.e_earlier) : S.e_x_net, true); const u = r.undone, left = u ? u.left.map((x) => x.name) : []; await h.mine(); await who();
        note([r.later && r.later.length ? say('e_ends', { when: when(r.later[0].when) }) : S.e_cut_ok, u && (u.back.length || u.gone.length || u.name) ? say('e_undone', { n: u.back.length + u.gone.length }) : '', left.length ? say('e_undone_left', { names: left.join(', ') }) : ''].filter(Boolean).join(' '));
      }), 'big hot'), btn(S.e_back, who, 'big')));
    }

    // ---------- the line over the buttons: news first, then the way on, then the offer to keep the world ----------
    function strip() {
      const m = me(), news = m && (m.news || [])[0]; let k = '', kids = [];
      if (news) { k = 'new ' + news.id; kids = [el('span', {}, say('e_news', { what: title(news), when: when(news.at) })), el('span', { cls: 'en-two' }, btn(S.e_was_me, once(async () => { const r = await go('mine', { id: news.id }); if (r.error) shut[k] = 1; await h.mine(); strip(); })), btn(S.e_not_me, who, 'hot'))]; }
      else if (m && !(m.chat > Date.now() - HOUR)) { k = 'back'; kids = [el('span', {}, say('e_hi', { who: m.name })), btn(S.e_go_on, chat, 'hot')]; }
      else if (m && !m.kept && m.own > 0) { k = 'keep'; kids = [el('span', {}, S.e_offer), btn(S.e_keep, keep, 'hot')]; }
      if (shut[k]) k = ''; if (bar.dataset.k === k && k !== '') return; bar.dataset.k = k; bar.hidden = !k; if (k && !news) kids.push(el('button', { type: 'button', cls: 'en-x', 'aria-label': 'Close', on: () => { shut[k] = 1; strip(); } }, '×')); bar.replaceChildren(...(k ? kids : []));
    }
    // the chat has made the player: whoever hears it first, this question or the regular look at the own player, opens the world once
    function ready(m) { state = ''; line = ''; want = null; store('mm-home', '1'); if (view === 'chat' || view === 'ask') close(); h.hint(S.first); h.toast(say('sready', { who: m.name }), 5000); }
    function hud() { const m = me(); if (m && state) ready(m); $('ai').textContent = m ? S.aiOn : state === 'linked' ? S.e_linked : state === 'read' ? S.e_reading : state ? S.e_wait : S.ai; $('ai').classList.toggle('calm', !m && (state === 'new' || state === 'read')); strip(); }

    // ---------- the page begins, waits, and hears that it is not welcome any more ----------
    async function wait() {
      if (!state || me() || document.hidden) return; let r; try { r = await h.get('invite'); } catch (e) { return; } if (r.state === state) return; if (r.state === 'ready') { await be(''); return; } state = r.state; hud(); if (state === 'linked' && view === 'chat' && !box.hidden) chat(); else told();
    }
    setInterval(wait, 2500);
    async function guest() { try { const r = await h.post('guest', { name: S.guest }); await be(r.key); } catch (e) { h.hint(S.full, true); } }
    // The address is cleaned before anything else: neither a code nor a key from before may stay in it
    async function enter() {
      const hash = location.hash.slice(1), code = (/^in=([\w-]{8,64})$/.exec(hash) || [])[1], asked = hash === 'have', old = !code && !asked && /^\w{8,40}$/.test(hash) ? hash : store('mm-key'); if (hash) history.replaceState(null, '', location.pathname + location.search); store('mm-invite', null);
      let r = null, way = '', body = null; if (code) { way = 'enter'; body = { code }; } else if (old) { way = 'move'; body = { key: old }; }
      if (way) { r = await go(way, body); if (r.error === 'net' && way === 'move') store('mm-key', old); else if (way === 'move' && r.error !== 'other') store('mm-key', null); }
      const m = await be(''); if (m) store('mm-home', '1'); else if (dead && !(r && r.error)) return lost(dead); else { try { state = (await h.get('invite')).state || ''; } catch (e) { state = ''; } await guest(); } hud();
      if (r && r.error) { if (r.error === 'other' || way === 'enter' || r.error === 'net') failed(r, way, body); else if (!m) failed({ error: 'unknown' }, way, body); } else if (r && m && !r.same) hi(m); if (asked && !m) have();
    }
    // this browser was disconnected (dead: {at, why}) or its player is not there any more
    async function lost(dead) { store('mm-home', null); state = ''; line = ''; hud(); await guest(); if (!dead) return; have(); const t = box.querySelector('h2'); t.textContent = S.e_dead; t.after(p(dead.why === 'idle' ? say('e_dead_idle', { when: when(dead.at) }) : say('e_dead_p', { when: when(dead.at) }), 'err'), p(S.e_dead_back)); }
    return { enter, open, close, lost, tick: hud };
  };
})();
