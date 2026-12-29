// The only place of the game that talks to Google Analytics. It runs in an invisible page of its own (measure.html) that exists only after
// a person said yes (stat.js), so the pages of the game never load a script from another address, and Google's script never stands on a
// page whose address may hold the key of a player.
// Everything passes the lists below. What is not on them does not leave: no address with a key, no name of a player, a world or a thing,
// no word that a person wrote. The check is site/tools/check-stat.mjs; what is collected is told on the page /<language>/privacy/.
(function () {
  'use strict';
  var ID = 'G-TFLDN0T46P', COOKIE = 'mm', KEEP = 395 * 86400; // the cookies live 13 months and are not made longer by a visit
  var STEPS = ['open_world', 'connect_shown', 'ai_connected', 'first_build', 'first_flight', 'first_answer', 'field_gift', 'problem_help', 'world_saved', 'github_linked', 'pull_request', 'came_back'];
  var CLICKS = ['world_open', 'repo_click', 'lang_switch', 'feedback_open', 'page_nav', 'world_connect', 'world_places', 'world_fly', 'world_race', 'world_news', 'world_language', 'world_sound', 'world_follow', 'world_dig', 'world_level'];
  var PLACES = ['header', 'hero', 'hero-fly', 'have', 'fly', 'start', 'problems', 'fpv', 'fpv-ai', 'fpv-end', 'footer', 'code', 'score', 'ai', 'privacy', 'articles', 'up', 'down', 'sky', 'en', 'es', 'pl', 'ru'];
  var AIS = ['Claude', 'ChatGPT', 'Gemini', 'Copilot', 'Cursor', 'Grok', 'Mistral', 'DeepSeek', 'Qwen', 'Kimi'];
  var TITLES = { '/': 'Home', '/fpv/': 'FPV', '/privacy/': 'Privacy', '/articles/': 'Articles', '/world/': 'World', '/other/': 'Other' };
  var UTM = ['utm_source', 'utm_medium', 'utm_campaign'];
  var HERE = location.origin, has = function (l, v) { return typeof v === 'string' && l.indexOf(v) >= 0; };

  // the words of a link that we made for a post. Where and how: only from these lists, everything else is "other". Which post: a word of ours
  // begins with moves- and is short; anybody can write another word into a link, a name for example, and that stays here
  var WORDS = {
    utm_source: ['facebook', 'instagram', 'reddit', 'discord', 'telegram', 'youtube', 'tiktok', 'linkedin', 'x', 'devto', 'habr', 'hackernews', 'github', 'email', 'newsletter', 'goggles-link', 'gsfpv', 'flyreelstudio', 'mcp', 'glama', 'smithery', 'school', 'print', 'qr', 'chatgpt', 'claude', 'gemini', 'shramko-articles', 'shramko'],
    utm_medium: ['post', 'group', 'profile', 'page', 'comment', 'message', 'news', 'article', 'video', 'reel', 'story', 'email', 'button', 'readme', 'catalog', 'qr', 'social', 'referral', 'chat']
  };
  function word(k, v) { v = String(v || ''); if (!v) return ''; if (k !== 'utm_campaign') return has(WORDS[k], v) ? v : 'other'; return v.length <= 30 && /^moves(?:-[a-z]{2,14}|-[0-9]{1,4}){1,3}$/.test(v) ? v : 'other'; }
  // one of our pages, by the list; everything else of ours is "other", without its address
  function known(path) { var a = /^\/(en|es|pl|ru)\/(articles|artykuly)\//.exec(path); if (a) return { path: a[0], title: TITLES['/articles/'] }; var m = /^\/(en|es|pl|ru)\/((?:fpv|privacy)\/)?$/.exec(path); return m ? { path: path, title: TITLES['/' + (m[2] || '')] } : path === '/world' || path === '/world/' ? { path: '/world/', title: TITLES['/world/'] } : { path: '/other/', title: TITLES['/other/'] }; }
  function page(href) {
    var u, p, q = []; try { u = new URL(href); } catch (e) { return { href: HERE + '/other/', title: TITLES['/other/'] }; }
    p = known(u.origin === HERE ? u.pathname : ''); UTM.forEach(function (k) { var v = word(k, u.searchParams.get(k)); if (v) q.push(k + '=' + v); });
    return { href: HERE + p.path + (q.length ? '?' + q.join('&') : ''), title: p.title };
  }
  // where a person came from: of a foreign site only its name, never the page
  function from(ref) { var u; try { u = new URL(ref); } catch (e) { return ''; } return u.origin === HERE ? HERE + known(u.pathname).path : /^https?:$/.test(u.protocol) ? u.origin + '/' : ''; }

  function clean(name, p) {
    var out = {}; p = p || {}; if (!has(STEPS, name) && !has(CLICKS, name)) return null;
    if (has(PLACES, p.place)) out.place = p.place; if (p.ai_name !== undefined) out.ai_name = has(AIS, p.ai_name) ? p.ai_name : 'other'; return out;
  }

  var on = false, active = false, lang = '';
  function gtag() { window.dataLayer.push(arguments); }
  function start(o) {
    if (on) return; on = true; var at = page(o.href), l = /^[a-z]{2,3}$/.test(o.lang || '') ? o.lang : ''; lang = l;
    // Google's script asks whether the window has the focus and counts time only then; this page is invisible and never has it, the page around it has
    active = !!o.active; try { document.hasFocus = function () { return active; }; } catch (e) { /* then no time is counted */ }
    window['ga-disable-' + ID] = false; window.dataLayer = window.dataLayer || [];
    gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted' });
    // set comes first and holds for everything after it: Google's script starts the tag by itself and passes over what a later config says
    gtag('set', {
      send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false,
      page_location: at.href, page_referrer: from(o.referrer), page_title: at.title,
      cookie_prefix: COOKIE, cookie_domain: location.hostname, cookie_expires: KEEP, cookie_update: false, cookie_flags: 'SameSite=Lax' + (location.protocol === 'https:' ? ';Secure' : '')
    });
    gtag('js', new Date());
    gtag('config', ID, { send_page_view: false });
    gtag('event', 'page_view', { page_lang: l });
    var s = document.createElement('script'); s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + ID; document.head.appendChild(s);
  }
  function send(name, p) { var c = on && clean(name, p); if (!c) return false; if (lang) c.page_lang = lang; gtag('event', name, c); return true; }
  function focus(yes) { if (yes === active) return; active = yes; window.dispatchEvent(new Event(yes ? 'focus' : 'blur')); }
  // the person changed their mind: nothing goes out any more, and the cookies are gone
  function forget() {
    on = false; window['ga-disable-' + ID] = true;
    document.cookie.split(';').forEach(function (c) { var n = c.split('=')[0].trim(); if (n.indexOf(COOKIE + '_ga') !== 0) return; ['', '; domain=' + location.hostname, '; domain=.' + location.hostname].forEach(function (d) { document.cookie = n + '=; path=/; max-age=0' + d; }); });
  }
  window.MMMeasure = { id: ID, start: start, send: send, focus: focus, forget: forget, page: page, from: from, clean: clean, steps: STEPS, clicks: CLICKS, places: PLACES };
})();
