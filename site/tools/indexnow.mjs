// Tell the search engines that take part in IndexNow (Bing, Yandex, Seznam, Naver and others) which pages have changed.
//   node tools/indexnow.mjs [--all] [--dry]
// It needs no account: the file <key>.txt on the site proves that the site is ours, and the key is no secret. The pages and their
// days come from the sitemap that is live now; without --all only those of the last two days are named. deploy.sh runs it after a
// release, and a search engine that does not answer never stops a release.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), { site } = JSON.parse(readFileSync(join(ROOT, 'content/links.json'), 'utf8'));
const key = 'shramko-million-moves-indexnow', keyLocation = `${site}/${key}.txt`, all = process.argv.includes('--all'), dry = process.argv.includes('--dry');
const get = async (u) => { const r = await fetch(u, { signal: AbortSignal.timeout(15000) }); return r.ok ? r.text() : ''; };

const [proof, map] = await Promise.all([get(keyLocation), get(`${site}/sitemap.xml`)]);
if (proof.trim() !== key) { console.log(`IndexNow: ${keyLocation} is not there, nothing was sent`); process.exit(1); }
const since = new Date(Date.now() - 2 * 864e5).toISOString().slice(0, 10);
const urlList = [...map.matchAll(/<url>\s*<loc>([^<]+)<\/loc>(?:\s*<lastmod>([^<]+)<\/lastmod>)?/g)].filter((m) => all || (m[2] || '') >= since).map((m) => m[1]);
if (!urlList.length) { console.log('IndexNow: no page has changed, nothing was sent'); process.exit(0); }
if (dry) { console.log(`IndexNow, not sent: ${urlList.join(' ')}`); process.exit(0); }
const r = await fetch('https://api.indexnow.org/indexnow', { method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: JSON.stringify({ host: new URL(site).hostname, key, keyLocation, urlList }), signal: AbortSignal.timeout(15000) });
console.log(`IndexNow: ${urlList.length} pages, answer ${r.status}`); process.exit(r.status === 200 || r.status === 202 ? 0 : 1);
