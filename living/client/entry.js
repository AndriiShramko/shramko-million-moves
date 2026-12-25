// How a person comes into their own world and back into it: the first question, the chat, the finger or the code on paper, who else is
// connected. The key of this page is a cookie that no script can read, so nothing here ever holds, shows or stores it. app.js gives the
// page (h) and asks: enter() at the start, open() for the button of the chat, tick() after every answer about the own player.
// This file is the beginning: the page comes in and waits for its chat. The windows stand in entry-*.js.
import { failed, farewell, gone, guest, have } from './entry-back.js';
import { hud, readyBar } from './entry-bar.js';
import { chat, open, told } from './entry-chat.js';
import { long } from './entry-long.js';
import { be, dead, entry, go, h, hi, lend, me, store, when } from './entry-state.js';
import { changed, story } from './entry-story.js';
import { box, close, readyWindow } from './entry-window.js';
import { WORDS as S } from './words.js';

// ---------- the page begins, waits, and hears that it is not welcome any more ----------
async function wait() {
  if (!entry.state || me() || document.hidden) return;
  let r;
  try {
    r = await h.get('invite');
  } catch (e) {
    return;
  }
  if (r.state === entry.state) return;
  if (r.state === 'ready') {
    await be('');
    return;
  }
  entry.state = r.state;
  hud();
  if (entry.state === 'linked' && entry.view === 'chat' && !box.hidden) chat();
  else told();
}
// The address is cleaned before anything else: neither a code nor a key from before may stay in it
async function enter() {
  const hash = location.hash.slice(1),
    code = (/^in=([\w-]{8,64})$/.exec(hash) || [])[1],
    asked = hash === 'have',
    line = hash === 'ai', // the button "Connect my AI" of the start page: the window with the line is open at once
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
      entry.state = (await h.get('invite')).state || '';
    } catch (e) {
      entry.state = '';
    }
    await guest();
  }
  hud();
  if (r && r.error) {
    if (r.error === 'other' || way === 'enter' || r.error === 'net') failed(r, way, body);
    else if (!m) failed({ error: 'unknown' }, way, body);
  } else if (r && m && r.home) h.toast(S.e_home, 4000);
  else if (r && m && !r.same) hi(m);
  if (line && !(r && r.error)) return open();
  if (m || (r && r.error)) return;
  if (asked) return have();
  try {
    const was = JSON.parse(store('mm-dead') || 'null');
    if (was && !entry.state) farewell(was);
  } catch (e) {
    store('mm-dead', null);
  }
}
// a visitor who came through the link of a problem: the line for their AI carries it, whenever they take it
const came = (o) => {
  if (!me() && !entry.want) entry.want = Object.assign({ at: Infinity }, o);
};
export function MMEntry(pages) {
  lend(pages);
  readyBar();
  readyWindow();
  setInterval(wait, 2500);
  return { enter, open, came, long, close, lost: gone, tick: hud, story, changed, when };
}
