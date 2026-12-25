// What comes in over the net, made readable: the letters, what stands behind the question mark, the body of a request
'use strict';
// letters that came in an old code page of Windows instead of UTF-8 (curl in a Russian or Polish shell) are read as they were meant
const UTF8 = new TextDecoder('utf-8', { fatal: true }),
  PAGE = {};
for (const k of ['windows-1251', 'ibm866', 'windows-1250', 'windows-1252'])
  try {
    PAGE[k] = new TextDecoder(k);
  } catch (e) {}
function letters(buf, req) {
  try {
    return UTF8.decode(buf);
  } catch (e) {}
  let a = 0,
    b = 0,
    pl = 0,
    pure = 0,
    mixed = 0,
    hi = 0,
    lo = 0;
  // a Cyrillic word is made of high bytes only; a Polish, Czech, French or German word mixes them with English letters
  for (let i = 0; i <= buf.length; i++) {
    const c = i < buf.length ? buf[i] : 0;
    if (c > 127) {
      hi++;
      if (c >= 0xc0 || c === 0xa8 || c === 0xb8) a++;
      if ((c >= 0x80 && c <= 0xaf) || (c >= 0xe0 && c <= 0xf1)) b++;
      if ([0x8c, 0x8f, 0x9c, 0x9f, 0xa3, 0xa5, 0xaf, 0xb3, 0xb9, 0xbf].includes(c)) pl++;
    } else if ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) lo++;
    else {
      if (hi > 1 && !lo) pure++;
      else if (hi && lo) mixed++;
      hi = 0;
      lo = 0;
    }
  }
  const k = pure > mixed ? (a >= b ? 'windows-1251' : 'ibm866') : pl ? 'windows-1250' : 'windows-1252',
    d = PAGE[k];
  if (!d) return buf.toString('utf8');
  if (req) req.page = k;
  return d.decode(buf);
}
function bytes(s, plus) {
  const out = [];
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c === 37 && /^[0-9a-fA-F]{2}$/.test(s.substr(i + 1, 2))) {
      out.push(parseInt(s.substr(i + 1, 2), 16));
      i += 2;
    } else if (c === 43 && plus) out.push(32);
    else if (c < 256) out.push(c);
    else out.push(...Buffer.from(s[i], 'utf8'));
  }
  return Buffer.from(out);
}
function query(url, req) {
  const m = new Map(),
    i = url.indexOf('?');
  if (i >= 0)
    for (const kv of url
      .slice(i + 1)
      .split('#')[0]
      .split('&')) {
      if (!kv) continue;
      const j = kv.indexOf('='),
        k = letters(bytes(j < 0 ? kv : kv.slice(0, j), true));
      if (!m.has(k)) m.set(k, letters(bytes(j < 0 ? '' : kv.slice(j + 1), true), req));
    }
  return { get: (k) => (m.has(k) ? m.get(k) : null), has: (k) => m.has(k) };
}
function body(req, max) {
  return new Promise((ok, no) => {
    let b = [],
      l = 0;
    req.on('data', (d) => {
      l += d.length;
      if (l > max) {
        no(Object.assign(new Error('too big'), { code: 413 }));
        req.destroy();
      } else b.push(d);
    });
    req.on('end', () => ok(letters(Buffer.concat(b), req)));
    req.on('error', no);
  });
}
const json = (s) => {
  try {
    return JSON.parse(s || '{}');
  } catch (e) {
    return null;
  }
};
module.exports = { letters, bytes, query, body, json };
