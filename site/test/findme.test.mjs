import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
    makeCase, presets, simulate, validateMove, extractJson, readMove, fillPrompt, RANGE, PEOPLE, W, H
} from '../src/sim/findme.mjs';

const DAY = '2026-12-16';
const c = makeCase(DAY);
const run = (m) => {
    const v = validateMove(m, c);
    assert.ok(v.ok, v.errors.join(' | '));
    return simulate(c, v.move);
};

test('the case of a day is the same every time and differs between days', () => {
    const a = makeCase(DAY), b = makeCase(DAY), d = makeCase('2026-12-17');
    assert.deepEqual(a.people, b.people);
    assert.deepEqual(a.signal, b.signal);
    assert.equal(a.people.length, PEOPLE);
    assert.notDeepEqual(a.people, d.people);
    for (const p of a.people) assert.ok(p.x >= 0 && p.x <= W && p.y >= 0 && p.y <= H);
});

test('same move and seed give the same score', () => {
    const p = presets(c).spiral;
    const r1 = run(p), r2 = run(p);
    assert.equal(r1.found, r2.found);
    assert.equal(r1.median, r2.median);
    assert.deepEqual(r1.people, r2.people);
});

test('the three ready-made moves give different scores', () => {
    const ps = presets(c);
    const s = ['trails', 'spiral', 'rows'].map((k) => run(ps[k]).found);
    assert.equal(new Set(s).size, 3, `scores ${s}`);
    // also on other days
    for (const day of ['2026-12-17', '2027-01-01', '2027-03-09']) {
        const cc = makeCase(day), pp = presets(cc);
        const f = ['trails', 'spiral', 'rows'].map((k) => simulate(cc, validateMove(pp[k], cc).move).found);
        assert.ok(f.every((x) => x > 0 && x < PEOPLE), `${day}: ${f}`);
    }
});

test('battery cannot be exceeded and every drone lands at the base', () => {
    const far = { drones: [
        { plan: 'points', points: [[0, H], [W, H], [0, 0], [W, 0], [0, H], [W, H]] },
        { plan: 'spiral', center: [W, H], gap: 50 },
        { plan: 'rows', area: [0, 0, W, H], gap: 50, dir: 'ew' },
        { plan: 'trail', trail: 'C', offset: 400 },
        { plan: 'points', points: Array.from({ length: 100 }, (_, i) => [i % 2 ? 0 : W, (i * 40) % H]) }
    ] };
    const r = run(far);
    for (const t of r.tracks) {
        assert.ok(t.length <= RANGE + 1e-6, `flew ${t.length}`);
        const n = t.xs.length - 1;
        assert.ok(Math.hypot(t.xs[n] - c.base[0], t.ys[n] - c.base[1]) < 1e-3);
    }
    assert.ok(r.duration <= 20 * 60 + 1e-6);
});

test('invalid moves are refused with a readable message', () => {
    const cases = [
        [{}, /drones/],
        [{ drones: [] }, /empty/],
        [{ drones: Array(6).fill({ plan: 'trail', trail: 'A' }) }, /only 5 drones/],
        [{ drones: [{ plan: 'teleport' }] }, /unknown plan "teleport"/],
        [{ drones: [{ plan: 'trail', trail: 'Z' }] }, /"trail" must be "A", "B" or "C"/],
        [{ drones: [{ plan: 'spiral', center: [9000, 10], gap: 200 }] }, /inside the map/],
        [{ drones: [{ plan: 'spiral', center: [100, 100], gap: 1 }] }, /from 50 to 1000/],
        [{ drones: [{ plan: 'rows', area: [0, 0, 10, 10] }] }, /too thin/],
        [{ drones: [{ plan: 'points', points: Array(101).fill([1, 1]) }] }, /at most 100 points/],
        [{ drones: [{ plan: 'points', points: [[1, 1], ['x', 2]] }] }, /point 2/],
        [{ drones: [{ plan: 'spiral', center: [1, 1], gap: NaN }] }, /gap/]
    ];
    for (const [m, re] of cases) {
        const v = validateMove(m, c);
        assert.equal(v.ok, false, JSON.stringify(m));
        assert.match(v.errors.join(' '), re);
        for (const e of v.errors) assert.ok(e.length < 160 && /^[A-Z]/.test(e), e);
    }
});

test('messy pasted text is read', () => {
    const texts = [
        'Here is my plan:\n```json\n{"drones":[{"plan":"spiral","center":"signal","gap":300,},]}\n```\nGood luck!',
        'Sure! {“drones”: [{“plan”: “trail”, “trail”: “B”}]} hope it helps',
        "{drones: [{plan: 'rows', area: [0,0,3000,2000], gap: 200, dir: 'ew'}]} // rows",
        'Two parts. First the idea {not json}. Then [{"plan":"trail","trail":"A"}]'
    ];
    for (const t of texts) {
        const r = readMove(t, c);
        assert.ok(r.ok, `${t} -> ${r.code} ${r.errors}`);
    }
    assert.equal(extractJson('no json here').error, 'no_json');
    assert.equal(extractJson('{"a":1}').error, 'no_drones');
    assert.equal(extractJson('{"drones": [').error, 'broken');
    assert.equal(extractJson('x'.repeat(30000)).error, 'too_long');
});

test('extreme input does not hang', () => {
    const t0 = Date.now();
    readMove('{'.repeat(19000), c);
    readMove('['.repeat(5000) + ']'.repeat(5000), c);
    readMove('"'.repeat(19999), c);
    run({ drones: Array(5).fill({ plan: 'spiral', center: [3000, 2000], gap: 50 }) });
    run({ drones: Array(5).fill({ plan: 'rows', area: [0, 0, W, H], gap: 50, dir: 'ns' }) });
    run({ drones: [{ plan: 'points', points: [[c.base[0], c.base[1]]] }] });
    assert.equal(validateMove({ drones: [{ plan: 'spiral', center: [1e308, 1], gap: 1e308 }] }, c).ok, false);
    assert.ok(Date.now() - t0 < 5000, `took ${Date.now() - t0} ms`);
});

test('the filled prompt carries the map facts and stays under 1800 characters', () => {
    const tpl = readFileSync(new URL('../../prompts/find-me.txt', import.meta.url), 'utf8');
    for (const day of [DAY, '2027-02-28', '2027-07-04']) {
        const p = fillPrompt(tpl, makeCase(day));
        assert.ok(p.length <= 1800, `${day}: ${p.length} characters`);
        assert.doesNotMatch(p, /\{\{/);
        assert.match(p, /Last phone signal: \(\d+, \d+\)/);
        assert.match(p, /S/);
    }
});
