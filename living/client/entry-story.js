// The window "what changed": every hand in every go, and the way back to a moment.
import { deed, face, hands, isWay, named, title } from './entry-names.js';
import { fresher } from './entry-out.js';
import { bring, coins, moves, will } from './entry-plan.js';
import { HM, clock, go, h, lang, me, say, when } from './entry-state.js';
import { who } from './entry-who.js';
import { box, btn, close, el, h3, link, note, once, p, row, show, stay } from './entry-window.js';
import { WORDS as S } from './words.js';

// the day of a change by its name
const today = (t) => {
  const o = (x) => new Date(x).setHours(0, 0, 0, 0),
    n = Math.min(0, Math.round((o(t) - o(Date.now())) / 864e5));
  /* the clock of the server may be a little ahead */ let s = '';
  try {
    s =
      n > -2
        ? new Intl.RelativeTimeFormat(lang(), { numeric: 'auto' }).format(n, 'day')
        : clock(t, { weekday: 'long', day: 'numeric', month: 'long' });
  } catch (e) {
    s = clock(t, { day: 'numeric', month: 'long' });
  }
  return s.charAt(0).toUpperCase() + s.slice(1);
};
let seen = [];
async function story(more) {
  const old = more === true,
    r = await go('story', { skip: old ? seen.length : 0 });
  if (r.error) {
    if (r.s === 410) return h.mine();
    return show('story', S.e_story, p(S.e_x_net, 'err'));
  }
  for (const [id, a] of Object.entries(r.hands)) hands[id] = Object.assign({ id }, a);
  seen = old ? seen.concat(r.groups) : r.groups;
  const top = box.scrollTop,
    list = [];
  let d = '';
  for (const g of seen) {
    const t = today(g.at);
    if (t !== d) {
      d = t;
      list.push(el('h4', {}, t));
    }
    list.push(group(g));
  }
  show(
    'story',
    S.e_story,
    p(S.e_story_p),
    ...list,
    seen.length ? null : p(S.e_story_none),
    seen.some((g) => !g.can && !g.over && !g.past && !g.host && g.lines.length) ? p(S.e_story_no, 'dim') : null,
    row(
      r.more
        ? btn(
            S.e_older,
            once(() => story(true)),
          )
        : null,
      btn(S.e_who, who),
    ),
  );
  if (old) box.scrollTop = top;
}
// One hand in one go. The button goes back to before all of it; with several changes a finer choice opens, one button for each
function group(g) {
  const a = hands[g.by] || {},
    back = (n) => () => turn({ n }, story),
    fine = g.can && !g.b && g.lines.length > 1,
    card = el(
      'div',
      { cls: 'w en-g' },
      face(a),
      el(
        'div',
        { cls: 'en-what' },
        h3(g.host ? clock(g.at, HM) : `${clock(g.at, HM)} · ${title(a)}`),
        g.host
          ? p(
              say(g.lines.some((x) => x.what === 'back' || x.what === 'made') ? 'e_g_host_back' : 'e_g_host', {
                who: g.host,
              }),
            )
          : g.came && isWay(a)
            ? p(S.e_g_way)
            : g.came
              ? p(g.from && hands[g.from] ? say('e_g_in', { who: named(g.from) }) : S.e_g_new)
              : g.gone
                ? p(S.e_g_out)
                : g.re
                  ? p(g.bt ? say('e_g_redo', { when: when(g.bt) }) : S.e_g_back0)
                  : g.bu
                    ? p(S.e_g_undo)
                    : g.b
                      ? p(g.bt ? say('e_g_back', { when: when(g.bt) }) : S.e_g_back0)
                      : null,
        ...g.lines.map((x, i) =>
          el(
            'p',
            { cls: 'en-line' },
            el(
              'span',
              {},
              g.over && x.what === 'paid'
                ? say('e_r_paid', { names: coins([x]) })
                : g.over && x.what === 'grown'
                  ? say('e_r_grown', { n: x.coins })
                  : deed(x),
            ),
            fine && i ? btn(S.e_from, back(x.n)) : null,
            x.e ? bring(x) : null,
          ),
        ),
        g.more ? p(say('e_more', { n: g.more }), 'dim') : null,
        g.over ? p(S.e_g_over, 'dim') : g.past ? p(S.e_g_past, 'dim') : null,
        !g.can || !(g.b || g.n)
          ? null
          : el(
              'div',
              { cls: 'en-act' },
              btn(g.b ? S.e_undo_it : S.e_turn_to, g.b ? () => turn({ b: g.b }, story) : back(g.n)),
              fine ? link(S.e_finer, () => card.classList.toggle('fine')) : null,
            ),
      ),
    );
  return card;
}
// first the plan, by names; then the deed; and that can be taken back too
async function turn(o, back, plan) {
  const q = plan || (await go('plan', o));
  if (q.error)
    return q.s === 410
      ? h.mine()
      : show(
          'turn',
          S.e_turn_q,
          p(q.error === 'passed' ? S.e_g_past : S.e_x_net, 'err'),
          stay(btn(S.e_back, back, 'big')),
        );
  const any = moves(q);
  show(
    'turn',
    S.e_turn_q,
    plan ? p(S.e_w_new, 'err') : null,
    ...(any ? will(q, 'e_w_') : [p(S.e_w_none), ...will(q, 'e_w_').slice(1)]),
    stay(
      any
        ? btn(
            S.e_turn,
            once(() => take(o, q, back)),
            'big hot',
          )
        : null,
      btn(S.e_back, back, any ? 'big' : 'big hot'),
    ),
  );
}
async function take(o, q, back) {
  const r = await go('take', Object.assign({ mark: q.mark }, o));
  if (r.error === 'changed') return turn(o, back, r.plan);
  if (r.error) return note(r.error === 'slow' ? S.e_x_turns : r.error === 'passed' ? S.e_g_past : S.e_x_net, true);
  await h.mine();
  show(
    'turned',
    S.e_done,
    ...will(r, 'e_r_'),
    fresher(),
    stay(btn(S.e_fine, close, 'big hot'), btn(S.e_story, story, 'big')),
  );
}
// the first line behind the bell, for somebody who has a world
const changed = () => (me() ? el('li', { cls: 'en-first' }, btn(S.e_story, story)) : null);

export { changed, story, take };
