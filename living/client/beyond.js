// A world that runs on another server, in a sealed frame (docs/beyond.md). Before the first visit a card says what it is; above the frame there is always a
// bar of ours, outside of it, so nothing in there can cover it or take away the way back. Everything the owner wrote goes in as text, never as HTML.
import { talk } from './beyond-talk.js';
import { API, post } from './net.js';
import { $, here } from './state.js';
import { report } from './tell.js';
import { toast } from './windows.js';
import { WORDS as S } from './words.js';

const BEAT = 20000, // ms: so often the server hears that somebody still sits in there
  KNOWN = 'mm-beyond:'; // + the host: this browser has said yes to it, and to how many MB
let at = null, // what the server says of the place: { sig, name, host, url, origin, kind, mb, seats }, or { sig, name, host, shut }
  open = null, // the frame that is there now: { box, frame, tab, hear, beat, whole }
  asking = false,
  moved = false; // the server has said that the address is another one now, and the new one is not here yet
// while the frame is there our own picture stands still: the graphics card belongs to it
const away = () => !!open;

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
};
const press = (text, f, cls) => {
  const b = el('button', cls, text);
  b.type = 'button';
  b.onclick = f;
  return b;
};
// ---------- has this browser said yes to that host ----------
const agreed = (o) => {
  try {
    const mb = localStorage.getItem(KNOWN + o.host);
    return mb !== null && Number(mb) >= o.mb; // whoever said yes to 20 MB has not said yes to 2,000
  } catch {
    return false;
  }
};
const agree = (o) => {
  try {
    localStorage.setItem(KNOWN + o.host, String(o.mb));
  } catch {
    /* it is asked again the next time */
  }
};

// ---------- the card before it ----------
const hide = () => {
  const c = $('beyond-card');
  if (c) c.remove();
};
// why: a word of the reasons below, said on top of the card
function card(why) {
  hide();
  const o = at,
    c = el('section');
  if (!o) return;
  c.id = 'beyond-card';
  c.setAttribute('role', 'dialog');
  c.setAttribute('aria-labelledby', 'beyond-h');
  const h = el('h2', '', o.name),
    row = el('div', 'row');
  h.id = 'beyond-h';
  c.append(h);
  if (why) c.append(el('p', 'why', S['bd_' + why] || S.lost));
  if (o.shut) c.append(el('p', '', S.say('bdShut', { host: o.host })));
  else {
    c.append(el('p', '', S.say('bdRuns', { host: o.host })));
    const l = el('ul');
    l.append(
      el('li', '', o.kind === 'stream' ? S.bdStream : o.mb ? S.say('bdMb', { n: o.mb }) : S.bdMbNone),
      el('li', '', S.bdSees),
      el('li', '', S.bdKey),
    );
    c.append(l);
    row.append(press(S.bdGo, () => enter(o), 'big hot'));
  }
  row.append(press(o.shut ? S.bdFine : S.bdNot, hide, 'big'));
  c.append(row);
  document.body.append(c);
}

// ---------- the frame ----------
function bar(o) {
  const b = el('div', 'bar'),
    p = here.place,
    who = here.me && p.id === here.me.id ? S.iwOwn : S.say('iwOf', { who: p.name }),
    full = document.documentElement.requestFullscreen && press(S.bdFull, whole);
  b.append(
    press(S.bdBack, () => leave(), 'hot'),
    el('b', '', who),
    el('span', 'host', o.host),
    el('span', 'not', S.bdNotOurs),
    el('span', 'load'),
    ...(full ? [full] : []),
    press(S.report, (e) => report(e.currentTarget, 'elsewhere'), 'link'),
  );
  b.children[4].setAttribute('role', 'status');
  return b;
}
// our page takes the whole screen, never the frame: so the bar stays
function whole() {
  if (document.fullscreenElement) return void document.exitFullscreen().catch(() => {});
  document.documentElement
    .requestFullscreen({ navigationUI: 'hide' })
    .then(() => {
      if (open) open.whole = true;
    })
    .catch(() => {});
}
function sealed(o) {
  const f = el('iframe');
  // no way to move our page, open windows, download or send forms. allow-same-origin gives the page back its OWN address, which engines need; it is
  // safe only because the server refuses every address of ours (beyond.js there)
  f.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-pointer-lock');
  // no camera, microphone, place, payment, USB, clipboard, and no whole screen
  f.setAttribute('allow', 'gamepad; autoplay; xr-spatial-tracking');
  f.setAttribute('referrerpolicy', 'no-referrer');
  f.title = `${o.name} (${o.host})`;
  // only Chrome has it: that page comes without the cookies it has set elsewhere. Nothing of ours relies on it
  if ('credentialless' in f) f.credentialless = true;
  f.src = o.url;
  return f;
}
// somebody wants in: a seat first, then the page
async function enter(o) {
  if (open || asking) return;
  asking = true;
  let tab = '';
  try {
    ({ tab } = await post('seat', { sig: o.sig }));
  } catch (e) {
    moved = e.message === 'changed';
    if (at === o) card(S['bd_' + e.message] ? e.message : 'lost');
    return;
  } finally {
    asking = false;
  }
  // the person has gone on while the server was asked
  if (at !== o) return void free(tab);
  agree(o);
  hide();
  show(o, tab);
}
function show(o, tab) {
  const box = el('div'),
    frame = sealed(o),
    me = { box, frame, tab, sig: o.sig, whole: false };
  let loads = 0;
  box.id = 'beyond';
  // a second page in the frame is another one than the visitor said yes to, and we can not see which
  frame.addEventListener('load', () => {
    if (++loads > 1 && open === me) leave('again');
  });
  box.append(bar(o), frame);
  const load = box.querySelector('.load');
  me.hear = talk({
    win: () => (open === me ? frame.contentWindow : null),
    origin: o.origin,
    lang: S.tongue,
    pass: () => post('pass', { sig: o.sig, tab }),
    progress: (n) => (load.textContent = n < 1 ? S.say('bdLoad', { p: Math.floor(n * 100) }) : ''),
    leave: () => leave(),
  });
  me.beat = setInterval(() => stay(me, o), BEAT);
  open = me;
  addEventListener('message', me.hear);
  document.body.append(box);
  frame.focus();
}
// the server hears that somebody still sits there. It says no when the owner has closed the world, changed the address, or another tab has the seat;
// a server that does not answer is no reason to throw anybody out
async function stay(me, o) {
  try {
    await post('seat', { sig: o.sig, tab: me.tab });
  } catch (e) {
    if (open === me && e.status >= 400 && e.status < 500 && e.status !== 429) leave(e.message);
  }
}
const free = (tab) => post('seat', { tab, bye: 1 }).catch(() => {});
// out of it, and the frame out of the page. why: said on the card; nothing when the person wanted it
function leave(why) {
  const me = open;
  if (!me) return;
  open = null;
  moved = why === 'changed' && at && at.sig === me.sig;
  removeEventListener('message', me.hear);
  clearInterval(me.beat);
  me.box.remove();
  if (me.whole && document.fullscreenElement) document.exitFullscreen().catch(() => {});
  free(me.tab);
  if (why && at) card(why);
  else if (why) toast(S['bd_' + why] || S.lost, 6000);
}
addEventListener('pagehide', () => {
  if (open) navigator.sendBeacon(API + 'seat', JSON.stringify({ tab: open.tab, bye: 1 }));
});

// ---------- what the server says of the place ----------
// o: where the inner world of this page runs, or nothing. It comes again and again, and only something new changes the page
function learn(o) {
  o = o || null;
  if (o === at || (o && at && o.sig === at.sig && !o.shut === !at.shut)) return;
  const was = !!open;
  at = o;
  hide();
  const b = $('beyond-in');
  b.hidden = !o;
  if (o) b.textContent = S.say('bdIn', { what: o.name });
  if (was) leave(o ? 'changed' : '');
  else if (o && moved) card('changed');
  // whoever flies or races is not interrupted: the button waits for them
  else if (o && !here.F.on && !here.RC.on) begin();
  moved = false;
}
const begin = () => (!at.shut && agreed(at) ? enter(at) : card());
$('beyond-in').onclick = begin;

export { away, learn };
