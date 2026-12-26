// The head of the page of the world, for each link its own: what a chat, a post or a search engine shows of it. Whoever makes a preview runs no program of
// a page, so the head is right in the first answer. What a link means, and whether a stranger may read about it, says links.js; here are only the words.
// Everything that is not to be told gets the general head, the same to the last byte, so a link never tells that something closed is there.
'use strict';
const { PUBLIC } = require('../where.js');
const TITLE = 60,
  ABOUT = 160,
  BLOCK = /<html lang="en">|<title>[\s\S]*?<meta name="robots"[^>]*>/g;
// the parts of the game that this file works with; server.js hands them in when the world stands
let links, words;
const meet = (G) => {
  ({ links, words } = G);
};
const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
// at most n letters, cut between two words where that is not too early
function cut(s, n) {
  const l = [...String(s).replace(/\s+/g, ' ').trim()];
  if (l.length <= n) return l.join('');
  const t = l.slice(0, n - 1).join(''),
    i = t.lastIndexOf(' ');
  return t.slice(0, i > n * 0.6 ? i : undefined).trimEnd() + '…';
}
// the language of a preview: only those that the repository itself has. What the game says to strangers is never the word of a player
const tongue = (code) => (Object.hasOwn(words.base, String(code)) ? String(code) : 'en');
const say = (lang, k, v) => {
  const s = (lang !== 'en' && words.base[lang].words[k]) || words.en[k];
  return s.replace(/\{([a-z]+)\}/g, (m, n) => (v && v[n] !== undefined ? v[n] : ''));
};
// the laws of a world that one feels at once
const FEEL = [
  ['night', (f) => f.time === 'night'],
  ['small', (f) => f.size < 0.8],
  ['large', (f) => f.size > 1.3],
  ['fast', (f) => f.speed > 1.3],
  ['slow', (f) => f.speed < 0.7],
];
const laws = (r, lang) =>
  r
    ? [...FEEL.filter((e) => e[1](r.feel)).map((e) => e[0]), ...(r.feel.weather ? [r.feel.weather] : [])].map((k) =>
        say(lang, 'hd_law_' + k),
      )
    : [];
// the address that everybody sees: without what was only for one visit. A place that somebody points at has none, there would be one for every step
const address = (e, lang) =>
  e.path && !e.fly && !e.place
    ? `${PUBLIC}${e.path}${lang === 'en' ? '' : `${e.path.includes('?') ? '&' : '?'}hl=${lang}`}`
    : '';
const picture = (e, lang) =>
  e.sig && !e.empty
    ? `${PUBLIC}/api/world/card/${e.kind}-${e.id}${lang === 'en' ? '' : '.' + lang}.png?v=${e.sig}`
    : `${PUBLIC}/og.png`;
// the title is cut in the name, so what it is stays readable
function titled(k, e, lang) {
  const room = TITLE - [...say(lang, k, { name: '' })].length;
  return say(lang, k, { name: cut(e.name, Math.max(12, room)) });
}
// the readable page of a world (shown.js)
const readable = (n, lang) => `${PUBLIC}/world/w/${n}/${lang === 'en' ? '' : '?lang=' + lang}`;
// ---------- real work (links/work.js) ----------
// the minutes in the short form of a preview, rounded as on the card (client/jobs.js)
const lasts = (lang, n) => (n < 90 ? say(lang, 'hd_min', { n }) : say(lang, 'hd_hours', { n: Math.round(n / 60) }));
const heard = (e, lang, k) => (e.said && e.said[lang] && e.said[lang][k]) || '';
const named = (e, lang) =>
  e.kind !== 'jobs'
    ? heard(e, lang, 'name') || e.name
    : e.id === 'all'
      ? say(lang, 'hd_jobs')
      : say(lang, 'hd_jobs_for', { time: say(lang, 'c_j_for_' + e.id) });
const dot = (s) => (!s || /[.!?…]$/.test(s) ? s : s + '.');
function work(e, lang) {
  // a sentence that nobody has put into this language stays away; the name is needed and comes as it is
  const own = (k) => (lang === 'en' ? e[k] : heard(e, lang, k)) || '',
    open = e.state === 'open',
    time =
      open && e.minutes ? say(lang, e.kind === 'job' ? 'hd_takes' : 'hd_time', { time: lasts(lang, e.minutes) }) : '',
    helps = own('helps').replace(/\.$/, ''),
    all =
      e.kind === 'jobs'
        ? [say(lang, 'hd_jobs_p', { n: e.n })]
        : e.kind === 'problem'
          ? [
              say(lang, e.from ? 'hd_problem_found' : 'hd_problem_p', { by: e.by, host: e.from }),
              time,
              helps && say(lang, 'hd_helps', { who: helps }),
              own('about'),
            ]
          : [say(lang, e.game ? 'hd_job_game' : 'hd_job_p'), time, own('about')];
  return {
    title: titled(e.kind === 'jobs' ? 'hd_world' : 'hd_is_' + e.state, { name: named(e, lang) }, lang),
    about: cut(all.filter(Boolean).map(dot).join(' '), ABOUT),
    image: picture(e, lang),
    url: address(e, lang),
  };
}
// the two lines that stand on the picture (postcard.js): the name, and below it what it is
function face(e, lang) {
  const c = (k, v) => say(lang, 'hd_c_' + k, v),
    by = { by: e.by },
    line = !e.work
      ? [
          c(e.plain || e.kind, by),
          e.world && e.world !== e.name && !['world', 'inner'].includes(e.kind) ? c('in', { world: e.world }) : '',
          e.models ? c('models') : '',
        ]
      : e.kind === 'jobs'
        ? [c('jobs')]
        : [
            c(e.state),
            e.state === 'open' && e.minutes ? c('time', { time: lasts(lang, e.minutes) }) : '',
            e.kind === 'problem' ? c(e.from ? 'found' : 'brought', by) : c('job'),
          ];
  return { ...e, lang, name: e.work ? named(e, lang) : e.name, line: line.filter(Boolean).join(e.work ? ' · ' : ', ') };
}
// e: what links.js found, or nothing. Gives { title, about, url, image, alt }
function told(e, lang) {
  if (!e)
    return {
      title: say(lang, 'hd_title'),
      about: say(lang, 'hd_about'),
      image: `${PUBLIC}/og.png`,
      url: `${PUBLIC}/world/`,
    };
  if (!e.sig)
    return {
      title: say(lang, `hd_${e.kind}`),
      about: cut(say(lang, `hd_${e.kind}_p`), ABOUT),
      image: `${PUBLIC}/og.png`,
      url: '',
    };
  if (e.work) return work(e, lang);
  const kind = e.fly ? 'over' : e.place ? 'place' : e.kind,
    v = { name: e.name, by: e.by, world: e.world || e.by, n: e.gates, laws: laws(e.laws, lang).join(', ') },
    // what its maker says comes first: the end is cut
    own = e.fly || e.place || !e.about ? '' : /[.!?…]$/.test(e.about) ? e.about : e.about + '.',
    what = [
      own,
      v.laws ? say(lang, 'hd_laws', v) : '',
      e.plain ? say(lang, 'hd_' + e.plain) : '',
      say(lang, `hd_${kind}_p`, v),
    ];
  return {
    title: titled(`hd_${kind}`, e, lang),
    about: cut(what.filter(Boolean).join(' '), ABOUT),
    image: picture(e, lang),
    url: address(e, lang),
    canonical: e.kind === 'world' && !e.empty ? readable(e.n, lang) : '',
  };
}
function tags(o, robots) {
  const m = (k, v, by = 'property') => `<meta ${by}="${k}" content="${esc(v)}">`;
  return [
    `<title>${esc(o.title)}</title>`,
    m('description', o.about, 'name'),
    ...(o.url ? [`<link rel="canonical" href="${esc(o.canonical || o.url)}">`, m('og:url', o.url)] : []),
    m('og:type', 'website'),
    m('og:site_name', 'Shramko Million Moves'),
    m('og:title', o.title),
    m('og:description', o.about),
    m('og:image', o.image),
    m('og:image:width', '1200'),
    m('og:image:height', '630'),
    m('og:image:alt', o.title),
    m('twitter:card', 'summary_large_image', 'name'),
    m('twitter:title', o.title, 'name'),
    m('twitter:description', o.about, 'name'),
    m('twitter:image', o.image, 'name'),
    ...(robots ? [m('robots', robots, 'name')] : []),
  ].join('\n');
}
// the page with the head of this link. many: this address has asked too often, it gets the general one
function headed(html, par, many) {
  const lang = tongue(par.get('hl') || par.get('lang')),
    top = tags(told(many ? null : links.find(par), lang), 'noindex');
  return html.replace(BLOCK, (s) => (s[1] === 'h' ? `<html lang="${lang}">` : top));
}
module.exports = { meet, headed, tags, told, face, say, tongue, esc, cut, laws, readable };
