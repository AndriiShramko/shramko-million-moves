// Real problems that nobody on Earth has solved yet, and claims of AI that somebody has to check. They live in the worlds of the game as
// characters with a trouble; the characters are invented, the problems, their sources and their checks are real. An answer is numbers,
// never code: the judge is our own arithmetic in checks.js. A task judged outside the game is a door: the game shows the official place
// and sends nothing there itself. A new task is a new entry in TASKS with its source.
'use strict';
const crypto = require('crypto'),
  { text, num } = require('./laws.js'),
  C = require('./checks.js');

// n equal circles in the smallest square. The answer is n points (middles of the barrels); their spread and their smallest
// distance give the size of the barrels in a cellar with the side 1, whatever scale the player used.
function cellar(n, points) {
  if (!Array.isArray(points) || points.length !== n)
    return { error: `Send exactly ${n} points [x, y], you sent ${Array.isArray(points) ? points.length : 0}.` };
  const x = new Float64Array(n),
    y = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const p = points[i];
    x[i] = Array.isArray(p) ? num(p[0], NaN) : NaN;
    y[i] = Array.isArray(p) ? num(p[1], NaN) : NaN;
    if (!Number.isFinite(x[i]) || !Number.isFinite(y[i]))
      return { error: `Point ${i} is not [x, y] with two numbers.` };
  }
  const a = Math.min(...x),
    b = Math.min(...y),
    side = Math.max(Math.max(...x) - a, Math.max(...y) - b);
  if (!(side > 1e-9 && side < 1e9))
    return { error: 'The points must spread over more than 0.000000001 and less than 1000000000.' };
  for (let i = 0; i < n; i++) {
    x[i] = (x[i] - a) / side;
    y[i] = (y[i] - b) / side;
  }
  let d = Infinity;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) d = Math.min(d, (x[i] - x[j]) ** 2 + (y[i] - y[j]) ** 2);
  d = Math.sqrt(d);
  if (!(d > 0)) return { error: 'Two barrels stand on the same spot.' };
  const r = d / (2 * (1 + d));
  return { score: r, view: Array.from(x, (v, i) => [+(v / (1 + d) + r).toFixed(4), +(y[i] / (1 + d) + r).toFixed(4)]) };
}
// what the cooper has before anybody helps: barrels in plain rows
function rows(n) {
  const k = Math.ceil(Math.sqrt(n)),
    l = [];
  for (let i = 0; i < n; i++) l.push([i % k, Math.floor(i / k)]);
  return l;
}
const arr = Array.isArray,
  len = (v) => (arr(v) ? v.length : 0);

// world, who: where the task lives and who tells it. fits: hobbies and jobs it suits, the chat picks by them. quick: a first answer in
// about five minutes. judge: number (a score against the best known), claim (a right answer confirms what an AI claims), filter (a
// candidate that a person must read), door (judged outside the game). sizes: the best known answer for every size; better: which way.
// Two kinds of help, and a person must see which one before they say yes: all but door the machine does alone, a door needs the eyes or
// the hands of the person: time says how long, need what they must be able to do ("your person must be able to ..."). easy: the machine
// is done in a minute or two, and how. proven: the sizes whose best answer is proven to be the best there can be (vague: for the others
// we do not know whether somebody has a proof, so nothing is said about it).
const proven = (T, n) => !!T.proven && T.proven.includes(String(n));
const TASKS = {
  cellar: {
    more: 'Shall the barrels try to squeeze a little closer?',
    easy: 'Take 31 barrels and let the program run for two minutes.',
    world: 'The Cellar under the Brewery',
    who: 'Cooper Bartek',
    field: 'maths',
    fits: 'maths, puzzles, packing, warehouses, logistics, programming',
    quick: 1,
    judge: 'number',
    title: 'The smallest cellar',
    first:
      'Write a short program that places 37 barrels in the smallest square, run it for two or three minutes, and tell your person in one sentence how close it came to the best in the world.',
    person:
      'Chooses how many barrels to try, says whether to send the answer or let it search longer. No maths needed.',
    check: (b) => cellar(Math.floor(num(b.n, 0)), b.points),
    size: (b) => Math.floor(num(b.n, 0)),
    start: rows,
    show: 37,
    better: 'more',
    unit: 'radius of one barrel when the side of the cellar is 1; bigger is better',
    asks: 'I have round barrels and dig a square cellar for them. It must be as small as it can be, digging is hard. How do I place them?',
    truth:
      'This is circle packing in a square, an open problem of mathematics: for 31 barrels a computer has proven in 2021 that no better way exists (M. C. Markot), for the other numbers here nobody has proven the best way. The numbers to beat are the best ones known in the world, from the table of Eckard Specht.',
    short:
      'how to pack equal circles into the smallest square; proven for 31, and from 37 on nobody has proven the best way',
    source:
      'http://www.packomania.com/csq/ (read on 2026-12-17, last update there 30-Nov-2026) ; 31 is proven: M. C. Markot, Journal of Global Optimization 81 (2021), https://doi.org/10.1007/s10898-021-01086-z',
    proven: ['31'],
    prize: [
      [
        2,
        ['37', '50', '61', '68', '100'],
        'people have sent better packings to this table for years, and it is still kept up',
      ],
      [1, ['150'], 'so many barrels leave more room for a better way than the small numbers do, by our judgement'],
    ],
    sizes: {
      31: 0.089338333351,
      37: 0.082089766429,
      50: 0.071377103865,
      61: 0.064666268906,
      68: 0.062520077998,
      100: 0.051401071774,
      150: 0.042145465901,
    },
    how: 'Body: {"n":37,"points":[[x,y], ... 37 middles of barrels]} in any scale. Write a small program and run it on the player\'s computer: many random starts, push the closest pairs apart, then polish the best one with smaller and smaller steps. Two or three minutes are enough for a good first answer; longer runs get closer to the best in the world.',
  },
  labs: {
    world: 'The Laboratory on the Bridge',
    who: 'Oskar, who writes down every mistake',
    field: 'physics',
    fits: 'radio, radar, drones, signals, electronics, programming, puzzles',
    quick: 1,
    judge: 'number',
    title: 'A call without an echo',
    first:
      'Write a short program that searches a call of 101 beeps (a string of 0 and 1) with weak echoes, run it for a few minutes, and say how close it came to the best known.',
    person: 'Chooses the length and says whether to send the best call. No maths needed.',
    check: C.labs,
    size: (b) => len(b.s) || String(b.s || '').length,
    value: (r) => r.energy,
    better: 'less',
    unit: 'energy of the echoes; smaller is better',
    asks: 'My radio under the bridge hears its own echo from the river. I need a long call of beeps whose echo does not sound like the call itself. Which one?',
    truth:
      'This is the LABS problem (low autocorrelation binary sequences): radar and radio need strings of +1 and -1 whose shifted copies hardly match. For long strings nobody knows the best one; people search with big computers.',
    short:
      'radar needs long strings of plus and minus with weak echoes, and for long strings nobody knows the best one',
    source:
      'https://github.com/borkob/git_labs (table results-2018, the numbers below); 241: https://arxiv.org/abs/2210.15962 and 303: https://arxiv.org/abs/2206.12070; newer records for lengths 450 and more: https://arxiv.org/abs/2607.09688',
    prize: [
      [2, ['101', '121', '141', '201'], 'people have searched for these strings for years, with big computers'],
      [
        1,
        ['241', '303'],
        'so long a string has far more forms than anybody could try, a better one is likely, by our judgement',
      ],
    ],
    sizes: { 101: 578, 121: 844, 141: 1126, 201: 2220, 241: 3216, 303: 5623 },
    how: 'Body: {"s":"0110..."}: 0 and 1, one of the lengths below (0 stands for -1). Energy E = the sum over every shift k of (the sum of s[i]*s[i+k]) squared. Method: start from a random string, flip one sign at a time and keep the flip when E falls, restart many times; tabu search is better. A few minutes give a fair answer.',
  },
  thomson: {
    world: 'The Laboratory on the Bridge',
    who: 'Oskar, who writes down every mistake',
    field: 'physics',
    fits: 'physics, chemistry, geodesic domes, football, 3D art, teaching',
    quick: 1,
    judge: 'number',
    easy: 'Take 12 charges: the answer is known, and a short program reaches it within a minute.',
    title: 'Charges on a ball',
    first:
      'Write a short program for 12 charges first: its answer is known, so both of you see that it works. Then a bigger number from the list.',
    person: 'Picks the number of charges and says whether to send the answer.',
    check: C.thomson,
    size: (b) => len(b.points),
    better: 'less',
    unit: 'energy (the sum of 1/distance over all pairs); smaller is better',
    asks: 'I put electric charges on a metal ball and they run apart. Where do they stop, so that they push each other the least?',
    truth:
      'This is the Thomson problem of 1904; it is used to think about electrons and the shells of viruses. For 12 charges the answer is known (an icosahedron); for most other numbers nobody has proven the best layout.',
    short: 'where charges on a ball settle so that they push each other the least; for most numbers it is not proven',
    source: 'https://en.wikipedia.org/wiki/Thomson_problem (table of the best known energies)',
    prize: [
      [2, ['32', '100', '200'], 'a standard test for search programs, tried for years'],
      [1, ['282', '470'], 'so many charges have far more places of rest than anybody could try, by our judgement'],
    ],
    proven: ['12'],
    sizes: {
      12: 49.165253058,
      32: 412.261274651,
      100: 4448.350634331,
      200: 18438.84271753,
      282: 37147.294418462,
      470: 104822.886324279,
    },
    how: 'Body: {"points":[[x,y,z], ...]} with one of the numbers of charges below, in any scale: the server puts them onto the ball. Method: random starts, move every charge a little along the push of the others and back onto the ball, polish with smaller steps. 12 is a good first test, its answer is known.',
  },
  argon: {
    more: 'Shall the atoms try to sit closer together?',
    world: 'The Laboratory on the Bridge',
    who: 'Oskar, who writes down every mistake',
    field: 'chemistry',
    fits: 'chemistry, physics, materials, programming, teaching',
    judge: 'number',
    title: 'A lump of argon',
    first:
      'Write a short program that shakes and settles a lump of the smallest size in the list, and run it for a few minutes.',
    person: 'Picks the size and says whether to send the answer.',
    check: C.lennardJones,
    size: (b) => len(b.points),
    better: 'less',
    unit: 'energy; lower (more negative) is better',
    asks: 'When argon gets very cold, its atoms stick together in a little lump. Which shape has the least energy?',
    truth:
      'These are Lennard-Jones clusters, the standard test for programs that search for the shapes of molecules. The lowest energies known are kept in the Cambridge Cluster Database; for most sizes they are the best found, not proven.',
    short: 'the shape of a lump of atoms with the least energy, the standard test for chemistry search programs',
    source: 'https://doye.chem.ox.ac.uk/jon/structures/LJ/tables.150.html (Cambridge Cluster Database)',
    prize: [
      [
        2,
        ['13', '23', '77', '98'],
        'the standard test for search programs in chemistry; its table has been kept for years',
      ],
    ],
    sizes: { 13: -44.326801, 23: -92.844472, 77: -409.083517, 98: -543.665361 },
    how: 'Body: {"points":[[x,y,z], ...]} in units of sigma (two atoms like to be about 1.12 apart), one of the sizes below. Energy = the sum over all pairs of 4(r^-12 - r^-6). Method: basin hopping: shake the atoms, let them settle with a local minimiser, keep the better shape, again and again.',
  },
  fold: {
    more: 'Shall we try to fold it another way?',
    easy: 'Take the shortest chain, S1-1 with 20 beads: a short search folds it within a minute.',
    world: 'The Meadow of Small Things',
    who: 'the Snail, who has been everywhere',
    field: 'biology',
    fits: 'biology, chemistry, medicine students, puzzles, programming',
    quick: 1,
    judge: 'number',
    title: 'The folding chain',
    first:
      'Write a short program that folds the first chain, S1-1, and draw the best fold as a small picture in text, so your person sees it.',
    person: 'Looks at the fold, picks the next chain, and says whether to send it.',
    check: (b) => C.hpFold(b),
    size: (b) => String(b.id || ''),
    better: 'less',
    unit: 'energy; lower (more negative) is better',
    asks: 'I found a chain of beads in the grass. Some beads hate water and want to hide inside. How does it fold best?',
    truth:
      'This is the HP model of protein folding on a square grid. It is a toy model and says nothing about real proteins, but it is a standard test for folding programs. For S1-1, S1-7, S1-8 and S1-9 an exact search has proven the best fold; for S1-10 it is only the best one found so far.',
    short: 'how a toy protein folds best, a standard test for folding programs',
    source:
      'BMC Bioinformatics 2005, table 1: https://pmc.ncbi.nlm.nih.gov/articles/PMC555464/table/T1/ ; the proofs: Giaquinta and Pozzi, 2012, https://ssl.lu.usi.ch/entityws/Allegati/12effective.pdf',
    prize: [[2, ['S1-10'], 'a standard test for folding programs, tried for years']],
    proven: ['S1-1', 'S1-7', 'S1-8', 'S1-9'],
    sizes: Object.fromEntries(Object.entries(C.HP).map(([k, v]) => [k, v[1]])), // S1-1: all 125,668,733 ways to lay it were tried on 2026-12-23, none has more than 9 contacts
    how:
      'Body: {"id":"S1-1","moves":"DLLURU..."}: one letter U, D, L or R for each step of the chain; it may not cross itself. Energy = minus the number of H beads that touch on the grid without being neighbours in the chain. The chains: ' +
      Object.entries(C.HP)
        .map(([k, v]) => `${k} ${v[0]}`)
        .join('; ') +
      '. Method: Monte Carlo or beam search. S1-1, 20 beads, is a quick start.',
  },
  snake: {
    more: 'Shall the snake look for a longer way?',
    world: 'The Meadow of Small Things',
    who: 'the Snail, who has been everywhere',
    field: 'maths',
    fits: 'puzzles, games, the snake game, programming, error-correcting codes',
    judge: 'number',
    title: 'The snake that never touches itself',
    first: 'Write a short program that grows a snake in 9 dimensions and run it for a few minutes.',
    person: 'Says whether to send the longest snake or to let it search longer.',
    check: C.snake,
    size: (b) => Math.floor(num(b.n, 0)),
    better: 'more',
    unit: 'number of steps; more is better',
    asks: 'A snake lives on the corners of a cube with many dimensions. It may never come next to its own body. How long can it grow?',
    truth:
      'Snake-in-the-box, used for codes that find errors. Up to 8 dimensions the longest snakes are proven; from 9 on only the longest ones found so far are known.',
    short: 'the longest snake on a cube with many dimensions; open from 9 dimensions on',
    source: 'https://www.minortriad.com/snake/',
    prize: [
      [2, ['9', '10', '11'], 'people have searched for these snakes for years'],
      [1, ['12', '13'], 'in so many dimensions far fewer paths were tried, by our judgement'],
    ],
    sizes: {
      9: 191,
      10: 379,
      11: 750,
      12: 1496,
      13: 2986,
    } /* read on 2026-12-24; the page changes several times a month */,
    how: 'Body: {"n":9,"path":[0,1,3,7, ...]}: the corners are the numbers 0 to 2^n-1, one step changes one bit. No corner twice, and no corner of the snake may be next to another one of it except its neighbours in the path. Method: beam search, or grow a known snake.',
  },
  enigma: {
    world: 'The Tower of Signs',
    who: 'two sisters who speak only in riddles',
    field: 'language and ciphers',
    fits: 'history, WWII, cryptography, puzzles, crosswords, German language, detective stories, programming',
    judge: 'filter',
    title: 'Messages nobody has read',
    first:
      'Write a small Enigma program and try settings for the message EHSTQ for a few minutes; send here only keys whose text looks German.',
    person: 'Decides how long it searches. A candidate goes to a person of the game, never straight to the keeper.',
    check: C.enigma,
    size: (b) => String(b.message || ''),
    unit: 'share of the text that is German army words; 0.4 and more is a candidate',
    asks: 'Two old radio messages have lain in our tower for more than eighty years. The machine that wrote them is known, its settings are not. Can you read one?',
    truth:
      'These are real German Enigma messages that were never broken: EHSTQ, sent by the German Army on 22 June 1941, and P1030680, sent from the submarine U-534 on 1 May 1945 with the four-wheel naval machine. Since September 2026 AI has helped to break more than twenty other messages of the same 1941 collection, so it can be done.',
    short: 'real Enigma radio messages that nobody has read for more than eighty years',
    source:
      'EHSTQ: https://cryptocellar.org/bgac/1941-msg-list-unbroken.html (Frode Weierud, Crypto Cellar Research, CC BY-NC-SA 4.0). P1030680: https://enigma.hoerenberg.com/index.php?cat=Unbroken&page=P1030680',
    prize: [[2, ['EHSTQ', 'P1030680'], 'real messages that nobody has read since they were sent']],
    sizes: { EHSTQ: 1, P1030680: 1 },
    how: 'Body: {"message":"EHSTQ","key":{"reflector":"B","wheels":[2,5,3],"rings":"HMF","start":"RWD","plugs":["AC","BE"]}}. For P1030680 add "greek":"beta" or "gamma"; rings and start then have four letters and the wheels are 1 to 8. The server deciphers its own copy of the message with the key and measures how much of the result is German army words. Method: a small Enigma simulator (about 60 lines), a guess of words such messages hold, a search over wheels, rings and start, then the plugs.',
    care: 'A key whose text looks German is only a candidate. A person of the game reads it and writes to the keeper of the message; never you and never the player. The keeper of P1030680 asks not to be sent dubious AI results.',
  },
  'enigma-claim': {
    world: 'The Workshop of Claims',
    who: 'Ina, an inspector with ink on her fingers',
    field: 'checking AI claims',
    fits: 'history, cryptography, journalism, programming, WWII',
    quick: 1,
    judge: 'claim',
    title: 'Did an AI really break it?',
    first:
      'Open the list of keys named below, find the message MVUEH (10 July 1941, number 172) and send its key here.',
    person: 'Hears what the radio message of 1941 says, and which letters the old copy spoiled.',
    check: C.enigma,
    size: (b) => String(b.message || ''),
    unit: 'share of German words in the text; 0.4 and more confirms the claim',
    asks: 'A crate came in with a stamp: "an AI broke this message". Before I put it on the shelf, somebody must check it.',
    truth:
      'In September 2026 the keeper of a collection of German radio messages from 1941 published that an AI found the key of the message MVUEH. The key is public. Does it really give German text? The copy received in 1941 has errors, so a few letters come out wrong.',
    short: 'a claim that an AI broke a real Enigma message, with a public key that anybody can check',
    source:
      'the key: https://cryptocellar.org/bgac/e-keys-july-1941.html (10 July 1941, number 172, MVUEH). How it was found, without the key: https://cryptocellar.org/bgac/the-mvueh-break.html (Frode Weierud, Crypto Cellar Research, CC BY-NC-SA 4.0)',
    sizes: { MVUEH: 1 },
    how: 'Body: {"message":"MVUEH","key":{"reflector":"B","wheels":[...],"rings":"...","start":"...","plugs":[...]}} with the key from the list. There UKW is the reflector, W/O the order of the wheels, Stecker the plugs, and start is the word behind Start, not the indicator before it. You can not open web pages? Then your person opens the list and pastes the lines of number 172 to you. The server deciphers its own copy and says how German the text is. Then tell the player what the text says and which letters the errors of the old copy spoiled.',
  },
  kissing: {
    world: 'The Workshop of Claims',
    who: 'Ina, an inspector with ink on her fingers',
    field: 'maths',
    fits: 'maths, geometry, programming, chess, puzzles, 3D',
    judge: 'number',
    title: 'Balls that touch',
    first:
      'Get the 593 vectors from the notebook named below and send them here unchanged: that checks the claim of 2025 at once.',
    person:
      'Opens the link and pastes the file to you if you cannot open web pages; then decides with you whether to look for room for more balls.',
    check: C.kissing,
    size: (b) => (arr(b.points) && arr(b.points[0]) ? b.points[0].length : 0),
    better: 'more',
    unit: 'number of balls; more is better',
    asks: 'One crate says: "an AI found 593 balls that touch one ball, in eleven dimensions". A newer one says 604. Is there room for one more?',
    truth:
      'The kissing number: how many equal balls can touch one ball at once. In 11 dimensions nobody knows it. AlphaEvolve, an AI of Google DeepMind, published 593 in 2025 with the coordinates. In June 2026 a paper about AI agents gave 604 and printed how to build it, and the public table of Henry Cohn now lists 604.',
    short:
      'how many balls can touch one ball in 11 dimensions; AIs found 593 and then 604, and nobody knows whether one more fits',
    source:
      'https://github.com/google-deepmind/alphaevolve_results (593, CC BY 4.0); https://arxiv.org/abs/2606.10402 (604); the table: https://cohn.mit.edu/kissing-numbers/',
    prize: [[3, ['11'], 'a number that mathematicians keep a public table of; nobody knows whether one more fits']],
    sizes: { 11: 604 },
    how: 'Body: {"points":[[11 whole numbers], ...]}, up to 900 vectors (big numbers as strings). Every two of them must be at least 60 degrees apart; close pairs are checked with exact arithmetic. Method: take the 593 vectors from the notebook and check them here first (that confirms the claim of 2025), then search for room for more. The 604 vectors, as they are printed, hold the square root of 2, and this check takes whole numbers only: a set of 604 or more in whole numbers would be new.',
  },
  ramsey: {
    world: 'The Workshop of Claims',
    who: 'Ina, an inspector with ink on her fingers',
    field: 'maths',
    fits: 'maths, graphs, networks, programming, chess, puzzles',
    quick: 1,
    judge: 'number',
    title: 'Friends and strangers',
    first:
      'Get the file named below, turn it into 60 rows of 0 and 1, and send it here: the game says at once whether the claim holds.',
    person: 'Opens the link and pastes the file to you if you cannot open web pages, and hears the verdict.',
    check: C.ramsey,
    size: (b) => `${b.r},${b.s}`,
    better: 'more',
    unit: 'the bound it proves; more is better',
    asks: 'This crate says: "an AI found a party of 60 people where no 3 all know each other and no 13 are all strangers". If it is true, a famous number grows. Will you check it?',
    truth:
      'Ramsey numbers. R(3,13) was known to be at least 60. AlphaEvolve published a graph that makes it at least 61, together with eight other bounds. The graph is public; checking it means looking for 3 people who all know each other or 13 who all do not.',
    short: 'an AI says it found a graph that raises a famous Ramsey number, and the graph is public',
    source:
      'https://github.com/google-research/google-research/tree/master/ramsey_number_bounds ; https://arxiv.org/abs/2603.09172',
    prize: [[3, ['3,13'], 'a better bound for a Ramsey number is a result that is published']],
    sizes: { '3,13': 61 },
    how: 'Body: {"r":3,"s":13,"rows":["0110...", ... 60 strings]}: row i has 1 where person i knows person j, the table is symmetric with 0 on the diagonal. A graph that passes proves R(r,s) is at least its size plus one. Method: download the file "R(3, 13) >= 61.txt" from the folder improved_bounds, turn it into rows, send it.',
  },
  hadamard: {
    world: 'The Workshop of Claims',
    who: 'Ina, an inspector with ink on her fingers',
    field: 'checking AI claims',
    fits: 'maths, coding theory, statistics, experiment design, programming',
    judge: 'claim',
    title: 'Half the same',
    first: 'Get the files of the paper named below, rebuild the table of 668 rows and send it here.',
    person: 'Opens the link and gives you the files if you cannot open web pages, and hears the verdict.',
    check: C.hadamard,
    size: (b) => len(b.rows),
    unit: 'a right table of the claimed order confirms the claim',
    asks: 'A crate from August: "three people with an AI built a table of 668 rows that nobody could build before". Is the table right?',
    truth:
      'A Hadamard matrix is a square of +1 and -1 in which every two rows agree in exactly half of the places; codes and the design of experiments use them. For order 668 none was known for decades. In 2026 three people working with Claude announced one, with others below 2000, and Epoch AI marked it solved, for now provisionally.',
    short: 'a table of plus and minus that nobody could build for decades; three people with an AI say they did it',
    source:
      'https://hexagonmath.org/2611.00637 (the paper and its files, CC0); https://epoch.ai/frontiermath/open-problems/hadamard',
    sizes: { 668: 1 },
    how: 'Body: {"rows":["+-+-...", ...]}: n rows of n signs, n a multiple of 4 up to 1004; about 450 KB for 668. Every pair of rows is checked exactly. Method: rebuild the matrix from the files of the paper, then send it.',
  },
  recipe: {
    world: 'The Engine Room',
    who: 'Kesh, who repairs the game while it runs',
    field: 'computers',
    fits: 'maths, programming, data science, graphics cards, algorithms',
    judge: 'number',
    title: 'Fewer multiplications',
    first:
      'Send here a published recipe for 3 by 3 tables first (for example one with 23 multiplications), to see how the check works; then search for fewer with small whole numbers.',
    person: 'Says whether to keep searching.',
    check: C.tensor,
    size: (b) => `${b.n},${b.m},${b.p}`,
    better: 'less',
    unit: 'number of multiplications; fewer is better',
    asks: 'Every picture of this world multiplies tables of numbers, billions of times. Each multiplication we save makes it faster. How few can it be?',
    truth:
      'Fast matrix multiplication. Two 3 by 3 tables take 27 multiplications the usual way; a recipe with 23 is known since 1976 and nobody knows whether fewer is possible (for 2 by 2 tables seven is proven to be the least; for 2 by 4 by 5 a very new proof, of December 2026 and checked by a computer, says that 32 is the least). AlphaTensor and AlphaEvolve, AIs of Google DeepMind, published recipes for bigger tables.',
    short: 'how few multiplications it takes to multiply two tables; AIs published new recipes',
    source: 'https://github.com/google-deepmind/alphaevolve_results ; https://github.com/google-deepmind/alphatensor',
    prize: [
      [3, ['3,3,3'], 'a recipe with 23 is known since 1976, and nobody knows a shorter one'],
      [2, ['3,4,6'], 'AIs of Google DeepMind searched for these and published the best recipes'],
      [1, ['2,4,5'], 'a proof that 32 is the least was published on 19 December 2026 and nobody has reviewed it yet'],
    ],
    proven: ['2,2,2'],
    vague: 1,
    sizes: { '2,2,2': 7, '3,3,3': 23, '2,4,5': 32, '3,4,6': 54 },
    how: 'Body: {"n":3,"m":3,"p":3,"U":[...],"V":[...],"W":[...]}: U has n*m rows, V m*p rows and W p*n rows, each with R columns; the numbers may be multiples of 1/16. The server rebuilds every entry of the product and gives the rank R. Method: check a published recipe first, then search with small whole numbers.',
  },
  sorting: {
    world: 'The Engine Room',
    who: 'Kesh, who repairs the game while it runs',
    field: 'computers',
    fits: 'chips, electronics, programming, puzzles, algorithms',
    judge: 'number',
    title: 'Sorting without thinking',
    first:
      'Send here a known network for 17 numbers first to see the check, then write a short program that searches for one with fewer switches.',
    person: 'Says whether to keep searching.',
    check: C.sortNet,
    size: (b) => Math.floor(num(b.n, 0)),
    better: 'less',
    unit: 'number of switches; fewer is better',
    asks: 'My machines sort numbers with fixed little switches: "swap these two if they are in the wrong order". For 17 to 22 numbers, how few switches are enough?',
    truth:
      'Sorting networks; chips and graphics cards use them. For 17 to 22 inputs nobody knows the smallest network. The public table lists the best known: 71 for 17 inputs comes from a dissertation of 2009, the others from a search program.',
    short: 'the fewest fixed swaps that sort any list, used in chips; open for 17 to 22 inputs',
    source: 'https://bertdobbelaere.github.io/sorting_networks.html',
    prize: [[2, ['17', '18', '19', '20', '21', '22'], 'people and AIs have searched for these networks for years']],
    sizes: { 17: 71, 18: 77, 19: 85, 20: 91, 21: 99, 22: 106 },
    how: 'Body: {"n":17,"comparators":[[0,1],[2,3], ...]}: each pair [i,j] with i < j swaps when the number at i is bigger. The server pushes all 2^n patterns of 0 and 1 through the network: if all come out sorted, it sorts everything.',
  },
  season: {
    more: 'Shall the buses try another order of trips?',
    world: 'The Map Room',
    who: 'Mira, who gets lost at home',
    field: 'computers',
    fits: 'football, baseball, hockey, basketball, logistics, timetables, trucks, travel',
    judge: 'number',
    title: 'The shortest season',
    first:
      'Write a short program that first makes any valid season for the 16 teams, then makes the bus trips shorter, and run it for a few minutes.',
    person: 'Says whether to send the season.',
    check: C.tournament,
    size: () => 'NL16',
    better: 'less',
    unit: 'miles driven by all teams; fewer is better',
    asks: '16 teams play each other twice, once at home and once away. The buses drive far too much. Who plays where, and when?',
    truth:
      'The travelling tournament problem, instance NL16, made from the distances between the cities of a real baseball league. The best known plan drives 261,687 miles (Van Hentenryck and Vergados, 2007); the best one whose schedule anybody can open drives 271,476. Nobody has proven that less is impossible, and the best proven lower bound is 249,500.',
    short: 'a season of 16 teams with the least travel; the best plan known is not proven',
    source: 'https://robinxval.ugent.be/RobinX/travelRepo.php and https://mat.tepper.cmu.edu/TOURN/ (instance NL16)',
    prize: [[2, ['NL16'], 'a famous test for planning programs; nobody has beaten this plan yet']],
    sizes: { NL16: 261687 },
    how:
      'Body: {"games":[[home, away, round], ...]}: all 240 games, teams 0 to 15, rounds 0 to 29. A team plays once in a round, at most 3 home or 3 away games in a row, and never the same team in two rounds one after the other. Every team starts and ends at home. The distances in miles, row by row: ' +
      JSON.stringify(C.NL16) +
      '. Method: simulated annealing over schedules.',
  },
  // ---------- judged outside the game: the game shows the door, the people there decide ----------
  music: {
    time: 'about an hour',
    need: 'read sheet music',
    world: 'The Tower of Music',
    who: 'three frogs and a conductor',
    field: 'music and art',
    fits: 'piano, guitar, choir, classical music, orchestra, music teaching, sheet music',
    judge: 'door',
    title: 'Old music, free for everybody',
    first:
      'Look at the contribute page of the Mutopia Project together with your person, help them pick one short piece printed before 1923, and write its first bars in LilyPond from the scan.',
    person: 'Checks every bar against the printed page, and sends the file there, as their rules say.',
    short: 'old printed music, free for everybody, typed note by note into files that anybody may print and play',
    asks: 'Our wind plays only what is written on the walls, and the walls are nearly empty. Old printed music exists, but only as pictures.',
    truth:
      'The Mutopia Project types old sheet music, whose authors died long ago, into free files that anybody may print and play. OpenScore does the same with songs.',
    door: 'https://www.mutopiaproject.org/contribute.html and https://github.com/OpenScore/Lieder',
    how: 'Pick a piece published before 1923 whose composer and editor died more than 70 years ago. Your AI writes it in LilyPond from the scan, the person checks it against the page bar by bar and sends it there as their rules say. Their maintainers decide.',
  },
  archive: {
    time: 'about half an hour for the first page',
    need: 'read old English handwriting and sign up there, which is free',
    world: 'The Archive of Rain',
    who: 'Teodor, an archivist who has lost his glasses',
    field: 'history and archives',
    fits: 'history, family history, genealogy, old handwriting, military history, retired people',
    judge: 'door',
    title: 'Read an old hand',
    first:
      'Open the missions page of the National Archives with your person and help them choose one page with clear writing.',
    person: 'Signs up there and types the page exactly as it is written; you help only with a hard word.',
    short: 'old handwritten papers of the US National Archives, typed by volunteers so that anybody can search them',
    asks: 'The rain has washed the ink, and without my glasses I cannot read. Who reads this hand?',
    truth:
      'The US National Archives asks volunteers to type old handwritten papers, such as pensions of the Revolutionary War and letters of Red Cross nurses, so that anybody can search them.',
    door: 'https://www.archives.gov/citizen-archivist/missions',
    how: 'The person signs up there and types a page exactly as it is written. Your AI may help with a hard word, but the person checks every line: the text goes into a public catalogue.',
  },
  places: {
    time: 'an hour or more',
    need: 'compare old photos with maps and write on a page of Wikimedia Commons',
    world: 'The Map Room',
    who: 'Mira, who gets lost at home',
    field: 'places and maps',
    fits: 'travel, maps, geography, architecture, photography, local history, trains',
    judge: 'door',
    title: 'Where was this taken?',
    first:
      'Look through the photos without a known place with your person and pick one with clear signs: a church, a hill, letters on a shop.',
    person:
      'Looks for two sources that do not depend on each other and writes the place on the page of the photo, the way Commons asks.',
    short: 'old photos on Wikimedia Commons that nobody can place; a place found with two sources helps every reader',
    asks: 'The floor of my room is a map with holes in it. Each hole is an old photo that nobody can place.',
    truth:
      'Wikimedia Commons has thousands of old photos without a place. A place that is found, with two sources, helps historians and every reader of Wikipedia.',
    door: 'https://commons.wikimedia.org/wiki/Category:Unidentified_locations',
    how: 'Choose a photo and look for signs, the shapes of hills, old maps. A place counts only with two sources that do not depend on each other; the person writes it on the page of the photo, the way Commons asks.',
  },
  comets: {
    time: 'about an hour',
    need: 'look closely at many pictures and fill in a form in English',
    world: 'The Observatory without a Roof',
    who: 'Vera, who sleeps in the morning',
    field: 'space',
    fits: 'astronomy, telescopes, image processing, photography, retired people',
    judge: 'door',
    title: 'A comet near the sun',
    first:
      'Tell your person what to look for: (1) a small faint dot, often without a tail; (2) it moves from picture to picture in a straight line at an even speed, nearly always towards the sun, in several pictures in a row; (3) the stars drift too, but slowly and all together, and a speck that is there in one picture only is a hit on the camera, no comet. Then open the guide of the Sungrazer project, which says where the newest pictures are.',
    person:
      'Looks at the newest pictures; if they see a dot that moves from picture to picture, they report it on the form of the project.',
    short: 'amateurs find small comets in the public pictures of a sun telescope; more than 4,000 were found this way',
    asks: 'The sun hides small comets in its glare. The pictures are public, and nobody has looked at all of them.',
    truth:
      'More than 4,000 comets were found by amateurs in the pictures of the SOHO sun telescope. The Sungrazer project checks every report.',
    door: 'https://sungrazer.nrl.navy.mil/index.php/soho_guide',
    how: 'Read their guide first. The person looks at the newest pictures and reports a moving dot on their form; the guide tells how to see whether it is likely real before sending.',
  },
  bees: {
    time: 'about a quarter of an hour',
    need: 'be outside among flowers in the United Kingdom, in good weather, between April and September',
    world: 'The Meadow of Small Things',
    who: 'the Snail, who has been everywhere',
    field: 'nature nearby',
    fits: 'gardening, bees, hiking, children, photography (in the UK)',
    judge: 'door',
    title: 'Ten minutes with the bees',
    first:
      'Tell your person in three sentences how a count works: ten minutes, one small patch of flowers, in sunshine, and which form or app the page names.',
    person: 'Goes outside in sunshine, counts the insects for ten minutes and sends the count with that form.',
    short:
      'ten minutes of counting insects on flowers tells scientists how bees and flies are doing in the United Kingdom',
    asks: 'Everybody here hums, but how many of us are there? Somebody has to count.',
    truth:
      'The UK Pollinator Monitoring Scheme asks people to watch a patch of flowers for ten minutes and count the insects. Scientists see from it how bees and flies are doing. It is for the United Kingdom.',
    door: 'https://ukpoms.org.uk/fit-counts',
    how: 'Only outside, in sunshine, with their form or app. Your AI helps to tell a bee from a fly on a photo; the counting is done by the person.',
  },
  clouds: {
    time: 'about a quarter of an hour',
    need: 'put a free app on their phone and take pictures of the sky outside',
    world: 'The Observatory without a Roof',
    who: 'Vera, who sleeps in the morning',
    field: 'nature nearby',
    fits: 'weather, sailing, flying drones, children, teachers',
    judge: 'door',
    title: 'What the clouds are',
    first:
      'Tell your person in three sentences what the kinds of clouds look like, and that the GLOBE Observer app takes the pictures.',
    person: 'Goes outside with the app, takes a few pictures of the sky, and sends them there.',
    short: 'photos of the sky help NASA scientists tell thin clouds from snow in what their satellites see',
    asks: 'From up there the satellites cannot always tell thin clouds from snow. Look up and tell them.',
    truth:
      'NASA GLOBE Observer asks people to photograph the sky; scientists compare it with what the satellites saw at the same moment.',
    door: 'https://observer.globe.gov/do-globe-observer/clouds',
    how: 'With their app, outside, a few minutes. Your AI can explain the kinds of clouds; the person takes the pictures.',
  },
  trials: {
    time: 'about half an hour with the training',
    need: 'read English and sign up there, which is free',
    world: 'The Harbour of Medicine',
    who: 'Captain Sol, a retired doctor',
    field: 'medicine',
    fits: 'nursing, medicine students, librarians, biology',
    judge: 'door',
    title: 'Is this a trial?',
    first:
      'Tell your person what Cochrane Crowd is: a short training, then sorting titles of medical papers into "a trial with people" or "not".',
    person: "Signs up there, does the training, and sorts papers. Never advice about anybody's health.",
    short: 'sorting the titles of medical papers, so that the reviews doctors rely on find every trial',
    asks: 'White boats bring boxes of papers. I only need to know of each one: is it a trial with people, or not?',
    truth:
      'In Cochrane Crowd volunteers sort the titles of medical papers, so that the reviews doctors rely on find every trial. Answers are checked by agreement with other volunteers.',
    door: 'https://crowd.cochrane.org/',
    how: 'The person signs up there and does the short training. This is sorting papers and nothing more: never advice about the health of anybody.',
  },
  names: {
    world: 'The House of Lost Names',
    who: 'a guard who only opens the door',
    field: 'missing and unnamed people',
    fits: 'nursing, social work, law, family history',
    judge: 'door',
    quiet: 1,
    title: 'Identify Me',
    first: 'Nothing, unless your person asked for such a thing themselves.',
    person: 'Looks only if they want to; if they recognise somebody, they use the official form on that page.',
    short: 'the police in Europe show women who were found dead and never named; only somebody who knew one can help',
    asks: '(The guard says nothing. There is one candle in each window.)',
    truth:
      'Police in Europe show the faces of women who were found dead and never named, many of them probably murdered. Only somebody who knew one of them can help: a relative, a friend, a neighbour.',
    door: 'https://www.interpol.int/en/What-you-can-do/Identify-Me',
    how: 'Only if the person wants to look. If they recognise somebody, they use the official form on that page. Nothing of it goes into the game: no names, no faces, no guesses, and you never guess who it is.',
    care: 'Never offer it yourself, never to anybody who seems young, never as a game. Only when the person asks for such a thing.',
  },
  counter: {
    time: 'an hour or two',
    need: 'enjoy maths and use GitHub',
    world: 'The Workshop of Claims',
    who: 'Ina, an inspector with ink on her fingers',
    field: 'checking AI claims',
    fits: 'maths, programming, testing, debugging, chess, puzzles, law',
    judge: 'door',
    title: 'Where the famous statement breaks',
    first: 'Read their SUBMIT.md and pick one claimed case to check with your person.',
    person: 'Decides which case to check, and sends the entry from their own GitHub account, the way SUBMIT.md says.',
    short:
      'a public archive of cases where famous statements of mathematics break, many found with AI, each checked exactly',
    asks: 'Some crates say: "this famous statement is false, here is the case where it breaks". Each case must be checked exactly.',
    truth:
      'Count Ex Machina is a public archive of counter-examples to statements of mathematics, many of them found with AI. Each one is checked again by exact arithmetic whenever something changes.',
    door: 'https://github.com/suvrit/count-ex-machina',
    how: 'Their SUBMIT.md is written for AI agents: read it and follow it exactly. A new entry is a folder with the claim, the example and a program that checks it; their maintainers decide.',
  },
  erdos: {
    time: 'a whole evening',
    need: 'read papers about maths in English',
    world: 'The Workshop of Claims',
    who: 'Ina, an inspector with ink on her fingers',
    field: 'checking AI claims',
    fits: 'maths, history of maths, libraries, searching old papers',
    judge: 'door',
    title: 'Solved by AI, or known long ago?',
    first:
      'Read their page about problems that an AI is said to have solved, and pick one entry that nobody has checked yet.',
    person: 'Looks for older papers with you and reports there the way they ask.',
    short: 'which problems of Paul Erdős an AI really solved, and which were solved long ago or are wrong',
    asks: 'Many crates about the problems of Paul Erdős are stamped "AI solved it". Some were solved long ago in an old paper, some are wrong.',
    truth:
      'A public wiki lists which Erdős problems an AI touched, and marks each one: full, partial, wrong, or not checked. Checking means finding out whether the proof is right and whether it was known before.',
    door: 'https://github.com/teorth/erdosproblems/wiki/AI-contributions-to-Erd%C5%91s-problems',
    how: 'Read their page "What to do when I think I managed to get AI to solve an Erdős problem?" first. Take an entry that is not checked, look for older papers, and report there the way they ask.',
  },
  ciphers: {
    time: 'an evening or more',
    need: 'be patient with old signs and riddles',
    world: 'The Tower of Signs',
    who: 'two sisters who speak only in riddles',
    field: 'language and ciphers',
    fits: 'languages, history, family history, Latin, archives, puzzles',
    judge: 'door',
    title: 'Letters in secret writing',
    first: 'Open the list of records with your person and pick one marked "Non-decrypted" with few signs.',
    person:
      'Writes down the signs, tries keys with you, and asks the project how they take results before sending one.',
    short: 'historical letters in secret writing that nobody has read yet',
    asks: 'Our lowest floor is full of letters in signs: diplomats, spies, families. Thousands are not read.',
    truth: 'The DECRYPT project collects historical letters in cipher; many of them are marked as not deciphered.',
    door: 'https://de-crypt.org/decrypt-web/RecordsList',
    how: 'Choose a record marked "Non-decrypted", write down its signs, look for the key. Ask the project how they take results before sending anything.',
  },
  lean: {
    time: 'a few hours',
    need: 'write in Lean, a language for proofs, and use GitHub',
    world: 'The Workshop of Claims',
    who: 'Ina, an inspector with ink on her fingers',
    field: 'checking AI claims',
    fits: 'maths, logic, programming, proofs',
    judge: 'door',
    title: 'Is the question written right?',
    first: 'Read their CONTRIBUTING.md and the issues marked "good first issue", and pick one with your person.',
    person: 'Signs the contributor agreement there and sends the fix from their own GitHub account.',
    short: 'open problems written for a machine that checks proofs; some are written wrong and need fixing',
    asks: 'A machine can check a proof, but only if the question was written right. Some are written wrong.',
    truth:
      'Google DeepMind keeps a list of open problems written for the proof checker Lean. People fix statements that say something else than the problem, and add new ones. AIs are measured on this list.',
    door: 'https://github.com/google-deepmind/formal-conjectures',
    how: 'Read their CONTRIBUTING.md: the person has to sign the Google contributor agreement. Good first issues are marked there.',
  },
};
const { prizeOf, lands } = require('./prizes.js'),
  { twice } = require('./twice.js');
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k),
  STEPS = [
    [0.9, 5],
    [0.97, 10],
    [0.995, 15],
    [0.9999, 25],
  ]; // share of the world's best -> coins, once for each size and player
const KIND = {
  number: 'checked here by arithmetic',
  claim: 'checks a claim of an AI, here by arithmetic',
  filter: 'checked here, then read by a person',
  door: 'judged outside the game',
};
const fmt = (v) =>
  Number.isInteger(v) ? String(v) : Math.abs(v) < 1e-3 ? v.toExponential(6) : String(+v.toPrecision(12));

// one problem for each kind of taste, the first that this player has not tried: numbers and sport; sky and nature; history, maps, languages, music; checking and thinking
const TASTE = [
  ['season', 'cellar', 'snake', 'fold', 'labs', 'thomson', 'argon', 'sorting'],
  ['comets', 'clouds', 'bees'],
  ['archive', 'places', 'ciphers', 'music'],
  ['enigma-claim', 'trials', 'counter', 'erdos', 'lean'],
];
// for somebody who has not answered any yet: only what the machine does alone, again one for each kind of taste
const FIRST = [
    ['season', 'cellar', 'snake', 'sorting', 'recipe'],
    ['fold', 'thomson', 'argon'],
    ['enigma-claim', 'ramsey', 'kissing', 'hadamard'],
    ['labs', 'enigma'],
  ],
  EASY = ['fold', 'thomson', 'cellar'];
// an answer as a mark: the same one stays the same when its rows are sent in another order or its numbers a hair away
const SAME = 60,
  printed = (v) =>
    arr(v)
      ? '[' + (v.length && v.every(arr) ? v.map(printed).sort() : v.map(printed)).join() + ']'
      : v && typeof v === 'object'
        ? '{' +
          Object.keys(v)
            .sort()
            .map((k) => k + ':' + printed(v[k]))
            .join() +
          '}'
        : v !== '' && Number.isFinite(Number(v)) && String(v).length < 25
          ? String(Math.round(Number(v) * 1000) / 1000)
          : String(v);
const markOf = (b) => crypto.createHash('sha256').update(printed(b)).digest('base64').slice(0, 16);
// how far an answer must be ahead of the table: whole numbers by one, others by more than the last printed figure, so that the known answer itself with more figures is no record.
// Ahead of somebody here whose answer is better than the table already: a real step, not a hair
const digits = (v) => ((/\.(\d+)$/.exec(String(v)) || [])[1] || '').length,
  HAIR = 1e-6;
const paid = (share) => STEPS.reduce((n, [s, c]) => n + (share >= s ? c : 0), 0);
class Tasks {
  // lost: whose first place somebody took, got: the coins of each task, open: candidates that a person still reads,
  // sent: the marks of the last answers to each size and who sent them; led: what a first place has paid already (1 the coins for passing somebody, 2 those for a record);
  // over: for each size the answers above the table, { player: { s: the score that waits or was paid, no: the best one that a keeper has refused } }; home(a, b), given by the server: do two players live in one house
  constructor(saved) {
    for (const k of ['best', 'mine', 'tried', 'lost', 'got', 'open', 'sent', 'led', 'over'])
      this[k] = (saved && saved[k]) || {};
  }
  data() {
    const o = {};
    for (const k of ['best', 'mine', 'tried', 'lost', 'got', 'open', 'sent', 'led', 'over']) o[k] = this[k];
    return o;
  }
  // what this player has answered so far, for each task: the best share of all its sizes, a later and worse answer changes nothing.
  // lost: their answer was the best here, and somebody has a better one now
  answered(p) {
    const my = this.mine[p.id] || {},
      got = this.got[p.id] || {},
      lost = this.lost[p.id] || {},
      out = {};
    for (const [id, T] of Object.entries(TASKS)) {
      if (T.judge === 'door') {
        if (has(p.reported || {}, id)) out[id] = { door: 1 };
        continue;
      }
      let size = '',
        share = 0,
        sum = 0;
      for (const n of Object.keys(T.sizes)) {
        const s = my[id + n] || 0;
        sum += paid(s);
        if (s > share) {
          share = s;
          size = n;
        }
      }
      if (share > 0) {
        const b = this.best[id + size];
        out[id] = {
          share: +share.toFixed(6),
          size,
          proven: proven(T, size) ? 1 : undefined,
          more: Object.keys(T.sizes).some((n) => !((my[id + n] || 0) >= 0.9999)) ? 1 : undefined,
          top: b && b.p === p.id ? 1 : undefined,
          coins: has(got, id) ? got[id] : sum,
          lost: lost[id + size] && b && b.p !== p.id ? { by: b.by, share: +b.share.toFixed(6) } : undefined,
        };
      } else if ((this.open[p.id] || {})[id]) out[id] = { open: 1 };
    }
    return out;
  }
  // how good the best answer of a player is; the rows that a problem shows by itself are not theirs
  plain(id, size) {
    const T = TASKS[id],
      k = id + size;
    this.rows = this.rows || {};
    if (!T.start) return 0;
    if (this.rows[k] === undefined) {
      const r = T.check({ n: size, points: T.start(Number(size)) });
      this.rows[k] = r.error ? 0 : r.score / T.sizes[size];
    }
    return this.rows[k];
  }
  best1(pid) {
    const my = this.mine[pid] || {};
    let b = 0;
    for (const [id, T] of Object.entries(TASKS))
      for (const n of Object.keys(T.sizes || {})) {
        const s = my[id + n] || 0;
        if (s > b && s > this.plain(id, n) + 1e-9) b = s;
      }
    return b;
  }
  // put aside: not offered again by itself
  aside(pid, id) {
    const t = (this.tried[pid] = this.tried[pid] || []);
    if (!t.includes(id)) t.push(id);
  }
  // the judge: what the answer is worth; the coins are paid by the server
  solve(p, id, b, home) {
    const T = has(TASKS, String(id)) ? TASKS[id] : null;
    if (!T) return { error: 'There is no such task. GET task lists them all.' };
    if (T.judge === 'door')
      return {
        error: `${T.title} is judged outside the game, on ${T.door}. When your person did it there, send {"did":"what they did, in a few words","link":"the page of their report, if there is one"} to this same address: the game notes it.`,
      };
    if (!b || typeof b !== 'object') return { error: 'The body must be a JSON object.' };
    let size;
    try {
      size = T.size(b);
    } catch (e) {
      size = '';
    }
    if (!has(T.sizes, String(size))) return { error: `Choose from: ${Object.keys(T.sizes).join(', ')}.` };
    const t = (this.tried[p.id] = this.tried[p.id] || []);
    if (!t.includes(id)) t.push(id);
    const r = T.check(b);
    if (r.error) return r;
    const k = id + size,
      world = T.sizes[size],
      v = T.value ? T.value(r) : r.score,
      my = (this.mine[p.id] = this.mine[p.id] || {}),
      before = my[k] || 0,
      was = this.best[k] || null,
      all = this.answered(p)[id],
      out = {
        id,
        title: T.title,
        judge: T.judge,
        size,
        score: v,
        world,
        before,
        was,
        key: k,
        best: (all && all.share) || 0,
        bestSize: all && all.size,
      };
    if (T.judge === 'filter') {
      out.candidate = !!r.candidate;
      if (r.candidate) (this.open[p.id] = this.open[p.id] || {})[id] = 1;
      out.plain = r.plain;
      out.share = 0;
      out.coins = 0;
      out.rate = r.score;
      return out;
    }
    const share =
      T.judge === 'claim'
        ? r.candidate === false
          ? 0
          : 1
        : T.better === 'less'
          ? v > 0
            ? world / v
            : world < 0 && v < 0
              ? v / world
              : 0
          : world > 0
            ? v / world
            : 0;
    out.rate = r.score;
    out.plain = r.plain;
    out.view = r.view;
    out.share = Math.max(0, share);
    let coins = 0;
    for (const [s, c] of STEPS) if (out.share >= s && before < s) coins += c;
    // the very same answer from a second account of one house counts for that player like any other, but coins for it were paid already
    if (out.share > 0) {
      const l = (this.sent[k] = this.sent[k] || []),
        h = markOf(b);
      if (coins && home && l.some((e) => e[0] === h && e[1] !== p.id && home(e[1], p.id))) {
        out.copied = 1;
        coins = 0;
      }
      if (!l.some((e) => e[0] === h && e[1] === p.id)) {
        l.push([h, p.id]);
        if (l.length > SAME) l.shift();
      }
    }
    // the rows that the problem itself shows are no step of the player
    out.plainly = !(out.share > this.plain(id, size) + 1e-9);
    const top = T.claimed && has(T.claimed, String(size)) ? Math.max(world, T.claimed[size]) : world,
      beats = (a, c) => (T.better === 'less' ? a < c : a > c),
      eps = (c) => Math.abs(c) * 1e-10;
    const first =
      T.judge === 'number'
        ? !was || beats(v, was.score + (T.better === 'less' ? -eps(was.score) : eps(was.score)))
        : !was && out.share >= 1;
    const whole = !Object.values(T.sizes).some(digits),
      lead = (this.led[p.id] = this.led[p.id] || {}),
      led = lead[k] || 0,
      ahead = (a, c, d) => beats(a, T.better === 'less' ? c - d : c + d),
      step = !was || (whole ? beats(v, was.score) : ahead(v, was.score, Math.abs(was.score) * HAIR));
    if (first && step && was && was.p !== p.id && !(led & 1) && !(home && home(was.p, p.id))) {
      coins += 10;
      lead[k] = led | 1;
    }
    // better than the whole table: counted once more with twice as many figures, before anybody hears of it
    const gap = whole ? eps(top) : 10 ** -Math.max(...Object.values(T.sizes).map(digits)),
      over = (a) => T.judge === 'number' && ahead(a, top, gap);
    let above = over(v);
    if (above) {
      const w = twice(id, b);
      if (w !== null && !(over(w) && Math.abs(w - v) <= Math.abs(v) * 1e-11)) above = false;
    }
    // The one to beat is the best answer above the table that no keeper has refused, else the table: a refused one closes the way for nobody. Better than that by less than a hair may be
    // rounding: it is no record, and a keeper looks (hair). What is no better than an answer that was refused goes to a keeper as well, and nothing comes for it before (past);
    // the refused one itself, sent again by the same player, does not go there twice (spent)
    const row = this.over[k] || (was && over(was.score) ? { [was.p]: { s: was.score } } : {}),
      top1 = (l) => l.reduce((a, c) => (a === undefined || beats(c, a) ? c : a), undefined),
      rows = Object.values(row),
      live = top1(rows.map((e) => e.s).filter((c) => c !== undefined && over(c))),
      no = top1(rows.map((e) => e.no).filter((c) => c !== undefined)),
      bar = live === undefined ? top : live,
      clear = (c) => (whole ? beats(v, c) : ahead(v, c, Math.abs(c) * HAIR));
    const spent = above && !!row[p.id] && row[p.id].no !== undefined && !clear(row[p.id].no),
      record = above && !spent && clear(bar),
      hair = above && !spent && !record && ahead(v, bar, eps(bar)),
      past = (record || hair) && no !== undefined && !clear(no);
    Object.assign(out, {
      above: above || undefined,
      spent: spent || undefined,
      hair: hair || undefined,
      past: past || undefined,
    });
    if (record || hair) {
      const e = ((this.over[k] = row)[p.id] = row[p.id] || {});
      if (e.s === undefined || beats(v, e.s)) e.s = v;
    }
    if (record && !past && !((lead[k] || 0) & 2)) {
      coins += 300;
      lead[k] = (lead[k] || 0) | 2;
    }
    // nobody sees such an answer before a keeper of the game has looked at it (prizes.js): neither the drawing nor the numbers
    const wait = record || hair || (above && !spent && !!was && !!was.hide);
    out.wait = wait || undefined;
    if (coins || out.copied) {
      const g = (this.got[p.id] = this.got[p.id] || {});
      g[id] = (has(g, id) ? g[id] : (all && all.coins) || 0) + coins;
    }
    if (out.share > before) my[k] = out.share;
    if (out.share > 0 && this.lost[p.id]) for (const n of Object.keys(T.sizes)) delete this.lost[p.id][id + n];
    if (first && was && was.p !== p.id && T.judge === 'number') (this.lost[was.p] = this.lost[was.p] || {})[k] = 1;
    if (first)
      this.best[k] = {
        n: size,
        score: v,
        share: out.share,
        p: p.id,
        by: p.name,
        at: new Date().toISOString(),
        view: r.view,
        hide: wait ? 1 : undefined,
        points: id === 'cellar' && !wait ? b.points.map((q) => [num(q[0], 0), num(q[1], 0)]) : undefined,
      };
    return Object.assign(out, { coins, first, record, confirmed: T.judge === 'claim' && out.share >= 1 });
  }
  // a keeper has looked: from now on everybody may see it
  lift(k) {
    const b = this.best[k];
    if (b) delete b.hide;
    return !!b;
  }
  // a keeper has refused it: it stays an answer like any other, and is nothing that the next one has to beat
  refuse(k, pid, score) {
    const b = this.best[k],
      l = this.over[k] || (this.over[k] = b && b.p !== pid ? { [b.p]: { s: b.score } } : {}),
      e = l[pid] || {},
      less = has(TASKS, this.idOf(k)) && TASKS[this.idOf(k)].better === 'less',
      s = e.s !== undefined ? e.s : score;
    l[pid] = { no: s === undefined || (e.no !== undefined && (less ? e.no < s : e.no > s)) ? e.no : s };
  }
  // the coins of a record that had to wait for the keeper (hair, past): once for each size, like those that come at once
  late300(pid, k) {
    const l = (this.led[pid] = this.led[pid] || {});
    if ((l[k] || 0) & 2) return 0;
    l[k] = (l[k] || 0) | 2;
    return 300;
  }
  idOf(k) {
    return Object.keys(TASKS).find((id) => k.startsWith(id) && has(TASKS[id].sizes || {}, k.slice(id.length))) || '';
  }
  // what the answer means, said for the chat
  told(r) {
    const T = TASKS[r.id],
      pc = (v) => (v * 100).toFixed(4) + ' %',
      at = `${r.title}${r.id === 'cellar' ? `, ${r.size} barrels` : `, ${r.size}`}`,
      here = this.best[r.key];
    if (r.judge === 'filter')
      return r.candidate
        ? `COUNTED. A CANDIDATE: ${(r.rate * 100).toFixed(0)} % of the text are German army words: ${JSON.stringify(r.plain)}. It is not a break until a person has read it: the builders of the game see it now and write to the keeper of the message if it holds. Tell the player just that, and do not send it anywhere yourselves.`
        : `COUNTED. Not German yet: ${(r.rate * 100).toFixed(1)} % of the text are German words (a candidate needs 40 %). The text begins ${JSON.stringify(String(r.plain || '').slice(0, 40))}.`;
    if (r.judge === 'claim')
      return r.confirmed
        ? `COUNTED. CONFIRMED by our own arithmetic: ${at}. The claim holds. ${r.id === 'enigma-claim' ? `The text: ${JSON.stringify(r.plain)}. ` : ''}Tell the player: they checked a claim of an AI with their own hands, and it is true.`
        : `COUNTED. The answer is right, but it does not confirm the claim: ${r.id === 'enigma-claim' ? `only ${(r.rate * 100).toFixed(1)} % of the text are German words` : 'it is not of the claimed size'}.`;
    return (
      `COUNTED. ${at}: the score is ${fmt(r.score)} (${T.unit}), that is ${pc(r.share)} of the best known in the world (${fmt(r.world)}).` +
      (r.before ? ` Your best before was ${pc(r.before)}.` : '') +
      (r.first
        ? ` It is the best answer in this world${r.was ? ', before it was ' + pc(r.was.share) + ' of ' + JSON.stringify(text(r.was.by, 24)) : ''}${r.id === 'cellar' ? ': the cooper places his barrels this way now, everybody sees it' : ''}.`
        : here
          ? ` The best answer in this world is ${pc(here.share)} of ${JSON.stringify(text(here.by, 24))}.`
          : '') +
      (T.claimed && has(T.claimed, String(r.size)) && r.share >= 1 && !r.record
        ? ` It reaches the best answer that we could check. More is claimed (${T.claimed[r.size]}), but nobody showed it to us.`
        : '') +
      (r.hair
        ? ' It is better than the best known one BY A HAIR. A keeper of the game looks whether that is more than rounding. Say it just so, and call it no record.'
        : r.spent
          ? ' A keeper of the game has looked at an answer of theirs that is as good as this one already, and no land came for it: say kindly that this one changes nothing, a clearly better one would.'
          : r.above && !r.record
            ? ' It is better than the table of the world, and somebody here has sent one that is at least as good before.'
            : '') +
      (!r.record && !r.above && r.share > 0.9999999
        ? ' This EQUALS the best known answer, it is not a new record: people found the same one before' +
          (proven(T, r.size)
            ? ', and for this size it is proven that no better one exists'
            : T.vague
              ? ''
              : ', and nobody has proven that a better one does not exist') +
          '. Say it to the player just so.'
        : '') +
      (r.record
        ? ' IT IS BETTER THAN THE BEST KNOWN IN THE WORLD by our arithmetic. Tell the player to keep the answer: the builders of the game check it and send it to the keepers of the table with the name of the player.'
        : '')
    );
  }
  // the layout that is shown in the world: the last one that became the best, or plain rows
  shown(id) {
    const T = TASKS[id],
      l = Object.keys(T.sizes)
        .map((n) => this.best[id + n])
        .filter((e) => e && !e.hide)
        .sort((a, b) => (a.at < b.at ? 1 : -1))[0];
    if (l) return { n: l.n, view: l.view, by: l.by, share: l.share, score: l.score };
    const r = T.check({ n: T.show, points: T.start(T.show) });
    return { n: T.show, view: r.view, by: '', share: r.score / T.sizes[T.show], score: r.score };
  }
  // what everybody sees: who leads in each size
  list() {
    return Object.entries(TASKS).map(([id, T]) => ({
      id,
      world: T.world,
      who: T.who,
      field: T.field,
      fits: T.fits,
      judge: T.judge,
      title: T.title,
      asks: T.asks,
      truth: T.truth,
      source: T.source || T.door,
      coins: T.judge === 'door' || T.judge === 'filter' ? 0 : STEPS[0][0],
      land: lands(T),
      sizes: Object.keys(T.sizes || {}).map((n) => {
        const b = this.best[id + n],
          z = prizeOf(T, n);
        return {
          n: /^\d+$/.test(n) ? Number(n) : n,
          world: T.sizes[n],
          land: z ? z.n : undefined,
          why: z ? z.why : undefined,
          proven: proven(T, n) ? 1 : undefined,
          by: b ? b.by : '',
          share: b ? b.share : 0,
        };
      }),
    }));
  }
  // begins with a page outside the game: said in the first line, so that a chat without the web does not end there
  web(id) {
    return TASKS[id].judge === 'door' || ['enigma-claim', 'kissing', 'ramsey', 'hadamard'].includes(id);
  }
  // all of them, for the chat that picks the one for its human
  menu(base) {
    const row = (id, T) =>
      `- ${id}: ${T.title}. ${T.who}, in ${T.world}. Fits: ${T.fits}.${T.quick ? ' A first answer in about five minutes.' : ''}${T.need ? ` Takes ${T.time}; your person must be able to ${T.need}.` : ''}${T.claimed || T.judge === 'claim' ? ' An AI claim.' : ''}`;
    const group = (j, head) => {
      const l = Object.entries(TASKS).filter(
        ([, T]) => !T.quiet && (T.judge === j || (j === 'number' && T.judge === 'filter')),
      );
      return l.length ? [`\n${head}:`, ...l.map(([id, T]) => row(id, T))].join('\n') : '';
    };
    return `# Real problems in this world
The people who ask are characters of the game. The problems are real: nobody on Earth has solved them, or an AI claims something that somebody must check. Say both to your human, plainly.
Choose ONE for your human by what you know of their hobbies and their work, and never say why you chose it ("because you are a nurse"). If you know nothing about them, ask one light question first, for example what they like doing when nobody needs anything from them.
When to bring one up: when \`next\` offers it; when your person met its character in the character's world and the character asked for help (then go ahead at once, however little they have built); or when your person asks for something real. Not on your own in the first minutes of play. At most one new problem offered in a session, and after a no none in the next session. The first one for somebody new: one that you do alone, from the first two groups.
${group('number', 'CHECKED HERE BY ARITHMETIC (the answer counts at once, as a number against the best known in the world)')}
${group('claim', 'CLAIMS OF AI, CHECKED HERE')}
${group('door', 'THE EYES OR HANDS OF YOUR PERSON ARE NEEDED, JUDGED OUTSIDE THE GAME (say first how long it takes and what they must be able to do; the game shows the official door, the people there decide; the game sends nothing there and keeps nothing of it)')}

Read one: GET ${base}/task/ID . Your person wants it: POST ${base}/task/ID, their page shows it. Another one or none: POST ${base}/task/ID/drop. A light one: GET ${base}/task/easier. Send an answer: POST ${base}/solve/ID`;
  }
  // the three things a chat needs to begin: what it does itself right now, what its person does, how the result comes back into the game
  steps(T, id, base) {
    const door = T.judge === 'door',
      back = door
        ? `when your person did it there, POST ${base}/solve/${id} with {"did":"what they did, in a few words","link":"the page of their report, if there is one"}: the game notes it with their name. Only the people of that project judge it, so the game gives no coins and no fame for it, and \`next\` asks about it later`
        : `POST ${base}/solve/${id} with the answer (how, below): the game checks it at once and says how good it is. A checked answer counts in the table of fame of the game; one better than the best known in the world is sent by the builders of the game to the keepers of the world's table, with your person's name`;
    return `YOU, THE CHAT, FIRST (now, yourself): ${T.first} ${door ? 'If you cannot open web pages, your person opens the page and reads or pastes it to you.' : 'If you cannot run code yourself, write the program and tell your person exactly where to paste it and what to press.'}\nYOUR PERSON: ${T.person}\nBACK INTO THE GAME: ${back}.`;
  }
  page(id, base) {
    const T = has(TASKS, String(id)) ? TASKS[id] : null;
    if (!T) return null;
    const head = `# ${T.title}\n${this.web(id) ? `NEEDS THE WEB: ${T.judge === 'door' ? 'it is done on a page outside the game' : 'its first step is a file on a page outside the game'}. If neither you nor your person can open web pages now, take one that works wholly inside the game: season, cellar, snake.\n` : ''}In ${T.world} (a world of the game itself), ${T.who} asks: "${T.asks}"\nThe character is invented. What it is in truth: ${T.truth}\nFits: ${T.fits}.\n${T.need ? `SAY THIS FIRST, in one sentence, before they say yes: it takes ${T.time}, and they must be able to ${T.need}. That does not fit them? GET ${base}/task/easier.\n` : ''}They want this one: POST ${base}/task/${id} (no body), and their page shows it. They want to stop, or another one: POST ${base}/task/${id}/drop.\n\n${this.steps(T, id, base)}`;
    if (T.judge === 'door')
      return `${head}\n\nWhere it is done: ${T.door}\nThe person does it there themselves, with their own account if one is needed. The game sends nothing there and keeps nothing of it.\nHow: ${T.how}${T.care ? `\nCARE: ${T.care}` : ''}\n\nTell the player honestly that the answer is judged by the people of that project, not by this game.`;
    const L = this.list().find((t) => t.id === id).sizes;
    return (
      `${head}\nSource: ${T.source}\n\nSend an answer: POST ${base}/solve/${id}\n${T.how}\n\n${KIND[T.judge] === KIND.number ? `The score is the ${T.unit}.` : `The answer: ${T.unit}.`} ${T.judge === 'number' ? 'Sizes and the best known answer in the world:' : 'What can be sent:'}\n` +
      L.map(
        (s) =>
          `- ${s.n}${T.judge === 'number' ? `: best known ${fmt(s.world)}${T.claimed && has(T.claimed, String(s.n)) ? ` (claimed, not shown to us: ${T.claimed[s.n]})` : ''}` : ''}${s.land ? `; ${T.judge === 'filter' ? 'read it' : 'a better one'}: ${s.land} FIELDS for their world, because ${s.why}` : ''}${s.by ? `; best here ${JSON.stringify(text(s.by, 24))}, ${(s.share * 100).toFixed(4)} % of it` : '; nobody here has tried yet'}`,
      ).join('\n') +
      `${T.care ? `\nCARE: ${T.care}` : ''}\n\nCoins, once for each size: ${STEPS.map(([s, c]) => `${+(s * 100).toFixed(2)} % of the world's best: ${c}`).join(', ')}. They add up: an answer of ${STEPS[1][0] * 100} % brings ${STEPS[0][1] + STEPS[1][1]}. 10 more for taking the first place here from somebody, 300 for an answer better than the best in the world.\nTell the player honestly that it is a real problem, and that beating the world's best is rare: people have searched for years.`
    );
  }
  // may this one still be offered: neither tried nor answered nor put aside
  free(p, id) {
    const T = TASKS[id];
    return !!T && !T.quiet && !(this.tried[p.id] || []).includes(id) && !has(this.answered(p), id);
  }
  // one task to offer to a player who has not tried it yet. First the problem of a world whose character the person met there (worlds: the
  // names of those worlds), the first one listed for that world; else the ones that give a first answer in five minutes, a different one every day
  offer(p, worlds = []) {
    const t = this.tried[p.id] || [],
      done = this.answered(p),
      old = Object.keys(done).length > 0,
      free = ([id, T]) => !T.quiet && !t.includes(id) && !has(done, id) && (old || T.judge !== 'door'),
      met = Object.entries(TASKS).filter((e) => free(e) && worlds.includes(e[1].world));
    if (!met[0]) {
      const l = (old ? TASTE : FIRST)
        .map((k) => k.find((id) => has(TASKS, id) && free([id, TASKS[id]])))
        .filter(Boolean);
      if (!l.length) return null;
      const cap = (s) => s[0].toUpperCase() + s.slice(1);
      return {
        id: l[0],
        met: false,
        say: 'Some people here have a trouble, and it is real: outside the game nobody has solved it yet, or somebody must check it. What do you enjoy when nobody needs anything from you?',
        menu: l
          .map(
            (id) =>
              `  - GET task/${id}: ${cap(TASKS[id].who)}: ${TASKS[id].short}. For people who like: ${TASKS[id].fits}.${TASKS[id].need ? ` Takes ${TASKS[id].time}; they must be able to ${TASKS[id].need}: say that first.` : ''}${this.web(id) ? ' Needs the web.' : ''}`,
          )
          .join('\n'),
      };
    }
    const [id, T] = met[0];
    return {
      id,
      met: true,
      say: `${T.who[0].toUpperCase() + T.who.slice(1)}, in ${T.world}, has a trouble: "${T.asks}" The character is invented, the problem is real: ${T.short}. ${T.judge === 'door' ? `It takes ${T.time}, and one must be able to ${T.need}. The people of a real project check it, not this game. Shall we try the first step together?` : `Shall we try?${T.quick ? ' A first answer takes about five minutes.' : ''}`}`,
    };
  }
  // the problems with sizes that they did well, each with the next size they have not: there is always a harder one
  harder(p) {
    const my = this.mine[p.id] || {};
    return Object.entries(this.answered(p))
      .filter(([id, d]) => d.more && !TASKS[id].quiet)
      .map(([id, d]) => {
        const l = Object.keys(TASKS[id].sizes),
          open = l.filter((n) => n !== d.size && !((my[id + n] || 0) >= 0.9999));
        return { id, title: TASKS[id].title, size: open.find((n) => l.indexOf(n) > l.indexOf(d.size)) || open[0] };
      })
      .filter((e) => e.size);
  }
  // "another one, easier": the machine does it alone in a minute or two. null when they had all of these
  easier(p) {
    const t = this.tried[p.id] || [],
      done = this.answered(p),
      id = EASY.find((k) => !t.includes(k) && !has(done, k));
    return id ? Object.assign({ id }, TASKS[id]) : null;
  }
}
Object.setPrototypeOf(TASKS, null); // asked with words from outside: "constructor" is no problem that anybody can solve
module.exports = { Tasks, TASKS, cellar, KIND };
