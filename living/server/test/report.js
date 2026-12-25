// What a run of the checks says. The log of a run on GitHub opens only for people who are logged in, an annotation is public. So there every red
// check is an annotation too, with its name and its first lines, and a check that was red beside the others is made once more alone: green then, it
// is called shaky and does not turn the pull request of a stranger red; red twice is red. Anywhere else nothing of this is said or done.
'use strict';
const assert = require('assert');

// what GitHub reads as the end of a command, or of its title, must not stand in a text
const text = (s) => String(s).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
const title = (s) => text(s).replace(/:/g, '%3A').replace(/,/g, '%2C');
const first = (s) => String(s).split('\n').slice(0, 8).join('\n').slice(0, 900);
// GitHub shows ten annotations of a kind for a step: the last one names all that are left
const MOST = 10;

class Report {
  constructor(github = process.env.GITHUB_ACTIONS === 'true', say = console.log) {
    Object.assign(this, { github, say, red: [], shaky: [], times: [] });
  }

  // again(test): makes the check once more, alone or with those of its group that it builds on; null where that cannot be
  async one(name, f, again) {
    const t = Date.now();
    try {
      await f();
      this.say('ok  ', name, Date.now() - t + ' ms');
    } catch (e) {
      this.red.push({ name, why: (e && e.message) || String(e), again });
      this.say('FAIL', name, '\n     ', e && e.message);
    }
    this.times.push([Date.now() - t, name]);
  }

  // when nothing else runs any more, and while the server still does
  async twice() {
    if (!this.github) return;
    const made = new Map();
    for (const r of this.red) {
      if (!r.again) continue;
      if (!made.has(r.again)) {
        const green = new Set();
        made.set(r.again, green);
        try {
          await r.again(async (name, f) => {
            try {
              await f();
              green.add(name);
            } catch (e) {
              this.say('RED AGAIN', name, '\n     ', e && e.message);
            }
          });
        } catch (e) {
          this.say('RED AGAIN, the whole group', '\n     ', e && e.message);
        }
      }
      if (made.get(r.again).has(r.name)) this.shaky.push(r);
    }
    this.red = this.red.filter((r) => !this.shaky.includes(r));
  }

  // how many are red
  end() {
    if (this.github) {
      this.tell('error', this.red, (r) => r.name);
      this.tell('warning', this.shaky, (r) => 'shaky, green when made again alone: ' + r.name);
      const slow = [...this.times].sort((a, b) => b[0] - a[0]).slice(0, 10);
      if (slow.length)
        this.say('::notice title=the slowest checks::' + text(slow.map(([ms, n]) => `${ms} ms ${n}`).join('\n')));
    }
    this.say(this.red.length ? this.red.length + ' FAILED' : 'all checks passed');
    return this.red.length;
  }
  tell(kind, list, name) {
    const own = list.length > MOST ? MOST - 1 : list.length,
      rest = list.slice(own);
    for (const r of list.slice(0, own)) this.say(`::${kind} title=${title(name(r))}::${text(first(r.why))}`);
    if (rest.length)
      this.say(`::${kind} title=${title(`and ${rest.length} more`)}::${text(rest.map((r) => r.name).join('\n'))}`);
  }

  // a run that breaks off names no check: then at least the reason is public
  watch() {
    if (this.github)
      process.on('uncaughtExceptionMonitor', (e) =>
        this.say('::error title=the run of the checks broke off::' + text(first((e && e.stack) || e))),
      );
    return this;
  }
}

async function pure(test) {
  const run = async (github, checks) => {
    const said = [],
      r = new Report(github, (...a) => said.push(a.join(' ')));
    for (const [name, f, again] of checks) await r.one(name, f, again === undefined ? (t) => t(name, f) : again);
    await r.twice();
    return { red: r.end(), said, notes: said.filter((s) => s.startsWith('::')) };
  };
  const bad = () => {
    throw new Error('100% wrong\nsecond line');
  };
  const once = () => {
    let n = 0;
    return () => {
      if (!n++) bad();
    };
  };

  await test('report: on GitHub everybody can read which check is red, also one whose words look like a command', async () => {
    const r = await run(true, [
      ['good', () => {}],
      ['a, b::c', bad],
    ]);
    assert.equal(r.red, 1);
    assert.equal(r.notes[0], '::error title=a%2C b%3A%3Ac::100%25 wrong%0Asecond line');
    assert(/^::notice title=the slowest checks::\d+ ms .+%0A\d+ ms /.test(r.notes[1]), r.notes[1]);
    assert(r.notes.length === 2 && r.said.at(-1) === '1 FAILED', r.said.join('|'));
  });
  await test('report: red only once is shaky and turns nothing red, red twice is red, and what cannot be made again stays red', async () => {
    const r = await run(true, [
      ['once', once()],
      ['twice', bad],
      ['in a row', once(), null],
    ]);
    assert.equal(r.red, 2);
    assert.deepEqual(
      r.notes.slice(0, 3).map((s) => s.split('::')[1]),
      ['error title=twice', 'error title=in a row', 'warning title=shaky%2C green when made again alone%3A once'],
    );
    const well = await run(true, [['once', once()]]);
    assert(well.red === 0 && well.said.at(-1) === 'all checks passed', well.said.join('|'));
  });
  await test('report: a group is made again once for all its red ones, and one that breaks off is red', async () => {
    let n = 0;
    const group = async (t) => {
      n++;
      await t('x', () => {});
      await t('y', bad);
    };
    const r = await run(true, [
      ['x', bad, group],
      ['y', bad, group],
      ['z', bad, async () => bad()],
    ]);
    assert(n === 1 && r.red === 2, `${n} times, ${r.red} red`);
  });
  await test('report: twelve red ones are all named, though GitHub shows ten', async () => {
    const r = await run(
      true,
      Array.from({ length: 12 }, (_, i) => ['no' + i, bad]),
    );
    const e = r.notes.filter((s) => s.startsWith('::error'));
    assert(e.length === 10 && e[9] === '::error title=and 3 more::no9%0Ano10%0Ano11', e[9]);
  });
  await test('report: at home a red one is red at once, and nothing is said for GitHub', async () => {
    const r = await run(false, [['once', once()]]);
    assert(r.red === 1 && !r.notes.length, r.said.join('|'));
  });
}

module.exports = { Report, pure };
