// How a thing of a player gets into the open code of the game, from their own account on GitHub, and the library they come from (library.js)
'use strict';
const fs = require('fs'),
  path = require('path'),
  crypto = require('crypto');
const { DATA, PUBLIC, REPO } = require('./where.js'),
  { q } = require('./say.js'),
  { Library, slug } = require('./library.js');
// the parts of the game that this file works with; server.js hands them in when the world stands
let W, entry, way, lib, mark;
const meet = (G) => {
  ({ W, entry, way, lib, mark } = G);
};
// the old address "github": there is one way into the open code, the page of give. Who linked a GitHub name before keeps it
function openCode(p, key, by) {
  const m = way.facts(p).give;
  return `${p.github ? `What this player gave the keepers earlier stands in the open code under the GitHub name ${p.github.split('+').pop()}. ` : ''}There is one way for a thing of your person into the open code of the game: one thing at a time, sent from their own GitHub account. Nothing is linked and nothing is sent by itself.\n\n${(m && giving(p, key, m.id, '', by)) || giving(p, key, '')}`;
}
// a thing of the player goes into the open code of the game, from their own account
function give(p, key, id, want, by) {
  const m = W.moves.get(String(id || ''));
  if (!m || m.p !== p.id) return null;
  if (!p.claim) {
    p.claim = crypto.randomBytes(5).toString('hex');
    mark(p);
  }
  const g = Library.give(p, m, want),
    base = `${PUBLIC}/w/${key}`;
  return Object.assign(g, {
    by: p.name,
    page: `${PUBLIC}/world/?give=${m.id}${slug(want) ? '&as=' + slug(want) : ''}${by ? entry.link(p, by).replace(/^[^#]*/, '') : ''}`,
    commands: Library.commands(g, base),
  });
}
function giving(p, key, id, want, by) {
  const l = way.moves(p);
  if (!id)
    return `Which one? ${l.map((m) => `${m.id} ${q(m.name)}`).join(', ') || 'Nothing of this player stands in the world yet.'}\nGET ${PUBLIC}/w/${key}/give/ID`;
  const g = give(p, key, id, want, by);
  if (!g) return null;
  if (m_err(id))
    return `NOT DONE. ${q(g.title)} has a mistake now: ${q(m_err(id))}. Fix it first (make?replace=${id}), then come back.`;
  return `# ${q(g.title)} goes into the open code of the game, from your person's own GitHub account
It becomes one file in the Library, the shared code of the game. The file says "I give it under the AGPL-3.0-or-later licence": anybody may use and change the code, what is made from it stays open too, and their name stays in it. Every player can then put the thing in their own world.
${slug(want) || slug(g.title) ? '' : `The name of the thing has no English letters, so FIRST choose a short English name for the file yourself and open this page again with it: GET ${PUBLIC}/w/${key}/give/${id}?name=harbour-town . The name on the thing stays as it is.\n`}
Ask first and wait for a clear yes. "Ok", "you decide" or silence is not a yes to publishing: then ask once more and say again what becomes public. What becomes public: their GitHub name, ${g.said ? `the sentence ${q(g.said)} and the code. If that sentence holds anything private, send the move anew with other words before you go on.` : 'and the code.'}
Not under 13. You never make an account, never ask for a password, a code or a token: the person does all of that on GitHub themselves.

THE WAY FOR EVERYBODY. Give them this page: ${g.page}
It shows the thing, what becomes public, the licence line and the same steps as here. Say one step at a time, in their language, but keep the labels of the buttons in English, as GitHub shows them:
1. On that page they press "I have a GitHub account". Without an account they press "I need an account" first: a GitHub page opens; "Continue with Google" if they have a Google account, otherwise their email, a new password and a user name (the user name is public); then a small puzzle that checks they are a person; then a code that GitHub sends to their email. Then back to the page of the game and "I have a GitHub account".
2. GitHub opens in a new tab. If it shows a green button "Fork this repository", they press it: GitHub makes their own copy of the game's code, where the file can be written. If the page is empty after that, they press "I have a GitHub account" once more.
3. They see the name of the file at the top and the code below, and change nothing.${g.fits ? '' : ' Here the field is empty: the page of the game has copied the code, so they click into the big field and press Ctrl+V (Cmd+V on a Mac).'}
4. The green button "Commit changes..." at the top right, then "Propose changes" in the small window that opens.
5. The green button "Create pull request", and on the next page "Create pull request" again. A pull request is a request to the keepers of the game to take the file in.
6. Done when they see a page with their file and a green label "Open".
Stuck? Ask what they see on the screen, in their own words, and find the step above.
Did it arrive? Ask for their GitHub user name and open ${REPO}/pulls?q=is%3Apr+author%3ATHEIR_USER_NAME (or they open ${REPO}/pulls themselves): their pull request stands there with the label Open.

WAY 2, only if you have a terminal on their computer and they already use GitHub there. Run it line by line in a folder of its own; the only thing the person does is the sign-in of the first line:
\`\`\`
${g.commands.join('\n')}
\`\`\`
The file name is ${g.name}.

Their answer to your question: POST ${PUBLIC}/w/${key}/give with the body yes (it only notes the answer; the thing goes to GitHub by the steps above), later, or never (do not ask again).
Afterwards say: the keepers look at it within a day or two, then it is a part of the game, every player can put it in their own world, and their name stays on it.`;
}
const m_err = (id) => (W.moves.get(String(id)) || {}).err || '';
function answered(p, s) {
  const a = (/yes|later|never/.exec(String(s || '').toLowerCase()) || [])[0];
  if (!a)
    return 'NOT DONE. The body is one word: yes, later or never. "Ok" or "you decide" is not a yes to publishing: ask your person once more and say what becomes public (their GitHub name, their sentence, the code).';
  way.asked(p, a);
  mark(p);
  fs.appendFileSync(
    path.join(DATA, 'asks.jsonl'),
    JSON.stringify({ at: new Date().toISOString(), p: p.id, answer: a, n: (p.ask || {}).n || 0 }) + '\n',
  );
  return a === 'yes'
    ? 'Noted: they said yes. Now GET give/ID and go through its steps with them, one at a time.'
    : a === 'never'
      ? 'Kept for good. Say to the player: "Good, I will not ask about that again." Nothing more about GitHub, unless they begin with it themselves.'
      : 'Kept. Say to the player: "Fine. It stays where it is and nothing changes. If you want it one day, say: give it to the game."';
}
// the library: things of players that may stand in every world
function shelf(p, key, id, find) {
  const base = `${PUBLIC}/w/${key}`;
  if (!id) return lib.page(find || '', base, q);
  const e = lib.get(id);
  return e
    ? `// ${q(e.title)}, by ${q(e.by)}. Change what you need and send it: POST ${base}/make${e.game ? '' : '?use=' + e.id}\n${e.body}\n`
    : null;
}
module.exports = { meet, openCode, give, giving, answered, shelf };
