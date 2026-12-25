// Which version of the game runs, and which browser somebody has: two facts that go with every note.
'use strict';
const fs = require('fs'),
  path = require('path'),
  crypto = require('crypto'),
  { day } = require('./terms.js');

// ---------- the version of the game: the day of its newest file and a fingerprint of all of them ----------
// what lies in a folder counts too; what others wrote, what a world has saved and the tests do not
const ASIDE = /^(?:node_modules|data|test|\..*)$/;
function files(d, under = '') {
  let l = [];
  try {
    l = fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1));
  } catch (e) {
    return [];
  }
  return l.flatMap((e) =>
    e.isDirectory()
      ? ASIDE.test(e.name)
        ? []
        : files(path.join(d, e.name), under + e.name + '/')
      : /\.(js|css|html|json|md)$/.test(e.name)
        ? [[under + e.name, path.join(d, e.name)]]
        : [],
  );
}
function version(dirs) {
  const h = crypto.createHash('sha256');
  let at = 0;
  for (const [name, f] of dirs.flatMap((d) => files(d))) {
    h.update(name).update(fs.readFileSync(f));
    at = Math.max(at, fs.statSync(f).mtimeMs);
  }
  return `${day(at || Date.now())}-${h.digest('hex').slice(0, 7)}`;
}
function browser(ua) {
  ua = String(ua || '');
  const b = [
      ['Edge', /Edg/],
      ['Opera', /OPR|Opera/],
      ['Samsung Internet', /SamsungBrowser/],
      ['Yandex Browser', /YaBrowser/],
      ['Firefox', /Firefox|FxiOS/],
      ['Chrome', /Chrome|CriOS/],
      ['Safari', /Safari/],
    ].find(([, r]) => r.test(ua)),
    s = [
      ['Android', /Android/],
      ['iPhone', /iPhone/],
      ['iPad', /iPad/],
      ['Windows', /Windows/],
      ['Mac', /Macintosh/],
      ['Linux', /Linux|X11/],
    ].find(([, r]) => r.test(ua));
  return `${b ? b[0] : 'a browser'}${s ? ' on ' + s[0] : ''}`;
}

module.exports = { version, browser };
