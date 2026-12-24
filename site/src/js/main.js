// Every page: counters, the language choice, the feedback window; the home page adds live numbers of the world.

const $ = (id) => document.getElementById(id);
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m));
const data = JSON.parse($('mm-data').textContent);
const page = document.documentElement.dataset.page;
const MIN_MS = 3000;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// ---------- errors kept for an optional bug report ----------
const errors = [];
const keep = (s) => { errors.push(`${new Date().toISOString().slice(11, 19)} ${String(s).replace(/(https?:\/\/[^\s?#'")]+)[?#][^\s'")]*/g, '$1').slice(0, 400)}`); if (errors.length > 20) errors.shift(); };
addEventListener('error', (e) => keep(`error: ${e.message}`));
addEventListener('unhandledrejection', (e) => keep(`rejection: ${e.reason && e.reason.message ? e.reason.message : e.reason}`));

// ---------- counters: daily totals only, no cookie, no id ----------
export function track(e, p) {
    try {
        const body = { e };
        if (p !== undefined) body.p = p;
        fetch('/api/e', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: true, credentials: 'omit' }).catch(() => {});
    } catch { /* never breaks the page */ }
}
track('page_view', data.lang);
// the question about Google Analytics and everything that follows a yes: /stat.js, one file for the site and the world
window.MMStat?.begin({ page: 'site', lang: data.lang, more: `/${data.lang}/privacy/`, put: (box) => {
    // on a small screen the first buttons of a page stand where the question would stand: it waits until they have moved up
    const off = () => {
        const b = box.getBoundingClientRect();
        box.classList.toggle('mm-off', [...document.querySelectorAll('.hero .btn')].some((e) => { const r = e.getBoundingClientRect(); return r.bottom > b.top - 8 && r.top < b.bottom && r.right > b.left && r.left < b.right; }));
    };
    document.body.append(box); off(); addEventListener('scroll', off, { passive: true }); addEventListener('resize', off);
} });

document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-track]');
    if (a) track(a.dataset.track, a.dataset.where);
    const l = e.target.closest('a[data-lang]');
    if (l) {
        document.cookie = `moves_lang=${l.dataset.lang}; path=/; max-age=31536000; SameSite=Lax`;
        if (l.dataset.lang !== data.lang) track('lang_switch', l.dataset.lang);
    }
});

const api = async (path, body) => {
    const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), credentials: 'omit' });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.json().catch(() => ({}));
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- feedback: Bug · Idea · Work together ----------
(function feedback() {
    const F = data.feedback;
    const dlg = $('fb');
    if (!dlg) return;
    const form = dlg.querySelector('form');
    const status = form.querySelector('.form-status');
    const msg = $('fb-message'), contact = $('fb-contact');
    const diag = form.querySelector('input[name=diag]'), hp = form.querySelector('input[name=website]');
    const send = $('fb-send');
    let openedAt = 0;
    const kind = () => form.querySelector('input[name=kind]:checked').value;
    const sync = () => {
        const k = kind();
        form.querySelector('.fb-msg').hidden = k === 'coop';
        form.querySelector('.fb-coop').hidden = k !== 'coop';
        form.querySelector('.fb-diag').hidden = k !== 'bug';
        status.textContent = '';
    };
    form.addEventListener('change', (e) => { if (e.target.name === 'kind') sync(); });
    document.querySelectorAll('[data-fb]').forEach((b) => b.addEventListener('click', () => {
        form.querySelector(`input[name=kind][value="${b.dataset.fb}"]`).checked = true;
        openedAt = Date.now();
        sync();
        dlg.showModal();
        track('feedback_open');
        (kind() === 'coop' ? form.querySelector('input[name=role]') : msg).focus();
    }));
    // the game sends people without a chat here: /ru/#fb opens the form at once
    if (location.hash === '#fb') document.querySelector('[data-fb="bug"]')?.click();
    $('fb-close').addEventListener('click', () => dlg.close());
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
    form.addEventListener('submit', (e) => e.preventDefault());

    async function release() {
        try { const r = await fetch('/release.json', { cache: 'no-store' }); if (r.ok) return (await r.json()).sha || 'dev'; } catch { /* dev */ }
        return 'dev';
    }

    send.addEventListener('click', async () => {
        const k = kind();
        if (k === 'coop') return sendLead();
        const text = msg.value.trim();
        if (!text) { status.textContent = F.empty; msg.focus(); return; }
        send.disabled = true;
        status.textContent = F.sending;
        const w = MIN_MS - (Date.now() - openedAt);
        if (w > 0) await wait(w);
        const withDiag = k === 'bug' && diag.checked;
        try {
            const rel = await release();
            const r = await api('/api/report', {
                kind: k, message: text, contact: contact.value.trim() || undefined, lang: data.lang, page, release: rel,
                diagnosticsConsent: withDiag,
                diagnostics: withDiag ? { release: rel, userAgent: navigator.userAgent, language: navigator.language, platform: navigator.platform, screen: `${screen.width}x${screen.height}@${devicePixelRatio}`, errors: errors.slice() } : undefined,
                website: hp.value, t: Date.now() - openedAt
            });
            status.textContent = fill(F.ok, { id: r.id || '-' });
            msg.value = '';
        } catch {
            status.textContent = F.fail;
        } finally { send.disabled = false; }
    });

    async function sendLead() {
        const role = form.querySelector('input[name=role]:checked')?.value ?? '';
        const email = $('fb-email').value.trim();
        const consent = form.querySelector('input[name=consent]').checked;
        const missing = [];
        if (!role) missing.push(F.needRole);
        if (!EMAIL.test(email)) missing.push(F.needEmail);
        if (!consent) missing.push(F.needConsent);
        if (missing.length) { status.textContent = fill(F.leadNeed, { missing: missing.join(', ') }); return; }
        send.disabled = true;
        status.textContent = F.sending;
        const w = MIN_MS - (Date.now() - openedAt);
        if (w > 0) await wait(w);
        try {
            await api('/api/lead', { role, email, message: $('fb-lead-message').value.trim(), consent, lang: data.lang, page, website: hp.value, t: Date.now() - openedAt });
            status.textContent = F.leadOk;
            track('lead_submit');
            $('fb-email').value = ''; $('fb-lead-message').value = '';
            form.querySelector('input[name=consent]').checked = false;
        } catch {
            status.textContent = F.fail;
        } finally { send.disabled = false; }
    }
})();

// ---------- who has a world in this browser goes back to it (the world page leaves a note, never a key) ----------
try { if (localStorage.getItem('mm-home') === '1') { for (const a of document.querySelectorAll('a[data-back]')) a.textContent = a.dataset.back; for (const e of document.querySelectorAll('.have-world')) e.hidden = true; } } catch { /* without storage the button says what it always says */ }

// ---------- live numbers of the world: the page is whole without them ----------
const get = (u) => fetch(u, { credentials: 'omit' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
if ($('live-people')) get('/api/world/health').then((h) => { if (h && h.players > 0) $('live-people').textContent = fill(data.live.people, { players: h.players.toLocaleString(data.lang), moves: Number(h.moves || 0).toLocaleString(data.lang) }); });
if ($('top-rows')) get('/api/world/fame').then((l) => {
    const rows = l && (l.top || []); if (!rows || !rows.length) return;
    $('top-rows').replaceChildren(...rows.slice(0, 10).map((p, i) => { const tr = document.createElement('tr'); for (const v of [i + 1, p.name, p.title || '', p.score]) { const td = document.createElement('td'); td.textContent = v; tr.append(td); } return tr; }));
    $('top-box').hidden = false;
});

// texts of players: only ever as text, never as HTML
const row = (box, parts) => { const li = document.createElement('li'); for (const [tag, text] of parts) { const e = document.createElement(tag); e.textContent = text; li.append(e, ' '); } box.append(li); };
if ($('open-rows')) get('/api/world/problem').then((l) => {
    const open = l && Array.isArray(l.list) ? l.list.filter((p) => p.state === 'open' && p.title).slice(0, 4) : []; if (!open.length) return;
    for (const p of open) row($('open-rows'), [['strong', p.title], ...(p.step && p.step.min ? [['span', fill(data.live.step, { min: p.step.min })]] : [])]);
    $('open-now').hidden = false;
});
if ($('news-rows')) get('/api/world/news').then((l) => {
    const news = l && Array.isArray(l.news) ? l.news.filter((n) => n.who && (n.who[data.lang] || n.who.en)).slice(0, 3) : []; if (!news.length) return;
    for (const n of news) row($('news-rows'), [['time', new Date(n.at).toLocaleDateString(data.lang, { day: 'numeric', month: 'long', year: 'numeric' })], ['q', n.who[data.lang] || n.who.en]]);
    $('news-box').hidden = false;
});

// ---------- the levels at the side follow the reader ----------
const rail = [...document.querySelectorAll('.rail a')];
if (rail.length && 'IntersectionObserver' in window) {
    const eye = new IntersectionObserver((list) => { for (const e of list) if (e.isIntersecting) for (const l of rail) if (l.hash === '#' + e.target.id) l.setAttribute('aria-current', 'true'); else l.removeAttribute('aria-current'); }, { rootMargin: '-45% 0px -50% 0px' });
    document.querySelectorAll('main > section[id]').forEach((s) => eye.observe(s));
}
