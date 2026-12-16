// Every page: counters, language cookie, copy, votes, feedback, goal cards; the home page adds the game.
import { initGame } from './game.js';
import { initSketches } from './sketches.js';
import { extractJson } from '../sim/findme.mjs';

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

document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-track]');
    if (a) track(a.dataset.track, a.dataset.where);
    const l = e.target.closest('a[data-lang]');
    if (l) {
        document.cookie = `moves_lang=${l.dataset.lang}; path=/; max-age=31536000; SameSite=Lax`;
        if (l.dataset.lang !== data.lang) track('lang_switch', l.dataset.lang);
    }
});

// ---------- copy ----------
async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch { /* fall back */ }
    try {
        const t = document.createElement('textarea');
        t.value = text; t.setAttribute('readonly', ''); t.className = 'hp';
        document.body.append(t); t.select();
        const ok = document.execCommand('copy');
        t.remove();
        return ok;
    } catch { return false; }
}

const api = async (path, body) => {
    const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), credentials: 'omit' });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.json().catch(() => ({}));
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- votes: once per browser, can be undone ----------
const VOTES = 'mm.votes';
const votes = (() => { try { return JSON.parse(localStorage.getItem(VOTES) || '{}'); } catch { return {}; } })();
const saveVotes = () => { try { localStorage.setItem(VOTES, JSON.stringify(votes)); } catch { /* off */ } };
function paintVote(id) {
    const b = document.querySelector(`[data-vote="${id}"]`), u = document.querySelector(`[data-unvote="${id}"]`);
    if (!b) return;
    const on = !!votes[id];
    b.setAttribute('aria-pressed', String(on));
    b.querySelector('.vote-label').textContent = on ? data.ideas.voted : data.ideas.vote;
    u.hidden = !on;
}
document.querySelectorAll('[data-vote]').forEach((b) => {
    const id = b.dataset.vote;
    paintVote(id);
    b.addEventListener('click', () => {
        if (votes[id]) { delete votes[id]; track('unvote', id); } else { votes[id] = 1; track('vote', id); }
        saveVotes(); paintVote(id);
    });
    document.querySelector(`[data-unvote="${id}"]`).addEventListener('click', () => {
        if (!votes[id]) return;
        delete votes[id]; track('unvote', id); saveVotes(); paintVote(id); b.focus();
    });
});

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

// ---------- goal card: copy the prompt, make the GitHub link, or send by form ----------
(function goalCard() {
    const box = $('gc-card');
    if (!box) return;
    const T = data.today;
    const CARD = 'mm.card';
    const MAX = { title: 80, who: 200, problem: 600, move: 300, judge: 400, risk: 300, game: 40, author: 60, source: 300 };
    const REQ = ['title', 'who', 'problem', 'move', 'judge', 'risk', 'game', 'author'];
    const GAMES = ['find-me', 'where-was-this', 'fly-my-city', 'no-steps', 'one-button', 'everyone-home', 'beat-the-record', 'does-it-add-up', 'new'];
    const shown = Date.now();
    try { box.value = localStorage.getItem(CARD) ?? ''; } catch { /* off */ }
    box.addEventListener('input', () => { try { localStorage.setItem(CARD, box.value.slice(0, 20000)); } catch { /* off */ } $('gc-link').hidden = true; });

    $('gc-copy').addEventListener('click', async (e) => {
        const b = e.currentTarget;
        const ok = await copyText($('gc-prompt').textContent);
        track('prompt_copy', 'goal-card');
        const old = b.textContent;
        b.textContent = ok ? data.game.copied : data.game.copyFail;
        if (!ok) $('gc-prompt').closest('details').open = true;
        setTimeout(() => { b.textContent = old; }, 1800);
    });

    const say = (text, cls) => { const s = $('gc-status'); s.replaceChildren(); const p = document.createElement('p'); p.className = cls; p.textContent = text; s.append(p); };
    $('gc-make').addEventListener('click', () => {
        $('gc-link').hidden = true;
        const x = extractJson(box.value, (v) => v && typeof v === 'object' && !Array.isArray(v) && ('title' in v || 'problem' in v || 'judge' in v));
        if (!x.ok) { say(T.cardNone, 'bad'); return; }
        const card = {};
        for (const k of Object.keys(MAX)) if (typeof x.value[k] === 'string' && x.value[k].trim()) card[k] = x.value[k].trim();
        const missing = REQ.filter((k) => !card[k]);
        if (missing.length) { say(fill(T.cardMissing, { fields: missing.map((m) => `"${m}"`).join(', ') }), 'bad'); return; }
        const long = Object.keys(card).find((k) => card[k].length > MAX[k]);
        if (long) { say(fill(T.cardTooLongField, { field: long, max: MAX[long] }), 'bad'); return; }
        if (!GAMES.includes(card.game)) { say(T.cardBadGame, 'bad'); return; }
        if (Object.values(card).some((v) => /[^\s@]+@[^\s@]+\.[a-z]{2,}/i.test(v) || /\+?\d[\d\s().-]{7,}\d/.test(v))) { say(T.cardSecret, 'bad'); return; }
        if (card.source && !/^https:\/\/\S+$/.test(card.source)) delete card.source;
        const named = box.value.match(/([a-z0-9]+(?:-[a-z0-9]+)*)\.json/);
        const slug = (named ? named[1] : card.title.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')).slice(0, 60) || 'my-goal';
        const value = encodeURIComponent(JSON.stringify(card, null, 2) + '\n');
        if (value.length > 5000) { say(T.linkTooLong, 'bad'); return; }
        $('gc-open').href = `${data.links.newGoal}?filename=${encodeURIComponent(slug + '.json')}&value=${value}`;
        say(fill(T.cardOk, { title: card.title }), 'ok');
        $('gc-link').hidden = false;
    });

    $('gc-send').addEventListener('click', async () => {
        const st = $('gc-send-status');
        const text = box.value.trim();
        if (!text) { st.textContent = data.feedback.empty; box.focus(); return; }
        const b = $('gc-send');
        b.disabled = true; st.textContent = data.feedback.sending;
        const w = MIN_MS - (Date.now() - shown);
        if (w > 0) await wait(w);
        try {
            const r = await api('/api/report', { kind: 'idea', message: ('[goal card]\n' + text).slice(0, 2000), contact: $('gc-contact').value.trim() || undefined, lang: data.lang, page: 'goal-card', website: $('gc-website').value, t: Date.now() - shown });
            st.textContent = fill(T.sent, { id: r.id || '-' });
        } catch {
            st.textContent = data.feedback.fail;
        } finally { b.disabled = false; }
    });
})();

// ---------- home page: the game and the idea sketches ----------
if ($('game')) {
    try { initGame(data, { track, copyText }); } catch (e) { keep(`game: ${e.message}`); console.error(e); }
}
if (document.querySelector('[data-sketch]')) {
    initSketches({ onPlay: (id) => track('demo_play', id), labels: { play: data.ideas.playSketch, pause: data.ideas.pauseSketch } });
}
