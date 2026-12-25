// The window "who is connected": every chat, every browser, every way back, the friends, the bin and the way out.
import { gone, inside, sign } from './entry-back.js';
import { keep } from './entry-keep.js';
import { deed, face, idle, isWay, know, title } from './entry-names.js';
import { sure } from './entry-out.js';
import { device, entry, go, h, me, say, store, when } from './entry-state.js';
import { story } from './entry-story.js';
import { btn, el, h3, link, note, once, p, row, show } from './entry-window.js';
import { WORDS as S } from './words.js';

// one of them, with what may be done about it; l: all who are connected
const item = (a, l) =>
  el(
    'div',
    { cls: 'w' + (a.fresh ? ' new' : '') },
    face(a),
    el(
      'div',
      { cls: 'en-what' },
      h3(title(a)),
      p(
        [
          say('e_since', { when: when(a.made) }),
          a.seen && !a.me ? say('e_seen', { when: when(a.seen) }) : '',
          a.ends ? say('e_ends', { when: when(a.ends) }) : '',
        ]
          .filter(Boolean)
          .join(', '),
        'dim',
      ),
      a.did ? p(say('e_did', { what: deed(a.did), when: when(a.did.at) }), 'dim') : null,
      !a.me && !a.can && a.when ? p(say('e_when', { when: when(a.when) }), 'dim') : null,
    ),
    a.me
      ? null
      : el(
          'div',
          { cls: 'en-do' },
          a.fresh && a.can
            ? btn(
                S.e_was_me,
                once(async () => {
                  await go('mine', { id: a.id });
                  await h.mine();
                  await who();
                }),
              )
            : null,
          a.can && !a.ends ? btn(S.e_cut, () => sure(a, l), 'hot') : null,
        ),
  );
async function who() {
  const r = await go('who');
  if (r.error) {
    if (r.s === 410) return h.mine();
    return show('who', S.e_who, p(S.e_x_net, 'err'));
  }
  know(r.list);
  const alone = !r.ways.kept && r.list.filter((a) => !isWay(a) && !a.me && a.seen).length === 0;
  const list = r.list.filter((a) => !idle(a)),
    spare = r.list.filter(idle),
    dead = spare.filter((a) => a.can),
    pals = r.friends || [];
  show(
    'who',
    S.e_who,
    p(S.e_who_p),
    ...[...list.filter((a) => a.fresh), ...list.filter((a) => !a.fresh)].map((a) => item(a, r.list)),
    list.some((a) => !a.me && !a.can && !a.when) ? p(S.e_earlier, 'dim') : null,
    device() && r.passkeys && r.ways.kept && r.list.some((a) => !a.can && !a.me)
      ? btn(
          S.e_prove,
          once(async () => {
            const x = await sign();
            if (x.error) return x.error === 'stop' ? 0 : note(x.error === 'net' ? S.e_x_net : S.e_x_pass, true);
            if (!x.same) {
              await inside(x);
            }
            await who();
          }),
        )
      : null,
    // lines that this page showed and nobody used are no chats: one quiet sentence, and one button for all of them
    spare.length
      ? el(
          'div',
          { cls: 'en-line en-idle' },
          el('span', { cls: 'dim' }, say('e_idle', { n: spare.length })),
          dead.length
            ? btn(
                S.e_idle_b,
                once(async () => {
                  for (const a of dead) await go('cut', { id: a.id });
                  entry.line = '';
                  await who();
                }),
              )
            : null,
        )
      : null,
    pals.length
      ? el(
          'div',
          { cls: 'en-pals' },
          el('h4', {}, S.e_pals),
          p(S.e_pals_p, 'dim'),
          ...pals.map((f) =>
            el(
              'div',
              { cls: 'en-line' },
              el('span', {}, f.name),
              btn(
                S.e_pals_b,
                once(async () => {
                  const x = await go('unfriend', { id: f.id });
                  if (x.error) return note(S.e_x_net, true);
                  await who();
                }),
                '',
              ),
            ),
          ),
        )
      : null,
    r.locked && !r.bin ? p(say('e_empty_no', { n: r.locked }), 'dim') : null,
    el(
      'div',
      { cls: 'row en-foot' },
      btn(S.e_story, story),
      btn(S.e_keep, keep),
      r.bin
        ? btn(say('e_empty', { n: r.bin }), () =>
            show(
              'empty',
              S.e_empty_q,
              p(S.e_empty_p),
              row(
                btn(
                  S.e_empty_do,
                  once(async () => {
                    await go('empty');
                    await who();
                  }),
                  'big',
                ),
                btn(S.e_back, who, 'big hot'),
              ),
            ),
          )
        : null,
    ),
    link(S.e_leave, () =>
      show(
        'leave',
        S.e_leave,
        p(S.e_leave_p),
        alone ? p(S.e_leave_alone, 'err') : null,
        row(
          btn(
            S.e_cut,
            once(async () => {
              const x = await go('leave');
              if (x.error) return note(S.e_x_net, true);
              if (x.back) return gone({ back: x.back, from: (me() || {}).name });
              store('mm-home', null);
              location.replace(location.pathname);
            }),
            'big',
          ),
          alone ? btn(S.e_keep, keep, 'big hot') : null,
          btn(S.e_back, who, 'big'),
        ),
      ),
    ),
  );
}

export { who };
