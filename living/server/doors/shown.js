// What strangers see beside the page itself: the picture of a link, /api/world/card/<kind>-<number>.png; the readable page of a world, /world/w/<number>/, for
// people without our page, search engines and AIs; and the list of these pages, /world/sitemap.xml. What may be shown says links.js, the drawing is postcard.js.
// Of a player only the chosen name stands here, and every word of a player goes through esc.
'use strict';
const fs = require('fs');
const { PUBLIC } = require('../where.js'),
  { limit } = require('../limit.js'),
  { HEAD, send } = require('./answer.js'),
  { cut, esc, face, laws, readable, say, tags, told, tongue } = require('./head.js');
// the parts of the game that this file works with; server.js hands them in when the world stands
let links, cards, desk;
const meet = (G) => {
  ({ links, cards, desk } = G);
};
const CARD =
  /^\/api\/world\/card\/(world|inner|track|race|thing|problem|jobs?)-([a-z0-9-]{1,48})(?:\.([a-z]{2}))?\.png$/;
// Only a kind and a number that are there; whatever else stands in the address changes nothing. The page names the picture with its sign behind ?v=, so a
// changed place has another address, and a reader of previews that keeps pictures asks anew
async function card({ res, P, ip }) {
  if (!limit('card', ip, 600, 60)) return send(res, 429, 'Too many requests. Wait a minute.');
  const [, kind, id, hl] = CARD.exec(P) || [],
    lang = tongue(hl),
    // one address for each language of the repository, and none for any other word
    find = () => (kind && lang === (hl || 'en') && hl !== 'en' ? links.card(kind, id) : null),
    e = find();
  if (!e || e.empty) return send(res, 404, 'There is no such picture.');
  const f = await cards.get(face(e, lang)),
    // it may have been closed or reported while the picture was drawn
    png = f && find() ? await fs.promises.readFile(f).catch(() => null) : null;
  if (png) {
    res.writeHead(200, {
      ...HEAD,
      'Content-Type': 'image/png',
      'Content-Length': png.length,
      'Cache-Control': 'public, max-age=3600',
    });
    return res.end(png);
  }
  // too many new ones at once: the picture of the whole game for now, and nobody keeps it
  res.writeHead(302, { ...HEAD, Location: `${PUBLIC}/og.png` });
  return res.end();
}

// where a link leads, for the page that was opened with it, and which link a thing on the screen has (thing: its number there)
function link({ res, ip, par }) {
  if (!limit('link', ip, 600, 60)) return send(res, 429, { error: 'slow down' });
  const e = par.has('thing') ? links.thing(par.get('thing')) : links.find(par);
  if (!e || !e.sig || e.work) return send(res, 404, { error: 'none' });
  const [x, z] = links.door(e);
  return send(res, 200, { kind: e.kind, p: e.host || undefined, x, z, lv: e.lv, what: e.path.split('?')[1] });
}

// ---------- the readable page of a world ----------
const THINGS = 24,
  FINDS = 12,
  WORLDS = 5000,
  KEPT = 10 * 60000;
const to = (path, lang) => esc(`${path}&s=page${lang === 'en' ? '' : '&lang=' + lang}`);
const list = (head, l) =>
  l.length ? [`<h2>${esc(head)}</h2>`, '<ul>', ...l.map((t) => `<li>${t}</li>`), '</ul>'] : [];
// what an engine reads of it in its own language; no sign in it can end the piece of the page it stands in
const facts = (e, o, at, lang) =>
  JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'CreativeWork',
    name: e.name,
    description: o.about,
    url: readable(e.n, lang),
    image: o.image,
    inLanguage: lang,
    author: { '@type': 'Person', name: e.by },
    dateModified: at ? new Date(at).toISOString() : undefined,
    isPartOf: { '@type': 'VideoGame', name: 'Shramko Million Moves', url: `${PUBLIC}/` },
  }).replace(/[<>&\u2028\u2029]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
function page(e, lang) {
  const t = (k, v) => say(lang, k, { by: e.by, ...v }),
    o = told(e, lang),
    parts = links.parts(e.id),
    ways = parts.filter((q) => q.kind !== 'thing'),
    things = parts.filter((q) => q.kind === 'thing'),
    build = e.laws ? e.laws.let.build : 'friends',
    felt = laws(e.laws, lang),
    finds = desk.finds({ id: e.id }).filter((f) => links.fits(f.title)),
    link = (path, words) => `<a href="${to(path, lang)}">${esc(words)}</a>`,
    other = lang === 'en' ? 'ru' : 'en';
  Object.assign(o, { url: readable(e.n, lang), canonical: '' });
  return [
    '<!doctype html>',
    `<html lang="${lang}">`,
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    tags(o, e.empty || e.test ? 'noindex' : 'index, follow, max-image-preview:large'),
    ...['en', 'ru'].map((l) => `<link rel="alternate" hreflang="${l}" href="${esc(readable(e.n, l))}">`),
    '<link rel="icon" href="data:,">',
    '<link rel="stylesheet" href="/world/shown.css">',
    `<script type="application/ld+json">${facts(e, o, e.at, lang)}</script>`,
    '</head>',
    '<body>',
    `<header><a href="/${lang}/">Shramko Million Moves</a><a href="${esc(readable(e.n, other))}" hreflang="${other}" lang="${other}">${other === 'ru' ? 'Русский' : 'English'}</a></header>`,
    '<main>',
    `<img src="${esc(o.image)}" width="1200" height="630" alt="${esc(e.name)}">`,
    '<div class="in">',
    `<h1>${esc(e.name)}</h1>`,
    `<p class="dim">${esc(t('hd_by'))}</p>`,
    ...(e.about ? [`<p>${esc(e.about)}</p>`] : []),
    `<p class="row"><a class="hot" href="${to(e.path, lang)}">${esc(t('hd_go'))}</a><a href="${to(`/world/?fly=1&at=${Math.round(e.x)}-${Math.round(e.z)}`, lang)}">${esc(t('hd_flyover'))}</a></p>`,
    ...list(
      t('hd_h_do'),
      ways.map((q) => `${esc(t('hd_do_' + q.kind))}: ${link(q.path, q.name)}`),
    ),
    ...list(t('hd_h_laws'), [
      ...(felt.length ? [esc(felt.join(', '))] : []),
      esc(t(`hd_let_${['all', 'friends', 'nobody'].includes(build) ? build : build.length ? 'some' : 'nobody'}`)),
      ...(e.laws ? [] : [esc(t('hd_nolaws'))]),
    ]),
    ...(e.empty ? [`<p>${esc(t('hd_empty'))}</p>`] : []),
    ...list(
      t('hd_h_things'),
      things.slice(-THINGS).map((q) => link(q.path, q.name)),
    ),
    ...list(
      t('hd_h_work'),
      finds.slice(0, FINDS).map((f) => link(`/world/?problem=${f.id}`, cut(f.title, 120))),
    ),
    `<h2>${esc(t('hd_h_game'))}</h2>`,
    `<p>${esc(t('hd_about'))} <a href="/${lang}/">${esc(t('hd_more'))}</a></p>`,
    '</div>',
    '</main>',
    '</body>',
    '</html>',
    '',
  ].join('\n');
}
function readablePage({ res, P, ip, par }) {
  if (!limit('readable', ip, 600, 60)) return send(res, 429, 'Too many requests. Wait a minute.');
  const e = links.numbered(P.slice('/world/w/'.length));
  return e ? send(res, 200, page(e, tongue(par.get('lang'))), 'text/html') : send(res, 404, 'There is no such world.');
}
// made anew every ten minutes at most, whoever asks; all who ask meanwhile wait for the same work
let map = '',
  mapAt = -KEPT,
  making = null;
async function mapped() {
  const l = await links.all(WORLDS);
  map = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...l.map(
      (w) =>
        `<url><loc>${esc(readable(w.n, 'en'))}</loc>${w.at ? `<lastmod>${new Date(w.at).toISOString().slice(0, 10)}</lastmod>` : ''}</url>`,
    ),
    '</urlset>',
    '',
  ].join('\n');
  mapAt = Date.now();
}
async function sitemap({ res, ip }) {
  if (!limit('readable', ip, 600, 60)) return send(res, 429, 'Too many requests. Wait a minute.');
  if (Date.now() - mapAt > KEPT) await (making = making || mapped().finally(() => (making = null)));
  return send(res, 200, map, 'application/xml');
}
const ROWS = {
  '/api/world/card/': { get: card },
  '/api/world/link': { get: link },
  '/world/w/': { get: readablePage },
  '/world/sitemap.xml': { get: sitemap },
};
module.exports = { meet, ROWS };
