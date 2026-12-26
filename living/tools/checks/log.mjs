// What was run, when, on which state of the code, and what came of it. One line of JSON each, in work/checks/ of the main checkout, which git does not
// take: all the working copies of one computer write into the same file, so nothing is run twice that is green already.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, git, lines, whole } from './list.mjs';

const main = () => path.dirname(path.resolve(ROOT, git('rev-parse', '--git-common-dir').trim()));
export const FILE = process.env.MOVES_CHECKS_LOG || path.join(main(), 'work', 'checks', 'log.jsonl');
export const DIR = path.dirname(FILE);

export function rows() {
  if (!fs.existsSync(FILE)) return [];
  return lines(fs.readFileSync(FILE, 'utf8')).flatMap((l) => {
    try {
      return [JSON.parse(l)];
    } catch {
      return []; // a line that was cut off when the computer went down
    }
  });
}
export function write(row) {
  fs.mkdirSync(DIR, { recursive: true });
  const r = { at: new Date().toISOString(), ...row };
  fs.appendFileSync(FILE, JSON.stringify(r) + '\n');
  return r;
}

// the state of this checkout: tree is the content without the history, so a commit that only merged the same files counts as the same
export function state() {
  return {
    commit: git('rev-parse', '--short=12', 'HEAD').trim(),
    tree: git('rev-parse', 'HEAD^{tree}').trim().slice(0, 16),
    clean: !git('status', '--porcelain').trim(),
  };
}

export const runs = (all, name) => all.filter((r) => r.do === 'run' && r.name === name);

const paths = (check) => [...(check.about || []), ...(check.files || [])].map(whole);
// has anything that this check looks at changed between two commits? A commit nobody has here any more: yes
export function changed(from, to, check) {
  const ways = paths(check).flatMap((w) =>
    w.endsWith('/') ? [w] : [w, `:(glob)${w}.*`, `:(glob)${w}-*`, `:(glob)${w}/**`],
  );
  try {
    return !!git('diff', '--name-only', from, to, '--', ...ways).trim();
  } catch {
    return true;
  }
}

// the green run that still speaks for this state. What is always run whole wants the same content of everything; what belongs to a part of the code
// wants that part unchanged since
export function green(all, check, now) {
  const mine = runs(all, check.name).filter((r) => r.clean && !r.base);
  for (const r of mine.reverse()) {
    const same = r.tree === now.tree || (check.kind === 'part' && !changed(r.commit, now.commit, check));
    if (same) return r.ok ? r : null;
  }
  return null;
}

// red and green on the very same content: it shakes. Nobody runs it again until it is green: it is written down (check.mjs shaky) and repaired
export function shaky(all) {
  const open = new Map();
  for (const r of all) {
    if (r.do === 'repaired') open.delete(r.name);
    if (r.do === 'shaky') open.set(r.name, { ...(open.get(r.name) || {}), name: r.name, note: r.note, noted: r.at });
    if (r.do !== 'run' || !r.clean || r.base) continue;
    const key = r.name,
      was = open.get(key) || { name: key };
    if (!r.ok) open.set(key, { ...was, tree: r.tree, red: r.at, what: r.red || [] });
    else if (was.tree === r.tree && was.red) open.set(key, { ...was, green: r.at });
    else if (was.tree && !was.green) open.delete(key); // red, then the code was changed and it is green: that is what checks are for
  }
  return [...open.values()].filter((o) => o.green || o.noted);
}
// may a release trust the green of this check here? Not when it was red on the same content and nobody has said why
export const trusted = (all, name, now) =>
  !shaky(all).some((o) => o.name === name && o.tree === now.tree && o.green && !(o.noted > o.red));

export const releases = (all) => all.filter((r) => r.do === 'released');
// what stands at the players: the last release that this branch contains, else the main line
export function last(all) {
  const inside = (c) => {
    try {
      git('merge-base', '--is-ancestor', c, 'HEAD');
      return true;
    } catch {
      return false;
    }
  };
  const r = releases(all)
    .reverse()
    .find((x) => inside(x.commit));
  if (r) return r.commit;
  for (const b of ['origin/main', 'main'])
    try {
      return git('merge-base', b, 'HEAD').trim().slice(0, 12);
    } catch {
      continue;
    }
  return git('rev-list', '--max-parents=0', 'HEAD').trim().split('\n')[0];
}

// which rare checks have waited long enough, the longest first
export function due(all, checks, now = Date.now()) {
  return checks
    .filter((c) => c.kind === 'rare')
    .map((c) => {
      const r = runs(all, c.name).at(-1),
        days = r ? (now - Date.parse(r.at)) / 864e5 : Infinity,
        since = releases(all).filter((x) => !r || x.at > r.at).length,
        late = Math.max(days / (c.every.days || Infinity), r ? since / (c.every.releases || Infinity) : Infinity);
      return { check: c, last: r, days, since, late };
    })
    .sort((a, b) => b.late - a.late);
}
