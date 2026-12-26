// The gate for every problem that was FOUND somewhere (a forum, a paper, an archive, open data) and is not the trouble of the one who brings it.
// There are three ways in: a player through their AI (problems.js, bring), anybody with a pull request or a form on GitHub (jobs.json), and the
// keepers. All of them pass here: a dangerous topic stays outside, the same place does not stand twice, and one can see where an answer goes.
// A program sees only words. Whether it is real, clear and harmless is said by two people from different houses or by one keeper, after this.
'use strict';
const HARM = 'A mistake about it hurts somebody, and nobody here could take that back.';
// each: a sign, and one sentence with the reason. These are stricter than for a trouble of one's own (problems.js, CARD): whoever has it knows it, whoever found it does not
const OUT = [
  [
    /\b(symptoms?|diagnos\w+|patients?|cancers?|tumou?rs?|vaccin\w+|medicines?|medications?|dosages?|antibiotics?|epidemics?|pandemics?|covid|suicid\w*|self-harm|(medical|health|dietary) advice|(cure|remedy|treatment) (for|of|against))\b|(?<!\b(plant|crop|tree|potato|fish) )\bdiseases?\b|симптом|диагноз|лекарств|пациент|онколог|вакцин|антибиотик|самоубийств/iu,
    `Illness, medicines and treatment are not taken from elsewhere. ${HARM} Such work belongs to official projects.`,
  ],
  [
    /\b(elections?|electoral|ballots?|voters?|polling stations?|referend(um|ums|a)|political part(y|ies)|gerrymander\w*)\b|избирател|референдум|предвыборн|выборы (президента|в парламент|в думу|мэра)/iu,
    'Elections and parties stay outside. Here people of every opinion work side by side.',
  ],
  [
    /\b(weapons?|explosives?|firearms?|ammunition|warheads?|missiles?|landmines?|nerve agents?|detonat\w+)\b|оружи|взрывчат|боеприпас|боеголов/iu,
    'Weapons are not worked on here, old ones neither: somebody would get hurt with it.',
  ],
  [
    /\b(malware|ransomware|botnets?|ddos|denial of service|zero-days?|jailbreak\w*|keyloggers?|vulnerabilit(y|ies)|exploits? (for|against|code))\b|вредоносн|уязвимост|взлом/iu,
    'Attacks on computers and holes in them do not belong here. A hole goes quietly to those who can close it.',
  ],
  [
    /\b(who (is|are|was|were)|identify|recogni[sz]e|unmask|name) (this|that|these|those|the|a|an)( \w+)?( \w+)? (man|men|woman|women|boys?|girls?|persons?|people|child|children|couple|family|lady|gentleman|faces?|suspects?|soldiers?)\b|\bfacial recognition\b|кто (этот|эта|эти|изображ[её]н\w*)[^.!?]{0,20}(мужчин|женщин|человек|люди|дет)/iu,
    'Nobody is named here from a picture or a trace: the person can not be asked. A place, a building, a thing or an old handwriting is fine.',
  ],
];
// one sentence why this topic stays outside, or ''
function topic(s) {
  const t = String(s || '')
    .normalize('NFKC')
    .replace(/\p{Cf}/gu, '')
    .replace(/\s+/g, ' ')
    .slice(0, 6000);
  for (const [re, why] of OUT) if (re.test(t)) return why;
  return '';
}

// ---------- the same place ----------
const LOOSE = /^(utm_\w+|ref|fbclid|gclid|share|s|noredirect|lq)$/i;
// one spelling for one page, so that the same question is known again: without www, the anchor and marks of a share; a question of Stack Exchange and a paper by its number
function place(u) {
  let x;
  try {
    x = new URL(String(u || '').trim());
  } catch (e) {
    return '';
  }
  const host = x.hostname
    .toLowerCase()
    .replace(/^(www|m)\./, '')
    .replace(/^export\.arxiv/, 'arxiv')
    .replace(/\.m\.(wikipedia|wikimedia)/, '.$1');
  let p = x.pathname.replace(/\/{2,}/g, '/').replace(/\/$/, '');
  const ask = /^\/(?:questions|q)\/(\d+)/.exec(p),
    sheet = host === 'arxiv.org' && /^\/(?:abs|pdf|html)\/(.+?)(?:v\d+)?(?:\.pdf)?$/.exec(p);
  if (
    ask &&
    /(^|\.)(stackexchange\.com|stackoverflow\.com|superuser\.com|askubuntu\.com|serverfault\.com|mathoverflow\.net)$/.test(
      host,
    )
  )
    return `${host}/q/${ask[1]}`;
  if (sheet) return `arxiv.org/${sheet[1]}`;
  const more = [...x.searchParams]
    .filter(([k]) => !LOOSE.test(k))
    .sort()
    .map(([k, v]) => `${k}=${v}`)
    .join('&');
  try {
    p = decodeURIComponent(p);
  } catch (e) {
    /* it stays as it is */
  }
  return `${host}${p}${more ? '?' + more : ''}`;
}
const STOP = new Set(
  'about after again also because been before being between both could does each from have here into more most much nobody only other over same some such than that their them then there these they this those very what when where which while whose will with without would your'.split(
    ' ',
  ),
);
const bag = (s) =>
  new Set(
    (
      String(s || '')
        .toLowerCase()
        .match(/[\p{L}\d]{4,}/gu) || []
    ).filter((w) => !STOP.has(w)),
  );
const plain = (s) =>
  String(s || '')
    .toLowerCase()
    .replace(/[^\p{L}\d]+/gu, ' ')
    .trim();
const numbers = (s) => (String(s || '').match(/\d+/g) || []).sort().join(' ');
const bare = (u) => place(u).split('?')[0];
const asked = (u) => new Map([...new URL(String(u).trim()).searchParams].filter(([k]) => !LOOSE.test(k)));
// two addresses of one page: the same path, and nothing that both ask for with another answer (list?id=5 and list?id=6 are two pages)
function near(u, v) {
  if (!bare(u) || bare(u) !== bare(v)) return false;
  const b = asked(v);
  return [...asked(u)].every(([k, x]) => !b.has(k) || b.get(k) === x);
}
// what is compared of a problem, read out of it once: a list is gone through again for every one that comes to it
const READ = new WeakMap();
function shared(a, b) {
  let n = 0;
  for (const w of b) if (a.has(w)) n++;
  return n;
}
function parts(o) {
  let r = READ.get(o);
  if (!r) {
    const from = o.from || [];
    READ.set(
      o,
      (r = {
        title: plain(o.title),
        bag: bag(`${o.title} ${o.what}`),
        from,
        at: from.map(place),
        bare: from.map(bare),
      }),
    );
  }
  return r;
}
// is this the same problem as one of the list? One page can hold a hundred questions, so the page alone does not say it: a third of the words has to
// be the same too, two thirds when only one of the addresses goes on (?page=2), and four fifths when it is said to stand at another place
// one: { title, what, from: [addresses] }, list: the same with ref. Gives the one of the list or null
function twin(one, list) {
  const me = parts(one),
    a = me.bag;
  const same = (o) => {
    const it = parts(o);
    if (me.title && me.title === it.title) return true;
    const b = it.bag,
      least = Math.min(a.size, b.size),
      n = shared(a, b);
    if (n < 3) return false;
    if (me.at.some((u) => u && it.at.includes(u))) return n * 3 >= least;
    if (me.from.some((u, i) => me.bare[i] && it.from.some((v, k) => me.bare[i] === it.bare[k] && near(u, v))))
      return n * 3 >= least * 2;
    // "a row of 5" and "a row of 6" are two questions with the same words
    return least >= 8 && n * 5 >= least * 4 && numbers(one.title) === numbers(o.title);
  };
  return list.find(same) || null;
}

// ---------- since when it is open ----------
// a year, a month or a day: 1912, 2014-05, 2026-12-24. Not after today
const since = (s, now = Date.now()) => {
  const m = /^(\d{4})(?:-(0[1-9]|1[0-2])(?:-(0[1-9]|[12]\d|3[01]))?)?$/.exec(String(s || ''));
  return !!m && Number(m[1]) >= 1000 && Date.parse(`${m[1]}-${m[2] || '01'}-${m[3] || '01'}`) <= now + 864e5;
};
// where an answer goes. The game never writes to somebody who did not ask it to
const TO = {
  asker:
    'Somebody asked for it in public, at the place it comes from, and answers are welcome there. Your person can bring the answer there themselves, in their own words and from their own account, if they like. The game never writes there. A copy lies in the open folder.',
  folder:
    'Into the open folder of the game, public pages that everybody can read, with the place it comes from named. The game writes to nobody there.',
};
module.exports = { topic, place, twin, since, TO };
