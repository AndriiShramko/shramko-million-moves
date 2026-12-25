// The folder of a problem in the open repository: problems/r12-which-day-are-the-bins/ with the card as README.md and one file for every
// result that somebody gave, each sent by its author from their own GitHub account. Here the files are written for the players and the names
// of those that a keeper has merged are read, never what stands in them. The way to GitHub is the same as in the Library (library.js).
'use strict';
const fs = require('fs'),
  path = require('path'),
  { Library, slug, REPO } = require('./library.js'),
  { DIR, FILE, KINDS, headOf, cardOf } = require('./check-problems.js');
const FITS = 6000,
  JUDGED = {
    count: 'a program can count it, and one more player has to get the same',
    asker: 'whoever brought it tries it and says "this helps"',
    repeat: 'two other players have to get the same',
    official: 'a place outside the game says so',
  };
// words of a player inside a page of GitHub: they stay words
const md = (s) => String(s || '').replace(/[\\`*_{}[\]<>#|!~@]/g, (c) => (c === '@' ? '(at)' : '\\' + c)),
  url = (l) => `<${String(l.url).replace(/[<>\s]/g, encodeURIComponent)}>`;

class Folder {
  // dir: the folder problems/ beside the game, may be missing
  constructor(dir) {
    this.dirs = new Map();
    this.files = new Map();
    if (!dir || !fs.existsSync(dir)) return;
    for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
      const m = d.isDirectory() && DIR.exec(d.name);
      if (!m) continue;
      const id = 'r' + m[1];
      this.dirs.set(id, d.name);
      for (const f of fs.readdirSync(path.join(dir, d.name))) {
        const n = FILE.exec(f);
        if (n) this.files.set(`${id}/${n[2]}`, f);
        else if (f === 'README.md') this.files.set(id, f);
      }
    }
  }
  // the page of the folder or of the file of one result, once a keeper has merged it
  url(id, n) {
    const f = this.files.get(n === undefined ? id : `${id}/${n}`);
    return f
      ? `${REPO}/blob/main/problems/${this.dirs.get(id)}/${f}`
      : n === undefined && this.dirs.has(id)
        ? `${REPO}/tree/main/problems/${this.dirs.get(id)}`
        : undefined;
  }
  // the name of the folder never changes again, once it was given (r.dir)
  name(r, title) {
    return this.dirs.get(r.id) || r.dir || `${r.id}-${slug(title).slice(0, 40).replace(/-+$/, '') || 'problem'}`;
  }
  card(s, p) {
    const c = s.card,
      l = [
        `# ${md(c.title)}`,
        '',
        cardOf(s.id, p),
        '',
        `**What is wrong.** ${md(c.wrong)}`,
        '',
        `**Who is helped.** ${md(c.who)}`,
        '',
        `**Solved when.** ${md(c.solved)} (Who says so: ${JUDGED[c.by] || JUDGED.repeat}.)`,
      ];
    if (c.known) l.push('', `**Known already.** ${md(c.known)}`);
    for (const e of c.links || []) l.push('', `- ${url(e)}`);
    if (c.own) l.push('', `In their own words: ${md(c.own)}`);
    l.push('', '## Small steps', '');
    for (const x of s.steps)
      l.push(
        `${x.n}. ${md(x.what)} About ${x.min} minutes, for ${md(x.by)}.${x.out ? ` What comes out: ${md(x.out)}.` : ''}`,
      );
    l.push(
      '',
      '## How to help',
      '',
      `Say to your AI: "Let us help with the problem ${s.id} of Million Moves", or open the board in the world: <https://moves.flyreelstudio.eu/world/?problem=${s.id}>. Files that come out of it lie beside this one.`,
      '',
    );
    return l.join('\n');
  }
  // the file of a result as the game knows it: words and links
  words(s, x, p) {
    return [
      headOf(s.id, x.n, 'md', p),
      '',
      `To the step: ${md((s.steps.find((e) => e.n === x.s) || {}).what || '')}`,
      '',
      md(x.text).replace(/\n/g, '  \n'),
      ...x.links.flatMap((e) => ['', `- ${url(e)}`]),
      '',
    ].join('\n');
  }
  head(s, x, ext, p) {
    return headOf(s.id, x.n, Object.hasOwn(KINDS, String(ext)) ? ext : 'md', p) + '\n';
  }
  // what the page with the steps (?give=r12, ?give=r12_15) and the commands need
  gift(r, s, x, p) {
    const dir = `problems/${this.name(r, s.card.title)}`,
      at = x ? `${dir}/${p.id}-${x.n}.md` : `${dir}/README.md`,
      file = x ? this.words(s, x, p) : this.card(s, p),
      bare = `${REPO}/new/main?filename=${encodeURIComponent(at)}`,
      whole = `${bare}&value=${encodeURIComponent(file)}`,
      fits = whole.length <= FITS;
    return {
      problem: s.id,
      n: x ? x.n : undefined,
      title: s.card.title,
      dir,
      path: at,
      file,
      fits,
      link: fits ? whole : bare,
      licence: 'CC0',
      done: this.url(s.id, x ? x.n : undefined),
    };
  }
  // everything a chat with a terminal does by itself; the human only signs in
  commands(g, base) {
    const branch = g.path
        .replace(/^problems\/|\.(?:md|json)$/g, '')
        .replace(/[^a-z0-9]+/gi, '-')
        .toLowerCase()
        .slice(0, 60),
      c = Library.commands({ path: g.path, title: 'x', move: 'x', name: branch }, base),
      t = `problems: ${g.problem}${g.n ? `, result ${g.n}` : ''}`;
    return c.map((l) =>
      l.startsWith('curl ')
        ? `curl -s "${base}/problem/${g.problem}/give${g.n ? '/' + g.n : ''}?file=1" -o ${g.path}`
        : l.startsWith('git commit')
          ? `git commit -s -m '${t}'`
          : l.startsWith('gh pr create')
            ? `gh pr create --repo AndriiShramko/shramko-million-moves --title '${t}' --body 'From the game: ${g.n ? 'what came out of a step' : 'a problem that somebody should solve'}.'`
            : l,
    );
  }
}
module.exports = { Folder };
