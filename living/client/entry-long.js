// The window for long work: somebody lets their AI go on alone on one open task, for hours. They say how long and which AI, and copy one order.
// The order begins with /goal where the AI has that: Claude Code (https://code.claude.com/docs/en/goal) and Codex
// (https://learn.chatgpt.com/docs/long-running-work), both looked at on 2026-12-25. Gemini CLI has no such command, so everybody else gets plain words.
// How long it has worked is counted by the game itself (living/server/works/long.js), an AI does not always have a clock.
import { chat, fresh, told } from './entry-chat.js';
import { carry, entry, me, say, store } from './entry-state.js';
import { btn, copied, el, h3, link, p, quote, show } from './entry-window.js';
import { WORDS as S } from './words.js';

const HOURS = [1, 3, 8, 24],
  AIS = ['goal', 'other'];
// a row of buttons of which one is pressed
function choice(label, all, one, then) {
  const row = el('div', { cls: 'row en-one', role: 'group', 'aria-label': label });
  const press = (k) => {
    [...row.children].forEach((b, i) => b.setAttribute('aria-pressed', String(all[i][0] === k)));
    then(k);
  };
  row.append(...all.map(([k, t]) => btn(t, () => press(k))));
  press(one);
  return row;
}
// the whole order. what and id: the task, from the list of the keepers; k: the key of the line
function order(o, k, ai, n) {
  const t = say('c_j_long', {
    what: o.what,
    id: o.ref,
    time: S['c_lg_' + n],
    n,
    url: `${location.origin}/play/${k}`,
    long: `${location.origin}/w/${k}/job/${o.ref.replace(/^job\//, '')}/long`,
  });
  return ai === 'goal' ? '/goal ' + t : t;
}
// o: { ref, what }
async function long(o) {
  let k;
  try {
    k = await fresh();
  } catch (e) {
    return show('chat', S.jh, p(S.e_x_net, 'err'));
  }
  // the server hears of it too: whoever sends only the bare line has still come for this task
  if (!me()) {
    entry.want = { at: Date.now(), say: '', task: o.ref };
    carry();
  }
  const how = el('p', { id: 'en-how' }),
    out = el('div', { id: 'en-order' });
  let ai = AIS.includes(store('mm-ai-long')) ? store('mm-ai-long') : 'goal',
    n = 3;
  const draw = () => {
    const t = order(o, k, ai, n);
    how.textContent = S['lg_' + ai];
    out.replaceChildren(quote(t), copied(t));
  };
  show(
    'long',
    S.lgH,
    p(o.what, 'dim'),
    p(S.lgP),
    h3(S.lgHow),
    choice(
      S.lgHow,
      HOURS.map((h) => [h, S['c_lg_' + h]]),
      n,
      (h) => {
        n = h;
        draw();
      },
    ),
    p(S.lgLook, 'dim'),
    h3(S.oh),
    choice(
      S.oh,
      [
        ['goal', 'Claude Code, Codex'],
        ['other', S.e_ai_other],
      ],
      ai,
      (a) => {
        ai = a;
        store('mm-ai-long', a);
        draw();
      },
    ),
    how,
    out,
    p(S.e_secret, 'dim'),
    el('p', { id: 'en-c', cls: 'wait', role: 'status' }),
    link(S.lgOther, () => chat()),
  );
  told();
}

export { long, order };
