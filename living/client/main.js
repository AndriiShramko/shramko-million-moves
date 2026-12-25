// The page of the world starts here: it finds out the language of the person, gets the words, and only then loads everything else (app.js),
// because every part of the page takes its words from words.js while it is loaded.
import * as TELL from './tell.js';
import { WORDS, build } from './words.js';

const q = new URLSearchParams(location.search).get('lang'),
  keep = (v) => {
    try {
      if (v) localStorage.setItem('mm-lang', v);
      return localStorage.getItem('mm-lang');
    } catch (e) {
      return v;
    }
  };
// the language of the page: 1. the one the person chose (?lang= or the language button, kept in this browser), 2. the one they chose
// on the main site (cookie moves_lang), 3. the first language of the browser's own list that players have translated,
// 4. English. Only a choice of the person is kept; the browser's language is asked again on every visit.
const okCode = (v) => /^[a-z]{2,3}(-[a-z0-9]{1,8}){0,3}$/i.test(v || ''),
  site = (/(?:^|;\s*)moves_lang=([a-z]{2,3})(?:;|$)/.exec(document.cookie) || [])[1];
const chosen = (okCode(q) ? keep(q) : keep()) || site || '',
  get = (u) =>
    fetch(u)
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
const browser = (list) => {
  const ready = (list || []).filter((e) => e.share >= 0.5),
    langs = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || '']).map(
      (x) => String(x).toLowerCase(),
    );
  for (const b of langs) {
    const l =
      ready.find((e) => e.code.toLowerCase() === b) ||
      ready.find((e) => e.code.toLowerCase().split('-')[0] === b.split('-')[0]);
    if (l) return l.code;
  }
  return 'en';
};
// the question about statistics and what follows a yes are one file with the main site (site/public/stat.js); a world without that site plays on without it. first: the address before entry.js takes a key out of it; stat.js gives nothing of it away but the words of a link (utm_*)
const first = location.href,
  stat = (lang) => {
    const s = document.createElement('script');
    s.src = '/stat.js';
    s.onload = () => {
      if (window.MMStat)
        window.MMStat.begin({
          page: 'world',
          lang,
          href: first,
          more: `/${/^(es|pl|ru)$/.test(lang) ? lang : 'en'}/privacy/`,
          put: (box) => document.getElementById('bar').prepend(box),
        });
    };
    document.body.append(s);
  };

// the list of languages behind the button with the short name of the language
function menu(S, list, lang) {
  const b = document.getElementById('lang'),
    box = document.getElementById('langs'),
    into = document.getElementById('langs-in');
  if (!b || !box) return;
  b.textContent = lang.slice(0, 2).toUpperCase();
  b.title = S.language;
  b.setAttribute('aria-label', S.language);
  document.getElementById('langs-h').textContent = S.language;
  const go = (c) => {
    keep(c);
    const u = new URL(location.href);
    u.searchParams.delete('lang');
    if (u.href === location.href) location.reload();
    else location.replace(u.href);
  };
  into.replaceChildren(
    ...list.map((l) => {
      const a = document.createElement('button');
      a.type = 'button';
      a.lang = l.code;
      a.setAttribute('aria-pressed', String(l.code === lang));
      a.textContent = l.name + (l.share < 1 ? ` ${Math.floor(l.share * 100)} %` : '');
      if (l.by.length) a.title = S.say('lang_by', { who: l.by.join(', ') });
      a.onclick = () => go(l.code);
      return a;
    }),
  );
  const p = document.createElement('p');
  p.className = 'dim';
  p.textContent = S.lang_add;
  const ga = document.createElement('p');
  ga.className = 'dim';
  ga.dataset.consent = '';
  ga.hidden = true;
  into.append(p, ga);
  b.onclick = () => {
    box.hidden = !box.hidden;
  };
  for (const x of box.querySelectorAll('[data-close]'))
    x.onclick = () => {
      box.hidden = true;
    };
}

// how often this page was opened anew because one of its files did not come
const tries = (n) => {
  try {
    if (n !== undefined) sessionStorage.setItem('mm-anew', String(n));
    return Number(sessionStorage.getItem('mm-anew')) || 0;
  } catch (e) {
    return 3;
  }
};
// a file did not come: the page says so and opens itself again, each time later, and a crowd not all at the same moment.
// A fault inside a file is something else: it goes to the window that tells about faults
const anew = (e) => {
  if (!(e instanceof TypeError && /import|module/i.test(e.message))) throw e;
  const n = tries(),
    box = document.getElementById('busy');
  tries(n + 1);
  box.textContent = WORDS.lost;
  box.hidden = false;
  setTimeout(() => location.reload(), Math.min(60, 2 ** (n + 1)) * (500 + 1000 * Math.random()));
};

(async () => {
  const [en, list] = await Promise.all([get('lang/en.json'), get('/api/world/words')]),
    code = chosen || browser(list),
    D = code === 'en' ? null : await get('/api/world/words/' + code),
    lang = D ? code : 'en';
  document.documentElement.lang = lang;
  document.documentElement.dir = /^(ar|he|fa|ur|yi|dv|ps|sd|ug)\b/.test(lang) ? 'rtl' : 'ltr';
  Object.assign(WORDS, build(en || {}, D || {}, lang));
  TELL.speak(WORDS);
  menu(WORDS, list || [{ code: 'en', name: 'English', share: 1, by: [] }], lang);
  import('./app.js').then(() => tries(0), anew);
  stat(lang);
})();
