// HTML templates. Text comes only from content/<lang>.json; this file holds structure.
// The page goes down through the levels of the game's world: sky, ground, underground.
// Inline markup allowed in content strings: **bold**, `an address or a word for a machine` and [text](@linkKey or https://...).
// {site} is filled in by build.mjs.

// the name of every language in that language itself: a person finds their language by its own name
const OWN = { en: 'English', es: 'Español', pl: 'Polski', ru: 'Русский' };
export const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function makeFmt(links) {
    const url = (u) => (u.startsWith('@') ? links[u.slice(1)] ?? '#' : u);
    const ext = (u) => /^https?:/.test(u);
    const fmt = (s) => esc(s)
        .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
        .replace(/`([^`]+)`/g, '<code>$1</code>')
        .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t, u) => {
            const h = url(u);
            return `<a href="${esc(h)}"${ext(h) ? ' target="_blank" rel="noopener"' : ''}>${t}</a>`;
        });
    const plain = (s) => String(s ?? '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1').replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '$1');
    const md = (s) => String(s ?? '').replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t, u) => `[${t}](${url(u).startsWith('/') ? links.site : ''}${url(u)})`);
    return { fmt, plain, md, url };
}

const a = (href, text, attrs = '') => `<a href="${esc(href)}"${/^https?:|^mailto:/.test(href) ? ' target="_blank" rel="noopener"' : ''}${attrs}>${text}</a>`;

function head(ctx, page) {
    const { c, lang, langs, site, assets, translated } = ctx;
    const path = page === 'home' ? '' : `${page}/`;
    const title = c.meta[`${page}Title`];
    const desc = c.meta[`${page}Description`] ?? c.meta.homeDescription;
    const alt = langs.filter((l) => l.translated).map((l) => `<link rel="alternate" hreflang="${l.code}" href="${site}/${l.code}/${path}">`).join('\n');
    const preload = assets.preload(lang).map((f) => `<link rel="preload" href="${f}" as="font" type="font/woff2" crossorigin>`).join('\n');
    return `<!doctype html>
<html lang="${translated ? lang : 'en'}" data-page="${page}" data-lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${translated ? '' : '<meta name="robots" content="noindex">\n'}<link rel="canonical" href="${site}/${lang}/${path}">
${alt}
<link rel="alternate" hreflang="x-default" href="${path ? site + '/en/' + path : site + '/'}">
${page === 'notFound' ? '' : `<link rel="alternate" type="text/markdown" href="${site}/${lang}/${path}index.md" title="${esc(c.meta.forAI)}">\n`}<meta name="theme-color" content="#8fb7c9">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(c.meta.siteName)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${site}/${lang}/${path}">
<meta property="og:image" content="${site}/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
${preload}
<link rel="stylesheet" href="${assets.css}">
<script src="/stat.js" defer></script>
<script type="module" src="${assets.js}"></script>
</head>`;
}

const world = (ctx, where, cls, text, more = '') => `<a class="${cls}" href="/world/${ctx.lang === 'en' ? '' : `?lang=${ctx.lang}`}${more}"${more ? '' : ` data-back="${esc(ctx.c.hero.back)}"`} data-track="world_open" data-where="${where}">${esc(text)}</a>`;

// straight into the flying window, with nothing to choose before it
const fly = (ctx, where, cls, text) => `<a class="${cls}" href="${ctx.links.fly}" data-track="world_open" data-where="${where}">${esc(text)}</a>`;

function langSwitch(ctx, page, cls) {
    const { c, lang, langs } = ctx;
    const path = page === 'privacy' || page === 'fpv' ? `${page}/` : '';
    return `<nav class="${cls}" aria-label="${esc(c.nav.language)}"><ul>${langs.map((l) => `<li><a href="/${l.code}/${path}" hreflang="${l.code}" lang="${l.code}" data-lang="${l.code}" title="${OWN[l.code] || l.code}" aria-label="${OWN[l.code] || l.code}"${l.code === lang ? ' aria-current="true"' : ''}>${l.code.toUpperCase()}</a></li>`).join('')}</ul></nav>`;
}

function header(ctx, page) {
    const { c, lang } = ctx;
    const nav = [['#start', c.nav.start, 'start'], ['fpv/', c.nav.fly, 'fpv'], ['#problems', c.nav.problems, 'problems'], ['#score', c.nav.score, 'score'], ['#code', c.nav.code, 'code']];
    return `<a class="skip" href="#main">${esc(c.meta.skip)}</a>
<header class="top">
  <a class="mark" href="/${lang}/" aria-label="${esc(c.meta.siteName)}"><svg viewBox="0 0 20 20" width="22" height="22" aria-hidden="true"><path fill="#d8481f" d="M2 2h7v7H2z"/><path fill="#79b84a" d="M11 11h7v7h-7z"/><path fill="#ffd23f" d="M11 2h7v7h-7z"/><path fill="#6b4a2f" d="M2 11h7v7H2z"/></svg><span>Million&nbsp;Moves</span></a>
  <nav class="nav" aria-label="${esc(c.meta.menu)}">${nav.map(([h, t, at]) => `<a href="/${lang}/${h}" data-ga="page_nav" data-where="${at}">${esc(t)}</a>`).join('')}<a href="/llms.txt" data-ga="page_nav" data-where="ai">${esc(c.nav.ai)}</a></nav>
  ${langSwitch(ctx, page, 'top-lang')}
  ${world(ctx, 'header', 'btn btn-hot top-door', c.nav.open)}
</header>`;
}

function feedbackDialog(ctx) {
    const f = ctx.c.feedback;
    const roles = Object.entries(f.roles).map(([k, v]) => `<label class="chip"><input type="radio" name="role" value="${k}"><span>${esc(v)}</span></label>`).join('');
    return `<button class="fb-open" type="button" data-fb="bug" data-where="header">${esc(f.button)}</button>
<dialog id="fb" aria-labelledby="fb-title">
  <form method="dialog" class="fb-form" novalidate>
    <div class="fb-head"><h2 id="fb-title">${esc(f.title)}</h2><button type="button" class="icon-btn" id="fb-close" aria-label="${esc(f.close)}">×</button></div>
    <fieldset class="tabs"><legend>${esc(f.kindLabel)}</legend>
      <label class="tab"><input type="radio" name="kind" value="bug" checked><span>${esc(f.bug)}</span></label>
      <label class="tab"><input type="radio" name="kind" value="idea"><span>${esc(f.idea)}</span></label>
      <label class="tab"><input type="radio" name="kind" value="coop"><span>${esc(f.coop)}</span></label>
    </fieldset>
    <div class="fb-msg">
      <label for="fb-message">${esc(f.message)}</label>
      <textarea id="fb-message" name="message" rows="5" maxlength="2000" required></textarea>
      <label for="fb-contact">${esc(f.contact)}</label>
      <input id="fb-contact" name="contact" type="text" maxlength="200" autocomplete="email" placeholder="${esc(f.contactPh)}">
      <div class="fb-diag"><label class="tick"><input type="checkbox" name="diag"><span>${esc(f.diag)}</span></label><p class="small">${esc(f.diagList)}</p></div>
    </div>
    <div class="fb-coop" hidden>
      <fieldset class="roles"><legend>${esc(f.roleLabel)}</legend>${roles}</fieldset>
      <label for="fb-email">${esc(f.email)}</label>
      <input id="fb-email" name="email" type="email" maxlength="254" autocomplete="email" required>
      <label for="fb-lead-message">${esc(f.leadMessage)}</label>
      <textarea id="fb-lead-message" name="leadMessage" rows="4" maxlength="1000"></textarea>
      <label class="tick"><input type="checkbox" name="consent" required><span>${esc(f.consent)}</span></label>
    </div>
    <div class="hp" aria-hidden="true"><label>Website <input name="website" tabindex="-1" autocomplete="off"></label></div>
    <p class="form-status" role="status" aria-live="polite"></p>
    <div class="fb-actions"><button type="button" class="btn btn-hot" id="fb-send">${esc(f.send)}</button></div>
  </form>
</dialog>`;
}

function footer(ctx, page) {
    const { c, lang, links } = ctx;
    const f = c.footer;
    return `<footer class="foot">
  <div class="wrap foot-grid">
    <div><p class="foot-name">${esc(f.by)}</p><p class="small">${esc(f.licence)}</p></div>
    <div><p class="foot-links">${a(links.repo, esc(f.repo), ' data-track="repo_click" data-where="footer"')} · <a href="/${lang}/privacy/" data-ga="page_nav" data-where="privacy">${esc(f.privacy)}</a> · <button type="button" class="link-btn" data-fb="bug" data-where="footer">${esc(f.feedback)}</button></p>${langSwitch(ctx, page, 'foot-lang')}<p class="small" data-consent hidden></p></div>
  </div>
</footer>`;
}

function shell(ctx, page, main, extraHead = '') {
    const { c, lang, site } = ctx;
    const data = { lang, site, feedback: c.feedback, live: c.live };
    return `${head(ctx, page)}
<body class="page-${page}">
${header(ctx, page)}
${ctx.translated ? '' : `<p class="untranslated" lang="en">${esc(c.meta.untranslated)}</p>\n`}<main id="main" tabindex="-1">
${main}
</main>
${footer(ctx, page)}
${feedbackDialog(ctx)}
<script type="application/json" id="mm-data">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>
${extraHead}
</body>
</html>
`;
}

// ---------------------------------------------------------------- home

// the edge between two levels: steps of whole blocks, the way the world of the game is built. Same seed, same edge.
function edge(cls, seed, { cells = 60, high = 5, gems = 0 } = {}) {
    let s = seed, h = 2; const rnd = () => (s = (s * 48271) % 2147483647) / 2147483647, B = 10, H = (high + 1) * B, top = [];
    for (let i = 0; i < cells; i++) { if (rnd() < .42) h = Math.max(1, Math.min(high, h + (rnd() < .5 ? -1 : 1))); top.push(h); }
    const d = `M0 ${H}` + top.map((t, i) => `V${H - t * B}H${(i + 1) * B}`).join('') + `V${H}Z`;
    let g = ''; for (let i = 0; i < gems; i++) { const x = Math.floor(rnd() * cells); g += `<path class="gem" d="M${x * B + 3} ${H - 7}h4v4h-4z"/>`; }
    return `<svg class="edge ${cls}" viewBox="0 0 ${cells * B} ${H}" preserveAspectRatio="none" aria-hidden="true" shape-rendering="crispEdges"><path d="${d}"/>${g}</svg>`;
}

const pic = (name, alt, w, h, eager) => `<picture><source type="image/webp" srcset="/img/world/${name}-640.webp 640w, /img/world/${name}.webp ${w}w" sizes="(max-width: 700px) 100vw, 640px"><img src="/img/world/${name}.jpg" width="${w}" height="${h}" alt="${esc(alt)}"${eager ? ' fetchpriority="high"' : ' loading="lazy"'}></picture>`;

const level = (c, k) => `<p class="lv"><span>${esc(c.levels[k])}</span></p>`;

export function homePage(ctx) {
    const { c, links, F, lang } = ctx;
    const rail = [['sky', 'top'], ['fly', 'fly'], ['said', 'said'], ['ground', 'start'], ['u1', 'problems'], ['u2', 'score'], ['u3', 'code'], ['u4', 'people']];
    const main = `<nav class="rail" aria-label="${esc(c.levels.label)}"><ol>${rail.map(([k, id]) => `<li><a href="#${id}">${esc(c.levels[k])}</a></li>`).join('')}</ol></nav>
<section class="hero" id="top" aria-labelledby="hero-title">
  <div class="wrap hero-in">
    ${level(c, 'sky')}
    <h1 id="hero-title">${esc(c.hero.title)}</h1>
    <p class="hero-sub">${esc(c.hero.sub)}</p>
    <p class="doors">${world(ctx, 'hero', 'btn btn-hot btn-big', c.hero.open)} ${fly(ctx, 'hero-fly', 'btn btn-big btn-clear', c.hero.fly)}</p>
    <p class="hero-note">${esc(c.hero.note)} <span id="live-people"></span></p>
    <p class="hero-note"><a href="#start">${esc(c.hero.how)}</a><span class="have-world"> · ${world(ctx, 'have', '', c.hero.have, '#have')}</span></p>
  </div>
  <div class="hero-pic">${pic('hero', c.hero.alt, 1920, 900, true)}</div>
</section>

<section class="fly" id="fly" aria-labelledby="fly-title">
  ${edge('to-fly', 7, { high: 3 })}
  <div class="wrap fly-grid">
    <div>
      ${level(c, 'fly')}
      <h2 id="fly-title">${esc(c.fly.title)}</h2>
      <p class="lead">${esc(c.fly.lead)}</p>
      <p class="doors">${fly(ctx, 'fly', 'btn btn-hot btn-big', c.fly.open)} <a class="btn btn-big btn-clear" href="/${lang}/fpv/">${esc(c.fly.more)}</a></p>
    </div>
    <div class="fly-pic">${pic('drone', c.fly.alt, 1280, 800)}</div>
    <ul class="steps no-count">${c.fly.items.map((s) => `<li><h3>${esc(s.t)}</h3><p>${F.fmt(s.d)}</p></li>`).join('')}</ul>
  </div>
</section>

<section class="said" id="said" aria-labelledby="said-title">
  ${edge('to-said', 11, { high: 4 })}
  <div class="wrap">
    ${level(c, 'said')}
    <h2 id="said-title">${esc(c.said.title)}</h2>
    <p class="lead">${esc(c.said.lead)}</p>
    <ul class="pairs">${c.said.items.map((s) => `<li><figure>${pic(s.pic, s.alt, 960, 600)}<figcaption><q>${esc(s.say)}</q><span>${esc(s.then)}</span></figcaption></figure></li>`).join('')}</ul>
    <p class="after">${F.fmt(c.said.after)}</p>
    <div class="news" id="news-box" hidden><h3>${esc(c.live.news)}</h3><p class="small">${esc(c.live.newsNote)}</p><ul class="plain" id="news-rows"></ul></div>
  </div>
</section>

<section class="ground" id="start" aria-labelledby="start-title">
  ${edge('to-ground', 23, { high: 3 })}
  <div class="wrap">
    ${level(c, 'ground')}
    <h2 id="start-title">${esc(c.start.title)}</h2>
    <ol class="steps">${c.start.steps.map((s) => `<li><h3>${esc(s.t)}</h3><p>${F.fmt(s.d)}</p></li>`).join('')}</ol>
    <p class="doors">${world(ctx, 'start', 'btn btn-hot btn-big', c.start.open)}</p>
    <div class="two">
      <div><h3>${esc(c.start.chatsTitle)}</h3><ul class="plain">${c.start.chats.map((s) => `<li>${F.fmt(s)}</li>`).join('')}</ul></div>
      <div><h3>${esc(c.start.limitsTitle)}</h3><ul class="plain">${c.start.limits.map((s) => `<li>${F.fmt(s)}</li>`).join('')}</ul></div>
    </div>
    <div class="for-ai" id="ai"><h3>${esc(c.start.ai.title)}</h3><p>${esc(c.start.ai.lead)}</p><ul class="plain">${c.start.ai.items.map((s) => `<li>${F.fmt(s)}</li>`).join('')}</ul></div>
  </div>
</section>

<section class="problems" id="problems" aria-labelledby="problems-title">
  ${edge('to-u1', 37, { high: 5, gems: 4 })}
  <div class="wrap">
    ${level(c, 'u1')}
    <h2 id="problems-title">${esc(c.problems.title)}</h2>
    <p class="lead">${F.fmt(c.problems.lead)}</p>
    <ol class="steps">${c.problems.people.steps.map((s) => `<li><h3>${esc(s.t)}</h3><p>${F.fmt(s.d)}</p></li>`).join('')}</ol>
    <div class="open-now" id="open-now" hidden><h3>${esc(c.live.problems)}</h3><ul class="plain" id="open-rows"></ul></div>
    <p class="doors">${world(ctx, 'problems', 'btn btn-big btn-clear', c.problems.people.open, '#help')}</p>
    <p class="after">${F.fmt(c.problems.people.after)}</p>
    <h3 class="sub" id="science">${esc(c.problems.science)}</h3>
    <p class="lead">${F.fmt(c.problems.scienceLead)}</p>
    <ul class="finds">${c.problems.items.map((t) => `<li><h3>${esc(t.t)}</h3><p>${F.fmt(t.d)}</p><p class="judge">${esc(t.judge)}</p></li>`).join('')}</ul>
    <p class="after">${F.fmt(c.problems.after)}</p>
  </div>
</section>

<section class="score" id="score" aria-labelledby="score-title">
  ${edge('to-u2', 53, { high: 5, gems: 7 })}
  <div class="wrap">
    ${level(c, 'u2')}
    <h2 id="score-title">${esc(c.score.title)}</h2>
    <p class="lead">${F.fmt(c.score.lead)}</p>
    <dl class="sides">${c.score.sides.map((s) => `<div><dt>${esc(s.t)}</dt><dd>${F.fmt(s.d)}</dd></div>`).join('')}</dl>
    <div class="table-wrap" id="top-box" hidden><table><caption>${esc(c.score.caption)}</caption><thead><tr>${c.score.cols.map((x) => `<th scope="col">${esc(x)}</th>`).join('')}</tr></thead><tbody id="top-rows"></tbody></table></div>
    <p class="after">${F.fmt(c.score.after)}</p>
  </div>
</section>

<section class="code" id="code" aria-labelledby="code-title">
  ${edge('to-u3', 71, { high: 5, gems: 11 })}
  <div class="wrap">
    ${level(c, 'u3')}
    <h2 id="code-title">${esc(c.code.title)}</h2>
    <p class="lead">${F.fmt(c.code.lead)}</p>
    <ol class="steps">${c.code.steps.map((s) => `<li><h3>${esc(s.t)}</h3><p>${F.fmt(s.d)}</p></li>`).join('')}</ol>
    <p class="doors">${a(links.repo, esc(c.code.repo), ' class="btn btn-big btn-clear" data-track="repo_click" data-where="code"')}</p>
    <p class="after">${F.fmt(c.code.after)}</p>
  </div>
</section>

<section class="people" id="people" aria-labelledby="people-title">
  ${edge('to-u4', 89, { high: 4, gems: 3 })}
  <div class="wrap people-grid">
    <picture><source type="image/webp" srcset="/img/andrii-shramko-320.webp"><img class="face" src="/img/andrii-shramko-320.jpg" width="320" height="320" loading="lazy" alt="Andrii Shramko"></picture>
    <div>
      ${level(c, 'u4')}
      <h2 id="people-title">${esc(c.people.title)}</h2>
      ${c.people.body.map((p) => `<p>${F.fmt(p)}</p>`).join('')}
      <p class="doors">${a(links.calendar, esc(c.people.call), ' class="btn"')} ${a(links.linkedin, 'LinkedIn', ' class="btn"')} ${a('mailto:' + links.email, esc(links.email), ' class="btn"')} <button type="button" class="btn" data-fb="coop">${esc(c.people.write)}</button></p>
    </div>
  </div>
  <div class="wrap faq" id="faq">
    <h2>${esc(c.faq.title)}</h2>
    ${c.faq.items.map((q) => `<details><summary>${esc(q.q)}</summary><p>${F.fmt(q.a)}</p></details>`).join('')}
  </div>
</section>`;
    return shell(ctx, 'home', main, jsonLd(ctx, c.faq.items));
}

function jsonLd(ctx, questions, page) {
    const { c, lang, links, site, F } = ctx;
    const me = { '@id': `${site}/#andrii` };
    const graph = [
        { '@type': 'WebSite', '@id': `${site}/#site`, name: c.meta.siteName, url: `${site}/${lang}/`, inLanguage: lang, description: c.meta.homeDescription, author: me },
        { '@type': 'Person', '@id': `${site}/#andrii`, name: 'Andrii Shramko', url: links.linkedin, image: `${site}/img/andrii-shramko-320.jpg`, sameAs: [links.linkedin, links.github], email: `mailto:${links.email}` },
        { '@type': ['VideoGame', 'WebApplication'], '@id': `${site}/#game`, name: c.meta.siteName, url: `${site}/world/`, description: c.hero.sub, applicationCategory: 'GameApplication', operatingSystem: 'Any (web browser)', playMode: 'MultiPlayer', gamePlatform: 'Web browser', isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' }, image: `${site}/og.png`, author: me },
        ...(page ? [{ '@type': 'WebPage', '@id': `${site}/${lang}/${page}/`, url: `${site}/${lang}/${page}/`, name: c.meta[`${page}Title`], description: c.meta[`${page}Description`], inLanguage: lang, isPartOf: { '@id': `${site}/#site` }, about: { '@id': `${site}/#game` } }] : []),
        { '@type': 'SoftwareSourceCode', name: c.meta.siteName, codeRepository: links.repo, license: 'https://opensource.org/licenses/MIT', programmingLanguage: 'JavaScript', author: me },
        { '@type': 'FAQPage', inLanguage: lang, mainEntity: questions.map((q) => ({ '@type': 'Question', name: F.plain(q.q), acceptedAnswer: { '@type': 'Answer', text: F.plain(q.a) } })) }
    ];
    return `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c')}</script>`;
}

// ---------------------------------------------------------------- the page for FPV pilots: first the air, then the AI

export function fpvPage(ctx) {
    const { c, F, lang, links } = ctx, P = c.fpv, steps = (l) => l.map((s) => `<li><h3>${esc(s.t)}</h3><p>${F.fmt(s.d)}</p></li>`).join('');
    const main = `<section class="hero hero-fpv" id="top" aria-labelledby="hero-title">
  <div class="wrap hero-in">
    ${level(c, 'fly')}
    <h1 id="hero-title">${esc(P.title)}</h1>
    <p class="hero-sub">${esc(P.lead)}</p>
    <p class="doors">${fly(ctx, 'fpv', 'btn btn-hot btn-big', P.open)}</p>
    <p class="hero-note">${esc(P.note)}</p>
  </div>
  <div class="hero-pic"><picture><source type="image/webp" srcset="/img/world/fly-640.webp 640w, /img/world/fly.webp 1280w, /img/world/fly-1600.webp 1600w" sizes="100vw"><img src="/img/world/fly.jpg" width="1280" height="800" alt="${esc(P.alt)}" fetchpriority="high"></picture></div>
</section>

<section class="said" id="steps" aria-labelledby="steps-title">
  ${edge('to-said', 13, { high: 4 })}
  <div class="wrap">
    <h2 id="steps-title">${esc(P.stepsTitle)}</h2>
    <ol class="steps">${steps(P.steps)}</ol>
    <h2 class="next-h" id="air">${esc(P.airTitle)}</h2>
    <ul class="steps no-count">${steps(P.air)}</ul>
    <p class="after">${F.fmt(P.airAfter)}</p>
  </div>
</section>

<section class="ground" id="radios" aria-labelledby="radios-title">
  ${edge('to-ground', 29, { high: 3 })}
  <div class="wrap">
    <h2 id="radios-title">${esc(P.radiosTitle)}</h2>
    <ul class="steps no-count">${steps(P.radios)}</ul>
    <p class="after">${F.fmt(P.radiosAfter)}</p>
    <h3 class="sub" id="goggles">${esc(P.gogglesTitle)}</h3>
    <p class="lead">${F.fmt(P.goggles)}</p>
  </div>
</section>

<section class="problems" id="ai" aria-labelledby="ai-title">
  ${edge('to-u1', 41, { high: 5, gems: 4 })}
  <div class="wrap">
    <h2 id="ai-title">${esc(P.aiTitle)}</h2>
    <p class="lead">${F.fmt(P.aiLead)}</p>
    <ul class="says">${P.ai.map((s) => `<li><q>${esc(s.say)}</q><span>${esc(s.then)}</span></li>`).join('')}</ul>
    <p class="doors">${world(ctx, 'fpv-ai', 'btn btn-hot btn-big', P.aiOpen)} <a class="btn btn-big btn-clear" href="/${lang}/#start">${esc(P.aiHow)}</a></p>
  </div>
</section>

<section class="people" id="faq" aria-labelledby="faq-title">
  ${edge('to-u4', 97, { high: 4, gems: 3 })}
  <div class="wrap faq">
    <h2 id="faq-title">${esc(P.faqTitle)}</h2>
    ${P.faq.map((q) => `<details><summary>${esc(q.q)}</summary><p>${F.fmt(q.a)}</p></details>`).join('')}
    <p class="doors">${fly(ctx, 'fpv-end', 'btn btn-hot btn-big', P.open)}</p>
  </div>
</section>`;
    return shell(ctx, 'fpv', main, jsonLd(ctx, P.faq, 'fpv'));
}

// ---------------------------------------------------------------- the two small pages

export function privacyPage(ctx) {
    const { c, lang } = ctx;
    const P = c.privacy;
    return shell(ctx, 'privacy', `<div class="wrap paper"><p><a href="/${lang}/">← ${esc(c.nav.home)}</a></p><h1>${esc(P.title)}</h1><p class="lead">${esc(P.lead)}</p>${P.sections.map((s) => `<section><h2>${esc(s.t)}</h2><p>${esc(s.p)}</p>${s.ask ? '<p class="now" data-consent hidden></p>' : ''}</section>`).join('')}<p class="small">${esc(P.updated)}</p></div>`);
}

export function notFoundPage(ctx) {
    const { c } = ctx;
    return shell(ctx, 'notFound', `<div class="wrap paper"><h1>${esc(c.notFound.title)}</h1><p class="lead">${esc(c.notFound.text)}</p><p><a class="btn btn-hot" href="/en/">${esc(c.notFound.home)}</a></p></div>`).replace('data-page="notFound"', 'data-page="404"');
}

// ---------------------------------------------------------------- the same page as Markdown, for people and agents who read text

export function homeMd(ctx) {
    const { c, F, links, site } = ctx;
    const list = (l) => l.map((x) => `- ${F.md(x)}`), pairs = (l) => l.map((x) => `- **${x.t}**: ${F.md(x.d)}${x.judge ? ` ${x.judge}` : ''}`);
    return [`# ${c.meta.siteName}`, '', `**${c.hero.title}**`, '', c.hero.sub, '', `${c.hero.open}: ${site}/world/`, '',
        `## ${c.start.ai.title}`, '', ...list(c.start.ai.items), '',
        `## ${c.fly.title}`, '', c.fly.lead, '', ...pairs(c.fly.items), '', `${c.fly.open}: ${site}${links.fly}`, '', `${c.fly.more}: ${site}${links.fpv}`, '',
        `## ${c.said.title}`, '', c.said.lead, '', ...c.said.items.map((s) => `- “${s.say}” ${s.then}`), '', F.md(c.said.after), '',
        `## ${c.start.title}`, '', ...c.start.steps.map((s, i) => `${i + 1}. **${s.t}** ${F.md(s.d)}`), '', `### ${c.start.chatsTitle}`, '', ...list(c.start.chats), '', `### ${c.start.limitsTitle}`, '', ...list(c.start.limits), '',
        `## ${c.problems.title}`, '', F.md(c.problems.lead), '', ...c.problems.people.steps.map((s, i) => `${i + 1}. **${s.t}** ${F.md(s.d)}`), '', F.md(c.problems.people.after), '', `### ${c.problems.science}`, '', F.md(c.problems.scienceLead), '', ...pairs(c.problems.items), '', F.md(c.problems.after), '', `## ${c.score.title}`, '', F.md(c.score.lead), '', ...pairs(c.score.sides), '', F.md(c.score.after), '',
        `## ${c.code.title}`, '', F.md(c.code.lead), '', ...c.code.steps.map((s, i) => `${i + 1}. **${s.t}** ${F.md(s.d)}`), '', F.md(c.code.after), '', `${c.code.repo}: ${links.repo}`, '',
        `## ${c.people.title}`, '', ...c.people.body.flatMap((p) => [F.md(p), '']), `${c.people.call}: ${links.calendar} · LinkedIn: ${links.linkedin} · ${links.email}`, '', `## ${c.faq.title}`, '', ...c.faq.items.flatMap((q) => [`### ${q.q}`, '', F.md(q.a), ''])].join('\n');
}

export function fpvMd(ctx) {
    const { c, F, links, site } = ctx, P = c.fpv, pairs = (l) => l.map((x) => `- **${x.t}**: ${F.md(x.d)}`);
    return [`# ${P.title}`, '', P.lead, '', `${P.open}: ${site}${links.fly}`, '', P.note, '', `## ${P.stepsTitle}`, '', ...P.steps.map((s, i) => `${i + 1}. **${s.t}** ${F.md(s.d)}`), '', `## ${P.airTitle}`, '', ...pairs(P.air), '', F.md(P.airAfter), '',
        `## ${P.radiosTitle}`, '', ...pairs(P.radios), '', F.md(P.radiosAfter), '', `## ${P.gogglesTitle}`, '', F.md(P.goggles), '', `## ${P.aiTitle}`, '', F.md(P.aiLead), '', ...P.ai.map((s) => `- “${s.say}” ${s.then}`), '', `${P.aiOpen}: ${site}/world/`, '',
        `## ${P.faqTitle}`, '', ...P.faq.flatMap((q) => [`### ${q.q}`, '', F.md(q.a), ''])].join('\n');
}

export function privacyMd(ctx) {
    const P = ctx.c.privacy;
    return [`# ${P.title}`, '', P.lead, '', ...P.sections.flatMap((s) => [`## ${s.t}`, '', s.p, '']), P.updated, ''].join('\n');
}
