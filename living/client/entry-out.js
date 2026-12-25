// Somebody is thrown out: the question before it, whoever goes along, and what they have changed.
import { chat } from './entry-chat.js';
import { deed, isChat, isWay, know, name, named, title } from './entry-names.js';
import { bring, fates, moves, will } from './entry-plan.js';
import { entry, go, h, me, say, when } from './entry-state.js';
import { story, take } from './entry-story.js';
import { who } from './entry-who.js';
import { btn, close, el, link, note, once, p, show, stay } from './entry-window.js';
import { WORDS as S } from './words.js';

// "not me": straight to the question about just that one
async function stranger(id) {
  const r = await go('who'),
    a = r.list && r.list.find((x) => x.id === id);
  if (!a || !a.can || a.ends) return who();
  know(r.list);
  sure(a, r.list);
}
// Before somebody is thrown out. Whoever has the line that let them in comes back with it, so that chat goes too, unless the person says no
let lost = false; // a chat was disconnected, perhaps the own one: the page offers a new line for it
function sure(a, l) {
  const mine = l.find((x) => x.me) || {},
    /* the chat that this page came from, or that has its line from here, is most likely the own one */ up =
      a.from && l.find((x) => x.id === a.from && !x.me && !isWay(x)),
    both = up && up.can && !up.ends ? el('input', { type: 'checkbox', id: 'en-both' }) : null,
    tree = (id) => l.filter((x) => x.from === id && !x.me).flatMap((x) => [x, ...tree(x.id)]),
    all = () => {
      const t = both && both.checked ? up : a;
      return [t, ...tree(t.id)];
    },
    /* called "not me" as something new: then the first offer begins when it came in */ not = () =>
      a.fresh || (both && both.checked) ? a.id : undefined,
    along = el('div', {});
  const tell = () => {
    const q = all().filter((x) => x !== a && x !== up);
    along.replaceChildren(
      ...(q.length
        ? [
            p(S.e_along),
            el(
              'div',
              { cls: 'en-lines' },
              ...q.map((x) => p(`${title(x)}, ${say('e_since', { when: when(x.made) })}`)),
            ),
            p(S.e_along_q),
          ]
        : []),
    );
  };
  if (both) {
    both.checked = true;
    both.onchange = tell;
  }
  tell();
  show(
    'sure',
    say('e_cut_q', { what: title(a) }),
    p(S.e_cut_p),
    both
      ? el(
          'label',
          {},
          both,
          ' ' +
            say(isChat(up) && (!up.from || mine.from === up.id || up.from === mine.id) ? 'e_host_own' : 'e_host', {
              who: name(up),
            }),
        )
      : up
        ? p(say('e_host_no', { who: name(up) }), 'dim')
        : null,
    along,
    stay(
      btn(
        S.e_cut,
        once(async () => {
          const q = all(),
            r = await go('cut', { id: q[0].id, not: not() });
          if (r.error)
            return note(
              r.error === 'earlier' ? (r.when ? say('e_when', { when: when(r.when) }) : S.e_earlier) : S.e_x_net,
              true,
            );
          entry.line = '';
          lost = lost || q.some(isChat);
          await h.mine();
          out(r);
        }),
        'big hot',
      ),
      btn(S.e_back, who, 'big'),
    ),
  );
}
const fresher = () =>
  lost && me()
    ? link(S.e_new_line, () => {
        lost = false;
        chat(true);
      })
    : null;
// They are out. If they had changed something, that comes now by itself, with the button that takes it back
function out(r) {
  const d = r.did,
    q = d && d.plan,
    late = r.later && r.later.length ? p(say('e_ends', { when: when(r.later[0].when) })) : null;
  if (!q || !(moves(q) || q.paid || q.found || q.grown || q.short))
    return show(
      'out',
      S.e_cut_ok,
      late,
      fresher(),
      stay(btn(S.e_fine, close, 'big hot'), btn(S.e_story, story, 'big')),
    );
  // one list: every line says what happened and, in bold, what becomes of it. Only what no line says comes after it
  const f = fates(q),
    many = new Set(d.lines.map((x) => x.by)).size > 1,
    list = d.lines.map((x) => {
      const t = moves(q) || x.what === 'paid' || x.what === 'grown' ? f.of(x) : '';
      return el(
        'p',
        {},
        `${x.what === 'short' ? '' : when(x.at) + ' · '}${many ? named(x.by) + ' · ' : ''}${deed(x)}${t ? '. ' : ''}`,
        t ? el('b', {}, t) : null,
        x.e ? bring(x) : null,
      );
    });
  show(
    'out',
    S.e_cut_ok,
    late,
    p(moves(q) ? S.e_out_both : S.e_out_p),
    el('div', { cls: 'en-lines' }, ...list),
    ...will(Object.assign(f.rest, { short: undefined }), 'e_w_').slice(1),
    q.short ? p(S.e_short_p, 'dim') : null,
    d.since ? p(say('e_out_stay', { when: when(d.since) })) : null,
    fresher(),
    stay(
      moves(q)
        ? btn(
            S.e_undo_theirs,
            once(() => take({ n: d.n, who: d.who }, q, () => out(r))),
            'big hot',
          )
        : null,
      btn(S.e_other_time, story, 'big'),
      btn(moves(q) ? S.e_keep_so : S.e_fine, close, 'big'),
    ),
  );
}

export { fresher, stranger, sure };
