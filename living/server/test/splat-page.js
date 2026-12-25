// Shows one real place in a browser, with the files of the page and the same policy for scripts and addresses as the live page, without a game:
//   node living/server/test/splat-page.js        then open http://127.0.0.1:8791/?id=0230d903
// More words in the address: cages (what a drone hits, as green lines), high=40 (from above), film=1 or 2 (the colours for the styles real and clay),
// most=2000000 (the finer picture), size, turn, up. The red posts stand on the ground that was measured.
// With a folder as second word the files of the scenes come from there (folder/<number of the scene>/...) and nothing goes over the line.
'use strict';
const fs = require('fs'),
  http = require('http'),
  path = require('path');
const CLIENT = path.join(__dirname, '..', '..', 'client'),
  PORT = 8791,
  HERE = `http://127.0.0.1:${PORT}`,
  STORE = 'https://d28zzqy0iyovbz.cloudfront.net',
  KIND = {
    '.js': 'text/javascript',

    '.html': 'text/html; charset=utf-8',
    '.json': 'application/json',
  },
  scenes = process.argv[2] && path.resolve(process.argv[2]);

http
  .createServer((q, r) => {
    const name = decodeURIComponent(new URL(q.url, HERE).pathname),
      own = name === '/splat-page.js' || name === '/',
      store = scenes && /^\/store\/([0-9a-f]+)\/v1\/([\w./-]+)$/.exec(name),
      f = store
        ? path.join(scenes, store[1], path.normalize('/' + store[2]))
        : own
          ? path.join(__dirname, name === '/' ? 'splat-page.html' : 'client' + name)
          : path.join(CLIENT, path.normalize(name));
    let b;
    try {
      b = fs.readFileSync(f);
    } catch (e) {
      r.writeHead(store || name.startsWith('/store/') ? 403 : 404).end();
      return;
    }
    if (scenes && name === '/scan-store.js') b = String(b).replace(STORE, HERE + '/store');
    r.writeHead(200, {
      'Content-Type': KIND[path.extname(f)] || 'application/octet-stream',
      'Cache-Control': 'no-store',
      'Content-Security-Policy': `default-src 'none'; script-src 'self'; worker-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' ${STORE}`,
    }).end(q.method === 'HEAD' ? undefined : b);
  })
  .listen(PORT, '127.0.0.1', () => console.log(HERE + '/?id=0230d903'));
