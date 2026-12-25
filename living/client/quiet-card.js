// The card on the screen: it opens, it closes, its lines and its buttons. What it says is made in cards.js.
import { wish } from './quiet-cards.js';
import { room } from './quiet-room.js';
import { $, app, mine, now, quiet, say } from './quiet-state.js';
import { act } from './quiet-touch.js';
import { WORDS as S } from './words.js';

// ---------- the card ----------
// what "this" is now, for the chat: a thing, a world, a spot; {} when they touched something that has no name for a chat
const point = async (b) => {
  if (!mine()) return null;
  try {
    return await app.post('point', b);
  } catch (e) {
    return null;
  }
};
function close() {
  quiet.card = null;
  quiet.tapped = null;
  $('card').hidden = true;
  quiet.slowAt = 0;
  if (quiet.hunted && now() > quiet.huntTill) {
    quiet.hunted = '';
    app.rings();
  }
}
function button(b, cls) {
  const e = document.createElement('button');
  e.type = 'button';
  e.className = cls;
  e.textContent = b.id === 'connect' ? $('ai').textContent : b.t;
  e.onclick = () => act(b.id, e);
  return e;
} // the button of the chat says the same everywhere
// d: what cards.js made of it; ctx: what the buttons need
function open(d, ctx) {
  quiet.card = Object.assign(d, { ctx });
  const box = $('card-in'),
    hot = d.buttons.some((b) => b.hot),
    el = (tag, text, cls) => {
      const e = document.createElement(tag);
      if (cls) e.className = cls;
      e.textContent = text;
      into.append(e);
      return e;
    };
  let into = box;
  box.textContent = '';
  el('h3', d.title);
  if (d.who) el('p', d.who, d.over ? 'over' : 'dim');
  const fact = () => d.fact && el('p', d.fact, 'fact');
  if (d.kind !== 'world' && !d.fold) fact();
  const para = (q) => {
    if (typeof q === 'string') return el('p', q);
    if (q.clip) return el('p', q.clip, 'clip');
    if (q.go) {
      const e = el('p', '', 'links');
      e.append(button({ id: q.go, t: q.t }, 'link'));
      return e;
    }
    const e = el('p', q.t + ' ');
    if (q.href) {
      const a = document.createElement('a');
      a.href = q.href;
      a.target = '_blank';
      a.rel = 'noopener';
      a.textContent = q.a;
      e.append(a);
    }
    return e;
  };
  for (const q of d.text) para(q);
  if (d.kind === 'world' || d.fold) fact();
  // fold: a card for a small screen. What it is, the one thing to do and its button are seen at once, all the rest lies under one "More"
  const said = () => {
    if (d.quote) {
      if (d.quote[0]) el('p', d.quote[0], 'dim');
      el('q', d.quote[1]);
    }
  };
  if (!d.fold) said();
  const row = document.createElement('div');
  row.className = d.fold ? 'row stay' : 'row';
  if (d.buttons.length) {
    row.append(...d.buttons.map((b) => button(b, b.hot ? 'big hot' : 'big')));
    box.append(row);
  }
  if (d.note) el('p', d.note, 'dim');
  const lines = () => {
    if (!d.lines.length) return;
    const guest = !mine();
    if (d.kind !== 'taken') el('p', guest ? S.askHead : d.or || S.sayChat, 'dim');
    for (const l of d.lines) {
      const e = document.createElement('div'),
        t = document.createElement('span'),
        c = document.createElement('button');
      e.className = l.t.length > 60 ? 'line long' : 'line';
      t.textContent = l.t;
      c.type = 'button';
      c.textContent = guest ? S.ask : S.copy;
      c.onclick = () => (guest ? wish(say('c_wish', { what: l.t })) : app.copy(l.t, c));
      e.append(t, c);
      into.append(e);
    }
  };
  if (!d.fold || !hot) lines();
  if (d.fold) {
    const e = document.createElement('details'),
      h = document.createElement('summary');
    h.textContent = S.more;
    e.append(h);
    box.append(e);
    into = e;
    said();
    if (hot) lines();
    d.more.forEach(para);
  } else if (d.more && d.more.length) {
    const e = document.createElement('details'),
      h = document.createElement('summary');
    h.textContent = d.moreT || S.more;
    e.append(h, ...d.more.map(para));
    box.append(e);
  }
  if (d.links.length) {
    const e = document.createElement('p');
    e.className = 'links';
    e.append(...d.links.map((b) => button(b, 'link')));
    into.append(e);
  }
  $('card').hidden = false;
  $('card').scrollTop = 0; // two lines of a long text and "read on"; what is folded away is measured when it opens
  const read = () => {
    for (const e of box.querySelectorAll('.clip'))
      if (e.clientHeight && !e.dataset.on && e.scrollHeight > e.clientHeight + 2) {
        e.dataset.on = 1;
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'link';
        b.textContent = S.pRead;
        b.onclick = () => {
          e.classList.remove('clip');
          b.remove();
        };
        e.after(b);
      }
  };
  read();
  for (const e of box.querySelectorAll('details')) e.addEventListener('toggle', read);
  app.alone('card');
  room();
  quiet.slowAt = 0;
}

export { close, open, point };
