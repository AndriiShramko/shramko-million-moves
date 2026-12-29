// Build of the static site: content/<lang>.json + templates -> dist/.
// node build.mjs          writes dist/ (og.png is copied from og/og.png)
// node build.mjs --og     also renders og/og.png with headless Chrome first
// node build.mjs --og-articles   renders the pictures that links to the articles show, one for each language
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { articleMd, articlePage, articlesMd, articlesPage, homePage, fpvPage, investorsPage, privacyPage, supportPage, notFoundPage, homeMd, fpvMd, investorsMd, privacyMd, supportMd, makeFmt } from './templates/pages.mjs';
import { articlesCard, ogOf, pathOf, readArticles, sectionOf } from './templates/articles.mjs';
import { favicon, icon } from './templates/icon.mjs';
import { card, author, skill, machine, SKILL } from './templates/card.mjs';

const ROOT = dirname(fileURLToPath(import.meta.url));
const REPO = join(ROOT, '..');
const DIST = process.env.MM_DIST || join(ROOT, 'dist');
const LANGS = ['en', 'es', 'pl', 'ru'];
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const read = (p) => readFileSync(p, 'utf8');
const hash = (buf, n = 10) => createHash('sha256').update(buf).digest('hex').slice(0, n);

// ---------- content ----------
const links = JSON.parse(read(join(ROOT, 'content/links.json')));
// MM_SITE=http://127.0.0.1:8787: a copy that names its own address everywhere, for a trial with an AI that must not reach the live game
const TRIAL = !!process.env.MM_SITE;
if (TRIAL) links.site = process.env.MM_SITE;
const facts = JSON.parse(read(join(ROOT, 'content/facts.json')));
const en = JSON.parse(read(join(ROOT, 'content/en.json')));
const merge = (base, over) => {
    if (Array.isArray(base) || typeof base !== 'object' || base === null) return over ?? base;
    const out = { ...base };
    for (const k of Object.keys(over ?? {})) out[k] = k in base ? merge(base[k], over[k]) : over[k];
    return out;
};
const filled = (o) => (typeof o === 'string' ? o.replaceAll('{site}', links.site) : Array.isArray(o) ? o.map(filled) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, filled(v)])) : o);
const langs = LANGS.map((code) => {
    const f = join(ROOT, `content/${code}.json`);
    const translated = existsSync(f);
    return { code, translated, content: filled(translated ? merge(en, JSON.parse(read(f))) : en) };
});
for (const l of langs) if (!l.translated) console.log(`note: content/${l.code}.json is missing, /${l.code}/ gets the English text (noindex)`);

// ---------- assets ----------
rmSync(DIST, { recursive: true, force: true });
mkdirSync(join(DIST, 'assets'), { recursive: true });
const put = (rel, data) => { const p = join(DIST, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, data); };
const asset = (name, ext, data) => { const f = `/assets/${name}.${hash(data)}.${ext}`; put(f, data); return f; };

// fonts: woff2 subsets latin, latin-ext, cyrillic, with fontsource's unicode ranges
const FONTS = [['unbounded', 'Unbounded', [700]], ['ibm-plex-sans', 'IBM Plex Sans', [400, 600]]];
const SUBSETS = ['latin', 'latin-ext', 'cyrillic'];
let fontCss = '';
const fontFiles = {};
for (const [pkg, family, weights] of FONTS) {
    for (const w of weights) {
        const css = read(join(ROOT, `node_modules/@fontsource/${pkg}/${w}.css`));
        for (const sub of SUBSETS) {
            const m = css.match(new RegExp(`/\\* ${pkg}-${sub}-${w}-normal \\*/[\\s\\S]*?unicode-range: ([^;]+);`));
            if (!m) throw new Error(`no ${pkg} ${sub} ${w}`);
            const url = asset(`${pkg}-${sub}-${w}`, 'woff2', readFileSync(join(ROOT, `node_modules/@fontsource/${pkg}/files/${pkg}-${sub}-${w}-normal.woff2`)));
            fontFiles[`${pkg}-${sub}-${w}`] = url;
            fontCss += `@font-face{font-family:'${family}';font-style:normal;font-display:swap;font-weight:${w};src:url(${url}) format('woff2');unicode-range:${m[1]}}\n`;
        }
    }
}
const css = asset('site', 'css', fontCss + read(join(ROOT, 'src/css/site.css')));

// JS: ES modules; each import of a local file is rewritten to its hashed name (leaves first)
const JS = [['js/main.js', 'main']];
const jsUrl = {};
for (const [src, name] of JS) {
    let code = read(join(ROOT, 'src', src));
    code = code.replace(/from '(\.{1,2}\/[^']+)'/g, (m, spec) => {
        const target = relative(join(ROOT, 'src'), join(ROOT, 'src', dirname(src), spec)).replace(/\\/g, '/');
        if (!jsUrl[target]) throw new Error(`${src} imports ${spec} before it is built`);
        return `from '${jsUrl[target]}'`;
    });
    jsUrl[src] = asset(name, 'js', code);
}
const preload = (lang) => {
    const sub = lang === 'ru' ? 'cyrillic' : lang === 'pl' ? 'latin-ext' : 'latin';
    const out = [fontFiles[`unbounded-latin-700`], fontFiles[`ibm-plex-sans-latin-400`]];
    if (sub !== 'latin') out.push(fontFiles[`unbounded-${sub}-700`], fontFiles[`ibm-plex-sans-${sub}-400`]);
    return out;
};
const assets = { css, js: jsUrl['js/main.js'], preload };

// ---------- pages ----------
const site = links.site;
const articles = readArticles(join(ROOT, 'content/articles'), LANGS);
const langList = langs.map((l) => ({ code: l.code, translated: l.translated }));
for (const l of langs) {
    // @fly, @fpv, @home and @privacy in the texts lead to the flying window and to pages in the language of the page
    const own = { ...links, fly: `/world/?fly=1${l.code === 'en' ? '' : `&lang=${l.code}`}`, fpv: `/${l.code}/fpv/`, home: `/${l.code}/`, world: `/world/${l.code === 'en' ? '' : `?lang=${l.code}`}`, privacy: `/${l.code}/privacy/` };
    const ctx = { c: l.content, lang: l.code, langs: langList, links: own, site, assets, translated: l.translated, F: makeFmt(own) };
    put(`${l.code}/index.html`, homePage(ctx));
    put(`${l.code}/privacy/index.html`, privacyPage(ctx));
    put(`${l.code}/support/index.html`, supportPage(ctx));
    put(`${l.code}/fpv/index.html`, fpvPage(ctx));
    put(`${l.code}/investors/index.html`, investorsPage(ctx));
    put(`${l.code}/index.md`, homeMd(ctx));
    put(`${l.code}/fpv/index.md`, fpvMd(ctx));
    put(`${l.code}/investors/index.md`, investorsMd(ctx));
    put(`${l.code}/privacy/index.md`, privacyMd(ctx));
    put(`${l.code}/support/index.md`, supportMd(ctx));
    put(`${l.code}/${sectionOf(l.code)}index.html`, articlesPage(ctx, articles));
    put(`${l.code}/${sectionOf(l.code)}index.md`, articlesMd(ctx, articles));
    for (const { name, by } of articles) {
        put(`${l.code}/${pathOf(name)(l.code)}index.html`, articlePage(ctx, name, by[l.code]));
        put(`${l.code}/${pathOf(name)(l.code)}index.md`, articleMd(ctx, name, by[l.code]));
    }
}
const enCtx = { c: en, lang: 'en', langs: langList, links, site, assets, translated: true, F: makeFmt(links) };
put('404.html', notFoundPage(enCtx));

// ---------- files around the pages ----------
cpSync(join(ROOT, 'public'), DIST, { recursive: true });
cpSync(join(ROOT, 'og/og.png'), join(DIST, 'og.png'));
// The public lists of the game and the door for joining may be used by an AI that keeps to this file, the rest of /api/ is not for
// robots, only the pictures of shared links: a reader of previews asks this file first. /play/ and /mcp stay open: a person sends their own AI there, and a polite one would turn back
const open = facts.addresses.filter((a) => a.path.startsWith('/api/world/') && a.list).map((a) => `Allow: ${a.path}\n`).join('');
put('robots.txt', `User-agent: *\nAllow: /\n${open}Allow: /api/world/join\nAllow: /api/world/card/\nDisallow: /api/\n\nSitemap: ${site}/sitemap.xml\nSitemap: ${site}/world/sitemap.xml\n`);
const tr = langs.filter((l) => l.translated);
// the day a page changed is the day of the last commit to its texts or its template; without git the line is left out, never guessed
const day = (code) => { try { return execFileSync('git', ['log', '-1', '--format=%cs', '--', `content/${code}.json`, 'templates/pages.mjs', 'templates/investors.mjs'], { cwd: ROOT, encoding: 'utf8' }).trim(); } catch { return ''; } };
const days = Object.fromEntries(tr.map((l) => [l.code, day(l.code)]));
const urls = [];
for (const page of ['', 'fpv/', 'investors/', 'support/', 'privacy/']) {
    for (const l of tr) {
        urls.push(`  <url>\n    <loc>${site}/${l.code}/${page}</loc>\n${days[l.code] ? `    <lastmod>${days[l.code]}</lastmod>\n` : ''}${tr.map((x) => `    <xhtml:link rel="alternate" hreflang="${x.code}" href="${site}/${x.code}/${page}"/>`).join('\n')}\n    <xhtml:link rel="alternate" hreflang="x-default" href="${page ? site + '/en/' + page : site + '/'}"/>\n  </url>`);
    }
}
// the articles: their address differs from language to language, and their day stands in their own text
const newest = articles.map((a) => a.by.en.updated).sort().pop();
for (const [at, d] of [...(articles.length ? [[sectionOf, () => newest]] : []), ...articles.map((a) => [pathOf(a.name), (l) => a.by[l].updated])]) {
    for (const l of tr) urls.push(`  <url>\n    <loc>${site}/${l.code}/${at(l.code)}</loc>\n    <lastmod>${d(l.code)}</lastmod>\n${tr.map((x) => `    <xhtml:link rel="alternate" hreflang="${x.code}" href="${site}/${x.code}/${at(x.code)}"/>`).join('\n')}\n    <xhtml:link rel="alternate" hreflang="x-default" href="${site}/en/${at('en')}"/>\n  </url>`);
}
put('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`);
// ---------- the doors for AIs: one card behind all of them (templates/card.mjs, content/facts.json) ----------
const cardText = card(facts, site, links.repo), forAIs = `${cardText}\n${articlesCard(articles, site)}${author(links)}`, skillText = skill(cardText);
for (const f of ['llms.txt', 'index.md']) put(f, forAIs);
put('404.md', `# There is no such page\n\nWhat this is and how to join, for an AI: ${site}/llms.txt\n\nThe page for people: ${site}/\n`);
put(`.well-known/agent-skills/${SKILL.name}/SKILL.md`, skillText);
const { CARD } = createRequire(import.meta.url)('../living/server/doors/card.js');
const { 'server.json': registry, ...cards } = machine(facts, site, links.repo, skillText, CARD.description);
for (const [f, text] of Object.entries(cards)) put(f, text);
// at the root of the repository: the same card, where an AI that reads the code finds it, and the entry for the MCP registry
if (!TRIAL) for (const [f, text] of [['llms.txt', forAIs], ['server.json', registry]]) if (!existsSync(join(REPO, f)) || read(join(REPO, f)) !== text) { writeFileSync(join(REPO, f), text); console.log(`note: ${f} of the repository was written anew, commit it`); }
put('favicon.svg', favicon());
put('icon-512.png', icon(512));

// ---------- og.png ----------
if (process.argv.includes('--og')) {
    const out = join(ROOT, 'og/og.png');
    const { default: puppeteer } = await import('puppeteer-core');
    const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--allow-file-access-from-files'] });
    const tab = await browser.newPage();
    await tab.setViewport({ width: 1200, height: 630, deviceScaleFactor: 1 });
    await tab.goto(pathToFileURL(join(ROOT, 'og/og.html')).href, { waitUntil: 'networkidle0' });
    await new Promise((r) => setTimeout(r, 500));
    await tab.screenshot({ path: out, type: 'png' });
    // the page for investors has a picture of its own in each language: its question and its street
    const { stage } = await import('./templates/stage.mjs');
    // one after another: a tab in the background does not paint, and its screenshot waits forever
    for (const l of langs) {
        const tab = await browser.newPage(); await tab.setViewport({ width: 1200, height: 630, deviceScaleFactor: 1 });
        const P = l.content.investors, f = join(ROOT, `og/investors-${l.code}.html`), to = join(ROOT, `public/og-investors-${l.code}.png`);
        writeFileSync(f, `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="${pathToFileURL(join(DIST, css)).href}"><style>${fontCss.replaceAll('url(/', `url(${pathToFileURL(DIST).href}/`)}body{width:1200px;height:630px;overflow:hidden;background:linear-gradient(#4f86a3,#8fb7c9);color:#fff}.l{position:absolute;left:54px;top:0;width:480px;height:630px;display:flex;flex-direction:column;justify-content:center}h1{font-size:${P.title.length > 66 ? 40 : 46}px;line-height:1.1;margin:0 0 24px}p{font-size:23px;line-height:1.35;margin:0}.stage{position:absolute;left:560px;top:34px;width:606px;height:562px;aspect-ratio:auto}</style><div class="l"><h1>${P.title}</h1><p><b>Shramko Million Moves</b></p></div><div class="stage" data-step="3">${stage('')}</div>`);
        await tab.goto(pathToFileURL(f).href, { waitUntil: 'networkidle0' });
        await new Promise((r) => setTimeout(r, 2600));
        await tab.screenshot({ path: to, type: 'png' });
        rmSync(f); await tab.close(); cpSync(to, join(DIST, `og-investors-${l.code}.png`));
    }
    await browser.close();
    cpSync(out, join(DIST, 'og.png'));
    console.log('og.png rendered');
}

// ---------- the picture that a link to an article shows: its title and its own picture ----------
if (process.argv.includes('--og-articles')) {
    const { default: puppeteer } = await import('puppeteer-core');
    const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--allow-file-access-from-files'] });
    for (const { name, by } of articles) for (const l of LANGS) {
        const tab = await browser.newPage(), x = by[l], f = join(ROOT, `og/article-${l}.html`), to = join(ROOT, 'public', ogOf(name, l)); await tab.setViewport({ width: 1200, height: 630, deviceScaleFactor: 1 });
        writeFileSync(f, `<!doctype html><meta charset="utf-8"><style>${fontCss.replaceAll('url(/', `url(${pathToFileURL(DIST).href}/`)}*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;overflow:hidden;background:url(${pathToFileURL(join(ROOT, 'public/img/articles', `${x.picture}.jpg`)).href}) center 30%/cover;font-family:'IBM Plex Sans'}div{position:absolute;left:44px;right:44px;bottom:40px;padding:30px 36px 28px;border-radius:20px;background:#fffdf7f5;color:#23262e}h1{font:700 ${x.title.length > 42 ? 46 : 50}px/1.14 Unbounded;margin:0 0 14px;text-wrap:balance}p{font-size:25px;font-weight:600;margin:0;color:#a83308}</style><div><h1>${x.title}</h1><p>Shramko Million Moves · Andrii Shramko</p></div>`);
        await tab.goto(pathToFileURL(f).href, { waitUntil: 'networkidle0' }); await tab.evaluate(() => document.fonts.ready);
        await tab.screenshot({ path: to, type: 'jpeg', quality: 86 }); rmSync(f); await tab.close(); cpSync(to, join(DIST, ogOf(name, l)));
    }
    await browser.close(); console.log('pictures of the articles rendered');
}
for (const { name, by } of articles) for (const l of LANGS) for (const f of [ogOf(name, l), ...['.jpg', '.webp', '-1000.webp', '-640.webp'].map((e) => `img/articles/${by[l].picture}${e}`)]) if (!existsSync(join(DIST, f))) throw new Error(`${f} is missing: site/public/img/articles/ holds the pictures, node build.mjs --og-articles makes those of the links`);

// ---------- release.json: a hash of everything else ----------
const all = [];
const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : all.push(p); } };
walk(DIST);
all.sort();
const h = createHash('sha256');
for (const f of all) { h.update(relative(DIST, f).replace(/\\/g, '/')); h.update(readFileSync(f)); }
const sha = h.digest('hex').slice(0, 12);
put('release.json', JSON.stringify({ sha, built: new Date().toISOString() }) + '\n');

const size = (p) => statSync(join(DIST, p)).size;
console.log(`built ${all.length + 1} files, release ${sha}; en/index.html ${size('en/index.html')} B, css ${size(css)} B, js ${JS.map(([s]) => size(jsUrl[s])).reduce((a, b) => a + b, 0)} B`);
