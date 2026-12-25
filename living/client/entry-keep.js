// Keeping the own world: a passkey of this device, a code on paper.
import { isWay, title } from './entry-names.js';
import { bytes, device, entry, go, h, me, say, text, when } from './entry-state.js';
import { btn, close, copied, el, free, h3, note, once, p, row, show } from './entry-window.js';
import { WORDS as S } from './words.js';

// ---------- keep my world ----------
// It says what is kept already, and gives a new code at any time: also while the device still asks for the finger
// then: what comes after it (the door of another world), with the name of that world
async function keep(then) {
  if (typeof then !== 'function') then = null;
  const m = me() || {},
    r = m.kept ? await go('who') : {},
    ways = (r.list || []).filter((a) => isWay(a) && !a.ends),
    pass = ways.some((a) => a.kind === 'pass'),
    mine = (r.list || []).find((a) => a.me) || {},
    code = ways.some((a) => a.kind === 'code' && a.from === mine.id),
    can = device() && m.passkeys;
  show(
    'keep',
    S.e_keep,
    p(ways.length ? S.e_keep_has : S.e_keep_p),
    ...ways.map((a) => p(`${title(a)}, ${say('e_since', { when: when(a.made) })}`, 'en-has')),
    pass ? p(S.e_kept_else) : null,
    can
      ? btn(
          pass ? S.e_keep_more : S.e_keep_b,
          once(async () => {
            const o = await go('options');
            if (o.error) return note(S.e_x_net, true);
            let c = null;
            entry.ctl = new AbortController();
            try {
              c = await navigator.credentials.create({
                signal: entry.ctl.signal,
                publicKey: {
                  rp: o.rp,
                  user: Object.assign({}, o.user, { id: bytes(o.user.id) }),
                  challenge: bytes(o.challenge),
                  pubKeyCredParams: o.pubKeyCredParams,
                  timeout: o.timeout,
                  attestation: o.attestation,
                  authenticatorSelection: o.authenticatorSelection,
                  excludeCredentials: o.excludeCredentials.map((x) => ({ type: x.type, id: bytes(x.id) })),
                },
              });
            } catch (e) {
              if (e && e.name === 'AbortError') return;
              return note(
                e && e.name === 'InvalidStateError' ? S.e_kept_here : S.e_x_device,
                !(e && e.name === 'InvalidStateError'),
              );
            } finally {
              entry.ctl = null;
            }
            const a = c && c.response,
              key = a && a.getPublicKey && a.getPublicKey();
            if (!key) return note(S.e_x_device, true);
            const k = await go('keep', {
              id: text(c.rawId),
              clientDataJSON: text(a.clientDataJSON),
              authenticatorData: text(a.getAuthenticatorData()),
              publicKey: text(key),
              alg: a.getPublicKeyAlgorithm(),
            });
            if (k.error) return note(S.e_x_device, true);
            await h.mine();
            if (then) return then();
            show(
              'kept',
              S.e_keep,
              p(S.e_kept_here),
              p(S.e_kept_else),
              row(
                btn(S.e_fine, close, 'big hot'),
                btn(S.e_paper_b, () => onPaper(), 'big'),
              ),
            );
          }),
          pass ? 'big' : 'big hot',
        )
      : null,
    h3(S.e_paper),
    p(code ? S.e_paper_new : S.e_paper_p),
    btn(code ? S.e_paper_more : S.e_paper_b, () => onPaper(then), can && !pass ? 'big' : 'big hot'),
  );
}
const onPaper = async (then) => {
  await free();
  await once(async () => {
    const r = await go('paper');
    if (r.error) return note(S.e_x_net, true);
    await h.mine();
    paper(r.code, '', then);
  })();
};
const paper = (code, first, then) =>
  show(
    'paper',
    S.e_paper,
    p(first),
    el('pre', { cls: 'code' }, code),
    copied(code),
    p(S.e_paper_once),
    p(S.e_keep_ok),
    row(then ? btn(say('e_paper_on', { who: then.who }), once(then), 'big hot') : btn(S.e_fine, close, 'big')),
  );

export { keep, paper };
