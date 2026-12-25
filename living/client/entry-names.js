// Everybody who is connected has a name, a number and a face, and every change has its words.
import { say, when } from './entry-state.js';
import { el } from './entry-window.js';
import { WORDS as S } from './words.js';

// ---------- who is connected ----------
// everybody has a number and a face, so that two chats or two browsers are never one and the same in the eyes of the person
const hands = {},
  isChat = (a) => a.kind === 'chat' || a.kind === 'old',
  isWay = (a) => a.kind === 'pass' || a.kind === 'code',
  idle = (a) => a.kind === 'chat' && !a.seen && !a.me && !a.ends,
  know = (l) => {
    for (const a of l) hands[a.id] = a;
  };
const kind = (a) =>
    ({ page: S.e_k_page, chat: S.e_k_chat, old: S.e_k_old, pass: S.e_k_pass, code: S.e_k_code })[a.kind] || S.e_k_gone,
  name = (a) =>
    a.no
      ? `${kind(a)} ${a.no}`
      : /* a line for an AI gets its number when it is used */ a.kind === 'chat'
        ? S.e_k_idle
        : kind(a),
  title = (a) => [name(a), a.label === 'chat' ? '' : a.label, a.me ? S.e_this : ''].filter(Boolean).join(' · '),
  named = (id) => name(hands[id] || {});
const face = (a) => {
  const e = el(
    'span',
    { cls: 'en-face' + (isChat(a) ? ' chat' : ''), 'aria-hidden': 'true' },
    a.no ? String(a.no) : isWay(a) ? '★' : '?',
  );
  e.style.background = ['#5b6470', '#1f5fa8', '#b4531f', '#2f7a43', '#7a3f9d', '#a32b4e', '#0f7177'][
    a.no ? 1 + ((a.no + (isChat(a) ? 0 : 3)) % 6) : 0
  ];
  return e;
};
// one change in words
const deed = (x) => {
  const t =
    x.what === 'short'
      ? say('e_d_short', { name: x.name, at: when(x.at), til: when(x.til) })
      : say(x.what === 'changed' && x.to ? 'e_d_new' : 'e_d_' + (x.home ? 'home' : x.what), {
          name: x.name,
          to: x.to || '',
          text: x.text || '',
          n: x.count || x.coins || 1,
          names: x.things ? some(x.things) : '',
        });
  return x.off ? say('e_d_off', { what: t }) : x.not ? say('e_d_not', { what: t }) : t;
};
const some = (l) => (l.length > 8 ? say('e_and', { names: l.slice(0, 7).join(', '), n: l.length - 7 }) : l.join(', '));

export { deed, face, hands, idle, isChat, isWay, know, name, named, some, title };
