// The ways back into the own world: the line of the chat, the finger, the code on paper; what is said when a way does not open,
// and when this page is put out of its world.
import { hud } from './entry-bar.js';
import { chat } from './entry-chat.js';
import { keep, paper } from './entry-keep.js';
import { be, bytes, device, entry, fell, go, h, hi, say, store, text, when, wish } from './entry-state.js';
import { box, btn, close, copied, el, free, h3, note, once, p, quote, row, show } from './entry-window.js';
import { WORDS as S } from './words.js';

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
  entry.ctl = new AbortController();
  try {
    c = await navigator.credentials.get({
      signal: entry.ctl.signal,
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
    entry.ctl = null;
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
  entry.state = '';
  entry.line = '';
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
        r.error === 'used' ? S.e_x_used : r.error === 'old' ? S.e_x_old : r.error === 'net' ? S.e_x_net : S.e_x_link,
        'err',
      ),
    );
}

async function guest() {
  try {
    const r = await h.post('guest', { name: S.guest });
    await be(r.key);
  } catch (e) {
    h.hint(S.full, true);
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
  entry.state = '';
  entry.line = '';
  hud();
  await guest();
  if (!dead) return;
  store('mm-dead', JSON.stringify({ at: dead.at, why: dead.why }));
  farewell(dead);
}
// it says so every time the page is opened, until the person has closed this window or is back
function farewell(dead) {
  have();
  entry.view = 'dead';
  const t = box.querySelector('h2');
  t.textContent = S.e_dead;
  t.after(
    p(say(dead.why === 'idle' ? 'e_dead_idle' : 'e_dead_p', { when: when(dead.at, true) }), 'err'),
    p(S.e_dead_back),
  );
}

export { failed, farewell, gone, guest, have, inside, sign };
