// The line that connects a chat: which AI it is, the words for it, and the question before a new world is made.
import { have } from './entry-back.js';
import { hud } from './entry-bar.js';
import { keep } from './entry-keep.js';
import { $, HOUR, carries, carry, entry, h, me, say, store } from './entry-state.js';
import { story } from './entry-story.js';
import { who } from './entry-who.js';
import { btn, copied, el, h3, link, p, quote, row, show } from './entry-window.js';
import { WORDS as S } from './words.js';

// ---------- the chat ----------
// The line for a new chat. Its key is only in the memory of this page; a new window makes a new line, and all lines lead to one player
async function fresh() {
  if (entry.line) return entry.line;
  const r = await h.post('invite', {});
  if (!r.known) entry.state = 'new';
  entry.line = r.key;
  hud();
  return entry.line;
}
const linker = (k) =>
  `https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=${encodeURIComponent('Million Moves')}&connectorUrl=${encodeURIComponent(`${location.origin}/mcp/${k}`)}`;
// not every AI can come in by itself: first which one it is, then only the words that are true for it, right above the sentence
const AIS = [
  ['claude', 'Claude'],
  ['gpt', 'ChatGPT'],
  ['other', S.e_ai_other],
];
function which(k) {
  const how = el('p', { id: 'en-how' }),
    row = el('div', { cls: 'row', id: 'en-ai', role: 'group', 'aria-label': S.oh }),
    now = AIS.some((a) => a[0] === store('mm-ai')) ? store('mm-ai') : 'claude';
  const pick = (id) => {
    store('mm-ai', id);
    [...row.children].forEach((b, i) => b.setAttribute('aria-pressed', String(AIS[i][0] === id)));
    how.replaceChildren(
      ...(id === 'claude'
        ? [el('a', { href: linker(k), target: '_blank', rel: 'noopener' }, S.mgo), ' ' + S.md]
        : [id === 'gpt' ? S.gp : S.e_ai_o]),
    );
  };
  row.append(...AIS.map(([id, name]) => btn(name, () => pick(id))));
  pick(now);
  return [row, how];
}
async function chat(again) {
  if (window.MMStat) window.MMStat.step('connect_shown');
  // the connector is there and nobody talks yet: only the words that are missing now, nothing to copy twice
  if (entry.state === 'linked' && !me() && again !== true) {
    const t = carries(S.e_play);
    carry();
    return show(
      'chat',
      S.e_linked,
      p(S.e_linked_p),
      quote(t),
      copied(t),
      el(
        'div',
        {},
        link(S.oh, () => chat(true)),
      ),
      link(S.e_have, have),
    );
  }
  let k;
  try {
    k = await fresh();
  } catch (e) {
    return show('chat', S.jh, p(S.e_x_net, 'err'));
  }
  const m = me(),
    t = carries(say(m ? 'e_ctext' : 'ctext', { url: `${location.origin}/play/${k}` }));
  carry();
  show(
    'chat',
    !m ? S.jh : m.chat > Date.now() - HOUR ? say('lh', { who: m.name }) : S.e_go_on,
    p(m ? S.e_go_p : S.cp),
    h3(S.oh),
    ...which(k),
    quote(t),
    copied(t),
    m ? null : p(S.e_secret, 'dim'),
    el('p', { id: 'en-c', cls: 'wait', role: 'status' }),
    m
      ? el('div', { cls: 'row en-foot' }, btn(S.e_keep, keep), btn(S.e_who, who), btn(S.e_story, story))
      : link(S.e_have, have),
  );
  told();
}
function told() {
  const c = $('en-c');
  if (c) c.textContent = me() || !entry.state ? '' : entry.state === 'read' ? S.sread : S.snew;
}
// before a new world is made: perhaps there is one already
const ask = () => show('ask', S.e_q, p(S.e_q_p), row(btn(S.e_no, chat, 'big hot'), btn(S.e_yes, have, 'big')));
function open(o) {
  if (o) entry.want = Object.assign({ at: Date.now() }, o);
  if (me() || entry.state) return chat();
  return ask();
}

export { chat, fresh, open, told };
