// The checks of the game, all of them in one place. docs/testing.md says when which.
//   node living/tools/check.mjs commit            before every commit, under a minute
//   node living/tools/check.mjs release           before every release: commit, the whole suite, and what belongs to the changed parts
//   node living/tools/check.mjs live [address]    right after a release, on the running game
//   node living/tools/check.mjs rare              the two rare ones that have waited longest;  due: which ones wait
//   node living/tools/check.mjs for <files>       what to run for a changed file; without files: for all you have changed
//   node living/tools/check.mjs run <names>       these ones;  list: all of them, each with a sentence
//   node living/tools/check.mjs functions         what the game can do, and which check speaks of it (--page FILE [ru] for people)
//   node living/tools/check.mjs log               the last runs, what shakes, who found what
//   ... found people|check "what was wrong" [check that sees it now]     shaky <check> "why"     repaired <check>
//   ... done <check> green|red "what was seen"    for a check that a person or a fresh AI made
//   ... released world|site       written by the release scripts           share: deals the suite out by its measured times
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { ROOT, checks, covers, forFile, git, inSuite, lines, named, whole } from './checks/list.mjs';
import * as log from './checks/log.mjs';
import { many } from './checks/run.mjs';
import { share } from './checks/suite.mjs';

const words = process.argv.slice(2),
  [what = 'help', ...rest] = words.some((a) => /^(--help|-h)$/.test(a)) ? ['help'] : words,
  flags = rest.filter((a) => a.startsWith('--')),
  args = rest.filter((a) => !a.startsWith('--')),
  say = console.log,
  day = (at) => at.slice(0, 16).replace('T', ' '),
  short = (o) => (o || '').trim().split('\n').slice(-14).join('\n').slice(-1800).replace(/^/gm, '      ');
const stop = (text) => {
  console.error(text);
  process.exit(2);
};
// a word that nobody knows starts nothing: a release run takes minutes and the whole computer
const FLAGS = { release: ['--gate'], functions: ['--check', '--holes', '--page'] },
  strange =
    flags.find((f) => !(FLAGS[what] || []).includes(f)) ||
    (/^(commit|release|rare|due|list|log|share)$/.test(what) && args[0]);
if (strange) stop(`"${what}" knows no "${strange}". node living/tools/check.mjs help`);
const the = (name) => named(name) || stop(`There is no check "${name}". node living/tools/check.mjs list`);

// runs them, a line for each, every one into the log. What this computer cannot do is said and never counts as green
async function go(list, { base = '', now = log.state(), more = [] } = {}) {
  const t = Date.now(),
    red = [],
    missing = [];
  await many(
    list,
    (c, r) => {
      if (r.skipped) {
        missing.push(c);
        return say(`  --   ${c.name}: not made here, it needs ${r.skipped.join(' and ')}`);
      }
      log.write({
        do: 'run',
        name: c.name,
        kind: c.kind,
        ok: r.ok,
        seconds: r.seconds,
        ...now,
        ...(base ? { base } : {}),
        ...(r.count ? { count: r.count, parts: r.parts } : {}),
        ...(r.red ? { red: r.red } : {}),
      });
      say(
        `  ${r.ok ? 'ok ' : 'RED'}  ${c.name}  ${r.seconds} s${r.count ? `, ${r.count} checks, parts ${r.parts.join(' ')} s` : ''}${r.ok ? '' : `   ${c.proves}`}`,
      );
      if (!r.ok) {
        red.push(c);
        for (const x of r.red || []) say(`      ${x}`);
        say(short(r.out));
      }
    },
    { base, more },
  );
  return { red, missing, seconds: Math.round((Date.now() - t) / 1000) };
}
const kind = (k) => checks().filter((c) => c.kind === k);

async function commit() {
  const r = await go(kind('commit'));
  say(
    r.red.length
      ? `RED: ${r.red.map((c) => c.name).join(', ')}. No commit before it is green.`
      : `green in ${r.seconds} s: commit`,
  );
  return r.red.length ? 1 : 0;
}

// the gate of the release scripts. What is green already for this very content is not run again; what was red on it and is green now shakes
async function release(gate) {
  const now = log.state();
  if (gate && !now.clean)
    stop('REFUSED: the folder is not clean, so nobody could say later what was checked. Commit first.');
  if (!now.clean) say('The folder is not clean: this run tells you something, but it opens no release.');
  const all = log.rows(),
    from = log.last(all),
    parts = kind('part').filter(
      (c) => log.changed(from, now.commit, c) || (!now.clean && touched().some((f) => looksAt(c, f))),
    ),
    want = [...kind('commit'), ...kind('release'), ...parts],
    shakes = want.filter((c) => now.clean && !log.trusted(all, c.name, now));
  say(
    `${now.commit}, since the last release (${from}) changed: ${parts.map((c) => c.name).join(', ') || 'no part with checks of its own'}`,
  );
  const red = [...shakes],
    todo = [];
  for (const c of shakes)
    say(
      `  RED  ${c.name} was red and then green on this same content: it shakes. Find out why, then: check.mjs shaky ${c.name} "why"`,
    );
  for (const c of want.filter((x) => !shakes.includes(x))) {
    const g = now.clean && log.green(all, c, now);
    if (g) say(`  ok   ${c.name}  green already ${day(g.at)} (${g.commit})`);
    else todo.push(c);
  }
  const r = await go(todo, { now });
  red.push(...r.red);
  const after = log.rows();
  for (const c of todo) if (now.clean && !red.includes(c) && !log.trusted(after, c.name, now)) red.push(c);
  if (!red.length) await rare(2, now);
  if (red.length) say(`RED: ${red.map((c) => c.name).join(', ')}. No release.`);
  else if (r.missing.length) say(`Green, but not made here: ${r.missing.map((c) => c.name).join(', ')}.`);
  else say(`green in ${r.seconds} s: release`);
  return red.length || (gate && r.missing.length) ? 1 : 0;
}
const touched = () => lines(git('status', '--porcelain')).map((l) => l.slice(3).replace(/^.* -> /, ''));
const looksAt = (c, f) => [...(c.about || []), ...(c.files || [])].some((w) => covers(w, f));

// rare ones that are due and that a computer can do by itself. Red shuts nothing unless it hurts people; it becomes a line among the known faults
async function rare(most, now = log.state(), force = false) {
  const list = log
    .due(log.rows(), checks())
    .filter(
      (d) => d.check.run && !(d.check.needs || []).includes('person') && (force || (d.late >= 1 && !d.check.slow)),
    )
    .slice(0, most)
    .map((d) => d.check);
  if (!list.length) return 0;
  say(`rare, waited longest: ${list.map((c) => c.name).join(', ')}`);
  const r = await go(list, { now }),
    hurts = r.red.filter((c) => c.hurts);
  if (r.red.length)
    say(
      `Rare and red: ${r.red.map((c) => c.name).join(', ')}. Write it down (check.mjs found check "...") and among the known faults.`,
    );
  if (hurts.length) say(`${hurts.map((c) => c.name).join(', ')} hurts people: no release.`);
  return hurts.length;
}
function due() {
  for (const d of log.due(log.rows(), checks())) {
    const e = d.check.every,
      every = [e.days && `${e.days} days`, e.releases && `${e.releases} releases`].filter(Boolean).join(' or '),
      ago = d.last
        ? `${d.last.ok ? 'green' : 'RED'} ${day(d.last.at)}, ${Math.floor(d.days)} days and ${d.since} releases ago`
        : 'never made';
    say(
      `${d.late >= 1 ? 'DUE  ' : 'later'}  ${d.check.name}: ${ago}; every ${every}${(d.check.needs || []).includes('person') ? '; by a person or a fresh AI: ' + d.check.how : ''}`,
    );
  }
}

async function live() {
  const base = (args[0] || process.env.MOVES_LIVE || 'https://moves.flyreelstudio.eu').replace(/\/$/, ''),
    r = await go(kind('live'), { base });
  say(
    r.red.length
      ? `RED on ${base}: ${r.red.map((c) => c.name).join(', ')}. Repair it now or roll back.`
      : `${base} is well, ${r.seconds} s`,
  );
  return r.red.length ? 1 : 0;
}

function forFiles() {
  const list = (
    args.length
      ? args
      : [...new Set([...touched(), ...lines(git('diff', '--name-only', log.last(log.rows()), 'HEAD'))])]
  ).map((f) =>
    path.isAbsolute(f) ? path.relative(ROOT, f).replace(/\\/g, '/') : whole(f.replace(/\\/g, '/').replace(/^\.\//, '')),
  );
  if (!list.length) return say('Nothing is changed.');
  const asked = new Map();
  for (const f of list)
    for (const c of forFile(f)) {
      if (!asked.has(c.name)) asked.set(c.name, { c, files: [] });
      asked.get(c.name).files.push(f);
    }
  say('While you work, for what you changed:');
  for (const { c, files } of asked.values()) {
    const cmd = c.name.startsWith('suite/') ? c.run : `node living/tools/check.mjs run ${c.name}`;
    say(
      `  ${cmd}\n      ${c.proves}${list.length > 1 ? `  (${files.slice(0, 3).join(', ')}${files.length > 3 ? ' ...' : ''})` : ''}`,
    );
  }
  if (!asked.size) say('  no check speaks of it');
  say('Before the commit:   node living/tools/check.mjs commit');
  say('Before a release:    node living/tools/check.mjs release');
}

function list() {
  for (const k of ['commit', 'release', 'part', 'live', 'rare']) {
    say(`${k}:`);
    for (const c of kind(k))
      say(`  ${c.name}  (${c.seconds} s${(c.needs || []).length ? ', needs ' + c.needs.join(', ') : ''})  ${c.proves}`);
    if (k === 'release') for (const c of inSuite()) say(`    ${c.name}  ${c.proves}`);
  }
}

function history() {
  const all = log.rows(),
    found = all.filter((r) => r.do === 'found'),
    by = (who) => found.filter((r) => r.by === who).length;
  for (const r of all.slice(-25))
    say(
      r.do === 'run'
        ? `${day(r.at)}  ${r.ok ? 'ok ' : 'RED'}  ${r.name}  ${r.seconds} s  ${r.commit}${r.clean ? '' : ' and changes'}${r.base ? ' ' + r.base : ''}${r.red ? '  ' + r.red.join('; ').slice(0, 160) : ''}`
        : `${day(r.at)}  ${r.do}  ${[r.by, r.name, r.what, r.note, r.commit].filter(Boolean).join('  ')}`,
    );
  const s = log.shaky(all);
  if (s.length)
    say(`\nshaky: ${s.map((o) => `${o.name}${o.note ? ` (${o.note})` : ', nobody has said why'}`).join('; ')}`);
  say(`\nfaults found by people: ${by('people')}, by checks: ${by('check')}`);
  const names = new Set(checks().map((c) => c.name));
  for (const n of names) {
    const reds = log.runs(all, n).filter((r) => !r.ok).length,
      c = the(n);
    if (c.kind === 'rare' && reds > 1)
      say(`${n} is rare and was red ${reds} times: let it move up to the obligatory ones`);
  }
}

// a fresh copy of the repository has none of the packages yet
const PACKAGES = ['server', 'tools'].filter((d) => !fs.existsSync(path.join(ROOT, 'living', d, 'node_modules')));

async function main() {
  // before anything is written down: a red that only an old Node made would hold up the release later
  const old = createRequire(import.meta.url)('../server/where.js').old();
  if (old) stop(old);
  const now = log.state();
  if (/^(commit|release|run|rare)$/.test(what) && PACKAGES.length)
    stop(`First, once: ${PACKAGES.map((d) => `npm ci --ignore-scripts --prefix living/${d}`).join('; ')}`);
  switch (what) {
    case 'commit':
      return commit();
    case 'release':
      return release(flags.includes('--gate'));
    case 'live':
      return live();
    case 'rare':
      return rare(2, now, true);
    case 'due':
      return due();
    case 'run': {
      const r = await go(args.length ? args.map(the) : stop('Which ones? node living/tools/check.mjs list'), {
        base: process.env.MOVES_LIVE || 'https://moves.flyreelstudio.eu',
      });
      return r.red.length || r.missing.length ? 1 : 0;
    }
    case 'for':
      return forFiles();
    case 'list':
      return list();
    case 'functions':
      return (await import('./checks/functions.mjs')).show(flags, args);
    case 'log':
      return history();
    case 'share':
      return say(`the four parts should now take ${share().join(' ')} s`);
    case 'found':
      if (!/^(people|check)$/.test(args[0]) || !args[1])
        stop('found people|check "what was wrong" [the check that sees it now]');
      log.write({
        do: 'found',
        by: args[0],
        what: args[1],
        ...(args[2] ? { name: the(args[2]).name } : {}),
        commit: now.commit,
      });
      return say(
        args[2]
          ? 'written down'
          : 'written down. Which check should have seen it? Make it, see it red without the repair, and name it here',
      );
    case 'shaky':
      if (!args[1]) stop('shaky <check> "what makes it shake, or what you are doing about it"');
      log.write({ do: 'shaky', name: the(args[0]).name, note: args[1], commit: now.commit });
      return say('written down; when it is repaired: check.mjs repaired ' + args[0]);
    case 'repaired':
      log.write({ do: 'repaired', name: the(args[0]).name, commit: now.commit });
      return say('written down');
    case 'done':
      if (!/^(green|red)$/.test(args[1]) || !args[2]) stop('done <check> green|red "what was seen"');
      log.write({
        do: 'run',
        name: the(args[0]).name,
        kind: the(args[0]).kind,
        ok: args[1] === 'green',
        seconds: 0,
        note: args[2],
        ...now,
      });
      return say('written down');
    case 'released':
      log.write({ do: 'released', what: args[0] || 'world', commit: now.commit, tree: now.tree });
      return say(`released ${now.commit}. Now: node living/tools/check.mjs live`);
    default:
      say(
        lines(fs.readFileSync(new URL(import.meta.url), 'utf8'))
          .filter((l) => l.startsWith('//'))
          .map((l) => l.slice(3))
          .join('\n'),
      );
      return what === 'help' ? 0 : 2;
  }
}
process.exitCode = (await main()) || 0;
