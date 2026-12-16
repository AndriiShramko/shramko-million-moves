// HTML templates. Text comes only from content/<lang>.json; this file holds structure.
// Inline markup allowed in content strings: **bold** and [text](@linkKey or https://...).

export const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function makeFmt(links) {
    const url = (u) => (u.startsWith('@') ? links[u.slice(1)] ?? '#' : u);
    const ext = (u) => /^https?:/.test(u);
    const fmt = (s) => esc(s)
        .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
        .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t, u) => {
            const h = url(u);
            return `<a href="${esc(h)}"${ext(h) ? ' target="_blank" rel="noopener"' : ''}>${t}</a>`;
        });
    const plain = (s) => String(s ?? '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '$1');
    const md = (s) => String(s ?? '').replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t, u) => `[${t}](${url(u)})`);
    return { fmt, plain, md, url };
}

const a = (href, text, attrs = '') => `<a href="${esc(href)}"${/^https?:|^mailto:/.test(href) ? ' target="_blank" rel="noopener"' : ''}${attrs}>${text}</a>`;

function head(ctx, page) {
    const { c, lang, langs, site, assets, translated } = ctx;
    const path = page === 'home' ? '' : `${page}/`;
    const title = c.meta[`${page === 'home' ? 'home' : page}Title`];
    const desc = c.meta[`${page === 'home' ? 'home' : page}Description`];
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
<link rel="alternate" hreflang="x-default" href="${site}/en/${path}">
<link rel="alternate" type="text/markdown" href="${site}/${lang}/${path}index.md">
<meta name="theme-color" content="#0c100e">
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
<script type="module" src="${assets.js}"></script>
</head>`;
}

function header(ctx, page) {
    const { c, lang, langs } = ctx;
    const home = `/${lang}/`;
    const nav = page === 'home'
        ? [['#ideas', c.nav.ideas], ['#today', c.nav.today], ['#people', c.nav.people], [`/${lang}/theory/`, c.nav.theory]]
        : [[`/${lang}/`, c.nav.play], [`/${lang}/#ideas`, c.nav.ideas], [`/${lang}/theory/`, c.nav.theory]];
    return `<a class="skip" href="#main">${esc(c.meta.skip)}</a>
<header class="top">
  <a class="mark" href="${home}" aria-label="${esc(c.meta.siteName)}"><span class="mark-dot" aria-hidden="true"></span><span>Million&nbsp;Moves</span></a>
  <nav class="nav" aria-label="${esc(c.meta.menu)}">${nav.map(([h, t]) => `<a href="${h}">${esc(t)}</a>`).join('')}</nav>
  ${langSwitch(ctx, page, 'top-lang')}
</header>`;
}

function langSwitch(ctx, page, cls) {
    const { c, lang, langs } = ctx;
    const path = page === 'home' || page === 'notFound' ? '' : `${page}/`;
    return `<nav class="${cls}" aria-label="${esc(c.nav.language)}"><ul>${langs.map((l) => `<li><a href="/${l.code}/${path}" hreflang="${l.code}" lang="${l.code}" data-lang="${l.code}"${l.code === lang ? ' aria-current="true"' : ''}>${l.code.toUpperCase()}</a></li>`).join('')}</ul></nav>`;
}

function feedbackDialog(ctx) {
    const f = ctx.c.feedback;
    const roles = Object.entries(f.roles).map(([k, v]) => `<label class="chip"><input type="radio" name="role" value="${k}"><span>${esc(v)}</span></label>`).join('');
    return `<button class="fb-open" type="button" data-fb="bug">${esc(f.button)}</button>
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
  <div class="foot-grid">
    <div>
      <p class="foot-name">${esc(f.by)}</p>
      <p class="small">${esc(f.licence)}</p>
    </div>
    <div>
      <p>${esc(f.star)}</p>
      <p class="foot-links">${a(links.repo, esc(f.repo), ' data-track="repo_click" data-where="footer"')} · ${a(links.repo, esc(f.starButton), ' data-track="star_click" data-where="footer"')}</p>
    </div>
    <div>
      <p class="foot-links"><a href="/${lang}/theory/">${esc(f.theory)}</a> · <a href="/${lang}/privacy/">${esc(f.privacy)}</a> · <button type="button" class="link-btn" data-fb="bug">${esc(f.feedback)}</button></p>
      <p class="small">${esc(f.languages)}:</p>
      ${langSwitch(ctx, page, 'foot-lang')}
    </div>
  </div>
</footer>`;
}

function dataBlock(ctx, extra) {
    const { c, lang, links, site } = ctx;
    const data = { lang, site, links: { chatgpt: links.chatgpt, claude: links.claude, newGoal: links.newGoal }, game: c.game, today: c.today, feedback: c.feedback, ideas: { vote: c.ideas.vote, voted: c.ideas.voted, playSketch: c.ideas.playSketch, pauseSketch: c.ideas.pauseSketch }, ...extra };
    return `<script type="application/json" id="mm-data">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;
}

function shell(ctx, page, main, extraHead = '', extraData = {}) {
    const untranslated = ctx.translated ? '' : `<p class="untranslated" lang="en">${esc(ctx.c.meta.untranslated)}</p>`;
    return `${head(ctx, page)}
<body class="page-${page}">
${header(ctx, page)}
${untranslated}
<main id="main" tabindex="-1">
${main}
</main>
${footer(ctx, page)}
${feedbackDialog(ctx)}
${dataBlock(ctx, extraData)}
${extraHead}
</body>
</html>
`;
}

// ---------------------------------------------------------------- home

function ideaRow(ctx, it, i) {
    const { c, links, F } = ctx;
    const L = c.ideas;
    const tag = it.test === 'first' ? L.first : it.test === 'second' ? L.second : '';
    const n = String(i + 1).padStart(2, '0');
    const isButton = it.id === 'one-button';
    const sketch = isButton
        ? `<button type="button" class="sketch sketch-btn" data-sketch="${it.id}" aria-label="${esc(it.sketch)}"><canvas width="480" height="300" aria-hidden="true"></canvas><span class="sketch-hint">${esc(L.pressHint)}</span></button>`
        : `<div class="sketch" data-sketch="${it.id}"><canvas width="480" height="300" role="img" aria-label="${esc(it.sketch)}"></canvas></div>`;
    return `<article class="idea${i % 2 ? ' idea-flip' : ''}${it.star ? ' idea-star' : ''}" id="idea-${it.id}" aria-labelledby="idea-${it.id}-name">
  <div class="idea-art">
    ${sketch}
    <button type="button" class="sketch-toggle" data-for="${it.id}">${esc(L.pauseSketch)}</button>
  </div>
  <div class="idea-text">
    <p class="idea-num"><span>${n}</span>${it.star ? `<span class="star-tag">★ ${esc(L.star)}</span>` : ''}${tag ? `<span class="test-tag">${esc(tag)}</span>` : ''}</p>
    <h3 id="idea-${it.id}-name">${esc(it.name)}</h3>
    <p class="hook">${F.fmt(it.hook)}</p>
    ${it.playAbove ? `<p class="small"><a href="#play">${esc(it.playAbove)}</a></p>` : ''}
    <dl>
      <dt>${esc(L.sayLabel)}</dt><dd class="say">“${F.fmt(it.say)}”</dd>
      <dt>${esc(L.helpsLabel)}</dt><dd>${F.fmt(it.helps)}</dd>
      <dt>${esc(L.weakLabel)}</dt><dd>${F.fmt(it.weak)}</dd>
    </dl>
    <div class="idea-actions">
      <button type="button" class="btn vote" data-vote="${it.id}" aria-pressed="false"><span class="vote-label">${esc(L.vote)}</span></button>
      <button type="button" class="btn btn-quiet unvote" data-unvote="${it.id}" hidden>${esc(L.unvote)}</button>
      ${a(links.ideas[it.id] ?? links.issues, esc(L.discuss), ` class="btn btn-quiet" data-track="repo_click" data-where="idea-${it.id}"`)}
    </div>
  </div>
</article>`;
}

export function homePage(ctx) {
    const { c, lang, links, F, goalPrompt } = ctx;
    const g = c.game;
    const P = g.presets;
    const main = `
<section class="hero" id="play" aria-labelledby="hero-title">
  <div class="hero-top">
    <h1 id="hero-title">${esc(c.hero.title)}</h1>
    <div class="hero-side">
      <p class="status"><span class="status-dot" aria-hidden="true"></span>${esc(c.hero.status)}</p>
      <a class="btn btn-hot world-door" href="/world/?lang=${c.lang}"><b>${esc(c.hero.world)}</b><span>${esc(c.hero.worldText)}</span></a>
      <a class="byline" href="#people"><picture><source type="image/webp" srcset="/img/andrii-shramko-160.webp 1x, /img/andrii-shramko-320.webp 2x"><img src="/img/andrii-shramko-160.jpg" width="56" height="56" alt="${esc(c.hero.photoAlt)}"></picture><span>${esc(c.hero.by)}</span></a>
    </div>
  </div>
  <div class="game" id="game">
    <div class="game-map">
      <div class="map-frame">
        <canvas id="fm-map" width="900" height="600" role="img" aria-label="${esc(g.mapLabel.replace('{found}', '0'))}" aria-describedby="fm-text"></canvas>
        <div class="hud" aria-hidden="true"><span id="fm-clock">0:00 of 20:00</span><span id="fm-found">${esc(g.liveFound.replace('{n}', '0'))}</span></div>
        <button type="button" class="map-play btn btn-hot" id="fm-play" hidden>${esc(g.play)}</button>
      </div>
      <div class="playbar">
        <div class="progress" aria-hidden="true"><span id="fm-progress"></span></div>
        <span class="flying" id="fm-flying"></span>
        <button type="button" class="btn btn-small" id="fm-skip" disabled>${esc(g.skip)}</button>
        <button type="button" class="btn btn-small" id="fm-replay" disabled>${esc(g.replay)}</button>
      </div>
      <ul class="legend" aria-hidden="true">
        <li><i class="lg-signal"></i>${esc(g.legendSignal)}</li><li><i class="lg-base"></i>${esc(g.legendBase)}</li><li><i class="lg-trail"></i>${esc(g.legendTrail)}</li><li><i class="lg-forest"></i>${esc(g.legendForest)}</li><li><i class="lg-drone"></i>${esc(g.legendDrone)}</li><li><i class="lg-found"></i>${esc(g.legendFound)}</li>
      </ul>
      <p class="sr-only" id="fm-text"></p>
    </div>
    <div class="game-side">
      <div class="game-head">
        <p class="kicker">${esc(g.kicker)}</p>
        <h2 class="game-hook">${esc(g.hook)}</h2>
        <p class="case" id="fm-case"></p>
      </div>
      <h3 class="side-title">${esc(g.pick)}</h3>
      <div class="presets" role="group" aria-label="${esc(g.pick)}">
        ${['spiral', 'trails', 'rows'].map((k) => `<button type="button" class="preset" data-preset="${k}" aria-pressed="false"><span class="preset-name">${esc(P[k].name)}</span><span class="preset-hint">${esc(P[k].hint)}</span><span class="preset-score" data-score="${k}"></span></button>`).join('\n        ')}
      </div>
      <button type="button" class="btn btn-own" id="fm-own" aria-expanded="false" aria-controls="fm-own-panel">${esc(g.own)}</button>
      <div class="own" id="fm-own-panel" hidden>
        <ol class="own-steps">${g.ownSteps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
        <div class="own-buttons">
          <button type="button" class="btn btn-hot" id="fm-copy">${esc(g.copyPrompt)}</button>
          <a class="btn" id="fm-chatgpt" href="${esc(links.chatgpt)}" target="_blank" rel="noopener" data-track="prompt_copy" data-where="find-me-chatgpt">${esc(g.openChatGPT)}</a>
          <a class="btn" id="fm-claude" href="${esc(links.claude)}" target="_blank" rel="noopener" data-track="prompt_copy" data-where="find-me-claude">${esc(g.openClaude)}</a>
        </div>
        <p class="small">${esc(g.openNote)}</p>
        <details class="prompt-box"><summary>${esc(g.showPrompt)}</summary><pre id="fm-prompt" tabindex="0"></pre></details>
        <label for="fm-paste">${esc(g.pasteLabel)}</label>
        <textarea id="fm-paste" rows="6" spellcheck="false" placeholder="${esc(g.pastePlaceholder)}"></textarea>
        <button type="button" class="btn btn-hot" id="fm-run">${esc(g.run)}</button>
        <div class="paste-status" id="fm-status" role="status" aria-live="polite"></div>
      </div>
      <div class="result" id="fm-result" hidden>
        <p class="result-big"><span id="fm-r-found">0</span><span class="result-of">${esc(g.foundOf)}</span></p>
        <p class="result-med"><span id="fm-r-median">-</span> <span>${esc(g.median)}</span></p>
        <p class="result-compare" id="fm-r-compare"></p>
        <button type="button" class="btn" id="fm-copy-result">${esc(g.copyResult)}</button>
      </div>
      <p class="sr-only" id="fm-live" role="status" aria-live="polite"></p>
      <p class="quiet">${esc(g.quiet)}</p>
    </div>
  </div>
  <p class="below">${esc(c.hero.below)}</p>
</section>

<section class="how band" id="how" aria-labelledby="how-title">
  <h2 id="how-title" class="h-small">${esc(c.how.title)}</h2>
  <ol class="how-steps">${c.how.steps.map((s, i) => `<li><span class="how-n">${i + 1}</span><strong>${esc(s.t)}</strong><span>${esc(s.d)}</span></li>`).join('')}</ol>
</section>

<section class="nogit" id="keep" aria-labelledby="keep-title">
  <div class="nogit-head"><h2 id="keep-title">${esc(c.nogit.title)}</h2><p class="nogit-lead">${esc(c.nogit.lead)}</p></div>
  <div class="nogit-ways"><p>${esc(c.nogit.intro)}</p><ol>${c.nogit.ways.map((w) => `<li><strong>${esc(w.t)}.</strong> ${esc(w.d)}</li>`).join('')}</ol></div>
</section>

<section class="ideas" id="ideas" aria-labelledby="ideas-title">
  <div class="section-head"><h2 id="ideas-title">${esc(c.ideas.title)}</h2><p>${esc(c.ideas.intro)}</p><p class="small">${esc(c.ideas.voteNote)}</p></div>
  ${c.ideas.items.map((it, i) => ideaRow(ctx, it, i)).join('\n')}
  <div class="idea-lines"><p>${F.fmt(c.ideas.squad)}</p><p>${F.fmt(c.ideas.bench)}</p></div>
</section>

<section class="others band" id="others" aria-labelledby="others-title">
  <div class="section-head"><h2 id="others-title">${esc(c.others.title)}</h2><p>${esc(c.others.intro)}</p></div>
  <ul class="log">${c.others.items.map((o) => `<li><span class="log-big">${esc(o.big)}</span><span class="log-fact">${esc(o.fact)} ${a(links[o.link], esc(o.source))}</span><span class="log-lesson">${esc(o.lesson)}</span></li>`).join('')}</ul>
  <p><a class="more" href="/${lang}/theory/">${esc(c.others.more)} →</a></p>
</section>

<section class="ladder" id="ladder" aria-labelledby="ladder-title">
  <div class="section-head"><h2 id="ladder-title">${esc(c.ladder.title)}</h2><p>${esc(c.ladder.intro)}</p></div>
  <ol class="steps">${c.ladder.steps.map((s, i) => `<li><span class="step-n">${i + 1}</span><span>${esc(s)}</span></li>`).join('')}</ol>
</section>

<section class="today" id="today" aria-labelledby="today-title">
  <div class="section-head"><h2 id="today-title">${esc(c.today.title)}</h2><p class="lead">${F.fmt(c.today.lead)}</p></div>
  <div class="today-grid">
    <div class="today-prompt">
      <ol class="today-steps">${c.today.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
      <div class="own-buttons">
        <button type="button" class="btn btn-hot" id="gc-copy">${esc(c.today.copy)}</button>
        <a class="btn" href="${esc(links.chatgpt + encodeURIComponent(goalPrompt))}" target="_blank" rel="noopener" data-track="prompt_copy" data-where="goal-chatgpt">${esc(g.openChatGPT)}</a>
        <a class="btn" href="${esc(links.claude + encodeURIComponent(goalPrompt))}" target="_blank" rel="noopener" data-track="prompt_copy" data-where="goal-claude">${esc(g.openClaude)}</a>
      </div>
      <details class="prompt-box"><summary>${esc(c.today.promptLabel)}</summary><pre id="gc-prompt" tabindex="0">${esc(goalPrompt)}</pre></details>
      <p class="small">${esc(c.today.cardRules)}</p>
    </div>
    <div class="today-card">
      <h3>${esc(c.today.linkTitle)}</h3>
      <p>${esc(c.today.linkIntro)}</p>
      <label for="gc-card">${esc(c.today.cardLabel)}</label>
      <textarea id="gc-card" rows="7" spellcheck="false" placeholder="${esc(c.today.cardPlaceholder)}"></textarea>
      <div class="own-buttons"><button type="button" class="btn btn-hot" id="gc-make">${esc(c.today.makeLink)}</button></div>
      <div class="paste-status" id="gc-status" role="status" aria-live="polite"></div>
      <p class="gc-link" id="gc-link" hidden><span>${esc(c.today.linkReady)}</span> <a class="btn" id="gc-open" href="${esc(links.newGoal)}" target="_blank" rel="noopener" data-track="repo_click" data-where="goal-link">${esc(c.today.openLink)}</a></p>
      <h4>${esc(c.today.formTitle)}</h4>
      <label for="gc-contact">${esc(c.today.contact)}</label>
      <input id="gc-contact" type="text" maxlength="200" placeholder="${esc(c.today.contactPh)}">
      <div class="hp" aria-hidden="true"><label>Website <input id="gc-website" tabindex="-1" autocomplete="off"></label></div>
      <div class="own-buttons"><button type="button" class="btn" id="gc-send">${esc(c.today.send)}</button></div>
      <p class="form-status" id="gc-send-status" role="status" aria-live="polite"></p>
    </div>
  </div>
  <p class="today-other">${esc(c.today.other)}</p>
</section>

<section class="people band" id="people" aria-labelledby="people-title">
  <div class="people-grid">
    <picture class="people-photo"><source type="image/webp" srcset="/img/andrii-shramko-320.webp"><img src="/img/andrii-shramko-320.jpg" width="320" height="320" loading="lazy" alt="${esc(c.hero.photoAlt)}"></picture>
    <div>
      <p class="kicker">${esc(c.people.kicker)}</p>
      <h2 id="people-title">${esc(c.people.title)}</h2>
      ${c.people.body.map((p) => `<p>${F.fmt(p)}</p>`).join('')}
      <h3>${esc(c.people.neededTitle)}</h3>
      <ul class="needed">${c.people.needed.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>
      <h3>${esc(c.people.contactsTitle)}</h3>
      <p class="contacts">${a(links.calendar, esc(c.people.call), ' class="btn btn-hot"')} ${a(links.linkedin, esc(c.people.linkedin), ' class="btn"')} ${a('mailto:' + links.email, esc(links.email), ' class="btn"')} ${a(links.github, esc(c.people.github), ' class="btn" data-track="repo_click" data-where="people"')} <button type="button" class="btn" data-fb="coop">${esc(c.people.workTogether)}</button></p>
      <p class="small">${esc(c.people.languages)}</p>
      <p class="platforms">${esc(c.people.platforms)}</p>
    </div>
  </div>
</section>

<section class="faq" id="faq" aria-labelledby="faq-title">
  <h2 id="faq-title">${esc(c.faq.title)}</h2>
  <div class="faq-list">${c.faq.items.map((q) => `<details><summary>${esc(q.q)}</summary><p>${F.fmt(q.a)}</p></details>`).join('')}</div>
</section>`;
    return shell(ctx, 'home', main, jsonLd(ctx), { findPrompt: ctx.findPrompt });
}

function jsonLd(ctx) {
    const { c, lang, links, site, F } = ctx;
    const person = { '@type': 'Person', '@id': `${site}/#andrii`, name: 'Andrii Shramko', url: links.linkedin, image: `${site}/img/andrii-shramko-320.jpg`, sameAs: [links.linkedin, links.github], email: `mailto:${links.email}`, knowsLanguage: ['en', 'pl', 'ru'] };
    const graph = [
        { '@type': 'WebSite', '@id': `${site}/#site`, name: c.meta.siteName, url: `${site}/${lang}/`, inLanguage: lang, description: c.meta.homeDescription, author: { '@id': `${site}/#andrii` } },
        person,
        { '@type': 'SoftwareSourceCode', name: c.meta.siteName, codeRepository: links.repo, license: 'https://opensource.org/licenses/MIT', programmingLanguage: ['JavaScript', 'Python'], description: c.hero.title, creativeWorkStatus: c.hero.status, author: { '@id': `${site}/#andrii` } },
        { '@type': 'FAQPage', inLanguage: lang, mainEntity: c.faq.items.map((q) => ({ '@type': 'Question', name: F.plain(q.q), acceptedAnswer: { '@type': 'Answer', text: F.plain(q.a) } })) }
    ];
    return `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c')}</script>`;
}

// ---------------------------------------------------------------- theory

function table(t, cls) {
    return `<div class="table-wrap" tabindex="0" role="region" aria-label="${esc(t.caption)}"><table class="${cls}"><caption>${esc(t.caption)}</caption><thead><tr>${t.cols.map((x) => `<th scope="col">${esc(x)}</th>`).join('')}</tr></thead><tbody>${t.rows.map((r) => `<tr>${r.map((x, i) => (i === 0 ? `<th scope="row">${esc(x)}</th>` : `<td${typeof x === 'number' ? ` class="n n${x}"` : ''}>${esc(x)}</td>`)).join('')}</tr>`).join('')}</tbody></table></div>`;
}

export function theoryPage(ctx) {
    const { c, lang, F, links } = ctx;
    const T = c.theory;
    const sec = (s) => {
        let body = (s.body ?? []).map((p) => `<p>${F.fmt(p)}</p>`).join('');
        if (s.list) body += `<ol class="t-list">${s.list.map((p) => `<li>${F.fmt(p)}</li>`).join('')}</ol>`;
        if (s.table) body += table(T[s.table], `t-${s.table}`);
        if (s.ideas) body += c.ideas.items.map((it, i) => {
            const x = T.ideasFull[it.id] ?? {};
            const L = T.labels;
            const row = (k, v) => (v ? `<dt>${esc(L[k])}</dt><dd>${F.fmt(v)}</dd>` : '');
            return `<article class="t-idea" id="t-${it.id}"><h3><span class="idea-n">${String(i + 1).padStart(2, '0')}</span> ${esc(it.name)}${it.star ? ` <span class="star-tag">★ ${esc(L.star)}</span>` : ''}</h3><dl>${row('hook', it.hook)}${row('say', it.say)}${row('see', x.see)}${row('helps', it.helps)}${row('judge', x.judge)}${row('weak', it.weak)}${row('safety', x.safety)}${row('depth', x.depth)}${row('first', x.first)}</dl></article>`;
        }).join('') + `<p>${F.fmt(c.ideas.squad)}</p><p>${F.fmt(c.ideas.bench)}</p>`;
        if (s.others) body += `<ul class="log log-t">${c.others.items.map((o) => `<li><span class="log-big">${esc(o.big)}</span><span class="log-fact">${esc(o.fact)} ${a(links[o.link], esc(o.source))}</span><span class="log-lesson">${esc(o.lesson)}</span></li>`).join('')}</ul>`;
        if (s.after) body += s.after.map((p) => `<p>${F.fmt(p)}</p>`).join('');
        return `<section class="t-sec" id="${s.id}" aria-labelledby="${s.id}-h"><h2 id="${s.id}-h">${esc(s.title)}</h2>${body}</section>`;
    };
    const main = `<div class="theory">
  <header class="t-head"><p class="kicker"><a href="/${lang}/">← ${esc(T.back)}</a></p><h1>${esc(T.title)}</h1><p class="lead">${esc(T.lead)}</p></header>
  <nav class="toc" aria-label="${esc(T.toc)}"><p class="kicker">${esc(T.toc)}</p><ol>${T.sections.map((s) => `<li><a href="#${s.id}">${esc(s.title)}</a></li>`).join('')}</ol></nav>
  <div class="t-body">${T.sections.map(sec).join('\n')}</div>
</div>`;
    return shell(ctx, 'theory', main);
}

export function privacyPage(ctx) {
    const { c, lang } = ctx;
    const P = c.privacy;
    const main = `<div class="theory narrow"><header class="t-head"><p class="kicker"><a href="/${lang}/">← ${esc(c.theory.back)}</a></p><h1>${esc(P.title)}</h1><p class="lead">${esc(P.lead)}</p></header>
<div class="t-body">${P.sections.map((s) => `<section class="t-sec"><h2>${esc(s.t)}</h2><p>${esc(s.p)}</p></section>`).join('')}<p class="small">${esc(P.updated)}</p></div></div>`;
    return shell(ctx, 'privacy', main);
}

export function notFoundPage(ctx) {
    const { c } = ctx;
    const main = `<div class="theory narrow nf"><h1>${esc(c.notFound.title)}</h1><p class="lead">${esc(c.notFound.text)}</p><p><a class="btn btn-hot" href="/en/">${esc(c.notFound.home)}</a></p><p class="small">${ctx.langs.map((l) => `<a href="/${l.code}/" hreflang="${l.code}">${l.code.toUpperCase()}</a>`).join(' · ')}</p></div>`;
    return shell(ctx, 'notFound', main).replace('data-page="notFound"', 'data-page="404"');
}

// ---------------------------------------------------------------- markdown mirrors

export function homeMd(ctx) {
    const { c, F, links, lang, site } = ctx;
    const out = [`# ${c.meta.siteName}`, '', c.hero.title, '', `Status: ${c.hero.status}`, '', `${c.hero.by}. Play today's Find Me case: ${site}/${lang}/`, '', `## ${c.how.title}`, ''];
    c.how.steps.forEach((s, i) => out.push(`${i + 1}. **${s.t}**: ${s.d}`));
    out.push('', `## ${c.nogit.title}`, '', c.nogit.lead, '', c.nogit.intro, '');
    c.nogit.ways.forEach((w, i) => out.push(`${i + 1}. **${w.t}.** ${w.d}`));
    out.push('', `## ${c.ideas.title}`, '', c.ideas.intro, '');
    for (const it of c.ideas.items) {
        out.push(`### ${it.name}${it.star ? ' (growth star)' : ''}`, '', `${it.hook}`, '', `- ${c.ideas.sayLabel}: “${it.say}”`, `- ${c.ideas.helpsLabel}: ${F.md(it.helps)}`, `- ${c.ideas.weakLabel}: ${F.md(it.weak)}`, `- ${c.ideas.discuss}: ${links.ideas[it.id]}`, '');
    }
    out.push(F.md(c.ideas.squad), '', F.md(c.ideas.bench), '', `## ${c.others.title}`, '');
    for (const o of c.others.items) out.push(`- **${o.big}** ${o.fact} ${o.lesson} (${links[o.link]})`);
    out.push('', `## ${c.ladder.title}`, '');
    c.ladder.steps.forEach((s, i) => out.push(`${i + 1}. ${s}`));
    out.push('', `## ${c.today.title}`, '', F.md(c.today.lead), '');
    c.today.steps.forEach((s, i) => out.push(`${i + 1}. ${s}`));
    out.push('', '```text', ctx.goalPrompt.trim(), '```', '', c.today.other, '', `## ${c.people.title}`, '');
    c.people.body.forEach((p) => out.push(F.md(p), ''));
    c.people.needed.forEach((n) => out.push(`- ${n}`));
    out.push('', `${c.people.call}: ${links.calendar} · LinkedIn: ${links.linkedin} · ${links.email} · GitHub: ${links.github}`, '', c.people.platforms, '', `## ${c.faq.title}`, '');
    for (const q of c.faq.items) out.push(`### ${q.q}`, '', F.md(q.a), '');
    out.push('---', '', `${c.footer.repo}: ${links.repo} · ${c.footer.theory}: ${site}/${lang}/theory/ · ${c.footer.licence}`, '');
    return out.join('\n');
}

export function theoryMd(ctx) {
    const { c, F, links } = ctx;
    const T = c.theory;
    const tbl = (t) => [`| ${t.cols.join(' | ')} |`, `|${t.cols.map(() => '---').join('|')}|`, ...t.rows.map((r) => `| ${r.join(' | ')} |`)].join('\n');
    const out = [`# ${T.title}`, '', T.lead, ''];
    for (const s of T.sections) {
        out.push(`## ${s.title}`, '');
        (s.body ?? []).forEach((p) => out.push(F.md(p), ''));
        if (s.list) { s.list.forEach((p, i) => out.push(`${i + 1}. ${F.md(p)}`)); out.push(''); }
        if (s.table) out.push(`${T[s.table].caption}`, '', tbl(T[s.table]), '');
        if (s.ideas) {
            for (const it of c.ideas.items) {
                const x = T.ideasFull[it.id] ?? {};
                out.push(`### ${it.name}`, '');
                for (const [k, v] of [['hook', it.hook], ['say', it.say], ['see', x.see], ['helps', it.helps], ['judge', x.judge], ['weak', it.weak], ['safety', x.safety], ['depth', x.depth], ['first', x.first]]) if (v) out.push(`- ${T.labels[k]}: ${F.md(v)}`);
                out.push('');
            }
            out.push(F.md(c.ideas.squad), '', F.md(c.ideas.bench), '');
        }
        if (s.others) { for (const o of c.others.items) out.push(`- **${o.big}** ${o.fact} ${o.lesson} (${links[o.link]})`); out.push(''); }
        (s.after ?? []).forEach((p) => out.push(F.md(p), ''));
    }
    return out.join('\n');
}
