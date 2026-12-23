// {"name":"The Riddle Sisters","color":"#7a5cc4","treasure":"key without a lock","force":200,"look":[[0,0,0,0.2,0.2,0.9,"#d4af37"],[0,0,0.45,0.5,0.2,0.5,"#d4af37"],[0.12,0,-0.3,0.2,0.2,0.1,"#d4af37"]]}
(() => {
  // a tower covered with writing that nobody understands, one floor for every script; lamps burn where a repetition was found
  const STONE = ['#8f877a', '#a39b8b'], GOLD = '#ffd23f', CYAN = '#7fe8ff';
  const ROWS = [['KXJVB QMLRT ZPWEN', 'HUOAC QMLRT GYSDF'], ['ЖЩЫФ ЮЭЪЯ ЛДЦЧ', 'ШБЙИ ЮЭЪЯ ФЫЖЩ'], ['←↑→↓ ★☆★ ↓→↑←', '♥ ✓ ✗ ★ ♥ ✓ ✗'], ['ÆØÞÐ ŒĦŊ ŁŦŽ', 'ŠĞĲÇ ÆØÞÐ ÑÅÉ'], ['0381 7752 4096', '1123 5813 0381'], ['? ? ? ? ?', '. . . . .']];
  const tower = []; let y = 0;
  ROWS.forEach((r, i) => {
    const w = 7.4 - i * .5, h = 5.2, c = STONE[i % 2], f = w / 2 + .04, lo = i ? 1.3 : 2.85, hi = i ? 1.3 : .95;
    tower.push([0, y, 0, w, h, w, c], [0, y + h - .3, 0, w + .5, .3, w + .5, '#6f685d'], [0, y + lo + hi + .25, f, w - .7, hi, .05, i % 2 ? CYAN : GOLD, 'words', r[0]], [0, y + lo, f, w - .7, hi, .05, i % 2 ? CYAN : GOLD, 'words', r[1]]);
    for (const s of [-1, 1]) tower.push([s * (w / 2 - .35), y + 2.3, f + .06, .4, .4, .12, (i + (s > 0 ? 1 : 0)) % 3 ? '#ffe27a' : '#3b3631', (i + (s > 0 ? 1 : 0)) % 3 ? 'glow' : '']);
    y += h;
  });
  tower.push([0, y, 0, 3.4, 2.6, 3.4, '#ffe9a8', 'glow'], [0, y + 2.6, 0, 4, .4, 4, '#4b3f63'], [0, y + 3, 0, 2.8, .7, 2.8, '#574a73'], [0, y + 3.7, 0, 1.6, .8, 1.6, '#4b3f63'], [0, y + 4.5, 0, .6, 1, .6, '#574a73'], [0, y + 5.5, 0, .12, 4, .12, '#55606b'], [0, y + 9.5, 0, .35, .35, .35, '#ff3b30', 'blink'], [0, y + 8, 0, 3, .08, .08, '#55606b']);
  tower.push([0, 0, 3.72, 1.6, 2.3, .1, '#2a2420'], [0, 2.3, 3.72, 1, .4, .1, '#2a2420']);
  // the lowest floor is so full of letters in secret writing that they spill out of the door
  const mail = []; for (let i = 0; i < 16; i++) { const x = ((i * 37) % 9 - 4) * .45, z = 4.3 + ((i * 53) % 7) * .4, hi = (i % 4) * .06; mail.push([x, hi, z, .9, .06, .6, i % 3 ? '#f4efe2' : '#e8dcc0'], [x + .2, hi + .06, z + .1, .16, .03, .16, '#b0302a']); }
  const machine = [[0, .9, 0, 3, .12, 1.6, '#7a5634'], [-1.3, 0, -.6, .12, .9, .12, '#5b3a20'], [1.3, 0, -.6, .12, .9, .12, '#5b3a20'], [-1.3, 0, .6, .12, .9, .12, '#5b3a20'], [1.3, 0, .6, .12, .9, .12, '#5b3a20'],
    [0, 1.02, 0, 2.2, .7, 1.4, '#3b3a35'], [0, 1.72, -.35, 1.3, .7, .3, '#e9e1c8'], [-.45, 1.72, -.35, .12, .74, .34, '#2a2a2a'], [.45, 1.72, -.35, .12, .74, .34, '#2a2a2a']];
  for (let r = 0; r < 3; r++) for (let k = 0; k < 8 - r; k++) { const x = -.8 + k * .23 + r * .1; machine.push([x, 1.72, .1 + r * .2, .14, .06, .12, '#d8d2c0'], [x, 1.62 + 0 * r, .1 + r * .2 - .05, .14, .1, .04, k === 3 && r === 1 ? '#ffd23f' : '#5a5a52', k === 3 && r === 1 ? 'glow' : '']); }
  const blocks = [['Q', -10, 2], ['Ж', -11.5, -1.5], ['?', 10.5, -6], ['X', 11.5, 7.5], ['★', -9, 9]];
  return {
    name: 'The Tower of Signs', say: 'Every floor a script, every lamp a repetition found.',
    rules: {
      name: 'The Tower of Signs', about: 'Two radio messages from an old war still wait in this tower, and nobody has read them: ask your AI to help the sisters.', let: { build: 'nobody', hit: 'nobody', take: 'nobody' }, feel: { ground: '#c2b59b', light: '#3a3f7a' },
      on(e) {
        if (e.type === 'enter' && e.person) return { say: 'Two letters sleep in our tower, older than our grandmother. The machine is known, the key is not. Who wakes them?' };
        if (e.type !== 'say') return;
        if (/letter|cipher|secret|floor|diplomat|spy|письм|шифр|тайн|этаж|list|szyfr|tajn|piętr|carta|cifra|secret|piso/i.test(e.text)) return { say: 'Say to your AI: help the sisters with the task ciphers.' };
        if (/enigma|radio|message|machine|key|riddle|help|trouble|энигм|радио|сообщ|машин|ключ|загад|помо|wiadomo|maszyn|klucz|zagad|pomoc|mensaje|máquina|clave|acertij|ayud/i.test(e.text)) return { say: 'Say to your AI: help the sisters with the task enigma.' };
      },
    },
    things: {
      tower: { name: 'Tower of Signs', at: [0, -5.5], look: tower },
      mail: { name: 'Letters in secret writing', at: [0, -5.5], solid: false, look: mail },
      machine: { name: 'Cipher machine', at: [8.5, 3], look: machine },
      blocks: { name: 'Stone letters', at: [0, 0], look: blocks.map((b) => [b[1], 0, b[2], 1.6, 1.6, 1.6, '#b3ab9b', '', b[0]]) },
      elder: { name: 'The elder sister', at: [-6.5, -1], speed: 1.4, hp: 60, look: [[0, 0, 0, .8, 1.1, .7, '#2c3e7a'], [0, 1.1, 0, .6, .4, .5, '#2c3e7a'], [0, 1.5, 0, .42, .42, .42, '#f0c9a8'], [0, 1.65, -.05, .56, .5, .56, '#1e2a55'], [0, 2.1, -.1, .3, .3, .3, '#1e2a55'], [.2, .5, .36, .1, .1, .02, '#e8e8ff', 'glow'], [-.25, .8, .36, .1, .1, .02, '#e8e8ff', 'glow'], [.48, .7, .2, .2, .3, .2, '#ffe27a', 'glow'], [.48, 1, .2, .04, .3, .04, '#55606b']],
        think(me, w, mem) {
          mem.a = (mem.a === undefined ? Math.PI : mem.a); const h = me.home, to = [h[0] + Math.cos(mem.a) * 7, h[1] - 5.5 + Math.sin(mem.a) * 6.5]; if (dist(me, to) < 1) mem.a += .35;
          return { go: to, say: Math.random() < .04 ? pick(['I speak without a mouth, and nobody has heard me. What am I?', 'Five letters, then five more, and never a word.', 'Three wheels turn, and the meaning hides between them.']) : '' };
        } },
      younger: { name: 'The younger sister', at: [6.5, -1], speed: 1.4, hp: 60, look: [[0, 0, 0, .8, 1.1, .7, '#8a2c3e'], [0, 1.1, 0, .6, .4, .5, '#8a2c3e'], [0, 1.5, 0, .42, .42, .42, '#f0c9a8'], [0, 1.65, -.05, .56, .5, .56, '#5a1a28'], [0, 2.1, -.1, .3, .3, .3, '#5a1a28'], [.2, .5, .36, .1, .1, .02, GOLD, 'glow'], [-.25, .8, .36, .1, .1, .02, GOLD, 'glow'], [-.48, .7, .2, .34, .44, .06, '#f4efe2'], [-.48, .8, .24, .2, .04, .02, '#2a2420']],
        think(me, w, mem) {
          mem.a = (mem.a === undefined ? 0 : mem.a); const h = me.home, to = [h[0] + Math.cos(mem.a) * 7, h[1] - 5.5 + Math.sin(mem.a) * 6.5]; if (dist(me, to) < 1) mem.a -= .35;
          return { go: to, say: Math.random() < .04 ? pick(['What is written twice is found once.', 'A key without a lock, a lock without a door.', 'Who reads us first, reads us last.']) : '' };
        } },
    },
    build: [{ floor: '#a89a84', from: [0, -1], to: [0, 13], width: 3 }, { floor: '#a89a84', ring: [0, -5.5], r: 7, width: 1 }],
  };
})()
