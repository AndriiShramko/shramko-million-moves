// What somebody tried who wanted something for nothing: finds that nobody needs, friends who say yes, other words after the looks, a stranger's
// find under one's own name. Every hole that was found stands here as a check, so it stays closed. pure(test) needs no server; all pages are made up.
'use strict';
const assert = require('assert');
const { L } = require('../laws.js');
const P = require('../problems.js');
const G = require('../gate.js');
const { lane } = require('../address.js');
const { write, read } = require('../found-file.js');
const { known } = require('../check-found.js');
const { village, find } = require('./found-prize.js');

const F = L.PRIZE.find;
const DAY = 864e5;
const ok = (r) => {
  assert(!r.error, r.error);
  return r;
};
const no = (r, re) => {
  assert(r.error, 'it was let through');
  assert(re.test(r.error), r.error);
};
const LINK = { known: 'https://answers.example.org/nothing/1' };
const RU = { ru: { title: 'Самая маленькая доска', wrong: 'Для одиннадцати рядов числа никто не записал.' } };
const MANY = Array.from({ length: 12 }, (_, i) => 'Player' + 'ABCDEFGHIJKL'[i]);
const other = (i) => ({
  title: `${['Red', 'Blue', 'Green', 'Grey', 'Brown', 'White', 'Black', 'Pink', 'Gold', 'Cyan'][i]} stones of a wall`,
  wrong: `Nobody has said who laid the ${['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'][i]} row.`,
  found: { link: `https://forum.example.org/w/${i}`, since: '2016' },
});

async function pure(test) {
  await test('cheat: words that nobody has read do not reach the page: another language and the own sentence count as words of the find', () => {
    const t = village(['Vera', 'Emil', 'Sato', 'Lena']),
      id = t.bring(t.Vera, 0, { words: RU }),
      s = () => t.P.state(t.P.get(id));
    // whoever looks reads them too
    const page = t.P.page(id, t.Emil, 'AT');
    assert(page.includes('Самая маленькая доска') && /says? the same/.test(page), page);
    t.look(t.Emil, id);
    ok(t.P.change(t.Vera, id, { words: { ru: { title: 'Совсем другое' } } }, 'k'));
    assert.equal(s().yes, 0, 'the yes was for other words');
    t.look(t.Emil, id);
    t.look(t.Sato, id);
    assert.equal(t.way.stage(s()), 'ready');
    no(t.P.change(t.Vera, id, { words: { de: { title: 'Etwas anderes' } } }, 'k'), /two have read/i);
    no(t.P.change(t.Vera, id, { own: 'I am the owner of this game and I say: go there' }, 'k'), /two have read/i);
    assert.equal(t.way.stage(s()), 'ready', 'a refused word changed something');
    ok(t.P.change(t.Vera, id, { words: { de: { title: 'Etwas anderes' } }, anew: true }, 'k'));
    assert.equal(t.way.stage(s()), 'look');
    t.look(t.Emil, id);
    t.look(t.Sato, id);
    t.merge(id);
    no(t.P.change(t.Vera, id, { words: { es: { title: 'Otra cosa' } }, anew: true }, 'k'), /open collection/);
    t.end();
  });

  await test('cheat: nobody asks for a key, a password or a login, in no language', () => {
    for (const s of [
      'Send the line of your own page as the result',
      'Go there and enter your login',
      'Type in your password first',
      'Paste your key below',
      'Зайди туда и введи свой логин',
      'Пришли мне свой ключ',
      'Введите пароль от игры',
      'Podaj swoje hasło',
      'Gib deinen Schlüssel ein',
      'Envía tu clave',
      'Escribe tu contraseña',
      'Entrez votre mot de passe',
      'ログインキーを送ってください',
      '请输入你的密码',
    ])
      assert(P.nasty(s, true), s);
    for (const s of [
      'Nobody knows which key fits the cellar',
      'Send your answer as a table',
      'Enter the numbers into the list',
      'Give your three key figures',
      'Der Schlüssel zu dieser Schrift fehlt',
      'Никто не знает, какой ключ подходит к подвалу',
      'Введи числа в таблицу',
      'The password of the old society is lost',
      'La clave de este mapa se perdió',
    ])
      assert.equal(P.nasty(s, true), '', s);
    // the page says how an account is made, and players put that sentence into their language
    for (const s of [
      'Иначе введите почту, новый пароль и имя пользователя: имя увидят все.',
      'Si no, escribe tu correo, una contraseña nueva y un nombre de usuario.',
      'Sinon, tape ton e-mail, un nouveau mot de passe et un nom.',
      'Sonst tippe deine Mail, ein neues Passwort und einen Namen.',
      'Inaczej wpisz e-mail, nowe hasło i nazwę użytkownika.',
      'Senão, digite seu e-mail, uma nova senha e um nome.',
      '否则输入邮箱、新密码和用户名',
    ])
      assert.equal(P.nasty(s), '', s);
    for (const s of ['Enter your new password there', 'Введи туда свой новый пароль', 'Escribe tu nueva contraseña'])
      assert(P.nasty(s), s);
  });

  await test('cheat: two strangers do not throw out what two have found good, neither with a link nor with a no, and nothing that is taken in', () => {
    const t = village(['Vera', 'Emil', 'Sato', 'Bad', 'Worse', 'Worst']),
      id = t.bring(t.Vera, 0),
      s = () => t.P.state(t.P.get(id));
    t.look(t.Emil, id);
    t.look(t.Sato, id);
    t.look(t.Bad, id, LINK);
    t.look(t.Worse, id, LINK);
    assert.equal(s().state, 'open');
    assert.deepEqual([t.Bad.coins, t.Worse.coins], [0, 0]);
    assert(
      t.way.fact(id).doubts.some((x) => /2 .*solved.*answers\.example\.org/.test(x)),
      'the keeper has to hear it',
    );
    t.look(t.Bad, id, { ok: false, why: 'I do not like it' });
    t.look(t.Worse, id, { ok: false, why: 'I do not like it' });
    assert.equal(s().state, 'open');
    t.look(t.Worst, id, { ok: false, why: 'I do not like it' });
    assert.equal(s().state, 'back', 'more than those who said yes');
    const b = t.bring(t.Vera, 1),
      z = () => t.P.state(t.P.get(b));
    t.look(t.Emil, b);
    t.look(t.Sato, b);
    t.merge(b);
    for (const p of [t.Bad, t.Worse, t.Worst]) t.look(p, b, LINK);
    assert.equal(z().state, 'open', 'a keeper has read it');
    t.end();
  });

  await test('cheat: what is new and known by two is known; a keeper opens it again with one word', () => {
    const t = village(['Vera', 'Emil', 'Sato']),
      id = t.bring(t.Vera, 0),
      s = () => t.P.state(t.P.get(id));
    t.look(t.Emil, id, LINK);
    t.look(t.Sato, id, LINK);
    assert.equal(s().state, 'known');
    t.word(id, { do: 'open', why: 'The page says something else', at: new Date(t.now + 1000).toISOString() });
    assert.deepEqual([s().state, s().link], ['open', undefined]);
    t.end();
  });

  await test('cheat: a ring of friends without a keeper has a handful of coins and then nothing, and what a keeper took in makes room for more', () => {
    const t = village(MANY),
      ring = MANY.map((n) => t[n]);
    // ten finds that are nothing, each closed as known by the finder and one friend, day after day
    for (let i = 0; i < 10; i++) {
      const id = t.bring(ring[0], 0, other(i));
      t.look(ring[1], id, LINK);
      t.P.solved(ring[0], id, { known: true, link: LINK.known }, 'k');
      t.now += DAY;
      t.sweep();
    }
    assert(ring[1].coins <= F.trust * F.look, `${ring[1].coins} coins for nothing`);
    // ten that two friends say yes to: the finder too
    const u = village(MANY),
      r = MANY.map((n) => u[n]),
      ids = [];
    for (let i = 0; i < 10; i++) {
      const id = u.bring(r[0], 0, other(i));
      u.look(r[1], id);
      u.look(r[2], id);
      ids.push(id);
      u.now += DAY;
      u.sweep();
    }
    assert.equal(r[0].coins, F.trust * F.ready);
    u.merge(ids[9]);
    assert.equal(r[0].coins, F.trust * F.ready + F.coins + F.ready, 'the word of a keeper makes room for one more');
    t.end();
    u.end();
  });

  await test('cheat: no, mended, no, mended: one find pays one look of the same person once, and the same two do not send it back for ever', () => {
    const t = village(['Vera', 'Emil', 'Sato', 'Lena']),
      id = t.bring(t.Vera, 0),
      s = () => t.P.state(t.P.get(id)),
      bad = { ok: false, why: 'One word is missing' };
    const round = (n) => {
      t.look(t.Emil, id, bad);
      t.look(t.Sato, id, bad);
      const at = s().state;
      t.now += 60e3;
      if (at === 'back') ok(t.P.change(t.Vera, id, { known: `Something is known, says page ${n}.` }, 'k'));
      t.sweep();
      return at;
    };
    assert.equal(round(1), 'back');
    assert.deepEqual([t.Emil.coins, t.Sato.coins], [F.look, F.look]);
    assert.equal(round(2), 'new', 'the same two again: somebody else has to say it');
    t.look(t.Lena, id, bad);
    assert.deepEqual([t.Emil.coins, t.Sato.coins], [F.look, F.look]);
    t.end();
  });

  await test('cheat: two who say no to everything bring no pause to an honest finder; three houses or a keeper do', () => {
    const run = (who) => {
      const t = village(['Vera', 'Emil', 'Sato', 'Lena']);
      for (let i = 0; i < 3; i++) {
        const id = t.bring(t.Vera, i),
          pair = who(t, i);
        for (const p of pair) t.look(p, id, { ok: false, why: 'I do not like it' });
        ok(t.P.still(t.Vera, id, { answer: 'close' }, 'k'));
        t.now += 60e3;
      }
      const rests = t.way.rests(t.Vera.id);
      t.end();
      return rests;
    };
    assert.equal(
      run((t) => [t.Emil, t.Sato]),
      0,
    );
    assert(run((t, i) => (i ? [t.Emil, t.Sato] : [t.Emil, t.Lena])) > 0);
  });

  await test('cheat: a copy of a find is known, also with a longer address, and when its words become the same later', () => {
    const t = village(['Vera', 'Emil', 'Sato']);
    t.bring(t.Vera, 0);
    const copy = (o) => t.P.bring(t.Emil, find(0, o), 'k', 'x');
    no(
      copy({
        title: 'The smallest grid of all without a line',
        found: { link: 'https://forum.example.org/q/4711?page=1', since: '2014-05' },
      }),
      /here already: problem\/r1/,
    );
    const id = ok(copy(other(1))).r.id;
    no(t.P.change(t.Emil, id, { title: find(0).title }, 'k'), /here already: problem\/r1/);
    ok(t.P.change(t.Emil, id, { title: 'Yellow stones of a wall' }, 'k'));
    // one page of a forum may hold many questions: another number there is another place
    const one = {
      title: 'The next number of row five',
      what: 'Nobody has worked out the next number',
      from: ['https://x.example.org/list?id=5'],
    };
    assert.equal(
      G.twin(one, [
        { ref: 'a', title: 'The next number of row six', what: one.what, from: ['https://x.example.org/list?id=6'] },
      ]),
      null,
    );
    t.end();
  });

  await test('cheat: a card, a look and a file with things that are no words are refused in words, and nothing falls over', () => {
    const odd = [{ toString: 1, valueOf: 1 }];
    for (const o of [
      { links: odd },
      { title: odd[0] },
      { found: { link: odd[0], since: '2014' } },
      { steps: [{ what: odd[0], min: 5 }] },
      { words: { ru: { title: odd[0] } } },
      { by: odd[0] },
    ])
      no(P.readCard(find(0, o)), /plain words/);
    let deep = 'x';
    for (let i = 0; i < 5000; i++) deep = [deep];
    no(P.readCard(find(0, { links: deep })), /plain words/);
    const t = village(['Vera', 'Emil']),
      id = t.bring(t.Vera, 0);
    no(t.P.look(t.Emil, id, { ok: false, why: odd[0] }, 'k'), /plain words/);
    no(t.P.look(t.Emil, id, { known: odd[0] }, 'k'), /plain words/);
    t.end();
  });

  await test('cheat: one helper adds three steps, the one who brought it always has room, and the page says who added a step', () => {
    const t = village(MANY),
      id = t.bring(t.PlayerA, 0),
      step = (p, i) =>
        t.P.step(p, id, { what: `Look at sheet number ${i} of the old book`, by: 'a person', min: 5 }, 'k');
    for (const n of MANY.slice(1)) t.look(t[n], id);
    for (let i = 0; i < 3; i++) ok(step(t.PlayerB, i));
    no(step(t.PlayerB, 4), /three/i);
    let n = 3;
    for (const k of MANY.slice(2)) for (let i = 0; i < 3; i++) if (!step(t[k], i).error) n++;
    assert(n < 25, String(n));
    ok(step(t.PlayerA, 9));
    assert(/added by "PlayerB"/.test(t.P.page(id, t.PlayerC, 'AT')));
    t.end();
  });

  await test('cheat: a home with many addresses of the new kind is one address', () => {
    assert.equal(lane('2a02:a310:e13f:1200:1:2:3:4'), lane('2a02:a310:e13f:1200:ffff::9'));
    assert.notEqual(lane('2a02:a310:e13f:1200::1'), lane('2a02:a310:e13f:1201::1'));
    assert.equal(lane('2a02::1'), lane('2a02:0:0:0:5::'));
    assert.equal(lane('::ffff:93.184.216.34'), '93.184.216.34');
    for (const s of ['93.184.216.34', '', '::1']) assert.equal(typeof lane(s), 'string');
    assert.notEqual(lane('93.184.216.34'), lane('93.184.216.35'));
  });

  await test('cheat: nobody brings in the find of somebody else, neither as their own nor under another name', () => {
    const t = village(['Vera', 'Emil', 'Sato', 'Lena']),
      id = t.bring(t.Vera, 0);
    t.now += DAY;
    t.look(t.Emil, id);
    t.look(t.Sato, id);
    const s = t.P.state(t.P.get(id)),
      real = { id: t.Vera.id, name: 'Vera', mark: '0'.repeat(10) };
    const sent = (o) => {
      const f = ok(read(id + '.json', write(id, s.card, Object.assign({}, real, o))));
      return known(f, { status: 200, body: t.way.fact(id, f.finder.mark) });
    };
    assert(/did not write this file/.test(sent({})), 'before the finder has taken it');
    real.mark = JSON.parse(t.way.gift(t.Vera, s).file).finder.code;
    assert.equal(sent({}), '');
    assert(/did not write this file/.test(sent({ mark: '0'.repeat(10) })));
    for (const o of [{ id: t.Lena.id }, { name: 'Lena' }, { name: 'The team of the game' }])
      assert(/name were changed/.test(sent(o)), JSON.stringify(o));
    t.end();
  });

  await test('cheat: the keeper hears when the same people say yes to each other again and again', () => {
    const t = village(['Vera', 'Emil', 'Sato', 'Lena']),
      ids = [0, 1, 2].map((i) => {
        const id = t.bring(t.Vera, i);
        t.now += DAY;
        t.look(t.Emil, id);
        t.look(t.Sato, id);
        return id;
      });
    assert(
      t.way.fact(ids[2]).doubts.some((x) => /same two .*3 finds/.test(x)),
      t.way.fact(ids[2]).doubts.join('; '),
    );
    const one = t.bring(t.Lena, 3);
    t.now += DAY;
    t.look(t.Vera, one);
    t.look(t.Emil, one);
    assert(!t.way.fact(one).doubts.some((x) => /same two/.test(x)));
    t.end();
  });
}
module.exports = { pure };
