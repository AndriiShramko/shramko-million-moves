// The public address of the server: what the cookie, the Origin and the passkeys need to know about it.
'use strict';
const { YEAR } = require('./terms.js');

function site(url) {
  const u = new URL(url),
    https = u.protocol === 'https:',
    name = (https ? '__Host-' : '') + 'mm',
    tail = `; Path=/; HttpOnly; SameSite=Strict${https ? '; Secure' : ''}`;
  return {
    origin: u.origin,
    https,
    name,
    rp: u.hostname,
    passkeys: (https || u.hostname === 'localhost') && !/^[\d.]+$|:/.test(u.hostname),
    set: (secret) => `${name}=${secret}; Max-Age=${YEAR / 1000}${tail}`,
    clear: () => `${name}=; Max-Age=0${tail}`,
    // the worlds that were open in this browser before this one, the newest first: whoever is put out here is at home in them again
    past: (header) =>
      (new RegExp(`(?:^|;) *${name}-was=([A-Za-z0-9.]{8,200})(?=;|$)`).exec(String(header || '').slice(0, 8000)) || [
        '',
        '',
      ])[1]
        .split('.')
        .filter((k) => k.length >= 8 && k.length <= 64),
    keepPast: (l) => `${name}-was=${l.join('.')}; Max-Age=${l.length ? YEAR / 1000 : 0}${tail}`,
    read(header) {
      for (const s of String(header || '')
        .slice(0, 8000)
        .split(';')) {
        const i = s.indexOf('=');
        if (i > 0 && s.slice(0, i).trim() === name) {
          const v = s.slice(i + 1).trim();
          return /^[A-Za-z0-9]{8,64}$/.test(v) ? v : '';
        }
      }
      return '';
    },
    // a POST that uses the cookie must come from our own page
    ours: (headers) => String((headers || {}).origin || '') === u.origin,
  };
}

module.exports = { site };
