// Is what we say about the game still true?  From site/, after `node build.mjs`:
//   node tools/check-facts.mjs                 the list of facts against the code, and every text against the list
//   node tools/check-facts.mjs --live [base]   also: every address answers as the list says, every outside link is alive
// The list is content/facts.json. Red means: repair the text, or change the list when the game has changed. It never joins the
// world and sends no form: the only POST is the greeting of the connector, which makes no player.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), REPO = join(ROOT, '..'), DIST = join(ROOT, 'dist');
const read = (p) => readFileSync(p, 'utf8'), F = JSON.parse(read(join(ROOT, 'content/facts.json'))), L = JSON.parse(read(join(ROOT, 'content/links.json')));
const site = L.site, repo = L.repo, live = process.argv.includes('--live'), base = (process.argv[process.argv.indexOf('--live') + 1] || site).replace(/\/$/, '');
let good = 0; const bad = [], ok = (name, cond, info = '') => { if (cond) good++; else bad.push(`${name}${info ? `: ${info}` : ''}`); };
const day = (s) => /^\d{4}-\d\d-\d\d$/.test(s) && Date.parse(s) <= Date.now() + 864e5, old = [];

// ---------- 1. the list itself: a day for everything, and a proof in the code ----------
ok('the list has a day', day(F.checked), F.checked);
for (const x of F.ais) { ok(`a day for ${x.id}`, day(x.checked), x.checked); ok(`a source for ${x.id}`, /^https:\/\//.test(x.source || '')); if (Date.now() - Date.parse(x.checked) > 45 * 864e5) old.push(x.id); }
// code is compared without its line breaks (living/tools/plain.cjs)
const { times } = createRequire(import.meta.url)('../../living/tools/plain.cjs'), says = (file, words) => times(file, read(join(REPO, file)), words) > 0;
const proof = (name, [file, words]) => { const p = join(REPO, file); ok(`${name}: ${file} is there`, existsSync(p)); if (existsSync(p) && words) ok(`${name}: ${file} says so`, says(file, words), `"${words}" is gone, so the fact may be wrong now`); };
for (const x of F.can) for (const p of x.proof) proof(x.id, p);
for (const r of F.radios) proof(r.name, r.proof);
for (const r of F.repo) ok(`${r.path} is in the repository`, existsSync(join(REPO, r.path)));
// what the server says in the card of its connector is what the list says
const { state } = createRequire(import.meta.url)('../../living/server/news.js');
// the texts for the AIs of the players (library/README.md is one of them) carry a mark next to the news: without it the suite of the world is red
{ const n = state(); ok('the news know every change of the texts for AIs', n.ok, n.say); }
const { CARD } = createRequire(import.meta.url)('../../living/server/doors/card.js');
ok('the site is built', existsSync(join(DIST, 'llms.txt')), 'node build.mjs first');
ok('the card of the connector has the name of the registry', CARD.name === F.registry.name, `${CARD.name} against ${F.registry.name}`); ok('its description fits', CARD.description.length <= 100, `${CARD.description.length} letters, 100 at most`);
ok('llms.txt of the repository is the one the build makes', existsSync(join(DIST, 'llms.txt')) && read(join(REPO, 'llms.txt')) === read(join(DIST, 'llms.txt')), 'node build.mjs writes it anew');

// ---------- 2. every text against the list ----------
const LANGS = ['en', 'es', 'pl', 'ru'], strings = (o) => (typeof o === 'string' ? [o] : o && typeof o === 'object' ? Object.values(o).flatMap(strings) : []);
const texts = [...['README.md', 'AGENTS.md', 'AGENT_SETUP.md', 'CONTRIBUTING.md', 'llms.txt', 'library/README.md', 'living/README.md'].filter((f) => existsSync(join(REPO, f))).map((f) => [f, read(join(REPO, f))]),
    ...readdirSync(join(ROOT, 'content/articles')).flatMap((d) => LANGS.map((l) => [`site/content/articles/${d}/${l}.md`, read(join(ROOT, 'content/articles', d, `${l}.md`)).replaceAll('](@world)', '](/world/)').replaceAll('](/world/)', '](https://moves.flyreelstudio.eu/world/)')])),
    ...LANGS.map((l) => [`site/content/${l}.json`, strings(JSON.parse(read(join(ROOT, `content/${l}.json`)))).join('\n')])];
const KNOWN = new Set(F.addresses.map((a) => a.path)), KEYED = [/^\/play\/<key>$/, /^\/w\/<key>\//, /^\/mcp\/<key>$/, /^\/world\/\?give=ID#key$/, /^\/world\/#(help|have)$/, /^\/api\/world\/join$/, /^\/mcp\/server-card$/];
// what the game learned since is no untruth any more
for (const c of F.cannot.filter((x) => x.say)) ok(`still true: ${c.why}`, !says(c.until[0], c.until[1]), `${c.until[0]} has "${c.until[1]}" now: take the line out of "cannot" and tell people`);
// numbers of what grows stand only in the running world; a goal ("100,000 people who will write") is no such number
const GROWS = [/(?:\b\d[\d,.]*|\b(?:two|three|a) dozen|\bdozens of)\s+(?:open |real )*(?:problems|players|moves|contributors|worlds)\b/i, /\b\d[\d.]*\s+(?:problemas|jugadores|jugadas|mundos)\b/i, /(?<![\d\p{L}])\d[\d ]*\s+(?:problem(?:ów|y)|graczy|światów|ruchów)(?!\p{L})/iu, /(?<![\d\p{L}])\d[\d ]*\s+(?:задач|проблем|игроков|миров|ходов)(?!\p{L})/iu];
const GONE = ['Idea stage', 'help choose what we build', 'goal card', 'two dozen'];
for (const [name, t] of texts) {
    for (const m of t.matchAll(/https:\/\/moves\.flyreelstudio\.eu((?:<key>|[^\s)"'`<>\]*])*)/g)) {
        const p = (m[1] || '/').replace(/[.,;:]+$/, '') || '/', plain = p.replace(/[?#].*$/, '');
        ok(`${name}: the address ${p} is known`, KNOWN.has(p) || KEYED.some((r) => r.test(p)) || (!/[?#<]/.test(p) && existsSync(join(DIST, plain.endsWith('/') ? `${plain}index.html` : plain))) || p === '/');
    }
    for (const m of t.matchAll(/github\.com\/AndriiShramko\/shramko-million-moves\/(?:blob|tree)\/main\/([^\s)#"'`]+)/g)) ok(`${name}: ${m[1]} is in the repository`, existsSync(join(REPO, m[1].replace(/[.,;:]+$/, ''))));
    if (name.endsWith('.md')) for (const m of t.matchAll(/\]\((?!https?:|mailto:|#)([^)\s#]+)/g)) ok(`${name}: the link ${m[1]} leads somewhere`, existsSync(join(REPO, dirname(name), m[1])));
    for (const r of GROWS) { const m = r.exec(t.split('\n').filter((x) => !x.includes('test/load.js')).join('\n')); ok(`${name}: no typed number of what grows`, !m, m && `"${m[0]}"`); }
    for (const c of F.cannot.filter((x) => x.say)) { const m = new RegExp(c.say, 'iu').exec(t); ok(`${name}: does not promise what the game cannot do (${c.why})`, !m, m && `"${m[0]}"`); }
    for (const g of GONE) ok(`${name}: nothing about "${g}"`, !t.toLowerCase().includes(g.toLowerCase()));
}
for (const l of LANGS) { const c = JSON.parse(read(join(ROOT, `content/${l}.json`))), said = strings((c.start || {}).chats).join('\n'); for (const w of ['Claude Code', 'Codex', 'Cursor', 'Gemini CLI']) ok(`${l}: the page names ${w}`, said.includes(w)); }
for (const [k, u] of Object.entries(L)) if (k.startsWith('_') === false) { const m = /shramko-million-moves\/(?:blob|tree)\/main\/(.+)$/.exec(u); if (m) ok(`links.json ${k}`, existsSync(join(REPO, m[1])), m[1]); }

// ---------- 3. the running world ----------
if (live) {
    const get = async (u, o = {}) => { try { const r = await fetch(u, { redirect: 'follow', signal: AbortSignal.timeout(15000), ...o, headers: { 'User-Agent': 'Mozilla/5.0 (link check)', ...(o.headers || {}) } }); const text = await r.text(); return { s: r.status, t: r.headers.get('content-type') || '', h: r.headers, b: text }; } catch (e) { return { s: 0, t: String(e.cause ? e.cause.code || e.cause.message : e.message), b: '', h: new Headers() }; } };
    const jobs = F.addresses.map(async (a) => {
        if (a.type === 'mcp') {
            const r = await get(base + a.path, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'check-facts', version: '1' } } }) });
            let i = {}; try { i = JSON.parse(r.b).result.serverInfo; } catch (e) { } ok(`${a.path} greets`, r.s === 200 && i.name === CARD.title, `${r.s} ${JSON.stringify(i)}`);
            const c = await get(`${base}/mcp/server-card`); let v = ''; try { v = JSON.parse(c.b).version; } catch (e) { }
            return ok('the card of the connector names the version that runs', v === i.version, `the card says ${v}, the server ${i.version}`);
        }
        const r = await get(base + a.path); ok(`${a.path} answers ${a.type}`, r.s === 200 && r.t.startsWith(a.type), `${r.s} ${r.t}`);
    });
    // the doors: what must come with which type
    const DOORS = [['/index.md', 'text/markdown'], ['/AGENTS.md', 'text/plain'], ['/.well-known/agent-skills/index.json', 'application/json'], ['/.well-known/agent-skills/million-moves/SKILL.md', 'text/markdown'], ['/.well-known/ai-catalog.json', 'application/ai-catalog+json'], ['/.well-known/api-catalog', 'application/linkset+json'], ['/mcp/server-card', 'application/mcp-server-card+json'], ['/robots.txt', 'text/plain'], ['/sitemap.xml', '']];
    jobs.push(...DOORS.map(async ([p, type]) => { const r = await get(base + p); ok(`${p} is a door`, r.s === 200 && r.t.startsWith(type), `${r.s} ${r.t}`); }));
    for (const p of ['/', '/en/', '/ru/']) jobs.push((async () => { const r = await get(base + p, { headers: { Accept: 'text/markdown' } }); ok(`${p} as Markdown for whoever asks for it`, r.s === 200 && r.t.startsWith('text/markdown') && /accept/i.test(r.h.get('vary') || ''), `${r.s} ${r.t}, Vary ${r.h.get('vary')}`); })());
    jobs.push((async () => { const r = await get(`${base}/en/`); ok('a browser gets the page', r.s === 200 && r.t.startsWith('text/html') && /accept/i.test(r.h.get('vary') || ''), `${r.s} ${r.t}`); ok('the page names its doors', /llms\.txt/.test(r.h.get('link') || ''), r.h.get('link') || 'no Link header'); })());
    // the words beside the repository on GitHub, and the entry in the MCP registry
    jobs.push((async () => { const r = await get(`https://api.github.com/repos/${new URL(repo).pathname.slice(1)}`); let g = {}; try { g = JSON.parse(r.b); } catch (e) { }
        ok('the description on GitHub is the one of the list', g.description === F.github.description, `${r.s} ${g.description}`); ok('so are the topics', [...(g.topics || [])].sort().join() === [...F.github.topics].sort().join(), (g.topics || []).join(' ')); ok('and the address', String(g.homepage || '').replace(/\/$/, '') === site, g.homepage); })());
    jobs.push((async () => { const r = await get(`https://registry.modelcontextprotocol.io/v0/servers/${encodeURIComponent(F.registry.name)}/versions/latest`); let v = {}; try { const o = JSON.parse(r.b); v = o.server || o; } catch (e) { } ok('the MCP registry has this version', v.version === F.registry.version, `${r.s} ${v.version}`); })());
    // outside links of the texts, each once. A site that turns a program away (403, 429, 503, and 999 of LinkedIn) is alive
    const out = new Set(); for (const [, t] of texts) for (const m of t.matchAll(/https?:\/\/[^\s)"'`<>\]]+/g)) out.add(m[0].replace(/[.,;:]+$/, '')); for (const x of F.ais) out.add(x.source); for (const v of Object.values(L)) if (/^https:/.test(v)) out.add(v);
    jobs.push(...[...out].filter((u) => !u.startsWith(site) && !/localhost|127\.0\.0\.1|your-/.test(u)).map(async (u) => { const r = await get(u); ok(`the link ${u} is alive`, r.s > 0 && r.s !== 404 && r.s !== 410 && (r.s < 500 || r.s === 503 || r.s === 999), `${r.s} ${r.s ? '' : r.t}`); }));
    await Promise.all(jobs);
}

if (old.length) console.log(`note: look again whether these still work as written, 45 days have passed: ${old.join(', ')}`);
for (const b of bad) console.log(`RED  ${b}`);
console.log(`${good} true, ${bad.length} not${live ? `, against ${base}` : ''}`);
process.exitCode = bad.length ? 1 : 0;
