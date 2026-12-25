// The line over the buttons, the same news on top of an open window, and the button of the chat.
import { have } from './entry-back.js';
import { chat } from './entry-chat.js';
import { keep } from './entry-keep.js';
import { title } from './entry-names.js';
import { stranger } from './entry-out.js';
import { $, HOUR, away, entry, go, h, here, later, me, say, shut, store, when } from './entry-state.js';
import { box, btn, close, el, free, once } from './entry-window.js';
import { WORDS as S } from './words.js';

// ---------- the line over the buttons: news first, then the way on, then the offer to keep the world ----------
// the line, and the button for somebody who has a world already
let bar, mine;
const said = (n) => say('e_news', { what: title(n), when: when(n.at) });
// A window lies over that line. Whoever is looking at it hears of the newcomer all the same: then the news are the first line of the window
function alarm() {
  const n = ((me() || {}).news || [])[0],
    old = $('en-alarm'),
    w = ['panel', 'worlds', 'give', 'langs', 'card'].map($).find((x) => x && !x.hidden);
  if (
    !n ||
    !w ||
    (w === box && ['who', 'sure', 'out', 'turn', 'turned'].includes(entry.view)) ||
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
  mine.hidden = !(h.me() || {}).guest || !!entry.state;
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
  entry.state = '';
  entry.line = '';
  entry.want = null;
  store('mm-home', '1');
  store('mm-dead', null);
  if (entry.view === 'chat' || entry.view === 'ask') close();
  h.hint(m.pick && m.pick.problem ? S.pHere : S.first);
  h.toast(S.unnamed(m.name) ? S.sready_new : say('sready', { who: m.name }), 5000);
}
function hud() {
  const m = me();
  if (m && entry.state) ready(m);
  $('ai').textContent = m
    ? S.aiOn
    : entry.state === 'linked'
      ? S.e_linked
      : entry.state === 'read'
        ? S.e_reading
        : entry.state
          ? S.e_wait
          : S.ai;
  $('ai').classList.toggle('calm', !m && (entry.state === 'new' || entry.state === 'read'));
  strip();
}

const readyBar = () => {
  bar = el('div', { id: 'en-bar', role: 'status', hidden: true });
  $('bar').prepend(bar);
  mine = btn(S.e_have, () => have());
  mine.id = 'en-mine';
  mine.hidden = true;
  $('ai').parentNode.before(mine); /* above the row: whatever comes later must not move the main button */
};

export { alarm, hud, readyBar };
