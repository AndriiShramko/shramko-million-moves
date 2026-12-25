// Checks of the towns and of the forms of a look: what a player writes becomes numbers within limits, and the page can make something of it
'use strict';
const assert = require('assert'),
  fs = require('fs'),
  path = require('path'),
  vm = require('vm'),
  zlib = require('zlib');
const Town = require('../town.js'),
  { inside } = require('./module.js');
const HOUSE = [12, 'stone shops', '#E8DCC0', [0, 0, 20, 0, 20, 10, 0, 10]],
  plan = (t) => JSON.parse(zlib.gunzipSync(t.zip));

async function pure(test) {
  await test('town: a plan keeps what can be read, says what it left out, and has another sign when it changes', () => {
    const at = [4112, 4112],
      o = {
        houses: [HOUSE, [9, 'gold', 'red', [1, 2, 3]], 7, [1e9, 'evil', 'x', [0, 0, 1e9, 0, 5, 5]]],
        cars: [1, 2, 400, 'a', 2, 3],
      },
      a = Town.read(o, at),
      p = plan(a.town);
    assert.deepEqual(p.houses, [
      [12, 'stone shops', '#e8dcc0', [0, 0, 20, 0, 20, 10, 0, 10]],
      [250, 'plaster', '', [0, 0, 3900, 0, 5, 5]],
    ]);
    assert.deepEqual([p.at, p.cars], [at, [1, 2, 40]]);
    assert.match(a.notes.join(), /2 of 4 houses were left out/);
    assert.equal(Town.read(o, at).town.sig, a.town.sig, 'the same plan, the same sign');
    assert.notEqual(Town.read({ houses: [HOUSE] }, at).town.sig, a.town.sig);
    for (const bad of [{}, { houses: 'x' }, { houses: [[]] }]) {
      const r = Town.read(bad, at);
      assert(!r.town && /nothing in it could be read/.test(r.notes[0]), JSON.stringify(bad));
    }
    assert.equal(Town.read(null, at).town, null);
  });

  await test('town: it holds only so much, one plan and all of a world together, and no word of it is code for the page', () => {
    const many = Town.read(
        { houses: Array(2000).fill(HOUSE), from: '<img src=x>\n© Map', shops: ['<b>A</b>'] },
        [0, 0],
      ),
      p = plan(many.town);
    assert.equal(p.houses.length, 1500);
    assert(!/[<>\n]/.test(p.from) && /© Map/.test(p.from), p.from);
    const old = { town: { size: 1400000 } },
      world = { moves: new Map([[1, old]]) };
    assert(!Town.room(world, { size: 200000 }), 'too much together');
    assert(Town.room(world, { size: 200000 }, old), 'the one that it replaces does not count');
  });

  await test('town: people walk along lines, and only famous things that there are can stand in it', () => {
    const p = plan(
      Town.read(
        {
          walks: [[0, 0, 40, 0], [1, 2], 'x'],
          marks: [
            ['column', 5, 6, 45, 3, 9],
            ['evil', 1, 1],
            ['clock', 7, 8],
            ['gate', 'a', 1],
          ],
        },
        [0, 0],
      ).town,
    );
    assert.deepEqual(p.walks, [[0, 0, 40, 0]]);
    assert.deepEqual(p.marks, [
      ['column', 5, 6, 45, 3, 4],
      ['clock', 7, 8, 0, 0, 1],
    ]);
    const page = fs.readFileSync(path.join(__dirname, '..', '..', 'client', 'clay-marks.js'), 'utf8');
    for (const k of Town.MARKS) {
      assert(new RegExp(`^  ${k}\\(K\\)`, 'm').test(page), k + ' has no form on the page');
      assert(new RegExp(`^  ${k}: \\[`, 'm').test(page), k + ' has nothing that a drone can hit');
    }
  });

  await test('town: whoever sends an empty one reads how it is written', () => {
    const make = fs.readFileSync(path.join(__dirname, '..', 'world', 'make.js'), 'utf8');
    assert(
      /laid\.notes\[0\] \|\|\s+'The move has nothing in it/.test(make),
      'the answer does not begin with what the plan says',
    );
    for (const k of ['houses', 'roads', 'green', 'trees', 'lamps', 'cars', 'walks', 'marks', 'shops', 'from'])
      assert(Town.HOW.includes(k + ':'), k + ' is not explained');
  });

  await test('forms: every form and every stuff that make takes is one the page can draw, in the room of its box', () => {
    const laws = fs.readFileSync(path.join(__dirname, '..', 'laws.js'), 'utf8'),
      words = (k) =>
        [...new RegExp(`${k} = (?:new Set\\()?\\[([^\\]]+)\\]`).exec(laws)[1].matchAll(/'(\w+)'/g)].map((m) => m[1]),
      box = vm.createContext({ console });
    box.window = box.self = box;
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', '..', 'client', 'three.min.js'), 'utf8'), box);
    const T = box.THREE,
      stuff = inside('clay.js', box, { T }),
      kit = inside('clay-kit.js', box, { ...stuff, T }),
      { person, ROLES } = inside('clay-folk.js', box, { ...stuff, ...kit, pairs: null, T }),
      { formed } = inside('forms.js', box, { person, ROLES, T });
    for (const f of words('FORM'))
      for (const s of words('STUFF')) {
        const g = formed([[1, 2, 3, 2, 1, 4, '#ffffff', '', '', `${f} ${s}`]]);
        g.computeBoundingBox();
        const { min, max } = g.boundingBox;
        assert(
          g.attributes.stuff.array.some((v) => v > 0),
          `the page does not know ${s}`,
        );
        const over = Math.max(0 - min.x, max.x - 2, 2 - min.y, max.y - 3, 1 - min.z, max.z - 5);
        assert(over < 0.08, `${f} stands out of its box: ${over}`);
        if (ROLES[f]) assert(max.y - min.y > 0.9, `${f} is not as tall as its box`);
        else assert(max.x - min.x > 1.5 && max.z - min.z > 3 && max.y - min.y > 0.6, `${f} does not fill its box`);
      }
  });
}
module.exports = { pure };
