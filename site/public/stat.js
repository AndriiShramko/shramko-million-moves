// Statistics that a person agreed to. The question is one line with two equal buttons; the answer stays in this browser and is not asked for
// twice. Before a yes nothing is loaded from Google and nothing is sent there. After it the invisible page measure.html is opened, and only
// that page talks to Google, through its own lists (measure.js). The main site and the world use this one file. Without it both work the same.
(function () {
  'use strict';
  var KEY = 'mm-ga', UTM = /^utm_(source|medium|campaign)$/, o = null, frame = null, tool = null, wait = [], box = null, told = {}, seen = [];
  // The words of the question stand here and not among the words of the world: those any player may translate, and nobody but the keepers of the
  // game may change what a person agrees to. A language that is missing comes with a pull request; until then its people read English.
  // [question, yes, no, more, name for a screen reader, it is on, switch off, it is off, switch on]
  var W = {
    en: ['May I count this visit with Google Analytics? No names, no ads.', 'Yes', 'No', 'More', 'Question about statistics', 'Google Analytics counts your visits here.', 'Switch off', 'Google Analytics is off for you.', 'Switch on'],
    es: ['¿Puedo contar esta visita con Google Analytics? Sin nombres ni anuncios.', 'Sí', 'No', 'Más', 'Pregunta sobre las estadísticas', 'Google Analytics cuenta tus visitas aquí.', 'Desactivar', 'Google Analytics está desactivado para ti.', 'Activar'],
    pl: ['Czy mogę policzyć tę wizytę w Google Analytics? Bez imion i reklam.', 'Tak', 'Nie', 'Więcej', 'Pytanie o statystyki', 'Google Analytics liczy tu Twoje wizyty.', 'Wyłącz', 'Google Analytics jest dla Ciebie wyłączone.', 'Włącz'],
    ru: ['Можно посчитать этот визит через Google Аналитику? Без имён и рекламы.', 'Да', 'Нет', 'Подробнее', 'Вопрос о статистике', 'Google Аналитика считает твои визиты сюда.', 'Выключить', 'Google Аналитика для тебя выключена.', 'Включить'],
    uk: ['Можна порахувати цей візит через Google Аналітику? Без імен і реклами.', 'Так', 'Ні', 'Докладніше', 'Питання про статистику', 'Google Аналітика рахує твої візити сюди.', 'Вимкнути', 'Google Аналітику для тебе вимкнено.', 'Увімкнути'],
    de: ['Darf ich diesen Besuch mit Google Analytics zählen? Keine Namen, keine Werbung.', 'Ja', 'Nein', 'Mehr', 'Frage zur Statistik', 'Google Analytics zählt deine Besuche hier.', 'Ausschalten', 'Google Analytics ist für dich aus.', 'Einschalten'],
    fr: ['Puis-je compter cette visite avec Google Analytics ? Ni noms, ni publicité.', 'Oui', 'Non', 'En savoir plus', 'Question sur les statistiques', 'Google Analytics compte tes visites ici.', 'Désactiver', 'Google Analytics est désactivé pour toi.', 'Activer'],
    it: ['Posso contare questa visita con Google Analytics? Niente nomi, niente pubblicità.', 'Sì', 'No', 'Altro', 'Domanda sulle statistiche', 'Google Analytics conta le tue visite qui.', 'Disattiva', 'Google Analytics è disattivato per te.', 'Attiva'],
    pt: ['Posso contar esta visita com o Google Analytics? Sem nomes nem anúncios.', 'Sim', 'Não', 'Mais', 'Pergunta sobre estatísticas', 'O Google Analytics conta as tuas visitas aqui.', 'Desligar', 'O Google Analytics está desligado para ti.', 'Ligar'],
    cs: ['Mohu tuto návštěvu započítat v Google Analytics? Bez jmen a reklam.', 'Ano', 'Ne', 'Více', 'Otázka o statistikách', 'Google Analytics zde počítá tvé návštěvy.', 'Vypnout', 'Google Analytics je pro tebe vypnuté.', 'Zapnout'],
    tr: ['Bu ziyareti Google Analytics ile sayabilir miyim? İsim yok, reklam yok.', 'Evet', 'Hayır', 'Daha fazla', 'İstatistik sorusu', 'Google Analytics buradaki ziyaretlerini sayıyor.', 'Kapat', 'Google Analytics senin için kapalı.', 'Aç']
  }, w = W.en;

  function answer(v) { try { if (v) localStorage.setItem(KEY, v); return localStorage.getItem(KEY) || ''; } catch (e) { return 'never'; } } // no memory in this browser: the question could come again and again, so it never comes
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function safe(f) { return function () { try { return f.apply(null, arguments); } catch (e) { /* counting never breaks the page */ } }; }

  function load() {
    if (frame) return; frame = el('iframe'); frame.title = ''; frame.tabIndex = -1; frame.setAttribute('aria-hidden', 'true'); frame.referrerPolicy = 'no-referrer'; frame.style.cssText = 'position:absolute;width:0;height:0;border:0;visibility:hidden';
    frame.onload = safe(function () { var m = frame && frame.contentWindow && frame.contentWindow.MMMeasure; if (!m || tool) return; tool = m; m.start({ href: o.href, referrer: document.referrer, lang: o.lang, active: document.hasFocus() }); wait.splice(0).forEach(function (e) { m.send(e[0], e[1]); }); });
    frame.src = '/measure.html'; document.body.appendChild(frame);
  }
  function send(name, p) { if (answer() !== 'yes' || !o) return; if (tool) tool.send(name, p); else if (wait.length < 50) wait.push([name, p]); }
  // what a person does many times on one page and what says enough once: the world was opened, the way to an AI was seen
  function step(name) { if (told[name]) return; if (answer() !== 'yes') { if (seen.indexOf(name) < 0) seen.push(name); return; } told[name] = 1; send(name); }
  function yes() { load(); if (o.page === 'world') step('open_world'); seen.splice(0).forEach(step); }
  function say(v) {
    answer(v); if (box) { box.remove(); box = null; } document.documentElement.classList.remove('mm-asks');
    if (v === 'yes') yes(); else { if (tool) tool.forget(); if (frame) frame.remove(); frame = tool = null; wait = []; }
    marks();
  }
  // the way back, wherever a page has a place for it: what is set now, and one button that changes it
  function marks() {
    [].forEach.call(document.querySelectorAll('[data-consent]'), function (e) {
      var on = answer() === 'yes', b = el('button', 'mm-switch', on ? w[6] : w[8]); b.type = 'button'; b.onclick = safe(function () { say(on ? 'no' : 'yes'); var n = e.querySelector('button'); if (n) n.focus(); });
      e.replaceChildren(el('span', '', (on ? w[5] : w[7]) + ' '), b); e.hidden = false;
    });
  }
  function ask() {
    var b = el('div', 'mm-ask-b'), text = el('p', '', w[0] + ' '), more = el('a', '', w[3]), y = el('button', '', w[1]), n = el('button', '', w[2]);
    more.href = o.more; if (o.page === 'world') { more.target = '_blank'; more.rel = 'noopener'; } text.append(more); y.type = n.type = 'button'; y.onclick = safe(function () { say('yes'); }); n.onclick = safe(function () { say('no'); });
    b.append(y, n); box = el('div', 'mm-ask'); box.setAttribute('role', 'region'); box.setAttribute('aria-label', w[4]); box.append(text, b); document.documentElement.classList.add('mm-asks'); o.put(box);
  }
  // our own count, for everybody and without Google: the page was opened, and which site sent the person here (its name only). The server
  // keeps sums of days and no address (living/server/stats.js)
  function came() {
    var ref = '', utm = '', s = ''; try { var r = new URL(document.referrer); if (r.origin !== location.origin) ref = r.hostname; } catch (e) { /* came by itself */ } try { utm = new URL(o.href).searchParams.get('utm_source') || ''; s = new URL(o.href).searchParams.get('s') || ''; } catch (e) { /* no word */ }
    fetch('/api/world/came', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ref: ref.slice(0, 60), utm: utm.slice(0, 40), s: s.slice(0, 10) }), keepalive: true }).catch(function () {});
  }
  // how long a page of the site is in front of somebody, for everybody, without Google and with nothing kept in the browser: every 15 seconds, and once
  // when it is hidden or left. A page that nobody has touched for five minutes lies open and is not read. The world counts its own time (living/server/stats.js)
  function stay() {
    var EVERY = 15000, REST = 300000, now = function () { return performance.now(); }, last = 0, sum = 0, sign = now();
    var tell = function (least) { if (last) { var t = now(); if (t - sign < REST) sum += Math.min(t - last, EVERY + 5000); last = t; } if (sum >= least) { navigator.sendBeacon('/api/world/here', JSON.stringify({ s: Math.round(sum / 100) / 10 })); sum = 0; } };
    var look = safe(function () { if (document.visibilityState === 'visible') { if (!last) last = sign = now(); } else { tell(1000); last = 0; } });
    ['scroll', 'pointermove', 'pointerdown', 'keydown', 'touchstart'].forEach(function (n) { addEventListener(n, function () { sign = now(); }, { passive: true, capture: true }); });
    document.addEventListener('visibilitychange', look); addEventListener('pageshow', look); addEventListener('pagehide', safe(function () { tell(1000); last = 0; }));
    setInterval(safe(function () { tell(1000); }), EVERY); look();
  }
  // p: page (site or world), lang, more (the address that says it all), put(box): where the question stands, href: the address at the start
  function begin(p) {
    if (o) return; o = p; o.href = p.href || location.href; w = W[p.lang] || W.en; came(); if (o.page === 'site') safe(stay)(); marks(); var a = answer();
    // a browser that says "do not follow me" everywhere (Global Privacy Control) has said no already; whoever wants it can still switch it on
    if (a === 'yes') yes(); else if (!a && navigator.globalPrivacyControl !== true) ask();
    addEventListener('focus', safe(function () { if (tool) tool.focus(true); })); addEventListener('blur', safe(function () { if (tool) tool.focus(false); }));
    document.addEventListener('click', safe(function (e) {
      var at = function (s) { return e.target.closest ? e.target.closest(s) : null; }, t = at('[data-ga],[data-track]'), g = at('a[data-lang]'), l = at('a[href]');
      if (t) send(t.dataset.ga || t.dataset.track, { place: t.dataset.where }); else if (g) send('lang_switch', { place: g.dataset.lang }); else if (at('[data-fb]')) send('feedback_open', { place: at('[data-fb]').dataset.where });
      // the words of the link that brought a person here go along to the next page of ours: nothing about it is kept in the browser
      if (l && l.origin === location.origin) { var u = new URL(l.href), n = 0; new URL(o.href).searchParams.forEach(function (v, k) { if (UTM.test(k) && !u.searchParams.has(k)) { u.searchParams.set(k, v); n++; } }); if (n) l.href = u.href; }
    }), true);
  }
  // the first steps of a player: the game remembers which were told already, so each is told once in a life, from whichever browser
  var busy = false;
  function steps(get) { if (busy || answer() !== 'yes' || !o) return; busy = true; Promise.resolve(get()).then(function (r) { ((r && r.steps) || []).forEach(function (s) { send(s, s === 'ai_connected' ? { ai_name: r.ai || '' } : {}); }); }).catch(function () {}).then(function () { busy = false; }); }
  window.MMStat = { begin: safe(begin), step: safe(step), steps: safe(steps), get yes() { return answer() === 'yes'; } };
})();
