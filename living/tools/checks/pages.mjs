// The running game from outside, without a browser: every address answers with the right kind of answer, the world lives, keeps its save and has no
// errors, and what protects the page is still sent along.   node living/tools/checks/pages.mjs <address>
// Nothing is written and nobody is made.
const base = (process.argv[2] || '').replace(/\/$/, '');
if (!base) {
  console.error('node living/tools/checks/pages.mjs <address of the running game>');
  process.exit(2);
}
let red = 0;
const say = (ok, name, why) => {
  if (!ok) red++;
  console.log(ok ? `ok   ${name}` : `FAIL ${name}: ${why}`);
};
const get = async (path, accept = 'text/html') => {
  for (let i = 0; ; i++)
    try {
      return await fetch(base + path, {
        headers: { accept, 'user-agent': 'Mozilla/5.0 (check of the game)' },
        signal: AbortSignal.timeout(10000),
      });
    } catch (e) {
      if (i === 2) return { status: 0, headers: new Headers(), text: async () => String(e.cause || e) };
    }
};
const site = ['en', 'es', 'pl', 'ru'].flatMap((l) =>
  ['', 'fpv/', 'support/', 'privacy/'].map((p) => [`/${l}/${p}`, 'text/html']),
);
const PAGES = [
  ['/', ''],
  ...site,
  ['/world/', 'text/html'],
  ['/world/?race', 'text/html'],
  ['/world/?problem=r1', 'text/html'],
  ...['app.js', 'fly.js', 'race.js', 'problems.js', 'radio.js', 'three.js', 'entry.js'].map((f) => [
    '/world/' + f,
    'javascript',
  ]),
  ['/world/fly.css', 'text/css'],
  ['/llms.txt', 'text/plain'],
  ['/robots.txt', 'text/plain'],
  ['/sitemap.xml', 'xml'],
  ['/icon-512.png', 'image/png'],
  ['/api/world/words', 'json'],
  ['/api/world/fame', 'json'],
];
await Promise.all(
  PAGES.map(async ([path, kind]) => {
    const r = await get(path),
      t = await r.text(),
      is = r.headers.get('content-type') || '';
    say(r.status === 200 && is.includes(kind) && t.length > 20, path, `${r.status} ${is} ${t.length} letters`);
  }),
);
const none = await get('/play/nobody-has-this-key');
say(none.status === 404, 'an address without a player is refused', String(none.status));

const h = await (await get('/api/world/health', 'application/json')).json().catch(() => ({}));
say(h.ok === true, 'the world says that it is well', JSON.stringify(h).slice(0, 200));
say(h.errors === 0, 'no errors in the world since it started', `${h.errors} errors`);
say(h.msPerTick < 100, `a step of the world takes ${h.msPerTick} ms`, 'more than 100');
say(
  h.save && Date.now() - h.save.at < 10 * 60e3,
  'the save is younger than ten minutes',
  h.save ? `${Math.round((Date.now() - h.save.at) / 60e3)} minutes old` : 'no save',
);

const page = await get('/world/');
for (const [name, must] of [
  ['content-security-policy', /default-src 'self'.*script-src 'self'/],
  ['x-content-type-options', /nosniff/],
  ['strict-transport-security', /max-age=\d{7,}/],
  ['referrer-policy', /strict-origin|no-referrer|same-origin/],
])
  say(
    must.test(page.headers.get(name) || ''),
    `the page of the world comes with ${name}`,
    page.headers.get(name) || 'nothing',
  );
console.log(red ? `${red} FAILED` : 'all well');
process.exit(red ? 1 : 0);
