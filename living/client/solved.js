// What was solved here: a window with the list and the table of those who are good at it, the card of a solved one, and what a house in the town of the
// solved ones answers to a tap. Two halves like problems.js: cards(S) turns facts into words (no page in here, so that the checks can read it), the rest puts
// them on the screen. The facts come from /api/world/solved. What players wrote goes to the page as text, never as markup.
import { likes, pick } from './jobs-time.js';
import { get } from './net.js';
import { $, here } from './state.js';
import { alone, copy } from './windows.js';
import { WORDS } from './words.js';

const AREAS = [
    'people',
    'maths',
    'computing',
    'sky',
    'earth',
    'nature',
    'language',
    'history',
    'places',
    'society',
    'arts',
  ],
  REF = /^(?:r\d{1,9}|(?:job|task)\/[a-z0-9][a-z0-9-]{0,60})$/,
  DID = ['end', 'held', 'right', 'found', 'part', 'too'],
  HUB = 'https://github.com/AndriiShramko/shramko-million-moves/issues/';

function cards(S) {
  const say = (k, v) => S.say(k, v),
    lang = String(S.tongue || 'en').toLowerCase(),
    near = (w) => {
      const h = (k) => (w && Object.hasOwn(w, k) && w[k]) || null;
      return /^en\b/.test(lang) ? null : h(lang) || h(lang.split('-')[0]);
    },
    day = (s) => {
      try {
        return new Date(s + 'T12:00:00Z').toLocaleDateString(S.tongue || 'en', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        });
      } catch (e) {
        return s;
      }
    },
    title = (o) => near(o.titles) || o.title,
    names = (l) => l.join(', '),
    grade = (o) => (o.grade ? say('sv_g_' + o.grade) : '') + (o.too ? ' ' + say('sv_too', { n: o.too }) : '');
  // a line of the list
  const row = (o) => ({
    ref: o.ref,
    title: title(o),
    by: o.by.length ? say('sv_by', { names: names(o.by) }) : '',
    dim: [S['a_' + o.area], say('sv_size_' + o.size), day(o.at)].filter(Boolean).join('. ') + '.',
    grade: grade(o).trim(),
  });
  // what somebody did, in words: "solved 2, 4 results that held"
  const did = (d) =>
    DID.filter((k) => d[k])
      .map((k) => say('sv_d_' + k, { n: d[k] }))
      .join(', ');
  // where the person stands and what brings them on. Nobody reads that they are the last
  const place = (m) =>
    !m || m.off
      ? ''
      : !m.above
        ? m.no
          ? say('sv_first')
          : ''
        : say(m.need <= 1 ? 'sv_one' : 'sv_more', { name: m.above.name, n: m.need });
  // the card. chat: an AI is here
  function card(o, chat) {
    const w = near(o.words) || {},
      foreign = !/^en\b/.test(lang) && !w.wrong && !w.what,
      link = (u) => ({ t: say('pLink'), href: u, a: u.replace(/^https:\/\//, '').split('/')[0] }),
      parts = o.floors.map((f, i) => ({
        t: `${i + 1}. ${f.name}${f.what ? ': ' + ((w.steps && w.steps[f.n - 1] && w.steps[f.n - 1].what) || f.what) : ''}`,
      })),
      who = o.who.map((e) => (e.end ? say('sv_solver', { name: e.name }) : e.name));
    return {
      kind: 'solved',
      title: title(o),
      who:
        say('sv_done', { day: day(o.at) }) + ' ' + say('sv_size_' + o.size) + '.' + (foreign ? ' ' + say('pEn') : ''),
      text: [
        say('sv_wrong', { what: w.wrong || w.what || o.wrong }),
        say('sv_helped', { what: o.helped }),
        ...(who.length ? [say('sv_who', { names: names(who) })] : []),
        say(o.judge ? 'sv_how_' + o.judge : o.kind === 'record' ? 'sv_how_record' : 'sv_how_keeper') +
          (o.tried.length ? ' ' + say('sv_tried', { names: names([...new Set(o.tried.map((e) => e.name))]) }) : ''),
        ...(grade(o).trim() ? [grade(o).trim()] : []),
      ],
      lines:
        o.kind === 'people'
          ? [
              { t: say('sv_c_try', { what: title(o), id: o.ref }) },
              { t: say('sv_c_same', { id: o.ref }) },
              ...(chat ? [{ t: say('sv_c_thank', { id: o.ref }) }] : []),
            ]
          : [{ t: say('sv_c_try', { what: title(o), id: o.ref }) }],
      buttons: [],
      more: [
        ...parts,
        ...o.links.map(link),
        ...(o.git ? [link(o.git)] : []),
        ...(o.issue ? [link(HUB + o.issue)] : []),
      ],
      moreT: say('sv_floors'),
      links: [
        { id: 'all', t: say('sv_all') },
        { id: 'link', t: say('share') },
        ...(o.kind === 'people' ? [{ id: 'problem', t: say('sv_problem') }] : []),
      ],
    };
  }
  return { row, card, did, place, title };
}

const make = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  },
  button = (cls, text, f) => {
    const b = make('button', cls, text);
    b.type = 'button';
    b.onclick = () => f(b);
    return b;
  };
let C = null,
  turn = 0;
const words = () => (C = C || cards(WORDS));

// the card of one of them
async function open(ref, a) {
  const n = ++turn;
  let o;
  try {
    o = await get('solved?ref=' + encodeURIComponent(ref));
  } catch (e) {
    return null;
  }
  if (n !== turn) return o;
  $('worlds').hidden = true;
  const life = (id, e) => {
    if (id === 'all') list(o.area);
    else if (id === 'link') copy(o.page, e, WORDS.share);
    else if (id === 'problem') here.Q.problem(o.ref);
  };
  here.Q.open(words().card(o, !!here.key && !!here.me && !here.me.guest), { life, a });
  return o;
}
// a thing in the town, or a work camp: which one it stands for. false: nothing of ours, the usual card comes
async function thing(a, job) {
  let r;
  try {
    r = await get('solved?thing=' + a.id);
  } catch (e) {
    return false;
  }
  if (r.job) return !!(await job(r.job));
  // a building site is not solved yet: it leads to the problem itself
  if (/^site/.test(a.d.kind)) return !!(/^r\d/.test(r.ref) ? await here.Q.problem(r.ref) : await job(r.ref));
  if (r.ref) return !!(await open(r.ref, a));
  list(r.area);
  return true;
}
const ours = (a) => a.p === 'npc-solved' || a.d.kind === 'workcamp';

// where the eye stands to see the whole town
function go(town) {
  $('worlds').hidden = true;
  const tall = innerWidth < innerHeight;
  here.look_(town.x + 0.5, town.z + (tall ? 1 : 5), tall ? 92 : 46);
}
// the window. area: one field, view: 'table' for the people
async function list(area = '', view = '', kind = 'month') {
  const S = WORDS,
    n = ++turn,
    box = $('w-in');
  alone('worlds');
  $('worlds').hidden = false;
  $('w-h').textContent = S.sv_head;
  $('pop').hidden = $('w-find').hidden = true;
  box.textContent = '';
  $('worlds').scrollTop = 0;
  let o, t;
  try {
    [o, t] = await Promise.all([get('solved?n=12&area=' + area), view ? get('solved?table=' + kind) : null]);
  } catch (e) {
    box.append(make('p', '', S.lost));
    return;
  }
  if (n !== turn) return;
  const c = words(),
    top = make('div', 'row');
  box.append(make('p', '', o.all ? S.say('sv_count', { n: o.all }) : S.sv_none));
  if (o.town) top.append(button('big hot', S.sv_go, () => go(o.town)));
  if (o.town && o.town.track) {
    const f = make('a', 'big btn', S.sv_fly);
    f.href = '/world/?track=' + encodeURIComponent(o.town.track);
    top.append(f);
  }
  top.append(button('big', S.sv_open, () => here.worlds_('')));
  box.append(top);
  box.append(
    pick(
      S.sv_head,
      [
        ['list', S.sv_t_list],
        ['table', S.sv_t_table],
      ],
      view ? 'table' : 'list',
      () => list(area, view ? '' : 'table', kind),
    ),
  );
  if (view) return table(box, t, o.me, kind);
  const has = AREAS.filter((k) => o.areas[k]);
  if (has.length > 1) box.append(likes(S, has, area, (k) => list(k)));
  const put = (l) => {
    for (const x of l) {
      const r = c.row(x),
        d = make('div', 'w'),
        in_ = make('div');
      in_.append(make('h3', '', r.title));
      if (r.by) in_.append(make('p', '', r.by));
      if (r.grade) in_.append(make('p', 'now', r.grade));
      in_.append(make('p', 'dim', r.dim));
      d.append(
        in_,
        button('', S.sv_see, () => open(r.ref)),
      );
      box.append(d);
    }
  };
  put(o.list);
  let next = o.next;
  if (next) {
    const b = button('big', S.sv_next, async () => {
      b.disabled = true;
      try {
        const q = await get(`solved?n=24&area=${area}&from=${next}`);
        if (n !== turn) return;
        b.remove();
        put(q.list);
        next = q.next;
        if (next) box.append(b);
      } catch (e) {
        /* the button stays, for another try */
      }
      b.disabled = false;
    });
    box.append(b);
  }
}
function table(box, t, me, kind) {
  const S = WORDS,
    c = words();
  box.append(make('p', 'dim', S.sv_rule));
  const w = make('div', 'w-areas');
  w.setAttribute('role', 'group');
  for (const [k, x] of [
    ['month', S.sv_month],
    ['all', S.sv_ever],
    ['new', S.sv_new],
  ]) {
    const b = button('', x, () => list('', 'table', k));
    b.setAttribute('aria-pressed', String(k === kind));
    w.append(b);
  }
  box.append(w);
  const say = c.place(me);
  if (say) box.append(make('p', 'now', say));
  if (!t.list.length) box.append(make('p', '', S.sv_nobody));
  for (const e of t.list) {
    const d = make('div', 'w'),
      in_ = make('div');
    in_.append(make('h3', '', `${e.no}. ${e.name}`), make('p', 'dim', c.did(e.did) + '.'));
    d.append(in_, make('b', '', String(e.score)));
    box.append(d);
  }
}
// a link: /world/?solved=1 opens the window, ?solved=r12 one of them, ?solved=table the people
async function came(search) {
  const v = new URLSearchParams(search).get('solved');
  if (v === null) return false;
  if (REF.test(v) && (await open(v))) return true;
  await list('', v === 'table' ? 'table' : '');
  return true;
}
const ready = () => {
  const b = $('solved');
  b.title = WORDS.sv_head;
  b.setAttribute('aria-label', WORDS.sv_head);
  b.onclick = () => list();
};

export { came, cards, list, open, ours, ready, thing };
