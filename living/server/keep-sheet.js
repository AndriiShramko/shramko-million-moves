// One find as a keeper sees it (keep-found.js): at most twelve lines, and in them every word that goes into the repository or stands in the game.
// Nothing is left out in silence. What somebody else wrote stands in quotes, so that it is never taken for a line of this tool, and an address
// is shown as its host. words(f) are the same words for the scanner, which reads them first.
'use strict';
const { JUDGE } = require('./problems/terms.js');
const { text, visible } = require('./laws.js');

const LONG = 900; // more than any part of a card can have (problems.js, SIZE)

const cut = (s, n) => (s.length > n ? `${s.slice(0, n)} ... and ${s.length - n} letters more` : s);
const q = (s) =>
  JSON.stringify(
    cut(
      text(String(s || ''), 4000)
        .replace(/\s+/g, ' ')
        .trim(),
      LONG,
    ),
  );
const all = (l) => l.map(q).join(', ');
const hosts = (c) => [...new Set((c.links || []).filter((l) => l.url !== c.found.url).map((l) => l.host))];

// f: what the check gives (check-found.js, pull), and with it n, by: the pull request and its account, also: others with the same find,
// names, said: what its commits bring into the history (keep-found.js, history)
function sheet(f, i) {
  const c = f.card,
    { said = [], doubts = [], own = '', tongues = [] } = f.fact;
  const steps = (c.steps || []).map(
    (s, k) => `${k + 1}) ${q(s.what)}${s.out ? ` gives ${q(s.out)}` : ''}, ${s.min} min, ${q(s.by)}`,
  );
  const think = [...doubts.map(q), ...(f.also || []).map((p) => `the same find lies in #${p.n} by ${q(p.by)} too`)];
  const inside = [
    own && `in their own words ${q(own)}`,
    tongues.length && `in ${all(tongues)}, read by the same two`,
  ].filter(Boolean);
  return [
    `${i}. ${f.id} ${q(c.title)}  #${f.n} by ${q(f.by)}, found by ${q(f.finder.name)}`,
    `   nobody knows: ${q(c.wrong)}`,
    `   whom it helps: ${q(c.who)}`,
    c.known ? `   tried already: ${q(c.known)}` : '',
    `   solved when: ${q(c.solved)}; ${JUDGE[c.by].split(':')[0]}`,
    steps.length ? `   steps: ${steps.join('; ')}` : '',
    `   from ${q(c.found.host)}, open since ${c.found.since}${hosts(c).length ? `; more links to ${all(hosts(c))}` : ''}`,
    `   the two said: ${said.map((x) => (x ? q(x) : 'yes')).join(' and ')}`,
    inside.length ? `   in the game also ${inside.join(', and ')}` : '',
    `   into the history go ${all(f.names || [])}${(f.said || []).length ? ` with the text ${all(f.said)}` : ''}`,
    think.length ? `   THINK ABOUT: ${think.join('; ')}` : '',
  ]
    .filter(Boolean)
    .map(visible);
}

function words(f) {
  const c = f.card,
    { said = [], doubts = [], own = '', tongues = [] } = f.fact;
  const l = [c.title, c.wrong, c.who, c.known, c.solved, ...(c.steps || []).flatMap((s) => [s.what, s.out, s.by])];
  l.push(
    c.found.url,
    ...(c.links || []).map((x) => x.url),
    f.by,
    f.finder.name,
    ...(f.names || []),
    ...(f.said || []),
    ...(f.also || []).map((p) => p.by),
  );
  return [...l, ...said, own, ...tongues, ...doubts].filter(Boolean).join('\n');
}

module.exports = { sheet, words };
