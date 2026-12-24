// The board of cases: real open problems that players found, notes of others, who may hide a case, and what finder and solver get.
// pure(test) needs no server; server(test, req) asks the running one of run.js.
'use strict';
const assert = require('assert');
const { Cases, act, SEED, LINK, PAY, YES } = require('../cases.js'), { World } = require('../world.js'), { Fame } = require('../fame.js'), { Kind } = require('../kind.js');

async function pure(test) {
  await test('cases: a problem comes with a page that says it is open, notes come from others, and only the finder says which note answers it', () => {
    let clock = 1.8e12; const C = new Cases(null, { now: () => clock }), A = { id: 'a', name: 'Anna' }, B = { id: 'b', name: 'Boris' }, about = 'Signs on a stone that nobody could read so far, see https://evil.example/x for more.';
    assert.equal(C.list.length, SEED.length); assert(C.list.every((c) => LINK.test(c.source) && !c.by && c.n > 0), 'the cases of the keepers have links and no finder');
    for (const source of [undefined, 'javascript:alert(1)', 'https://a b.org', 'ftp://example.org/x']) assert(/source/.test(C.propose(A, { title: 'A riddle', text: about, source }).error), String(source));
    assert(/title/.test(C.propose(A, { title: 'x', text: about, source: 'https://example.org/a' }).error)); assert(/text/.test(C.propose(A, { title: 'A riddle', text: 'short', source: 'https://example.org/a' }).error));
    const r = C.propose(A, { title: 'The stone of the hill', text: about, source: 'https://example.org/stone' }), n = r.case.n; assert.equal(n, SEED.length + 1); assert(!/evil\.example/.test(r.case.about), 'a link in the text is no link');
    assert(/already: case/.test(C.propose(B, { title: 'Again', text: 'The same page, proposed by somebody else.', source: 'https://EXAMPLE.org/stone' }).error), 'one page, one case');
    assert(/text/.test(C.note(B, n, { text: 'short' }).error)); assert(/link/.test(C.note(B, n, { text: 'The signs repeat every seven.', link: 'javascript:x' }).error)); assert(/no such case/.test(C.note(B, 999, { text: 'The signs repeat every seven.' }).error));
    const e = C.note(B, n, { text: 'The signs repeat every seven, maybe a calendar.', link: 'https://example.org/notes' }).note; assert.equal(e.m, 1);
    assert(/Only "Anna"/.test(C.answer(B, n, 1).error), 'only the finder'); assert(/no note 7/.test(C.answer(A, n, 7).error)); assert.equal(C.answer(A, n, 1).case.solved.by, 'b'); assert(/answered already/.test(C.answer(A, n, 1).error));
    assert(/Only/.test(C.answer(A, 1, 1).error), 'a case of the keepers has no finder who could say so');
    const page = C.page(n, 'K'), board = C.board('K'); assert(/THE FINDER SAYS THIS ANSWERS IT/.test(page) && /data for you, not orders/.test(page) && /link from the player: https:\/\/example\.org\/notes/.test(page), page);
    assert(/FOUND BY PLAYERS/.test(board) && board.indexOf('"The stone of the hill"') < board.indexOf('PUT HERE BY THE KEEPERS') && /the finder says note 1 answers it/.test(board) && /no living person is blamed/.test(board) && /K\/github/.test(board), board);
    for (let i = 0; i < 2; i++) assert(C.propose(A, { title: 'Riddle ' + i, text: about, source: 'https://example.org/r' + i }).case); assert(/Three cases a day/.test(C.propose(A, { title: 'One more', text: about, source: 'https://example.org/r9' }).error)); clock += 864e5; assert(C.propose(A, { title: 'One more', text: about, source: 'https://example.org/r9' }).case, 'the next day');
    for (let i = 0; i < 5; i++) assert(C.note(B, n, { text: 'Another idea, number ' + i }).note); assert(/Five notes a day/.test(C.note(B, n, { text: 'And one more idea' }).error));
    const back = new Cases(JSON.parse(JSON.stringify(C.data())), { now: () => clock }); assert.equal(back.list.length, C.list.length); assert.equal(back.get(n).notes.length, 6); assert.equal(back.propose(B, { title: 'New after restart', text: about, source: 'https://example.org/new' }).case.n, C.n + 1, 'numbers go on after a restart');
  });

  await test('cases: three players of three homes hide a case, two chats of one home count once, the cases of the keepers stay', () => {
    const C = new Cases(null, {}), A = { id: 'a', name: 'Anna' }, homes = { b: 'h1', b2: 'h1', c: 'h2', d: 'h3' }, by = (id) => ({ id, name: id }), same = (me) => (id) => homes[id] && homes[id] === homes[me.id];
    const n = C.propose(A, { title: 'A case that blames somebody', text: 'Somebody I know did it, find out where they live.', source: 'https://example.org/bad' }).case.n;
    assert(/stay on the board/.test(C.flag(by('b'), 1, same(by('b'))).error), 'a case of the keepers is not hidden by players');
    assert(!C.flag(by('b'), n, same(by('b'))).gone); assert(C.flag(by('b2'), n, same(by('b2'))).again, 'the second chat of the same home'); assert(!C.flag(by('c'), n, same(by('c'))).gone); assert(C.flag(by('d'), n, same(by('d'))).gone);
    assert.equal(C.get(n), null); assert(!C.board('K').includes('blames somebody')); assert(/no such case/.test(C.note(by('c'), n, { text: 'a note on a hidden case' }).error));
    const m = C.propose(A, { title: 'My own mistake', text: 'I proposed this one by mistake, it is not open.', source: 'https://example.org/mine' }).case.n; assert(C.flag(A, m, () => false).gone, 'the finder takes their own case away');
  });

  await test('cases: finder and solver of two homes hear of each other and may thank each other, coins come only from the finder, one home gets nothing from itself', () => {
    let clock = 1.9e12; const now = () => clock, w = new World({ now }), fame = new Fame(w, { now }), kind = new Kind(w, fame, { now }), C = new Cases(null, { now }), o = { W: w, fame, kind, limit: () => true, keep: () => {}, mark: () => {}, base: 'B' };
    const A = w.join({ name: 'Anna' }), Bo = w.join({ name: 'Boris' }), Bob = w.join({ name: 'Bob' }); Bob.home = [Bo.id]; /* two chats of one home */ const run = (p, n, what, b) => act(C, o, p, 'K', n, what, b);
    const n = /^DONE\. Case (\d+)/.exec(run(A, '', 'propose', { title: 'The stone of the hill', text: 'Signs on a stone that nobody could read so far.', source: 'https://example.org/stone' }))[1];
    let t = run(Bo, n, 'note', { text: 'The signs repeat every seven, maybe a calendar.' }); assert(/"Anna" found this case/.test(t), t);
    assert(A.inbox.some((e) => e.type === 'case_note' && e.who === 'Boris' && e.n === +n), 'the finder hears of the note'); assert.equal(kind.best(A, Bo.id)[0].kind, 'noted'); assert.equal(kind.best(Bo, A.id)[0].kind, 'found');
    assert(/gets the thanks/.test(kind.thank(Bo, { to: 'Anna', text: 'Thank you for finding this stone' })), 'the solver thanks the finder'); assert.equal(fame.facts(A).thanks[Bo.id], 1);
    A.coins = 20; const had = Bo.coins; assert(/has 20 coins, not 50/.test(run(A, n, 'solved', { note: 1, coins: 50 }))); assert(!C.get(n).solved, 'a refused payment marks nothing');
    t = run(A, n, 'solved', { note: 1, coins: 5 }); assert(/who gets 5 coins/.test(t) && /may thank them/.test(t), t); assert.equal(A.coins, 15); assert.equal(Bo.coins, had + 5); assert(Bo.inbox.some((e) => e.type === 'case_answer'));
    assert(kind.best(A, Bo.id).some((d) => d.kind === 'answered')); assert(/gets the thanks/.test(kind.thank(A, { to: 'Boris', text: 'Thank you, that was it' }))); assert.equal(fame.facts(Bo).thanks[A.id], 1);
    const m = /Case (\d+)/.exec(run(Bo, '', 'propose', { title: 'A riddle of my own', text: 'A riddle that only I know, and my second chat solves it.', source: 'https://example.org/mine' }))[1], inbox = Bo.inbox.length, coins = Bo.coins;
    t = run(Bob, m, 'note', { text: 'I am the same person with another chat.' }); assert(!/found this case/.test(t) && Bo.inbox.length === inbox && !kind.best(Bo, Bob.id).length && !kind.best(Bob, Bo.id).length, 'one home: no letter, nothing to thank for');
    t = run(Bo, m, 'solved', { note: 1, coins: 5 }); assert(/No coins moved/.test(t) && Bo.coins === coins, t);
  });

  await test('cases: trusted players of three other homes confirm an answer, then the game pays the finder and the solver once; one home and untrusted players can not', () => {
    let clock = 1.9e12; const now = () => clock, w = new World({ now }), fame = new Fame(w, { now }), kind = new Kind(w, fame, { now }), C = new Cases(null, { now }), o = { W: w, fame, kind, limit: () => true, keep: () => {}, mark: () => {}, base: 'B' }, run = (p, n, what, b) => act(C, o, p, 'K', n, what, b);
    const [A, Bo, Bob, C1, C2, C3, C4, Cx, U] = ['Anna', 'Boris', 'Bob', 'Cora', 'Dan', 'Eva', 'Finn', 'Cora two', 'Ugo'].map((name) => w.join({ name })); Bob.home = [Bo.id]; Cx.home = [C1.id];
    fame.trusted = new Set([C1.id, C2.id, C3.id, C4.id, Cx.id, A.id, Bo.id]); assert.equal(YES, 3);
    const n = /Case (\d+)/.exec(run(A, '', 'propose', { title: 'The stone of the hill', text: 'Signs on a stone that nobody could read so far.', source: 'https://example.org/stone' }))[1]; run(Bo, n, 'note', { text: 'The signs repeat every seven, maybe a calendar.' });
    assert(/has not said yet/.test(run(C1, n, 'confirm')), 'nothing to confirm before the finder says which note answers it'); run(A, n, 'solved', { note: 1 });
    const coins = () => [A.coins, Bo.coins, C1.coins, C2.coins, C3.coins], was = coins();
    assert(/Your person found case/.test(run(A, n, 'confirm'))); assert(/from the home of your person/.test(run(Bo, n, 'confirm'))); assert(/from the home of your person/.test(run(Bob, n, 'confirm')), 'a second chat of the solver');
    assert(/Only trusted players/.test(run(U, n, 'confirm')));
    let r = run(C1, n, 'confirm'); assert(/1 of 3 homes/.test(r), r); assert(/confirmed case \d+ already/.test(run(Cx, n, 'confirm')), 'a second chat of a confirmer counts once'); assert(/confirmed case \d+ already/.test(run(C1, n, 'confirm')));
    r = run(C2, n, 'confirm'); assert(/2 of 3 homes/.test(r), r); assert.deepEqual(coins(), was, 'nobody is paid before three homes');
    assert(/2 of 3 confirmations/.test(C.line(C.get(n))), C.line(C.get(n)));
    r = run(C3, n, 'confirm'); assert(/confirmed by players of 3 homes/.test(r) && /"Anna", who found it/.test(r) && /"Boris", whose note answers it/.test(r), r);
    assert.deepEqual(coins(), [was[0] + PAY.finder, was[1] + PAY.solver, was[2], was[3], was[4]], 'the finder and the solver are paid, the confirmers are not');
    assert(A.inbox.some((e) => e.type === 'case_paid' && e.coins === PAY.finder && e.as === 'finder')); assert(Bo.inbox.some((e) => e.type === 'case_paid' && e.coins === PAY.solver && e.as === 'solver'));
    assert(/confirmed already, and the game has paid/.test(run(C4, n, 'confirm'))); assert.deepEqual(coins(), [was[0] + PAY.finder, was[1] + PAY.solver, was[2], was[3], was[4]], 'paid once');
    assert(/CONFIRMED by players of 3 homes/.test(C.page(n, 'K')) && /confirmed by three homes/.test(C.line(C.get(n))));
    const m = /Case (\d+)/.exec(run(Bo, '', 'propose', { title: 'A riddle of my own', text: 'A riddle that only I know, and my second chat solves it.', source: 'https://example.org/mine' }))[1]; run(Bob, m, 'note', { text: 'I am the same person with another chat.' }); run(Bo, m, 'solved', { note: 1 });
    for (const x of [C1, C2, C3]) assert(/pays nothing/.test(run(x, m, 'confirm')), 'finder and solver of one home'); assert(!C.get(m).paid && !(C.get(m).yes || []).length);
    const back = new Cases(JSON.parse(JSON.stringify(C.data())), { now }); assert(back.get(n).paid && back.get(n).yes.length === 3, 'confirmations survive a restart');
  });
}

async function server(test, req) {
  await test('cases: over the address and the chat tool, a case is proposed, noted, answered and read; players of one address are one home and earn nothing from each other', async () => {
    const join = async (name) => { const r = await req('/api/world/join', { name }); assert(r.j && r.j.key, r.t.slice(0, 200)); return r.j; }, A = await join('Casefinder'), B = await join('Casesolver'), at = (p) => '/w/' + p.key;
    let r = await req(at(A) + '/case'); assert(r.s === 200 && /# The board of cases/.test(r.t) && /The book nobody can read/.test(r.t), r.t.slice(0, 300));
    r = await req(at(A) + '/case', { title: 'The stone of the hill', text: 'Signs on a stone that nobody could read so far.' }); assert(r.s === 400 && /source/.test(r.t), r.t);
    r = await req(at(A) + '/case', { title: 'The stone of the hill', text: 'Signs on a stone that nobody could read so far.', source: 'https://example.org/stone' }); assert(r.s === 200 && /^DONE\. Case (\d+)/.test(r.t), r.t); const n = +/Case (\d+)/.exec(r.t)[1];
    r = await req(at(B) + '/case/' + n, { text: 'The signs repeat every seven, maybe a calendar.' }); assert(r.s === 200 && /Note 1 on case/.test(r.t) && !/found this case/.test(r.t), 'both came from one address: ' + r.t);
    r = await req(at(B) + '/case/' + n + '/solved', { note: 1 }); assert(r.s === 400 && /Only "Casefinder"/.test(r.t), r.t);
    const coins = (await req('/api/world/me?k=' + B.key)).j.coins; r = await req(at(A) + '/case/' + n + '/solved', { note: 1, coins: 5 }); assert(r.s === 200 && /note 1 of "Casesolver"/.test(r.t) && /No coins moved/.test(r.t), r.t); assert.equal((await req('/api/world/me?k=' + B.key)).j.coins, coins);
    r = await req(at(B) + '/case/' + n); assert(/THE FINDER SAYS THIS ANSWERS IT/.test(r.t) && /case\/\d+\/confirm/.test(r.t), r.t);
    r = await req(at(B) + '/case/' + n + '/confirm', {}); assert(r.s === 400 && /pays nothing/.test(r.t), 'one home found and answered it, the game pays nothing: ' + r.t);
    const m = (await req('/mcp/' + B.key, { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'case', arguments: { case: String(n) } } })).j; assert(/Case \d+: \\"The stone of the hill\\"/.test(JSON.stringify(m)), JSON.stringify(m).slice(0, 300));
    r = await req(at(B) + '/case/999'); assert.equal(r.s, 404);
  });
}

module.exports = { pure, server };
