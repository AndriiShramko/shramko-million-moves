// What for what. The map of the game (docs/mechanics.md: what a player does, gets or pays, and why) and the way a change of it is
// thought through (the skill change-the-mechanics), for the AI of a player. Both are read from their files, so the game says
// exactly what the repository says. On the hub deploy/world.sh lays them into living/docs/.
'use strict';
const fs = require('fs'),
  path = require('path'),
  { REPO } = require('./library.js');
const HERE = path.join(__dirname, '..'),
  first = (l) => {
    for (const f of l)
      try {
        return fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
      } catch (e) {
        void e;
      }
    return '';
  };
const MAP = first([path.join(HERE, '..', 'docs', 'mechanics.md'), path.join(HERE, 'docs', 'mechanics.md')]);
const SKILL = first([
  path.join(HERE, '..', '.claude', 'skills', 'change-the-mechanics', 'SKILL.md'),
  path.join(HERE, 'docs', 'change-the-mechanics.md'),
])
  .replace(/^---\n[\s\S]*?\n---\n/, '')
  .trim();
// short names a person uses, and the words that mean the same
const ID = {
  'Thanks and sorry': 'thanks',
  'Building in other worlds': 'building',
  'Friends and closed doors': 'friends',
  'Own rules of a world': 'rules',
  'Real problems': 'problems',
  'Tasks of the game': 'tasks',
  'The Library': 'library',
  'Drones and tracks': 'drones',
  'Taking back and the bin': 'taking-back',
  'Animals, cars and what flies': 'animals',
  'The answer lives': 'answers',
  'A world that grows': 'land',
  'Problems of people': 'people',
};
const ALSO = {
  bin: 'taking-back',
  back: 'taking-back',
  undo: 'taking-back',
  permission: 'building',
  giant: 'building',
  sorry: 'thanks',
  letter: 'thanks',
  flower: 'thanks',
  task: 'problems',
  answer: 'answers',
  field: 'land',
  record: 'problems',
  trouble: 'problems',
  board: 'problems',
  tower: 'problems',
  step: 'problems',
  result: 'problems',
  report: 'problems',
  fly: 'drones',
  track: 'drones',
  wall: 'force',
  fight: 'force',
  money: 'coins',
  pay: 'coins',
  table: 'fame',
  law: 'rules',
  github: 'library',
  issue: 'tasks',
  fault: 'tasks',
  bug: 'tasks',
  change: 'tasks',
  door: 'friends',
  car: 'animals',
  cat: 'animals',
  dog: 'animals',
  hare: 'animals',
  bird: 'animals',
  plane: 'animals',
  paraglider: 'animals',
  stake: 'people',
  lantern: 'people',
};

// a part is a heading with a table under it; the places in the code are the words in backticks of the fourth cell
function parse(md) {
  const parts = [],
    rest = Object.create(null);
  for (const s of String(md)
    .split(/\n(?=## )/)
    .slice(1)) {
    const name = s.slice(3, s.indexOf('\n')).trim(),
      l = s.split('\n').slice(1),
      rows = l
        .filter((r) => r.startsWith('| '))
        .slice(1)
        .map((r) => r.split(' | ').map((c) => c.replace(/^\| | \|$/g, '').trim()))
        .map(([what, get, why, code, own]) => ({
          do: what || '',
          get: get || '',
          why: why || '',
          places: [...(code || '').matchAll(/`([^`]+)`/g)].map((m) => m[1]),
          own: own || '',
        }));
    if (rows.length)
      parts.push({
        id: ID[name] || name.toLowerCase(),
        name,
        about: l
          .filter((r) => r.trim() && !r.startsWith('|'))
          .join(' ')
          .trim(),
        rows,
      });
    else rest[name] = l.join('\n').trim();
  }
  return { parts, open: rest['What we are not sure about'] || '', fixed: rest['What stays as it is, and why'] || '' };
}
const { parts, open, fixed } = parse(MAP),
  LOST = `The map does not lie on this server. It is here: ${REPO}/blob/main/docs/mechanics.md`;
const list = () =>
  parts
    .map(
      (p) =>
        `- ${p.id}: ${p.rows
          .slice(0, 3)
          .map((r) => r.do.replace(/:.*/, '').toLowerCase())
          .join('; ')}${p.rows.length > 3 ? '; ...' : ''}`,
    )
    .join('\n');
// a part by its name, by a piece of it, or by a word that means the same
function part(s) {
  const w = String(s || '')
    .toLowerCase()
    .replace(/[^a-z -]/g, '')
    .replace(/^the /, '')
    .trim();
  if (w.length < 3) return null;
  const one = w.replace(/s$/, ''),
    by = (id) => parts.find((p) => p.id === id) || null;
  return (
    by(w) ||
    parts.find((p) => p.name.toLowerCase() === w || p.id.startsWith(one)) ||
    (Object.prototype.hasOwnProperty.call(ALSO, one) ? by(ALSO[one]) : null) ||
    parts.find((p) =>
      p.name
        .toLowerCase()
        .split(' ')
        .some((x) => x.length > 3 && x.startsWith(one)),
    ) ||
    null
  );
}
const asked = 'Say it in your own words and in their language, only what they asked, never the whole page.';
function front(base) {
  return !parts.length
    ? LOST
    : `# What for what: the map of the game. For you, the AI. ${asked}
What do I get for it, why does this cost, can it be done another way? GET ${base}/mechanics/PART (tool mechanics with part) has what one does, gets or pays, why, and whether one can do it another way in the own world:
${list()}
- open: what the makers themselves are not sure about
- fixed: what stays as it is, and why

They say "it would be better if", "why only", "that is unfair", "I would do it differently"? Do not defend the game. Say in two sentences what for what it is now, ask what they would do, and offer to build it together: GET ${base}/mechanics/change (part: change) leads you both, from the idea to a pull request under their own name. A yes is enough to begin.`;
}
function page(s, base) {
  const w = String(s || '')
    .toLowerCase()
    .trim();
  if (!parts.length) return LOST;
  if (w === 'change') return change(base);
  if (w === 'open')
    return `# What the makers are not sure about. ${asked}\n${open}\n\nYour person has an answer? GET ${base}/mechanics/change`;
  if (w === 'fixed') return `# What stays as it is, and why. ${asked}\n${fixed}`;
  const p = part(s);
  if (!p) return null;
  return `# ${p.name}: what for what. ${asked}\n${p.about ? p.about + '\n' : ''}\n${p.rows.map((r) => `- ${r.do}\n  get or pay: ${r.get}\n  why: ${r.why}\n  another way in their own world: ${r.own}\n  in the code: ${r.places.join(' ; ')}`).join('\n')}\n\nThey would do it differently? Do not defend the game: ask what they would do. Their own world can do it: build it there today. For everybody: GET ${base}/mechanics/change , and POST ${base}/wish?part=${p.id} writes the idea down.`;
}
const none = (s) =>
  `The map has no part "${String(s || '')
    .replace(/[^\w -]/g, '')
    .slice(0, 40)}". It has:\n${list()}\n- open, fixed, change`;
function change(base) {
  return !SKILL
    ? LOST
    : `# A change of the game, thought through with your person. For you, the AI: one question at a time, in their language.
In the game: GET ${base}/mechanics/PART has the numbers of today. As soon as the idea is clear, write it down, before any code: POST ${base}/wish?part=PART (tool wish with part), plain text in English, first line a title, below it what for what now, what for what then, and for whom. GET ${base}/wish/NUMBER then has the ways to GitHub: a suggestion, or your own copy of the code with the commands. No terminal on their computer? Go through 1 to 3, try it in their own world, and send the suggestion.

The files named below are in the open code: ${REPO}

${SKILL}`;
}
module.exports = { parse, parts, part, list, none, front, page, change };
