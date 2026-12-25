// Every page: counters, the language choice, the feedback window; the home page adds what is going on in the world now.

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
// on a small screen the first buttons of a page stand where the question and the feedback button would lie: these two wait until the way is free
function giveWay(box) {
    const off = () => {
        const b = box.getBoundingClientRect();
        box.classList.toggle('mm-off', [...document.querySelectorAll('.hero .btn')].some((e) => { const r = e.getBoundingClientRect(); return r.bottom > b.top - 8 && r.top < b.bottom && r.right > b.left && r.left < b.right; }));
    };
    off(); addEventListener('scroll', off, { passive: true }); addEventListener('resize', off);
}
if (document.querySelector('.fb-open')) giveWay(document.querySelector('.fb-open'));
// the question about Google Analytics and everything that follows a yes: /stat.js, one file for the site and the world
window.MMStat?.begin({ page: 'site', lang: data.lang, more: `/${data.lang}/privacy/`, put: (box) => {
    document.body.append(box); giveWay(box);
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
    let openedAt = 0, started = '', asked = null;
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
        // a button may know who asks: then the window carries its words and asks nothing about that. Or it gives the first words, only into a field that is still empty
        asked = b.dataset.role && form.querySelector(`input[name=role][value="${b.dataset.role}"]`);
        if (asked) asked.checked = true;
        form.querySelector('.tabs').hidden = form.querySelector('.roles').hidden = !!asked;
        $('fb-title').textContent = asked ? b.textContent : F.title;
        form.querySelector('[for=fb-lead-message]').textContent = asked ? b.dataset.ask : F.leadMessage;
        if (!msg.value.trim() || msg.value === started) msg.value = started = b.dataset.start || '';
        openedAt = Date.now();
        sync();
        dlg.showModal();
        track('feedback_open');
        (kind() !== 'coop' ? msg : asked ? $('fb-lead-message') : form.querySelector('input[name=role]')).focus();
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
        if (!text || text === started.trim()) { status.textContent = F.empty; msg.focus(); return; }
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
        if (asked && !$('fb-lead-message').value.trim()) { status.textContent = F.empty; $('fb-lead-message').focus(); return; }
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
try { if (localStorage.getItem('mm-home') === '1') { for (const a of document.querySelectorAll('a[data-back]')) { a.textContent = a.dataset.back; a.hash = ''; } for (const e of document.querySelectorAll('.have-world')) e.hidden = true; } } catch { /* without storage the button says what it always says */ }

// ---------- what is going on in the world now: the page is whole without it ----------
const get = (u) => fetch(u, { credentials: 'omit' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);

// texts of players: only ever as text, never as HTML
const row = (box, parts) => { const li = document.createElement('li'); for (const [tag, text] of parts) { const e = document.createElement(tag); e.textContent = text; li.append(e, ' '); } box.append(li); };
if ($('open-rows')) get('/api/world/problem').then((l) => {
    const open = l && Array.isArray(l.list) ? l.list.filter((p) => p.state === 'open' && p.title).slice(0, 3) : []; if (!open.length) return;
    for (const p of open) row($('open-rows'), [['strong', p.title]]);
    $('open-now').hidden = false;
});
if ($('news-rows')) get('/api/world/news').then((l) => {
    const news = l && Array.isArray(l.news) ? l.news.filter((n) => n.who && (n.who[data.lang] || n.who.en)).slice(0, 1) : []; if (!news.length) return;
    for (const n of news) row($('news-rows'), [['time', new Date(n.at).toLocaleDateString(data.lang, { day: 'numeric', month: 'long', year: 'numeric' })], ['q', n.who[data.lang] || n.who.en]]);
    $('news-box').hidden = false;
});
