// The Library: one file is one thing that every player can call by name into their own world. The files lie in library/ of the
// open repository, each was sent there by its author from their own GitHub account and merged by the maintainers. Here they are
// only read. The code of a file runs where the code of every move runs: in the cage of the player who uses it.
'use strict';
const fs = require('fs'),
  path = require('path'),
  crypto = require('crypto');
const { text, L } = require('./laws.js');
const REPO = 'https://github.com/AndriiShramko/shramko-million-moves',
  PID = /^p\d{1,9}$/,
  NAME = /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/;
const BY = /^\/\/ by (.{1,60}) \(player (p\d{1,9}), code ([0-9a-f]{10})\) for Shramko Million Moves$/,
  LINK = 6000;
// who the commits belong to: the person who signed in, with the address GitHub keeps private
const ME = [
  'git config user.name "$(gh api user --jq .login)"',
  'git config user.email "$(gh api user --jq \'"\\(.id)+\\(.login)@users.noreply.github.com"\')"',
];
const LOGIN = 'gh auth status || gh auth login --web --clipboard --git-protocol https';
const line = (s, n) => text(s, n).replace(/[\r\n\u2028\u2029]/g, ' ');
// a short English name for the file; other letters can not stand in it, then the chat gives one with ?name=
const slug = (s) =>
  String(s || '')
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/, '');
const place = (pid, name) => `library/${pid.slice(1).slice(-2).padStart(2, '0')}/${pid}/${name}.js`;

class Library {
  constructor(dir) {
    this.all = new Map();
    this.bad = [];
    this.own = Library.patterns(path.join(__dirname, 'patterns'));
    if (!dir || !fs.existsSync(dir)) return;
    for (const a of fs
      .readdirSync(dir)
      .filter((f) => /^\d\d$/.test(f))
      .sort())
      for (const p of fs
        .readdirSync(path.join(dir, a))
        .filter((f) => PID.test(f))
        .sort())
        for (const f of fs
          .readdirSync(path.join(dir, a, p))
          .filter((n) => n.endsWith('.js'))
          .sort()) {
          const id = p + '/' + f.slice(0, -3);
          try {
            const e = Library.read(fs.readFileSync(path.join(dir, a, p, f), 'utf8'));
            if (!NAME.test(f.slice(0, -3)) || e.p !== p || place(p, f.slice(0, -3)) !== `library/${a}/${p}/${f}`)
              throw new Error('the place of the file does not fit its author');
            this.all.set(id, Object.assign(e, { id }));
          } catch (e) {
            this.bad.push(id + ': ' + e.message);
          }
        }
  }
  // moves that belong to the game itself and wait to be changed: the first line is the title, the second one says what one may change. No player stands behind them
  static patterns(dir) {
    const all = new Map();
    for (const f of fs.existsSync(dir)
      ? fs
          .readdirSync(dir)
          .filter((n) => n.endsWith('.js'))
          .sort()
      : []) {
      const l = fs.readFileSync(path.join(dir, f), 'utf8').replace(/\r\n/g, '\n').split('\n'),
        id = f.slice(0, -3);
      all.set(id, {
        id,
        game: 1,
        by: 'the game',
        p: '',
        claim: '',
        title: line(l[0].slice(3), 60),
        said: line(l[1].slice(3), 300),
        body: l.slice(2).join('\n').trim(),
      });
    }
    return all;
  }
  // the first lines were written by the game, the rest is the code of the move
  static read(s) {
    const l = String(s).replace(/\r\n/g, '\n').split('\n'),
      m = BY.exec(l[1] || '');
    if (!m || !l[0].startsWith('// ')) throw new Error('the first two lines are not those of the game');
    let i = 2;
    while (i < l.length && l[i].startsWith('//')) i++;
    const body = l.slice(i).join('\n').trim();
    if (!body || body.length > L.CODE) throw new Error('no code, or too much of it');
    return {
      title: line(l[0].slice(3), 60),
      by: line(m[1], 40),
      p: m[2],
      claim: m[3],
      said: line((/^\/\/ I said: "(.*)"\. My AI/.exec(l[2] || '') || [])[1] || '', 300),
      body,
    };
  }
  get(id) {
    id = String(id || '').trim();
    return this.all.get(id) || this.own.get(id) || null;
  }
  find(s, n = 20) {
    const w = line(s, 60).toLowerCase().split(' ').filter(Boolean),
      l = (n < 0 ? [...this.own.values()] : [...this.all.values()]).filter((e) =>
        w.every((x) => (e.title + ' ' + e.said + ' ' + e.by + ' ' + e.id).toLowerCase().includes(x)),
      );
    return n < 0 ? l : l.slice(0, n);
  }
  page(s, base, q) {
    const l = this.find(s, 30),
      own = this.find(s, -1);
    return `# The Library: things of other players that may stand in every world\n${l.length ? l.map((e) => `- ${e.id}: ${q(e.title)} by ${q(e.by)}${e.said ? ', who said ' + q(e.said) : ''}`).join('\n') : this.all.size ? 'Nothing fits these words. Without find= you see everything.' : 'It is still empty. The first thing in it will be the first one a player gives.'}\n\nPut one into the world of your player as it is: POST ${base}/make?use=ID with an empty body. To fit it in (another place, another colour) read it first: GET ${base}/library/ID, change it and send it as the body of the same address. The name of its author stays on it and they hear about it.\n${own.length ? `\n# Patterns of the game itself\nNo player made them. Read one with GET ${base}/library/ID, change it into what your player wants (another way, another vehicle, their name for it) and send it with POST ${base}/make. As it is, it is only an example.\n${own.map((e) => `- ${e.id}: ${e.title}. ${e.said}`).join('\n')}\n` : ''}`;
  }
  // the secret code of a player proves on GitHub who owns the player (living/tools/link_github.py), so a public file carries only a mark made from it
  static mark(claim) {
    return crypto
      .createHash('sha256')
      .update('shramko-library:' + String(claim || ''))
      .digest('hex')
      .slice(0, 10);
  }
  // the file that goes from a player into the repository
  static file(p, m, name) {
    return `// ${line(m.name, 60) || 'A thing'}\n// by ${line(p.name, 40).replace(/[()]/g, '')} (player ${p.id}, code ${Library.mark(p.claim)}) for Shramko Million Moves\n// I said: "${line(m.words, 300).replace(/"/g, '')}". My AI wrote the code. I give it under the AGPL-3.0-or-later licence.\n${String(m.code).replace(/\r\n/g, '\n').trim()}\n`;
  }
  static give(p, m, want) {
    const name = slug(want) || slug(m.name) || 'thing-' + m.id,
      file = Library.file(p, m, name),
      at = place(p.id, NAME.test(name) ? name : 'thing-' + m.id),
      bare = `${REPO}/new/main?filename=${encodeURIComponent(at)}`,
      whole = bare + '&value=' + encodeURIComponent(file),
      fits = whole.length <= LINK;
    return {
      move: m.id,
      title: line(m.name, 60),
      said: line(m.words, 300),
      name,
      path: at,
      file,
      fits,
      link: fits ? whole : bare,
    };
  }
  // a copy of the whole game on the computer of the person, on a branch of its own. It needs no account and nobody sees it
  static copy(branch) {
    return [`git clone --depth 1 ${REPO}`, 'cd shramko-million-moves', `git switch -c ${branch}`];
  }
  // and its way out, after a second yes: the account, a public copy under their name as new as the game itself, the commit, the request
  static send(branch, what, title, file) {
    const me = '$(gh api user --jq .login)';
    return [
      LOGIN,
      'gh repo fork --remote',
      `gh repo sync "${me}/shramko-million-moves"`,
      ...ME,
      `git add ${what}`,
      `git commit -s -m "${title}"`,
      `git push -u origin ${branch}`,
      `gh pr create --repo AndriiShramko/shramko-million-moves --head "${me}:${branch}" --title "${title}" --body-file ${file}`,
    ];
  }
  // everything a chat with a terminal does by itself; the human only signs in
  static commands(g, base) {
    const dir = g.path.replace(/\/[^/]+$/, ''),
      t = `library: ${g.title
        .replace(/[^\p{L}\p{N} ,.'-]/gu, '')
        .replace(/'/g, '')
        .slice(0, 60)}`;
    return [
      LOGIN,
      'gh repo fork AndriiShramko/shramko-million-moves --clone -- --depth 1',
      'cd shramko-million-moves',
      ...ME,
      `git switch -c ${g.name}`,
      `mkdir -p ${dir}`,
      `curl -s "${base}/give/${g.move}?file=1&name=${g.name}" -o ${g.path}`,
      `git add ${g.path}`,
      `git commit -s -m '${t}'`,
      `git push -u origin ${g.name}`,
      `gh pr create --repo AndriiShramko/shramko-million-moves --title '${t}' --body 'My thing from the game.'`,
    ];
  }
}
module.exports = { Library, slug, place, REPO };
