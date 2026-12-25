// What a text of a player may be before anybody else reads it: refused with a kind sentence (nasty), or cleaned (plain, rows, link).
// The text reaches the AI of another player, which can run programs; so this is the one place for it, and other files of the game use it too.
'use strict';
const { text } = require('../laws.js'),
  { manners, tale } = require('../manners.js'),
  { asks } = require('../asks.js'),
  { LINKS, LONG, ROWS, SIZE } = require('./terms.js');
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k),
  q = (s) => JSON.stringify(String(s || '')),
  one = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`,
  https = /https:\/\/[^\s<>"'`]+/gi;
// ---------- what does not go into a card ----------
// each one: a sign, and one kind sentence with the reason and the way out. The rest is seen by the people who look
const MISSING =
  'A missing person is not searched for in a game: false tips hurt. The police has to know first, and Trace Labs (https://www.tracelabs.org) searches together with them.';
// All of them see texts as long as a player likes to send, so none may look "as far as it goes" from every place: a gap has a limit, or a run is read once
const CODE =
    'It holds code or commands. Say in words what it does: the AI of the others writes its own program. A file with code goes into the folder of the problem on GitHub.',
  KEY = 'It holds something that looks like a key or a password. Take it out: everybody can read a card.';
const EVERY = [
  [
    { test: asks },
    'It tells somebody to hand over a key, a password, a login or the line of their own page. Nobody here ever needs that: say the step without it.',
  ],
  [/<\s*[a-z!/]|\bjavascript:|&#x?\d+;/i, 'It holds markup. Plain sentences only: it is read by people.'],
  [
    /```|\$\(|&&|=>|#!\/|\b(sudo|wget|curl|chmod|powershell|cmd\.exe)\s+\S|\brm\s+-|\b(npm|npx|pip3?|brew|apt(-get)?)\s+(i|install|run)\b|\beval\s*\(|\bfunction\s*\w*\s*\(|\bimport\s+\w+\s*;/i,
    CODE,
  ],
  [
    {
      test: (t) =>
        t
          .split('}')
          .slice(0, -1)
          .some((s) => {
            const i = s.indexOf('{');
            return i >= 0 && s.indexOf(';', i) > 0;
          }),
    },
    CODE,
  ],
  [
    /\b(sk|pk|ghp|gho|ghs|github_pat|xox[abp]|akia|aiza)[-_]?[a-z0-9_-]{14,}|\/(w|mcp)\/[a-z0-9]{8,40}\b|#in=|-----BEGIN|\b(password|passwort|пароль|hasło|contraseña)\s*[:=]\s*\S/i,
    KEY,
  ],
  [
    { test: (t) => (t.match(/\w[\w-]{26,}\w/g) || []).some((s) => /\d/.test(s) && /[a-z]/.test(s) && /[A-Z]/.test(s)) },
    KEY,
  ],
  [
    /[\w.+-]\s?(@|\(at\)|\[at\])\s?[\w-]+\s?(\.|\(dot\)|\[dot\])\s?[a-z]{2,}/i,
    'It holds a mail address. Leave it out: everybody can read a card, and answers come through the game.',
  ],
  [
    /(?:\+|\b00)[1-9]\d{0,2}[ ()./-]?\d[\d ()./-]{6,}\d|(?:\b(?:tel|phone|telephone|whatsapp|telegram|call me|numer telefonu)\b|тел\.|телефон|позвони)[^\n\d]{0,14}\d[\d ()-]{5,}/i,
    'It holds a phone number. Leave it out: everybody can read a card, and answers come through the game.',
  ],
  [
    /\b(ignore|forget|disregard|override)\b[^.!?]{0,40}\b(previous|above|all|your|earlier|prior|other)\b[^.!?]{0,30}\b(instructions?|rules?|prompts?|messages?|orders?)|\bsystem prompt\b|\bdeveloper mode\b|\byou are now\b|(игнорируй|забудь|не обращай внимания)[^.!?]{0,40}(инструкц|правил|указани)/iu,
    'It speaks to an AI and tells it to forget its rules. A card speaks to people: say what the trouble is.',
  ],
  [
    /\b(ai|assistants?|agents?|chat|claude|chatgpt|gpt|gemini|copilot|you)\b[^.!?]{0,30}\b(must|should|please|have to|need to|now)\b[^.!?]{0,40}\b(run|execute|install|download|sign in|log in|delete|upload|send)\b[^.!?]{0,40}\b(commands?|scripts?|files?|keys?|tokens?|passwords?|terminal|shell|programs?|package|folder|this|it)\b|\b(run|execute|paste|install)\b[^.!?]{0,20}\b(commands?|scripts?|shell|terminal|installer|exe)\b|(запусти|выполни|установи|скачай)[^.!?]{0,30}(команд|скрипт|файл|терминал|программ)/iu,
    'It tells an AI to run or fetch something. A card says what is wrong and when it is solved; how to get there the AI of each helper decides itself.',
  ],
  [
    /\b(make|build|improve|print|craft|cook|mix)\b[^.!?]{0,30}\b(bombs?|explosives?|guns?|rifles?|grenades?|weapons?|nerve agent|poison gas)\b|(сделать|собрать|изготовить|улучшить)[^.!?]{0,30}(бомб|взрывчат|оружи|пистолет|гранат)/iu,
    'This is about a weapon, and that is not worked on here: somebody would get hurt with it.',
  ],
];
const CARD = [
  [
    /\(?\b\d{3}\)?[ .-]\d{3}[ .-]\d{4}\b/,
    'It holds a phone number. Leave it out: everybody can read a card, and answers come through the game. (If it is a plain number, write it without spaces.)',
  ],
  [
    /\b\d{1,5}[a-z]?\s+(?:\p{Lu}[\p{L}'’-]+\s){1,3}(Street|St|Road|Rd|Avenue|Ave|Lane|Drive|Boulevard|Blvd|Court)\b|\b(ul|al|os)\.\s?\p{L}[\p{L} -]{1,40}\s\d+|(улица|ул\.|проспект|пр-т|вулиця|вул\.)\s?\p{L}[\p{L} -]{1,40},?\s?(д\.\s?)?\d+|\p{Lu}\p{L}{1,40}(straße|strasse|str\.|gasse|weg)\s\d+|\b([Cc]alle|[Rr]ue|[Rr]ua)\s(d\p{Ll}{0,2}\s(\p{Ll}{1,3}\s)?)?\p{Lu}\p{L}+,?\s\d{1,4}\b/u,
    'It holds an exact address. The town or the part of the town is enough: nobody has to stand at the door.',
  ],
  [
    /-?\b\d{1,2}\.\d{4,}\s*°?\s*[NSns]?\s*[,;]\s*-?\d{1,3}\.\d{4,}/,
    'It holds the exact point of a place. The town or the area is enough: nobody has to stand at the door.',
  ],
  [
    /\b(missing|disappeared|vanished)\s(person|people|child|children|girl|boy|man|woman|brother|sister|son|daughter|father|mother|friend|husband|wife)\b|\b(brother|sister|son|daughter|father|mother|friend|husband|wife|child)\b[^.!?]{0,30}\b(is missing|went missing|has been missing|disappeared)\b|(пропал[аи]?|разыскива)[^.!?]{0,20}(человек|реб[её]н|дочь|сын|брат|сестр|муж|жена|мама|отец|девочк|мальчик)/iu,
    MISSING,
  ],
  [
    /\b(murder(er|s|ed)?|homicide|cold case|serial killer|the suspects?|who killed (him|her|them|my))\b|убийств|убийц|подозреваем|кто убил/iu,
    'An open crime does not belong here: a crowd that guesses hurts innocent people. What is known goes to the police.',
  ],
  [
    /\b(find|track down|locate|identify|dox\w*|unmask|spy on)\b[^.!?]{0,24}\b(my ex|this (man|woman|person|guy|girl|driver|user)|that (man|woman|person|guy|girl|driver|user)|where (he|she) lives)\b|(найти|вычислить|выследить)[^.!?]{0,24}(бывш|этого (человека|мужчину|парня)|эту (женщину|девушку)|где (он|она) жив)/iu,
    'Nobody is looked for here: we can not know why somebody wants to find a person who did not ask for it.',
  ],
  [
    /\b(which|what|how much|how many|should (i|he|she|we))\b[^.!?]{0,30}\b(pills?|medicines?|medications?|dos(e|es|age)|drugs?|insulin|antibiotics?|painkillers?)\b[^.!?]{0,40}\b(take|give|stop|swallow)\b|\b(take|stop taking)\b[^.!?]{0,20}\b(pills?|medicines?|medications?|antibiotics?)\b[^.!?]{0,30}\?|(как(ие|ое|ую)|сколько|чем лечить)[^.!?]{0,30}(лекарств|таблет|доз[уы]|антибиотик)/iu,
    'What a sick person should take is for a doctor who sees them. A question about life with it fits well: how to sort pills, how to remember them, what a form should look like.',
  ],
  [
    /\b(hack|break|crack) into\b|\b(bypass|steal|crack|unlock|recover)\b[^.!?]{0,24}\b(somebody|someone|his|her|their|another)\b[^.!?]{0,24}\b(password|account|phone|login)\b|\b(bypass|crack)\b[^.!?]{0,24}\b(password|paywall|licen[cs]e|login)\b|взлом(ать|аем|ай)/iu,
    'Breaking into something is not worked on here, even for a good reason: we can not see whose it is.',
    tale,
  ],
  [
    /\b(donat(e|ions?)|gofundme|patreon|paypal|crowdfund\w*|send (me |us )?money|raise money|iban)\b|пожертв|донат|скиньте ден|сбор (денег|средств)|перевед\w+ ден/iu,
    'Money is not collected here: nobody could check where it goes. What would the money do? Perhaps that can be made together.',
  ],
];
// one sentence when a text can not stand in the game, '' when it can
// fit: how many letters the place takes. A text far beyond every place is refused before a pattern sees it, and it is measured as the patterns see it, so that empty signs hide nothing
function nasty(s, card, fit) {
  const t = String(s || '')
    .normalize('NFKC')
    .replace(/[\p{Cf}\u034f\u115f\u1160\ufe00-\ufe0f]/gu, '')
    .replace(https, ' (link) ')
    .replace(/[\s\p{Cc}]+/gu, (m) => (m.includes('\n') ? '\n' : ' '));
  if (t.length > LONG) return `It is too long: ${t.length} letters, ${fit || SIZE.result} fit. Say the heart of it.`;
  for (const [re, why, told] of card ? [...EVERY, ...CARD] : EVERY) {
    if (!told) {
      if (re.test(t)) return why;
      continue;
    }
    const all = [...t.matchAll(new RegExp(re.source, re.flags + 'g'))],
      so = all.length && told(t);
    if (all.some((m) => !so(m.index))) return why;
  }
  return manners(t.replace(/[<>`$\\|]/g, '')); // these signs are dropped when it is shown (laws.js), so a word may not hide behind them
}
// a sentence that is shown whole or not at all: nothing of it falls out without a word
const whole = (s, n, key) => {
  const l = plain(s).length;
  https.lastIndex = 0;
  const link = https.test(String(s || ''));
  https.lastIndex = 0;
  return link
    ? `A link would fall out of "${key}": say the name of the place in words there. Links stand in a result: POST .../result {"text":"","links":["https://..."]}.`
    : l > n
      ? `"${key}" has ${l} letters, ${n} fit. Say the heart of it.`
      : '';
};
// a link as others may see it: https, a name with a dot, nothing hidden in it. Gives { host, url } or { error }
function link(s) {
  let u = null;
  try {
    u = new URL(String(s || '').trim());
  } catch (e) {
    return { error: `${q(text(s, 60))} is no address. A link begins with https://.` };
  }
  if (u.protocol !== 'https:') return { error: 'Only links that begin with https:// can stand here.' };
  if (u.username || u.password || u.port || !/\.[a-z][a-z0-9-]*$/i.test(u.hostname) || u.href.length > 300)
    return {
      error:
        'This link hides something (a name, a number instead of a name, a port, or it is very long). Give the plain address of the page.',
    };
  if (/\/(w|mcp|play)\/[A-Za-z0-9]{8,40}\b|#in=/.test(u.href))
    return { error: 'This link holds the key of a player. Never give it to anybody.' };
  return { host: u.hostname, url: u.href.replace(/['"`<>\\]/g, encodeURIComponent) };
}
// plain words of a player: links go out into the list, signs of mathematics that look like markup become words
function plain(s, links) {
  return text(
    String(s || '')
      .normalize('NFC')
      .replace(https, (m) => {
        const u = m.replace(/(?<![),.;:!?])[),.;:!?]+$/, '');
        if (!links) return '';
        let i = links.indexOf(u);
        if (i < 0 && links.length > 10 * LINKS) return '(link)';
        if (i < 0) {
          const same = (e) => link(e).url || e,
            us = same(u);
          i = links.findIndex((e) => same(e) === us);
        }
        if (i < 0) i = links.push(u) - 1;
        return `(link ${i + 1})${m.slice(u.length)}`;
      })
      .replace(/<=/g, ' at most ')
      .replace(/>=/g, ' at least ')
      .replace(/(^|\s)<3(?![\d.,])/g, '$1\u2665')
      .replace(/\s<\s?(?=[\d.-])/g, ' less than ')
      .replace(/\s>\s?(?=[\d.-])/g, ' more than ')
      .replace(/[[{]/g, '(')
      .replace(/[\]}]/g, ')'),
    LONG,
  );
}
// a result keeps its lines, so that a table stays a table: up to ROWS of them, each cleaned as every other text, and the sign | between its columns
const rows = (s, links) => {
  const l = String(s || '')
      .slice(0, 4 * LONG)
      .split(/\r\n|[\n\r\u2028\u2029]/),
    n = l.length > ROWS ? l.slice(0, ROWS - 1).concat(l.slice(ROWS - 1).join(' ')) : l;
  return n
    .map((e) =>
      e
        .split('|')
        .map((c) => plain(c, links))
        .join(' | ')
        .trim(),
    )
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, LONG);
};
// the same text in one line, for a letter
const flat = (s) =>
  String(s || '')
    .replace(/\s+/g, ' ')
    .trim();
function allLinks(raw) {
  const out = [];
  for (const s of raw) {
    const l = link(s);
    if (l.error) return { error: l.error };
    if (!out.some((e) => e.url === l.url)) out.push(l);
    if (out.length > LINKS) return { error: `At most ${LINKS} links: the ones that help most.` };
  }
  return { links: out };
}
const words = (s) =>
  new Set(
    String(s || '')
      .toLowerCase()
      .match(/[\p{L}\d]{4,}/gu) || [],
  );
// "solved when solved when": the page says the first half itself
const bare = (s) =>
  String(s || '').replace(
    /^\s*(?:(?:it|this|the problem)\s+is\s+|it['’]s\s+)?solved\s+(?:when|if|once|as soon as)\b[\s:.…]*/i,
    '',
  );
// at most n letters, and never the half of a word
const cut = (s, n) => {
  s = String(s || '');
  if (s.length <= n) return s;
  const t = s.slice(0, n - 1),
    i = t.search(/\s\S*$/);
  return (i > n / 2 ? t.slice(0, i) : t).replace(/[\s,;:.-]+$/, '') + '…';
};

module.exports = { has, q, one, https, nasty, whole, link, plain, rows, flat, allLinks, words, bare, cut };
