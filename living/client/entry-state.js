// What the parts of the entry share: what the page lends them, how far this page has come, who it is now, and a few small tools.
import { read } from './net.js';
import { WORDS as S } from './words.js';

const HOUR = 36e5,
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
      j = await read(r).catch(() => ({}));
    if (j.unsure) h.toast(S.e_x_unsure, 12000);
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
const say = S.say;

// what the page gives: its words with the server, its own player, its small box
let h;
const lend = (o) => {
  h = o;
};
// how far this page has come. A name that more than one file writes lives here; everything else belongs to one file
const entry = {
  // the chat of a page without a player: '', new, read or linked
  state: '',
  // the key of the line for a new chat, only in the memory of this page
  line: '',
  // which window is open
  view: '',
  want: null,
  // the question of the device that is open
  ctl: null,
};
// the lines over the buttons that the person has closed
const shut = {};
let dead = null;
const me = () => {
  const m = h.me();
  return m && !m.guest ? m : null;
};
// What the person chose on a card before their chat was there, {say, task, at}: for ten minutes every line that they copy carries it,
// and a task is taken on the server too, so that the chat hears of it even when only the bare line was sent
const wish = () => (entry.want && Date.now() - entry.want.at < 6e5 ? entry.want : null),
  carries = (t) => (wish() && entry.want.say ? `${t} ${entry.want.say}` : t);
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
  entry.state = '';
  entry.line = '';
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

export {
  $,
  away,
  be,
  bytes,
  carries,
  carry,
  clock,
  dead,
  device,
  entry,
  fell,
  go,
  h,
  here,
  hi,
  HM,
  HOUR,
  lang,
  later,
  lend,
  me,
  say,
  shut,
  store,
  text,
  when,
  wish,
};
