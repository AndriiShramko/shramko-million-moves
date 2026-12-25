// What becomes of the things when a change is taken back: the plan of the server in words (../server/story.js makes it).
import { deed, hands, named, some } from './entry-names.js';
import { go, h, say, when } from './entry-state.js';
import { btn, el, note, once, p } from './entry-window.js';
import { WORDS as S } from './words.js';

const BESIDE = [
  'unfriend',
  'friend',
  'shut',
  'open',
  'leave',
  'come',
  'notes',
  'home',
  'hide',
  'wore',
  'land',
  'poor',
  'unland',
  'acre',
  'probs',
  'probsback',
];
// ---------- what changed, and back to a moment ----------
const moves = (q) =>
  !!(q.back.length || q.gone.length || q.same.length || q.name || BESIDE.some((k) => q[k]) || q.letters);
// what goes back beside the things: the names under each of these words (acts.js). Coins never come back, and the page says so
const coins = (l) => l.map((x) => say('e_coins', { n: x.coins, name: x.name })).join('; '),
  beside = (q, k) => [
    ...BESIDE.map((w) =>
      q[w] ? p(say(k + w, { names: some(q[w].map((x) => (x.who ? `${x.name} (${x.who})` : x.name || x))) })) : null,
    ),
    q.letters
      ? p(
          say(k + 'letters', {
            names: q.letters.map((x) => say('e_letters', { n: x.n, name: x.name })).join('; '),
          }),
        )
      : null,
    q.found ? p(say(k + 'found', { names: q.found.map((x) => `${x.name}, +${x.coins}`).join('; ') })) : null,
    q.paid ? p(say(k + 'paid', { names: coins(q.paid) })) : null,
    q.grown ? p(say(k + 'grown', { n: q.grown[0].coins })) : null,
  ];
// Built and taken away again in one go: it comes back alone, with one press, and only then
const bring = (x) => {
  const b = btn(
    S.e_turn,
    once(async () => {
      const r = await go('back', { e: x.e });
      if (r.error) return note(r.error === 'slow' ? S.e_x_turns : r.error === 'gone' ? S.e_x_gone : S.e_x_net, true);
      await h.mine();
      b.replaceWith(el('b', {}, S.e_f_stands));
    }),
    'en-one',
  );
  return b;
};
// What becomes of every line when it is taken back: of(line) says it in a few words, and rest keeps what no line has said
function fates(q) {
  const rest = Object.assign({}, q),
    thing = ['back', 'gone', 'same', 'left'],
    told = new Set(),
    nm = (x) => x.name || x,
    has = (k, n) => {
      const l = rest[k] || [],
        i = l.findIndex((x) => nm(x) === n);
      if (i < 0) return !thing.includes(k) && told.has(k + n);
      told.add(k + n);
      rest[k] = l.filter((x, j) => j !== i);
      if (!rest[k].length && !thing.includes(k)) delete rest[k];
      return true;
    },
    one = (k, n, w, o) => (has(k, n) ? say('e_f_' + w, o) : '');
  const old = (x) =>
      has('back', x.name)
        ? (has('gone', x.to || x.name), say('e_f_again', { name: x.name }))
        : one('same', x.name, 'same'),
    kept = (x) => {
      const e = rest.left.find((y) => y.name === (x.to || x.name) || y.name === x.name);
      return e ? one('left', e.name, e.lost || e.why ? 'lost' : 'left') : '';
    },
    chest = () => {
      const a = [
        one('home', (q.home || [])[0], 'home') || one('hide', (q.hide || [])[0], 'hide'),
        rest.found ? say('e_w_found', { names: rest.found.map((x) => `${x.name}, +${x.coins}`).join('; ') }) : '',
      ].filter(Boolean);
      delete rest.found;
      return a.join(' ');
    };
  const F = {
    made: (x) => one('gone', x.name, 'gone') || kept(x),
    back: (x) => one('gone', x.name, 'gone') || kept(x),
    removed: (x) => one('back', x.name, 'back') || kept(x),
    changed: (x) => old(x) || one('gone', x.to || x.name, 'gone') || kept(x),
    painted: (x) => one('same', x.name, 'same') || kept(x),
    name: () => {
      const n = rest.name;
      rest.name = undefined;
      return n ? say('e_f_again', { name: n }) : '';
    },
    friend: (x) => one('unfriend', x.name, 'unfriend'),
    unfriend: (x) => one('friend', x.name, 'friend'),
    shut: (x) => one('open', x.name, 'open'),
    open: (x) => one('shut', x.name, 'shut'),
    letter: (x) => one('letters', x.name, 'letter'),
    noted: (x) => one('notes', x.name, 'noted'),
    paid: (x) => {
      has('paid', x.name);
      return S.e_f_paid;
    },
    grown: () => {
      delete rest.grown;
      return S.e_f_paid;
    },
    pnew: (x) => one('probs', x.name, 'noted'),
    pwork: (x) => one('probs', x.name, 'noted'),
    wore: () => {
      const w = rest.wore;
      delete rest.wore;
      return w ? S.e_f_wore : '';
    },
    hid: chest,
    dug: () => {
      const g = (rest.dug || [])[0],
        t = chest();
      delete rest.dug;
      return [t, g ? dug(g, 'e_w_') : ''].filter(Boolean).join(' ');
    },
  };
  return { rest, of: (x) => (F[x.what] && !x.off ? F[x.what](x) : '') };
}
// the coins of a treasure that was dug out go off again, as far as they are there; an undo brings them back
const dug = (g, k) =>
  g.coins < 0
    ? say(k + 'dug_back', { n: -g.coins })
    : say(k + (g.coins < g.of ? 'dug_less' : 'dug'), { n: g.coins, of: g.of });
// who may do more in this world afterwards than now
const rights = (q, k) => {
  const m = new Map();
  for (const r of q.rights || []) {
    const who = r.all ? S.e_all : some(r.names);
    m.set(who, (m.get(who) || []).concat(S['e_may_' + r.act]));
  }
  return [...m].map(([names, acts]) => p(say(k + 'rights', { names, acts: acts.join(', ') }), 'en-warn'));
};
// what will happen (e_w_) or has happened (e_r_), by names
// many deeds of one kind are one line: built: A, B, C and 9 more
const alike = (l) => {
  const m = new Map();
  for (const x of l) {
    const k = x.what === 'made' || x.what === 'removed' ? x.what : m.size;
    m.set(k, (m.get(k) || []).concat(x));
  }
  return [...m.values()]
    .map((g) => deed(g.length > 1 ? { what: g[0].what, name: some(g.map((x) => x.name)) } : g[0]))
    .join('; ');
};
const will = (q, k) => {
  const others = q.left.filter((x) => !x.lost && !x.why),
    no = q.left.filter((x) => x.lost || x.why),
    /* what the warning names already is not named a second time */ told = new Set(
      k === 'e_w_' ? (q.foul || []).filter((x) => x.what === 'made').map((x) => x.name) : [],
    ),
    back = q.back.filter((n) => !told.has(n));
  return [
    k === 'e_w_' ? p(q.undo ? S.e_w_undo : q.at ? say('e_w_to', { when: when(q.at) }) : '') : null,
    q.still && k === 'e_w_'
      ? p([q.still.out ? S.e_w_still : '', q.still.letters ? S.e_w_unsent : ''].filter(Boolean).join(' '))
      : null,
    ...rights(q, k),
    q.foul && k === 'e_w_' ? p(say('e_w_foul', { what: alike(q.foul) }), 'en-warn') : null,
    back.length ? p(say(k + 'back', { names: some(back) })) : null,
    q.same.length ? p(say(k + 'same', { names: some(q.same) })) : null,
    q.gone.length ? p(say(k + 'gone', { names: some(q.gone) })) : null,
    q.name ? p(say('e_w_name', { name: q.name })) : null,
    ...beside(q, k),
    q.dug ? p(dug(q.dug[0], k)) : null,
    others.length
      ? p(
          say('e_w_left', {
            names: some(others.map((x) => (hands[x.by] ? `${x.name} (${named(x.by)})` : x.name))),
          }),
          'dim',
        )
      : null,
    no.length ? p(say('e_w_lost', { names: some(no.map((x) => x.name)) }), 'dim') : null,
    q.short && q.short.length
      ? el(
          'div',
          { cls: 'en-lines' },
          ...q.short.map((x) => el('p', {}, deed(Object.assign({ what: 'short' }, x)), bring(x))),
        )
      : null,
    q.short && q.short.length ? p(S.e_short_p, 'dim') : null,
  ];
};

export { bring, coins, fates, moves, will };
