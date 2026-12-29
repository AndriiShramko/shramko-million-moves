// The articles: one folder for each in content/articles/<name>/, one text for each language (<lang>.md). A new article is a new folder and nothing else.
// The file: lines `key: value` between two lines of ---, then paragraphs with empty lines between them, `## ` headings, lists with `- ` or `1. `, and
// questions as `### ` with the answer below. The first paragraph is the short answer that stands on top. Inline marks are those of makeFmt.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

export const SECTION = { en: 'articles', es: 'articles', pl: 'artykuly', ru: 'articles' };
const NEEDED = ['title', 'description', 'published', 'updated', 'picture', 'alt'];

export function readArticle(text, file) {
    const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text.replace(/\r\n/g, '\n'));
    if (!m) throw new Error(`${file}: it begins with lines between two ---`);
    const meta = Object.fromEntries(m[1].split('\n').map((l) => { const i = l.indexOf(': '); if (i < 1) throw new Error(`${file}: "${l}" is no "key: value"`); return [l.slice(0, i), l.slice(i + 2).trim()]; }));
    for (const k of NEEDED) if (!meta[k]) throw new Error(`${file}: ${k} is missing`);
    for (const k of ['published', 'updated']) if (!/^\d{4}-\d\d-\d\d$/.test(meta[k])) throw new Error(`${file}: ${k} is a day like 2026-12-29`);
    const blocks = m[2].trim().split(/\n{2,}/).map((b) => {
        const lines = b.split('\n');
        if (b.startsWith('### ')) return { is: 'question', text: b.slice(4) };
        if (b.startsWith('## ')) return { is: 'heading', text: b.slice(3) };
        if (lines.every((l) => l.startsWith('- '))) return { is: 'ul', items: lines.map((l) => l.slice(2)) };
        if (lines.every((l) => /^\d+\. /.test(l))) return { is: 'ol', items: lines.map((l) => l.replace(/^\d+\. /, '')) };
        return { is: 'p', text: lines.join(' ') };
    });
    if (blocks[0].is !== 'p') throw new Error(`${file}: the first thing is a paragraph, the short answer`);
    const questions = [];
    blocks.forEach((b, i) => { if (b.is !== 'question') return; if (!blocks[i + 1] || blocks[i + 1].is !== 'p') throw new Error(`${file}: "${b.text}" has no answer`); questions.push({ q: b.text, a: blocks[i + 1].text }); });
    return { ...meta, lead: blocks[0].text, blocks: blocks.slice(1), questions, words: m[2].split(/\s+/).length };
}

// every article in every language, the newest first; the languages must have the same shape, so that none of them says less
export function readArticles(dir, langs) {
    if (!existsSync(dir)) return [];
    const all = readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map(({ name }) => {
        if (!/^[a-z0-9-]+$/.test(name)) throw new Error(`content/articles/${name}: small letters, digits and - only, it becomes the address`);
        const by = Object.fromEntries(langs.map((l) => { const f = join(dir, name, `${l}.md`); if (!existsSync(f)) throw new Error(`content/articles/${name}/${l}.md is missing`); return [l, readArticle(readFileSync(f, 'utf8'), `content/articles/${name}/${l}.md`)]; }));
        const shape = (x) => x.blocks.map((b) => b.is + (b.items ? b.items.length : '')).join(' ');
        for (const l of langs) if (shape(by[l]) !== shape(by[langs[0]]) || by[l].published !== by[langs[0]].published) throw new Error(`content/articles/${name}/${l}.md has another shape or day than ${langs[0]}.md`);
        return { name, by };
    });
    return all.sort((a, b) => b.by[langs[0]].published.localeCompare(a.by[langs[0]].published));
}

// the one author of everything he writes, the same @id on all of his sites
export const ANDRII = 'https://shramko.flyreelstudio.eu/#andrii';
const says = (o) => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': o }).replace(/</g, '\\u003c')}</script>`;
const person = ({ links, site, c }) => ({ '@type': 'Person', '@id': ANDRII, name: 'Andrii Shramko', url: 'https://shramko.flyreelstudio.eu/en/', image: `${site}/img/andrii-shramko-320.jpg`, description: c.articles.who, sameAs: [links.linkedin, links.github, 'https://huggingface.co/AndriiShramko'] });
const crumbs = (list) => ({ '@type': 'BreadcrumbList', itemListElement: list.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) });

const day = (d, lang) => new Date(d + 'T12:00:00Z').toLocaleDateString({ en: 'en-GB', es: 'es-ES', pl: 'pl-PL', ru: 'ru-RU' }[lang], { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const minutes = (x) => Math.max(1, Math.round(x.words / 200));
const picture = (x, esc, sizes, eager) => `<picture><source type="image/webp" srcset="${[640, 1000].map((w) => `/img/articles/${x.picture}-${w}.webp ${w}w`).join(', ')}, /img/articles/${x.picture}.webp 1600w" sizes="${sizes}"><img src="/img/articles/${x.picture}.jpg" width="1600" height="900" alt="${esc(x.alt)}"${eager ? ' fetchpriority="high"' : ' loading="lazy"'}></picture>`;

export const sectionOf = (l) => `${SECTION[l]}/`;
export const pathOf = (name) => (l) => `${SECTION[l]}/${name}/`;
export const ogOf = (name, l) => `img/articles/og-${name}-${l}.jpg`;

// the head of such a page: what the common head cannot read from content/<lang>.json
export const sectionHead = ({ c }) => ({ at: sectionOf, title: c.articles.metaTitle, desc: c.articles.metaDescription });
export const articleHead = (name, x, lang) => ({ at: pathOf(name), title: `${x.title} · Million Moves`, desc: x.description, image: ogOf(name, lang), alt: x.alt, article: x });

export function sectionMain({ ctx, esc, list }) {
    const { c, lang, site } = ctx, A = c.articles, home = `${site}/${lang}/`, here = home + sectionOf(lang);
    const html = `<div class="wrap paper"><p class="crumbs"><a href="/${lang}/">← ${esc(c.nav.home)}</a></p><h1>${esc(A.title)}</h1><p class="lead">${esc(A.lead)}</p>
<ul class="articles">${list.map(({ name, by: { [lang]: x } }) => `<li><a href="/${lang}/${pathOf(name)(lang)}">${picture(x, esc, '(max-width: 700px) 94vw, 780px')}<h2>${esc(x.title)}</h2></a><p>${esc(x.description)}</p><p class="small"><time datetime="${x.published}">${day(x.published, lang)}</time> · ${esc(A.minutes.replace('{n}', minutes(x)))}</p></li>`).join('')}</ul></div>`;
    return { html, data: says([{ '@type': 'Blog', '@id': here + '#blog', name: A.title, url: here, inLanguage: lang, description: A.metaDescription, author: { '@id': ANDRII }, blogPost: list.map(({ name, by: { [lang]: x } }) => ({ '@type': 'BlogPosting', '@id': `${home}${pathOf(name)(lang)}#article`, url: home + pathOf(name)(lang), headline: x.title, datePublished: x.published, dateModified: x.updated })) }, person(ctx), crumbs([[c.nav.home, home], [A.title, here]])]) };
}

export function articleMain({ ctx, esc, name, x }) {
    const { c, lang, site, links, F } = ctx, A = c.articles, home = `${site}/${lang}/`, here = home + pathOf(name)(lang);
    const block = (b) => ({ p: () => `<p>${F.fmt(b.text)}</p>`, heading: () => `<h2>${F.fmt(b.text)}</h2>`, question: () => `<h3>${F.fmt(b.text)}</h3>`, ul: () => `<ul>${b.items.map((t) => `<li>${F.fmt(t)}</li>`).join('')}</ul>`, ol: () => `<ol>${b.items.map((t) => `<li>${F.fmt(t)}</li>`).join('')}</ol>` })[b.is]();
    const html = `<article class="wrap paper"><p class="crumbs"><a href="/${lang}/">${esc(c.nav.home)}</a> / <a href="/${lang}/${sectionOf(lang)}">${esc(A.title)}</a></p><h1>${esc(x.title)}</h1><p class="lead">${F.fmt(x.lead)}</p>
<div class="by"><img src="/img/andrii-shramko-320.jpg" width="56" height="56" alt=""><p><strong>Andrii Shramko</strong><br><span class="small">${esc(A.published)} <time datetime="${x.published}">${day(x.published, lang)}</time>${x.updated === x.published ? '' : ` · ${esc(A.updated)} <time datetime="${x.updated}">${day(x.updated, lang)}</time>`} · ${esc(A.minutes.replace('{n}', minutes(x)))}</span></p></div>
<figure>${picture(x, esc, '(max-width: 860px) 94vw, 780px', true)}${x.credit ? `<figcaption class="small">${F.fmt(x.credit)}</figcaption>` : ''}</figure>
${x.blocks.map(block).join('\n')}
<aside class="writer"><h2>${esc(A.writeTitle)}</h2><p>${esc(A.who)} ${esc(A.write)}</p><p class="doors"><a class="btn btn-hot" href="mailto:${links.email}" target="_blank" rel="noopener">${esc(links.email)}</a> <a class="btn btn-clear" href="${links.linkedin}" target="_blank" rel="noopener">LinkedIn</a> <a class="btn btn-clear" href="${links.github}" target="_blank" rel="noopener">GitHub</a></p></aside></article>`;
    const data = says([
        { '@type': 'BlogPosting', '@id': here + '#article', mainEntityOfPage: here, url: here, headline: x.title, description: x.description, abstract: F.plain(x.lead), image: [`${site}/${ogOf(name, lang)}`, `${site}/img/articles/${x.picture}.jpg`], datePublished: x.published, dateModified: x.updated, inLanguage: lang, author: { '@id': ANDRII }, publisher: { '@id': ANDRII }, wordCount: x.words, isAccessibleForFree: true, isPartOf: { '@id': home + sectionOf(lang) + '#blog' }, about: { '@type': 'VideoGame', '@id': `${site}/#game`, name: c.meta.siteName, url: `${site}/world/` } },
        person(ctx), crumbs([[c.nav.home, home], [A.title, home + sectionOf(lang)], [x.title, here]]),
        ...(x.questions.length ? [{ '@type': 'FAQPage', '@id': here + '#faq', inLanguage: lang, mainEntity: x.questions.map((q) => ({ '@type': 'Question', name: F.plain(q.q), acceptedAnswer: { '@type': 'Answer', text: F.plain(q.a) } })) }] : [])
    ]);
    return { html, data };
}

export function sectionText({ ctx, list }) {
    const { c, lang, site } = ctx;
    return [`# ${c.articles.title}`, '', c.articles.lead, '', ...list.map(({ name, by: { [lang]: x } }) => `- [${x.title}](${site}/${lang}/${pathOf(name)(lang)}) (${x.published}): ${x.description}`), ''].join('\n');
}

export function articleText({ ctx, name, x }) {
    const { c, lang, site, links, F } = ctx, A = c.articles;
    const block = (b) => ({ p: () => F.md(b.text), heading: () => `## ${F.md(b.text)}`, question: () => `### ${F.md(b.text)}`, ul: () => b.items.map((t) => `- ${F.md(t)}`).join('\n'), ol: () => b.items.map((t, i) => `${i + 1}. ${F.md(t)}`).join('\n') })[b.is]();
    return [`# ${x.title}`, `Andrii Shramko · ${x.published}${x.updated === x.published ? '' : ` (${A.updated} ${x.updated})`} · ${site}/${lang}/${pathOf(name)(lang)}`, F.md(x.lead), ...x.blocks.map(block), `## ${A.writeTitle}`, `${A.who} ${A.write} ${links.email} · ${links.linkedin} · ${links.github}`].join('\n\n') + '\n';
}

// for llms.txt: where the articles are, one line each
export const articlesCard = (list, site) => (list.length ? ['## Articles by the author', '', ...list.map(({ name, by: { en: x } }) => `- [${x.title}](${site}/en/${pathOf(name)('en')}index.md) (${x.published}): ${x.description}`), ''].join('\n') + '\n' : '');
