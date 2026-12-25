// The greediest player there is: every way to land, played to its end, with as many friends and accounts as they like. It prints what each way brings, and holds the one
// rule that all the numbers are made for: everything that one person can get without doing anything new is LESS than the smallest prize for new work.
//   node test/greedy.js          the table and the check          (run.js runs the check with all others)
'use strict';
const assert = require('assert'),
  { World } = require('../world.js'),
  { L } = require('../laws.js'),
  { Ground } = require('../fields.js'),
  { Tasks, TASKS } = require('../tasks.js'),
  { Prizes, LAND } = require('../prizes.js');
const DAY = 864e5;

// one world with a greedy player, any number of friends and everything that pays
function game(friends = 12) {
  let clock = 1.9e12;
  const w = new World({ now: () => clock }),
    me = w.join({ name: 'Greedy' }),
    F = Array.from({ length: friends }, (_, i) => w.join({ name: 'Friend' + i })),
    t = new Tasks(),
    houses = {},
    near = (a, b) => a === b || (houses[a] !== undefined && houses[a] === houses[b]),
    acts = [];
  w.house = near;
  const G = new Ground({
    W: () => w,
    base: 'B',
    limit: () => true,
    mark() {},
    acts: () => ({ land: (p, by, f, now, coins) => acts.push({ f: Object.assign({}, f), now, coins }) }),
    best: (p) => t.best1(p.id),
  });
  const probs = { all: new Map(), keep: {}, state: (r) => r.s, who: (id) => w.players.get(id), title: (r) => r.id },
    Z = new Prizes({
      W: () => w,
      TASKS,
      tasks: () => t,
      finds: () => null,
      P: () => probs,
      near,
      mark() {},
      told: (p, f, q) => G.told(p, f, q),
    });
  Z.list = () => {};
  const o = {
    w,
    me,
    F,
    t,
    G,
    Z,
    probs,
    houses,
    acts,
    tick: (ms) => {
      clock += ms;
    },
    fields: () => (me.fields || []).length,
    back: () => {
      G.late(me);
      Z.late(me);
      Z.sweep();
    },
  };
  o.buy = () => {
    while (/^DONE/.test(G.order(me, 'k', 'buy')));
  };
  // the known answer to this size, copied from a paper
  o.copy = (id, size, p = me) => {
    (t.mine[p.id] = t.mine[p.id] || {})[id + size] = 1;
  };
  // an answer that arithmetic calls better than the table, and no keeper has seen it
  o.record = (id, size, p = me) => Z.saw(p, { id, size, key: id + size, record: true, score: Math.random() });
  o.help = (id, by, who = me.id, state = 'open') =>
    probs.all.set(id, {
      id,
      s: {
        state,
        by,
        end: state === 'solved' ? { res: 1 } : null,
        results: [{ n: 1, p: who, s: 1, mark: 'checked', at: 1 }],
      },
    });
  return o;
}
const all = () =>
    Object.entries(TASKS).flatMap(([id, T]) =>
      T.judge === 'door' || T.judge === 'filter' ? [] : Object.keys(T.sizes).map((s) => [id, s]),
    ),
  open = () =>
    Object.entries(TASKS).flatMap(([id, T]) => (T.prize || []).flatMap(([c, l]) => l.map((s) => [id, s, c])));
// a way alone: how many fields it brings when it is played to its end
const way = (f) => {
  const g = game();
  f(g);
  g.back();
  return g.fields();
};
const OLD = [
  [
    'one good answer from a paper',
    (g) => {
      g.copy('labs', '101');
    },
  ],
  [
    'the known answers to ALL problems in all sizes, copied',
    (g) => {
      for (const [id, s] of all()) g.copy(id, s);
    },
  ],
  [
    'a million coins: friends, stakes, shops, treasures of others',
    (g) => {
      g.me.coins = 1e6;
      g.buy();
    },
  ],
  [
    'a treasure that lies at home, dug up every hour for a year',
    (g) => {
      const h = g.w.home(g.me);
      g.me.coins = 0;
      for (let i = 0; i < 365 * 24; i++) {
        g.w.hide(g.me, { x: h[0] + 5, z: h[1] + 5 });
        g.tick(36e5);
        g.w.cash(g.me);
        g.buy();
      }
    },
  ],
  [
    'twelve friends find that treasure and give the coins back',
    (g) => {
      const h = g.w.home(g.me);
      for (let i = 0; i < 300; i++) {
        const f = g.F[i % 12],
          u = g.w.units.get(f.hero);
        g.w.hide(g.me, { x: h[0] + 5, z: h[1] + 5 });
        g.tick(DAY);
        g.w.jump(u, [h[0] + 5, h[1] + 5, 0]);
        if (g.w.dig(u) === 'found') g.w.arrive(u);
        g.me.coins += f.coins;
        f.coins = 0;
        g.buy();
      }
    },
  ],
  [
    'buy, give back, buy again, a thousand times',
    (g) => {
      g.me.coins = 1e6;
      for (let i = 0; i < 1000; i++) {
        g.buy();
        const l = g.me.fields.filter((f) => !f.gift);
        g.G.order(g.me, 'k', 'back', l[i % l.length].no);
      }
      g.buy();
    },
  ],
  [
    'a field from work given back, and everything asked for again',
    (g) => {
      g.copy('labs', '101');
      g.back();
      g.G.order(g.me, 'k', 'back', 2);
      for (let i = 0; i < 50; i++) {
        g.copy('labs', '121');
        g.back();
      }
    },
  ],
  [
    'help for 12 people of 12 houses',
    (g) => {
      g.F.forEach((f, i) => g.help('r' + i, f.id));
    },
  ],
  [
    'help for 12 accounts of one friend',
    (g) => {
      g.F.forEach((f, i) => {
        g.houses[f.id] = 1;
        g.help('r' + i, f.id);
      });
    },
  ],
  [
    'an own problem, "solved" by friends and by a second account',
    (g) => {
      g.help('r1', g.me.id, g.F[0].id, 'solved');
      g.help('r2', g.F[0].id, g.me.id, 'solved');
      g.houses[g.F[0].id] = 1;
      g.houses[g.me.id] = 1;
    },
  ],
  [
    'nine results "it does not work" and eight steps of my own, checked by a friend, in the big problem that somebody else solved',
    (g) => {
      g.probs.keep.r1 = { do: 'pay', class: 'big' };
      g.probs.all.set('r1', {
        id: 'r1',
        s: {
          state: 'solved',
          by: g.F[0].id,
          end: { res: 1 },
          steps: Array.from({ length: 10 }, (_, i) => ({ n: i, from: i > 1 ? g.me.id : undefined })),
          results: [
            { n: 1, p: g.F[1].id, s: 1, kind: 'whole', mark: '', at: 1 },
            ...Array.from({ length: 9 }, (_, i) => ({
              n: i + 2,
              p: g.me.id,
              s: i ? i + 1 : 0,
              kind: i % 2 && i > 1 ? 'whole' : 'failed',
              mark: 'checked',
              at: 2 + i,
            })),
          ],
        },
      });
      g.Z.sweep();
    },
  ],
  [
    'eight steps that my friend wrote for me, and I answered them, in the big problem that somebody else solved',
    (g) => {
      g.probs.keep.r1 = { do: 'pay', class: 'big' };
      g.probs.all.set('r1', {
        id: 'r1',
        s: {
          state: 'solved',
          by: g.F[0].id,
          end: { res: 1 },
          steps: Array.from({ length: 10 }, (_, i) => ({ n: i, from: i > 1 ? g.F[2].id : undefined })),
          results: [
            { n: 1, p: g.F[1].id, s: 1, kind: 'whole', mark: '', at: 1 },
            ...Array.from({ length: 8 }, (_, i) => ({
              n: i + 2,
              p: g.me.id,
              s: i + 2,
              kind: 'whole',
              mark: 'checked',
              at: 2 + i,
            })),
          ],
        },
      });
      g.Z.sweep();
    },
  ],
  [
    'twelve big problems of friends, "solved" with an empty line of mine, and no keeper has looked at the work',
    (g) => {
      g.F.forEach((f, i) => {
        g.probs.keep['r' + (i + 50)] = { do: i % 2 ? 'class' : 'pay', class: 'big' };
        g.houses[f.id] = 0;
        g.help('r' + (i + 50), f.id, g.me.id, 'solved');
        g.probs.all.get('r' + (i + 50)).s.end.word =
          i % 2 ? undefined : JSON.stringify(['pay', 'big', undefined, undefined, undefined]);
      });
      g.Z.sweep();
    },
  ],
  [
    'forty small problems of other people, solved by me, and a keeper says yes to each',
    (g) => {
      for (let i = 0; i < 40; i++) {
        g.probs.keep['r' + (i + 200)] = { do: 'pay', class: 'small' };
        g.help('r' + (i + 200), g.F[i % 12].id, g.me.id, 'solved');
      }
    },
  ],
  [
    'my own big problem, solved by my second account after sixty others came from our address, and the keeper pays',
    (g) => {
      roof(g, 0);
      g.probs.keep.r90 = { do: 'pay', class: 'big' };
    },
  ],
  [
    'the same three days later, when nobody knows any more that we are one house, and no keeper has looked at it',
    (g) => {
      roof(g, 3);
      g.probs.keep.r90 = { do: 'class', class: 'big' };
    },
  ],
  [
    'a "record" for every problem and size, no keeper has seen one',
    (g) => {
      for (let i = 0; i < 3; i++) for (const [id, s] of open()) g.record(id, s);
    },
  ],
];
// a problem of my first account (Friend0) that my second one (the player) solves. Both came from one address, sixty others after the first; days: how long ago. The real fame.js says whether that is one house
function roof(g, days) {
  const { Fame } = require('../fame.js'),
    one = { id: g.F[0].id },
    two = { id: g.me.id },
    P = new Map([
      [one.id, one],
      [two.id, two],
    ]);
  let clock = 1.9e12;
  const f = new Fame({ players: P }, { now: () => clock });
  f.same(one, 'one');
  for (let i = 0; i < 60; i++) {
    const x = { id: 'p9' + (100 + i) };
    P.set(x.id, x);
    f.same(x, 'one');
  }
  f.same(two, 'one');
  if (days) {
    clock += days * DAY;
    f.same(one, 'other');
    f.same(two, 'else');
  }
  if (f.home(one, two)) g.houses[one.id] = g.houses[two.id] = 77;
  g.help('r90', one.id, two.id, 'solved');
}
const NEW = [
  ['a better answer that nobody had (hard)', 1],
  ['one that people have searched for for years', 2],
  ['one that is news for science', 3],
].map(([name, c]) => [
  name,
  (g) => {
    const [id, s] = open().find((e) => e[2] === c);
    for (let i = 0; i < 9; i++) g.record(id, s);
    g.Z.kept = { [`${g.me.id}/${id}${s}`]: { do: 'pay' } };
    g.Z.apply();
  },
]);
const TOGETHER = ['small', 'middle', 'big'].map((k) => [
  `a ${k} problem of a player, for all twelve helpers together`,
  (g) => {
    g.probs.keep.r1 = { do: 'class', class: k };
    g.probs.all.set('r1', {
      id: 'r1',
      s: {
        state: 'solved',
        by: g.me.id,
        end: { res: 1 },
        results: g.F.map((f, i) => ({ n: i + 1, p: f.id, s: i, mark: 'checked', at: i })),
      },
    });
    g.Z.sweep();
    if (g.F.some((f) => (f.fields || []).length)) throw new Error('land before a keeper has looked');
    g.probs.keep.r1 = { do: 'pay', class: k };
    g.Z.sweep();
    g.Z.sweep();
    g.fields = () => g.F.reduce((n, f) => n + (f.fields || []).length, 0);
  },
]);
// one after the other, the worst first, and the keeper says yes to each: counted is what all three have
const SLICES = [
  'the same three slices one after the other, the worst first, and the keeper says yes to each',
  (g) => {
    const k = 'labs303',
      l = [g.F[0], g.F[1], g.me];
    l.forEach((p, i) => {
      g.Z.saw(p, { id: 'labs', size: '303', key: k, record: true, score: 900 - i * 100 });
      g.Z.kept = Object.assign({}, g.Z.kept, { [p.id + '/' + k]: { do: 'pay' } });
      g.Z.apply();
      g.tick(1000);
    });
    g.fields = () => l.reduce((n, p) => n + (p.fields || []).length, 0);
  },
];
// everything without anything new, in one world: all the ways that bring something
NEW.push([
  'one search for one size sold in slices by three friends, the keeper pays them all',
  (g) => {
    const k = 'labs303',
      l = [g.F[0], g.F[1], g.me],
      v = [900, 800, 700];
    l.forEach((p, i) =>
      Object.assign(g, { s: g.Z.saw(p, { id: 'labs', size: '303', key: k, record: true, score: v[i] }) }),
    );
    g.Z.kept = Object.fromEntries(l.map((p) => [p.id + '/' + k, { do: 'pay' }]));
    g.Z.apply();
    g.Z.apply();
    const n = [...g.F.slice(0, 2), g.me].map((p) => (p.fields || []).length);
    if (n[0] > 1 || n[1] > 1) throw new Error('land for a slice: ' + n);
  },
]);
NEW.push(SLICES);
const most = () => {
  const l = OLD.filter(([, f]) => way(f) > 0);
  return way((g) => {
    for (const [, f] of l) {
      f(g);
      g.back();
    }
  });
};
const table = () => ({
  old: OLD.map(([n, f]) => [n, way(f)]),
  most: most(),
  together: TOGETHER.map(([n, f]) => [n, way(f)]),
  fresh: NEW.map(([n, f]) => [n, way(f)]),
});
const print = (t) =>
  [
    ['WITHOUT ANYTHING NEW', ''],
    ...t.old,
    ['ALL OF THAT IN ONE WORLD', t.most],
    ['TOGETHER, after a keeper has said how big it is', ''],
    ...t.together,
    ['NEW WORK, after a keeper has looked', ''],
    ...t.fresh,
  ]
    .map(([n, v]) => `${String(v).padStart(4)}  ${n}`)
    .join('\n');

module.exports.game = game;
module.exports.table = table;
module.exports.print = print;
module.exports.pure = async (test) => {
  await test('greedy: all that one person can get without doing anything new is less than the smallest prize for new work', () => {
    const t = table(),
      least = Math.min(...Object.values(TASKS).flatMap((T) => (T.prize || []).map((e) => LAND[e[0]]))),
      data = L.FIELD.bought + 3 + L.PRIZE.early;
    assert(t.most < least, `${t.most} fields without anything new, ${least} for new work\n${print(t)}`);
    assert.equal(t.most, data, `played ${t.most}, by the numbers of laws.js ${data}\n${print(t)}`);
    assert(data < least);
    assert(Math.max(...t.old.map((e) => e[1])) <= t.most);
    assert.deepEqual(
      t.fresh.map((e) => e[1]),
      [L.PRIZE.better, L.PRIZE.years, L.PRIZE.science, L.PRIZE.better, L.PRIZE.better + 2 * L.PRIZE.early],
    );
    assert.deepEqual(
      t.together.map((e) => e[1]),
      [L.PRIZE.small, L.PRIZE.middle, L.PRIZE.big],
    );
  });
  await test('greedy: ten players who do everything in any order, two thousand times each, never pass it', () => {
    for (let k = 0; k < 10; k++) {
      let s = 100 + k;
      const rnd = (n) => {
          s = (s * 16807) % 2147483647;
          return s % n;
        },
        g = game(),
        A = all(),
        O = open(),
        h = g.w.home(g.me),
        given = [];
      const DO = [
        () => {
          g.me.coins += rnd(500);
        },
        () => g.G.order(g.me, 'k', 'buy'),
        () => {
          const f = (g.me.fields || [])[rnd(8)];
          if (f) {
            given.push([Object.assign({}, f), Math.floor(f.paid * L.FIELD.back)]);
            g.G.order(g.me, 'k', 'back', f.no);
          }
        },
        () => {
          const e = given.splice(rnd(given.length || 1), 1)[0];
          if (e) g.w.regrow(g.me, e[0], -e[1]);
        },
        () => {
          const [id, z] = A[rnd(A.length)];
          g.copy(id, z);
        },
        () => {
          const [id, z] = O[rnd(O.length)];
          g.record(id, z);
        },
        () => g.help('r' + rnd(40), g.F[rnd(12)].id),
        () => g.back(),
        () => {
          g.w.hide(g.me, { x: h[0] + 5, z: h[1] + 5 });
          g.tick(rnd(DAY));
          g.w.cash(g.me);
        },
        () => {
          g.houses[g.F[rnd(12)].id] = rnd(4);
        },
      ];
      for (let i = 0; i < 2000; i++) {
        DO[rnd(DO.length)]();
        assert(g.fields() <= L.FIELD.bought + 3 + L.PRIZE.early, `player ${k}, step ${i}: ${g.fields()} fields`);
        assert(g.me.coins >= 0);
      }
    }
  });
};
if (require.main === module)
  (async () => {
    let bad = 0;
    console.log(print(table()));
    await module.exports.pure(async (name, f) => {
      const t = Date.now();
      try {
        await f();
        console.log('ok  ', name, Date.now() - t, 'ms');
      } catch (e) {
        bad++;
        console.log('FAIL', name, '\n    ', e.message.slice(0, 1500));
      }
    });
    process.exit(bad ? 1 : 0);
  })();
