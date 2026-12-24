// Real problems that nobody on Earth has solved yet, and claims of AI that somebody has to check. They live in the worlds of the game as
// characters with a trouble; the characters are invented, the problems, their sources and their checks are real. An answer is numbers,
// never code: the judge is our own arithmetic in checks.js. A task judged outside the game is a door: the game shows the official place
// and sends nothing there itself. A new task is a new entry in TASKS with its source.
'use strict';
const { text, num } = require('./laws.js'), C = require('./checks.js');

// n equal circles in the smallest square. The answer is n points (middles of the barrels); their spread and their smallest
// distance give the size of the barrels in a cellar with the side 1, whatever scale the player used.
function cellar(n, points) {
  if (!Array.isArray(points) || points.length !== n) return { error: `Send exactly ${n} points [x, y], you sent ${Array.isArray(points) ? points.length : 0}.` };
  const x = new Float64Array(n), y = new Float64Array(n); for (let i = 0; i < n; i++) { const p = points[i]; x[i] = Array.isArray(p) ? num(p[0], NaN) : NaN; y[i] = Array.isArray(p) ? num(p[1], NaN) : NaN; if (!Number.isFinite(x[i]) || !Number.isFinite(y[i])) return { error: `Point ${i} is not [x, y] with two numbers.` }; }
  const a = Math.min(...x), b = Math.min(...y), side = Math.max(Math.max(...x) - a, Math.max(...y) - b); if (!(side > 1e-9 && side < 1e9)) return { error: 'The points must spread over more than 0.000000001 and less than 1000000000.' };
  for (let i = 0; i < n; i++) { x[i] = (x[i] - a) / side; y[i] = (y[i] - b) / side; } let d = Infinity; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) d = Math.min(d, (x[i] - x[j]) ** 2 + (y[i] - y[j]) ** 2);
  d = Math.sqrt(d); if (!(d > 0)) return { error: 'Two barrels stand on the same spot.' }; const r = d / (2 * (1 + d)); return { score: r, view: Array.from(x, (v, i) => [+(v / (1 + d) + r).toFixed(4), +(y[i] / (1 + d) + r).toFixed(4)]) };
}
// what the cooper has before anybody helps: barrels in plain rows
function rows(n) { const k = Math.ceil(Math.sqrt(n)), l = []; for (let i = 0; i < n; i++) l.push([i % k, Math.floor(i / k)]); return l; }
const arr = Array.isArray, len = (v) => (arr(v) ? v.length : 0);

// world, who: where the task lives and who tells it. fits: hobbies and jobs it suits, the chat picks by them. quick: a first answer in
// about five minutes. judge: number (a score against the best known), claim (a right answer confirms what an AI claims), filter (a
// candidate that a person must read), find (nobody on Earth has found an answer yet: every answer that passes the check is a find, the
// first one in the world a record), door (judged outside the game). sizes: the best known answer for every size; better: which way.
// Two kinds of help, and a person must see which one before they say yes: all but door the machine does alone, a door needs the eyes or
// the hands of the person: time says how long, need what they must be able to do ("your person must be able to ..."). easy: the machine
// is done in a minute or two, and how. proven: the sizes whose best answer is proven to be the best there can be (vague: for the others
// we do not know whether somebody has a proof, so nothing is said about it).
const proven = (T, n) => !!T.proven && T.proven.includes(String(n));
const TASKS = {
  cellar: {
    more: 'Shall the barrels try to squeeze a little closer?', easy: 'Take 31 barrels and let the program run for two minutes.',
    world: 'The Cellar under the Brewery', who: 'Cooper Bartek', field: 'maths', fits: 'maths, puzzles, packing, warehouses, logistics, programming', quick: 1, judge: 'number',
    title: 'The smallest cellar', first: 'Write a short program that places 37 barrels in the smallest square, run it for two or three minutes, and tell your person in one sentence how close it came to the best in the world.', person: 'Chooses how many barrels to try, says whether to send the answer or let it search longer. No maths needed.', check: (b) => cellar(Math.floor(num(b.n, 0)), b.points), size: (b) => Math.floor(num(b.n, 0)), start: rows, show: 37, better: 'more', unit: 'radius of one barrel when the side of the cellar is 1; bigger is better',
    asks: 'I have round barrels and dig a square cellar for them. It must be as small as it can be, digging is hard. How do I place them?',
    truth: 'This is circle packing in a square, an open problem of mathematics: for these numbers of barrels nobody has proven the best way. The numbers to beat are the best ones known in the world, from the table of Eckard Specht.',
    short: 'how to pack equal circles into the smallest square; for these numbers nobody has proven the best way',
    source: 'http://www.packomania.com/csq/ (read on 2026-12-17, last update there 30-Nov-2026)',
    sizes: { 31: .089338333351, 37: .082089766429, 50: .071377103865, 61: .064666268906, 68: .062520077998, 100: .051401071774, 150: .042145465901 }, // only sizes that the table does not mark as proven
    how: 'Body: {"n":37,"points":[[x,y], ... 37 middles of barrels]} in any scale. Write a small program and run it on the player\'s computer: many random starts, push the closest pairs apart, then polish the best one with smaller and smaller steps. Two or three minutes are enough for a good first answer; longer runs get closer to the best in the world.',
  },
  labs: {
    world: 'The Laboratory on the Bridge', who: 'Oskar, who writes down every mistake', field: 'physics', fits: 'radio, radar, drones, signals, electronics, programming, puzzles', quick: 1, judge: 'number',
    title: 'A call without an echo', first: 'Write a short program that searches a call of 101 beeps (a string of 0 and 1) with weak echoes, run it for a few minutes, and say how close it came to the best known.', person: 'Chooses the length and says whether to send the best call. No maths needed.', check: C.labs, size: (b) => len(b.s) || String(b.s || '').length, value: (r) => r.energy, better: 'less', unit: 'energy of the echoes; smaller is better',
    asks: 'My radio under the bridge hears its own echo from the river. I need a long call of beeps whose echo does not sound like the call itself. Which one?',
    truth: 'This is the LABS problem (low autocorrelation binary sequences): radar and radio need strings of +1 and -1 whose shifted copies hardly match. For long strings nobody knows the best one; people search with big computers.',
    short: 'radar needs long strings of plus and minus with weak echoes, and for long strings nobody knows the best one',
    source: 'https://github.com/borkob/git_labs (table results-2018, the numbers below); newer records for lengths 450 and more: https://arxiv.org/abs/2607.09688',
    sizes: { 101: 578, 121: 844, 141: 1126, 201: 2220, 241: 3600, 303: 6335 },
    how: 'Body: {"s":"0110..."}: 0 and 1, one of the lengths below (0 stands for -1). Energy E = the sum over every shift k of (the sum of s[i]*s[i+k]) squared. Method: start from a random string, flip one sign at a time and keep the flip when E falls, restart many times; tabu search is better. A few minutes give a fair answer.',
  },
  thomson: {
    world: 'The Laboratory on the Bridge', who: 'Oskar, who writes down every mistake', field: 'physics', fits: 'physics, chemistry, geodesic domes, football, 3D art, teaching', quick: 1, judge: 'number',
    easy: 'Take 12 charges: the answer is known, and a short program reaches it within a minute.', title: 'Charges on a ball', first: 'Write a short program for 12 charges first: its answer is known, so both of you see that it works. Then a bigger number from the list.', person: 'Picks the number of charges and says whether to send the answer.', check: C.thomson, size: (b) => len(b.points), better: 'less', unit: 'energy (the sum of 1/distance over all pairs); smaller is better',
    asks: 'I put electric charges on a metal ball and they run apart. Where do they stop, so that they push each other the least?',
    truth: 'This is the Thomson problem of 1904; it is used to think about electrons and the shells of viruses. For 12 charges the answer is known (an icosahedron); for most other numbers nobody has proven the best layout.',
    short: 'where charges on a ball settle so that they push each other the least; for most numbers it is not proven',
    source: 'https://en.wikipedia.org/wiki/Thomson_problem (table of the best known energies)',
    proven: ['12'], sizes: { 12: 49.165253058, 32: 412.261274651, 100: 4448.350634331, 200: 18438.842717530, 282: 37147.294418462, 470: 104822.886324279 },
    how: 'Body: {"points":[[x,y,z], ...]} with one of the numbers of charges below, in any scale: the server puts them onto the ball. Method: random starts, move every charge a little along the push of the others and back onto the ball, polish with smaller steps. 12 is a good first test, its answer is known.',
  },
  argon: {
    more: 'Shall the atoms try to sit closer together?',
    world: 'The Laboratory on the Bridge', who: 'Oskar, who writes down every mistake', field: 'chemistry', fits: 'chemistry, physics, materials, programming, teaching', judge: 'number',
    title: 'A lump of argon', first: 'Write a short program that shakes and settles a lump of the smallest size in the list, and run it for a few minutes.', person: 'Picks the size and says whether to send the answer.', check: C.lennardJones, size: (b) => len(b.points), better: 'less', unit: 'energy; lower (more negative) is better',
    asks: 'When argon gets very cold, its atoms stick together in a little lump. Which shape has the least energy?',
    truth: 'These are Lennard-Jones clusters, the standard test for programs that search for the shapes of molecules. The lowest energies known are kept in the Cambridge Cluster Database; for most sizes they are the best found, not proven.',
    short: 'the shape of a lump of atoms with the least energy, the standard test for chemistry search programs',
    source: 'https://doye.chem.ox.ac.uk/jon/structures/LJ/tables.150.html (Cambridge Cluster Database)',
    sizes: { 13: -44.326801, 23: -92.844472, 77: -409.083517, 98: -543.665361 },
    how: 'Body: {"points":[[x,y,z], ...]} in units of sigma (two atoms like to be about 1.12 apart), one of the sizes below. Energy = the sum over all pairs of 4(r^-12 - r^-6). Method: basin hopping: shake the atoms, let them settle with a local minimiser, keep the better shape, again and again.',
  },
  fold: {
    more: 'Shall we try to fold it another way?', easy: 'Take the shortest chain, S1-1 with 20 beads: a short search folds it within a minute.',
    world: 'The Meadow of Small Things', who: 'the Snail, who has been everywhere', field: 'biology', fits: 'biology, chemistry, medicine students, puzzles, programming', quick: 1, judge: 'number',
    title: 'The folding chain', first: 'Write a short program that folds the first chain, S1-1, and draw the best fold as a small picture in text, so your person sees it.', person: 'Looks at the fold, picks the next chain, and says whether to send it.', check: (b) => C.hpFold(b), size: (b) => String(b.id || ''), better: 'less', unit: 'energy; lower (more negative) is better',
    asks: 'I found a chain of beads in the grass. Some beads hate water and want to hide inside. How does it fold best?',
    truth: 'This is the HP model of protein folding on a square grid. It is a toy model and says nothing about real proteins, but it is a standard test for folding programs, and for the long chains below the best folds known come from searches, not proofs.',
    short: 'how a toy protein folds best, a standard test for folding programs',
    source: 'BMC Bioinformatics 2005, table 1: https://pmc.ncbi.nlm.nih.gov/articles/PMC555464/table/T1/',
    proven: ['S1-1'], vague: 1, sizes: Object.fromEntries(Object.entries(C.HP).map(([k, v]) => [k, v[1]])), // S1-1: all 125,668,733 ways to lay it were tried on 2026-12-23, none has more than 9 contacts
    how: 'Body: {"id":"S1-1","moves":"DLLURU..."}: one letter U, D, L or R for each step of the chain; it may not cross itself. Energy = minus the number of H beads that touch on the grid without being neighbours in the chain. The chains: ' + Object.entries(C.HP).map(([k, v]) => `${k} ${v[0]}`).join('; ') + '. Method: Monte Carlo or beam search. S1-1, 20 beads, is a quick start.',
  },
  snake: {
    more: 'Shall the snake look for a longer way?',
    world: 'The Meadow of Small Things', who: 'the Snail, who has been everywhere', field: 'maths', fits: 'puzzles, games, the snake game, programming, error-correcting codes', judge: 'number',
    title: 'The snake that never touches itself', first: 'Write a short program that grows a snake in 9 dimensions and run it for a few minutes.', person: 'Says whether to send the longest snake or to let it search longer.', check: C.snake, size: (b) => Math.floor(num(b.n, 0)), better: 'more', unit: 'number of steps; more is better',
    asks: 'A snake lives on the corners of a cube with many dimensions. It may never come next to its own body. How long can it grow?',
    truth: 'Snake-in-the-box, used for codes that find errors. Up to 8 dimensions the longest snakes are proven; from 9 on only the longest ones found so far are known.',
    short: 'the longest snake on a cube with many dimensions; open from 9 dimensions on',
    source: 'https://www.minortriad.com/snake/',
    sizes: { 9: 191, 10: 379, 11: 746, 12: 1476, 13: 2932 },
    how: 'Body: {"n":9,"path":[0,1,3,7, ...]}: the corners are the numbers 0 to 2^n-1, one step changes one bit. No corner twice, and no corner of the snake may be next to another one of it except its neighbours in the path. Method: beam search, or grow a known snake.',
  },
  enigma: {
    world: 'The Tower of Signs', who: 'two sisters who speak only in riddles', field: 'language and ciphers', fits: 'history, WWII, cryptography, puzzles, crosswords, German language, detective stories, programming', judge: 'filter',
    title: 'Messages nobody has read', first: 'Write a small Enigma program and try settings for the message EHSTQ for a few minutes; send here only keys whose text looks German.', person: 'Decides how long it searches. A candidate goes to a person of the game, never straight to the keeper.', check: C.enigma, size: (b) => String(b.message || ''), unit: 'share of the text that is German army words; 0.4 and more is a candidate',
    asks: 'Two old radio messages have lain in our tower for more than eighty years. The machine that wrote them is known, its settings are not. Can you read one?',
    truth: 'These are real German Enigma messages that were never broken: EHSTQ, sent by the German Army on 22 June 1941, and P1030680, sent from the submarine U-534 on 1 May 1945 with the four-wheel naval machine. In September 2026 AI agents broke two other messages of the same 1941 collection, so it can be done.',
    short: 'real Enigma radio messages that nobody has read for more than eighty years',
    source: 'EHSTQ: https://cryptocellar.org/bgac/1941-msg-list-unbroken.html (Frode Weierud, Crypto Cellar Research, CC BY-NC-SA 4.0). P1030680: https://enigma.hoerenberg.com/index.php?cat=Unbroken&page=P1030680',
    sizes: { EHSTQ: 1, P1030680: 1 },
    how: 'Body: {"message":"EHSTQ","key":{"reflector":"B","wheels":[2,5,3],"rings":"HMF","start":"RWD","plugs":["AC","BE"]}}. For P1030680 add "greek":"beta" or "gamma"; rings and start then have four letters and the wheels are 1 to 8. The server deciphers its own copy of the message with the key and measures how much of the result is German army words. Method: a small Enigma simulator (about 60 lines), a guess of words such messages hold, a search over wheels, rings and start, then the plugs.',
    care: 'A key whose text looks German is only a candidate. A person of the game reads it and writes to the keeper of the message; never you and never the player. The keeper of P1030680 asks not to be sent dubious AI results.',
  },
  'enigma-claim': {
    world: 'The Workshop of Claims', who: 'Ina, an inspector with ink on her fingers', field: 'checking AI claims', fits: 'history, cryptography, journalism, programming, WWII', quick: 1, judge: 'claim',
    title: 'Did an AI really break it?', first: 'Open the list of keys named below, find the message MVUEH (10 July 1941, number 172) and send its key here.', person: 'Hears what the radio message of 1941 says, and which letters the old copy spoiled.', check: C.enigma, size: (b) => String(b.message || ''), unit: 'share of German words in the text; 0.4 and more confirms the claim',
    asks: 'A crate came in with a stamp: "an AI broke this message". Before I put it on the shelf, somebody must check it.',
    truth: 'In September 2026 the keeper of a collection of German radio messages from 1941 published that an AI found the key of the message MVUEH. The key is public. Does it really give German text? The copy received in 1941 has errors, so a few letters come out wrong.',
    short: 'a claim that an AI broke a real Enigma message, with a public key that anybody can check',
    source: 'the key: https://cryptocellar.org/bgac/e-keys-july-1941.html (10 July 1941, number 172, MVUEH). How it was found, without the key: https://cryptocellar.org/bgac/the-mvueh-break.html (Frode Weierud, Crypto Cellar Research, CC BY-NC-SA 4.0)',
    sizes: { MVUEH: 1 },
    how: 'Body: {"message":"MVUEH","key":{"reflector":"B","wheels":[...],"rings":"...","start":"...","plugs":[...]}} with the key from the list. There UKW is the reflector, W/O the order of the wheels, Stecker the plugs, and start is the word behind Start, not the indicator before it. You can not open web pages? Then your person opens the list and pastes the lines of number 172 to you. The server deciphers its own copy and says how German the text is. Then tell the player what the text says and which letters the errors of the old copy spoiled.',
  },
  kissing: {
    world: 'The Workshop of Claims', who: 'Ina, an inspector with ink on her fingers', field: 'maths', fits: 'maths, geometry, programming, chess, puzzles, 3D', judge: 'number',
    title: 'Balls that touch', first: 'Get the 593 vectors from the notebook named below and send them here unchanged: that checks the published claim at once.', person: 'Opens the link and pastes the file to you if you cannot open web pages; then decides with you whether to look for room for more balls.', check: C.kissing, size: (b) => (arr(b.points) && arr(b.points[0]) ? b.points[0].length : 0), better: 'more', unit: 'number of balls; more is better',
    asks: 'One crate says: "an AI found 593 balls that touch one ball, in eleven dimensions". Another one says 604. Which is true?',
    truth: 'The kissing number: how many equal balls can touch one ball at once. In 11 dimensions nobody knows it. AlphaEvolve, an AI of Google DeepMind, published 593 in 2025 with the coordinates. An agent platform later claimed 604; we could not check that one, there were no coordinates to open.',
    short: 'how many balls can touch one ball in 11 dimensions; an AI published 593 with proof, another claim says 604',
    source: 'https://github.com/google-deepmind/alphaevolve_results (593, CC BY 4.0); https://arxiv.org/abs/2606.10402 (the claim of 604); the table: https://cohn.mit.edu/kissing-numbers/',
    sizes: { 11: 593 }, claimed: { 11: 604 },
    how: 'Body: {"points":[[11 whole numbers], ...]}, up to 900 vectors (big numbers as strings). Every two of them must be at least 60 degrees apart; close pairs are checked with exact arithmetic. Method: take the 593 vectors from the notebook and check them here first (that confirms the published claim), then search for room for more.',
  },
  ramsey: {
    world: 'The Workshop of Claims', who: 'Ina, an inspector with ink on her fingers', field: 'maths', fits: 'maths, graphs, networks, programming, chess, puzzles', quick: 1, judge: 'number',
    title: 'Friends and strangers', first: 'Get the file named below, turn it into 60 rows of 0 and 1, and send it here: the game says at once whether the claim holds.', person: 'Opens the link and pastes the file to you if you cannot open web pages, and hears the verdict.', check: C.ramsey, size: (b) => `${b.r},${b.s}`, better: 'more', unit: 'the bound it proves; more is better',
    asks: 'This crate says: "an AI found a party of 60 people where no 3 all know each other and no 13 are all strangers". If it is true, a famous number grows. Will you check it?',
    truth: 'Ramsey numbers. R(3,13) was known to be at least 60. AlphaEvolve published a graph that makes it at least 61, together with eight other bounds. The graph is public; checking it means looking for 3 people who all know each other or 13 who all do not.',
    short: 'an AI says it found a graph that raises a famous Ramsey number, and the graph is public',
    source: 'https://github.com/google-research/google-research/tree/master/ramsey_number_bounds ; https://arxiv.org/abs/2603.09172',
    sizes: { '3,13': 61 },
    how: 'Body: {"r":3,"s":13,"rows":["0110...", ... 60 strings]}: row i has 1 where person i knows person j, the table is symmetric with 0 on the diagonal. A graph that passes proves R(r,s) is at least its size plus one. Method: download the file "R(3, 13) >= 61.txt" from the folder improved_bounds, turn it into rows, send it.',
  },
  hadamard: {
    world: 'The Workshop of Claims', who: 'Ina, an inspector with ink on her fingers', field: 'checking AI claims', fits: 'maths, coding theory, statistics, experiment design, programming', judge: 'claim',
    title: 'Half the same', first: 'Get the files of the paper named below, rebuild the table of 668 rows and send it here.', person: 'Opens the link and gives you the files if you cannot open web pages, and hears the verdict.', check: C.hadamard, size: (b) => len(b.rows), unit: 'a right table of the claimed order confirms the claim',
    asks: 'A crate from August: "three people with an AI built a table of 668 rows that nobody could build before". Is the table right?',
    truth: 'A Hadamard matrix is a square of +1 and -1 in which every two rows agree in exactly half of the places; codes and the design of experiments use them. For order 668 none was known for decades. In 2026 three people working with Claude announced one, with others below 2000, and Epoch AI marked it solved, for now provisionally.',
    short: 'a table of plus and minus that nobody could build for decades; three people with an AI say they did it',
    source: 'https://hexagonmath.org/2611.00637 (the paper and its files, CC0); https://epoch.ai/frontiermath/open-problems/hadamard',
    sizes: { 668: 1 },
    how: 'Body: {"rows":["+-+-...", ...]}: n rows of n signs, n a multiple of 4 up to 1004; about 450 KB for 668. Every pair of rows is checked exactly. Method: rebuild the matrix from the files of the paper, then send it.',
  },
  recipe: {
    world: 'The Engine Room', who: 'Kesh, who repairs the game while it runs', field: 'computers', fits: 'maths, programming, data science, graphics cards, algorithms', judge: 'number',
    title: 'Fewer multiplications', first: 'Send here a published recipe for 3 by 3 tables first (for example one with 23 multiplications), to see how the check works; then search for fewer with small whole numbers.', person: 'Says whether to keep searching.', check: C.tensor, size: (b) => `${b.n},${b.m},${b.p}`, better: 'less', unit: 'number of multiplications; fewer is better',
    asks: 'Every picture of this world multiplies tables of numbers, billions of times. Each multiplication we save makes it faster. How few can it be?',
    truth: 'Fast matrix multiplication. Two 3 by 3 tables take 27 multiplications the usual way; a recipe with 23 is known since 1976 and nobody knows whether fewer is possible (for 2 by 2 tables seven is proven to be the least). AlphaTensor and AlphaEvolve, AIs of Google DeepMind, published recipes for bigger tables.',
    short: 'how few multiplications it takes to multiply two tables; AIs published new recipes',
    source: 'https://github.com/google-deepmind/alphaevolve_results ; https://github.com/google-deepmind/alphatensor',
    proven: ['2,2,2'], sizes: { '2,2,2': 7, '3,3,3': 23, '2,4,5': 32, '3,4,6': 54 },
    how: 'Body: {"n":3,"m":3,"p":3,"U":[...],"V":[...],"W":[...]}: U has n*m rows, V m*p rows and W p*n rows, each with R columns; the numbers may be multiples of 1/16. The server rebuilds every entry of the product and gives the rank R. Method: check a published recipe first, then search with small whole numbers.',
  },
  sorting: {
    world: 'The Engine Room', who: 'Kesh, who repairs the game while it runs', field: 'computers', fits: 'chips, electronics, programming, puzzles, algorithms', judge: 'number',
    title: 'Sorting without thinking', first: 'Send here a known network for 17 numbers first to see the check, then write a short program that searches for one with fewer switches.', person: 'Says whether to keep searching.', check: C.sortNet, size: (b) => Math.floor(num(b.n, 0)), better: 'less', unit: 'number of switches; fewer is better',
    asks: 'My machines sort numbers with fixed little switches: "swap these two if they are in the wrong order". For 17 to 22 numbers, how few switches are enough?',
    truth: 'Sorting networks; chips and graphics cards use them. For 17 to 22 inputs nobody knows the smallest network. The public table lists the best known, some of them found by AI search in 2026.',
    short: 'the fewest fixed swaps that sort any list, used in chips; open for 17 to 22 inputs',
    source: 'https://bertdobbelaere.github.io/sorting_networks.html',
    sizes: { 17: 71, 18: 77, 19: 85, 20: 91, 21: 99, 22: 106 },
    how: 'Body: {"n":17,"comparators":[[0,1],[2,3], ...]}: each pair [i,j] with i < j swaps when the number at i is bigger. The server pushes all 2^n patterns of 0 and 1 through the network: if all come out sorted, it sorts everything.',
  },
  season: {
    more: 'Shall the buses try another order of trips?',
    world: 'The Map Room', who: 'Mira, who gets lost at home', field: 'computers', fits: 'football, hockey, basketball, logistics, timetables, trucks, travel', judge: 'number',
    title: 'The shortest season', first: 'Write a short program that first makes any valid season for the 16 teams, then makes the bus trips shorter, and run it for a few minutes.', person: 'Says whether to send the season.', check: C.tournament, size: () => 'NL16', better: 'less', unit: 'miles driven by all teams; fewer is better',
    asks: '16 teams play each other twice, once at home and once away. The buses drive far too much. Who plays where, and when?',
    truth: 'The travelling tournament problem, instance NL16, made from a real hockey league. The best known plan drives 271,476 miles; nobody has proven that less is impossible, and the best proven lower bound is 249,500.',
    short: 'a season of 16 teams with the least travel; the best plan known is not proven',
    source: 'https://robinxval.ugent.be/RobinX/travelRepo.php (instance NL16)',
    sizes: { NL16: 271476 },
    how: 'Body: {"games":[[home, away, round], ...]}: all 240 games, teams 0 to 15, rounds 0 to 29. A team plays once in a round, at most 3 home or 3 away games in a row, and never the same team in two rounds one after the other. Every team starts and ends at home. The distances in miles, row by row: ' + JSON.stringify(C.NL16) + '. Method: simulated annealing over schedules.',
  },
  // ---------- found since December 2026: exact checks in whole numbers ----------
  golomb: {
    more: 'Shall the ruler try to become shorter?',
    world: 'The Meadow of Small Things', who: 'the Snail, who has been everywhere', field: 'maths', fits: 'measuring, music, radio and antennas, carpentry, puzzles, programming', judge: 'number',
    title: 'The ruler that measures every distance once', first: 'Write a short program that builds a ruler with 29 marks from the old constructions of Singer or Bose (prime numbers do the work), and tell your person in one sentence how long it is against the best known, 623.', person: 'Chooses how many marks, says whether to send the ruler or let the program look for a shorter one. No maths needed.', check: C.golomb, size: (b) => len(b.marks), better: 'less', unit: 'length of the ruler from the first mark to the last; shorter is better',
    asks: 'I measure my long trips with a ruler that has only a few marks. Every distance between two marks must be different, so that each one is measured just once. How short can a ruler with 29 marks be?',
    truth: 'A Golomb ruler, used for radio telescopes, antennas and codes. Up to 28 marks the shortest rulers are proven, the last one in 2022 after years of computing by volunteers of distributed.net. From 29 marks on nobody knows the shortest: the best known rulers come from constructions of 1984, and nobody has found a shorter one since.',
    short: 'a ruler where every distance between two marks is different; the shortest is unknown from 29 marks on',
    source: 'https://web.archive.org/web/2016/http://www.research.ibm.com/people/s/shearer/grtab.html (table of the shortest known rulers of James B. Shearer, read 24 December 2026) and https://mathworld.wolfram.com/GolombRuler.html (the shortest is unknown above 28 marks)',
    sizes: { 29: 623, 30: 680, 31: 747, 32: 784 },
    how: 'Body: {"marks":[0,1,4,9, ...]}: whole numbers, in any order; the number of marks is the size. Every distance between two marks may appear only once. Method: take a perfect difference set of Singer (modulus p^2+p+1) or of Bose (modulus p^2-1) for a prime p, multiply it by every number prime to the modulus, cut out the shortest window with the number of marks you need. That equals the best known; only a search can find a shorter one.',
  },
  nothree: {
    more: 'Shall the program try to place one stone more?',
    world: 'The Meadow of Small Things', who: 'the Snail, who has been everywhere', field: 'maths', fits: 'chess, go, board games, gardening, puzzles, programming, SAT solvers', judge: 'number',
    title: 'Stones that never stand three in a line', first: 'Write a short program that lays stones on a grid of 10 by 10 with no three on one straight line, then on 75 by 75, and tell your person in one sentence how many it placed against the best known, 148.', person: 'Says how long the program may search. No maths needed.', check: C.nothree, size: (b) => Math.floor(num(b.n, 0)), better: 'more', unit: 'number of stones; more is better, and two in every row is the most there can be',
    asks: 'In my meadow I lay stones on a square grid of 75 by 75. No three stones may stand on one straight line, in any direction, slanting too. Two in every row would make 150. Can it be done?',
    truth: 'The no-three-in-line problem, asked by Henry Dudeney more than a hundred years ago for a chessboard. On every grid up to 80 by 80 people found two stones in every row, most of them in 2026 with SAT solvers, except on 75, 77 and 79: there the best known has two stones fewer. Nobody knows whether the full number is possible there.',
    short: 'stones on a grid, never three on one line; open for the grids 75, 77 and 79',
    source: 'https://thomasprellberg.github.io/ntil/ (catalogue of Thomas Prellberg: two in every row is reached for every grid up to 80 but 75, 77 and 79, read 24 December 2026) and https://mathworld.wolfram.com/No-Three-in-a-LineProblem.html',
    sizes: { 75: 148, 77: 152, 79: 156 },
    how: 'Body: {"n":75,"points":[[0,1],[0,7], ...]}: whole numbers from 0 to n-1. No point twice, no three on one line in any direction. Method: the records turn every stone four times about the middle of the grid, and a SAT solver gets one variable for each cell and a clause against every line of three. A known grid of another size is a start too.',
    care: 'The catalogue takes new records from the GitHub account of the finder. The game sends nothing there: the builders of the game check a record first.',
  },
  costas: {
    world: 'The Meadow of Small Things', who: 'the Snail, who has been everywhere', field: 'maths', fits: 'radar, sonar, radio, chess, puzzles, programming', judge: 'find',
    title: 'Thirty-two lights that never repeat a step', first: 'Write a short program that builds the arrays of Welch for sizes up to 30, then searches size 32 for a few minutes, and tell your person honestly that nobody knows whether one exists.', person: 'Says how long their computer may search. No maths needed.', check: C.costas, size: (b) => Math.floor(num(b.n, 0)), unit: 'n dots, one in every row and every column, with no two pairs that make the same step',
    asks: 'I set lights in a square of 32 by 32, one in every row and in every column. No two pairs of lights may make the same step, the same distance across and the same up or down. Up to 31 I always managed. 32 never. Can it be done?',
    truth: 'A Costas array, invented in 1965 for sonar and radar. For every size up to 31 one is known; the constructions all need a prime or the power of a prime. For 32 and 33 nobody knows whether one exists, after decades of search.',
    short: 'a Costas array of 32 or 33 dots; nobody knows whether one exists',
    source: 'https://en.wikipedia.org/wiki/Costas_array (sizes 32 and 33 unknown, read 24 December 2026) and https://math.ucsd.edu/~lwarnke/CostasArrayExponentialDecay.pdf',
    sizes: { 32: 0, 33: 0 },
    how: 'Body: {"n":32,"rows":[r1, r2, ...]}: rows[i] is the row, 1 to n, of the dot in column i + 1, every row once. Method: no known construction reaches 32; a search that cuts early, or one that starts from arrays of 31 and 33 dots built from primes and changes them.',
  },
  squares: {
    more: 'Shall the program look for a square with more squares in it?',
    world: 'The Laboratory on the Bridge', who: 'Oskar, who writes down every mistake', field: 'maths', fits: 'number puzzles, sudoku, magic squares, history of maths, programming', judge: 'number',
    title: 'The magic square made of squares', first: 'Write a short program that looks for 3 by 3 magic squares whose numbers are mostly square numbers, run it for a few minutes, and tell your person in one sentence how many of the nine are squares against the best known, 7.', person: 'Says whether to send the square or let the program look further. No maths needed.', check: C.squares, size: () => '3', better: 'more', unit: 'number of square numbers among the nine; 9 would answer the question',
    asks: 'I need a square of 3 by 3 different numbers, all of them squares like 1, 4, 9 or 25, where every row, every column and both diagonals have the same sum. My notes say it was never done. How many squares can you fit in?',
    truth: 'The magic square of squares, asked by Martin LaBar in 1984. Nobody knows whether one exists. The closest known, of Andrew Bremner (1999), has seven squares among the nine; a famous near miss has nine squares but one diagonal wrong.',
    short: 'a 3 by 3 magic square made only of square numbers; nobody knows whether one exists',
    source: 'https://en.wikipedia.org/wiki/Magic_square_of_squares (Bremner, Acta Arithmetica 88, 1999: seven squares; read 24 December 2026)',
    sizes: { 3: 7 },
    how: 'Body: {"square":[[a,b,c],[d,e,f],[g,h,i]]}: nine different whole numbers above 0, large ones as strings. Every row, column and both diagonals must have the same sum, or it is refused; the score is how many of the nine are squares. Method: the middle number e is a third of the sum, and every line through it is x, e, 2e - x: look for numbers e for which many pairs of squares add up to 2e.',
  },
  cubes: {
    world: 'The Laboratory on the Bridge', who: 'Oskar, who writes down every mistake', field: 'maths', fits: 'number puzzles, big numbers, cryptography, distributed computing, programming', judge: 'find',
    title: 'Three cubes that nobody found', first: 'Write a short program that searches x^3 + y^3 + z^3 = 114 with numbers up to a few million and run it for a few minutes. Tell your person honestly that the searches of the world went much further: it is a lottery ticket with a real prize.', person: 'Says how long their computer may search. No maths needed.', check: C.cubes, size: (b) => Math.floor(num(b.n, 0)), unit: 'whole numbers x, y, z with x^3 + y^3 + z^3 = n',
    asks: 'I write every number as three cubes, like 29 = 3^3 + 1^3 + 1^3; a cube may be negative too. For 114 I never found three. Nobody did. Can you?',
    truth: 'Sums of three cubes. In 2019 Andrew Booker and Andrew Sutherland found 33 and 42 after decades, with numbers of 17 digits and computers all over the planet. Below 1000 seven numbers are left: 114, 390, 627, 633, 732, 921 and 975. Nobody has found three cubes for any of them, and nobody has proven that there are none.',
    short: 'three cubes that add up to 114, 390, 627, 633, 732, 921 or 975; nobody has found them',
    source: 'https://en.wikipedia.org/wiki/Sums_of_three_cubes (the seven open numbers below 1000, read 24 December 2026) and https://epoch.ai/frontiermath/open-problems/sum-of-three-cubes',
    sizes: { 114: 0, 390: 0, 627: 0, 633: 0, 732: 0, 921: 0, 975: 0 },
    how: 'Body: {"n":114,"x":"...","y":"...","z":"..."}: whole numbers, negative allowed, as strings when they are large, up to 60 digits. Method: x^3 + y^3 = (x + y)(x^2 - xy + y^2), so with d = x + y the search of Booker and Sutherland only solves for z modulo d; z must also fit n modulo 9.',
  },
  fifth: {
    world: 'The Laboratory on the Bridge', who: 'Oskar, who writes down every mistake', field: 'maths', fits: 'number puzzles, big numbers, history of maths, taxicab numbers, programming', judge: 'find',
    title: 'Two fifth powers, two ways', first: 'Write a short program that looks for a^5 + b^5 = c^5 + d^5 with numbers up to a few thousand and run it for a few minutes. Tell your person honestly that the searches of the world went much further.', person: 'Says how long their computer may search. No maths needed.', check: C.fifth, size: () => '5', unit: 'whole numbers a, b, c, d above 0 with a^5 + b^5 = c^5 + d^5, the pair c, d another than a, b',
    asks: 'Ramanujan saw that 1729 = 1^3 + 12^3 = 9^3 + 10^3. With fourth powers Euler found two such pairs too. With fifth powers I never found a number that is the sum of two of them in two ways. Is there one?',
    truth: 'Equal sums of two fifth powers. For cubes and fourth powers such numbers are known since Euler. For fifth powers nobody has ever found one, and nobody has proven that there is none, although computers searched far.',
    short: 'a number that is the sum of two fifth powers in two ways; nobody has found one',
    source: 'https://en.wikipedia.org/wiki/Generalized_taxicab_number (open: a number that is the sum of two fifth powers in two ways, read 24 December 2026) and https://mathworld.wolfram.com/DiophantineEquation5thPowers.html',
    sizes: { 5: 0 },
    how: 'Body: {"a":"...","b":"...","c":"...","d":"..."}: whole numbers above 0, strings when they are large, up to 40 digits. Method: walk through all a^5 + b^5 in increasing order with a heap and look for two equal ones in a row; arithmetic modulo small primes skips most pairs.',
  },
  cuboid: {
    world: 'The Laboratory on the Bridge', who: 'Oskar, who writes down every mistake', field: 'maths', fits: 'carpentry, boxes, geometry, number puzzles, programming', judge: 'find',
    title: 'The perfect box', first: 'Write a short program that finds Euler bricks (boxes whose edges and face diagonals are whole) and tests their long diagonal, run it for a few minutes, and tell your person honestly that the searches of the world went much further.', person: 'Says how long their computer may search. No maths needed.', check: C.cuboid, size: () => 'box', unit: 'whole edges a, b, c whose three face diagonals and long diagonal are whole too',
    asks: 'I build boxes. With the edges 44, 117 and 240 the edges and the diagonals of all sides are whole. But the diagonal straight through the box is not. Is there a box where all seven lengths are whole?',
    truth: 'The perfect cuboid, asked since Euler. Boxes with whole edges and whole face diagonals are known, but none whose long diagonal is whole too. Computer searches show that if one exists, its smallest edge is longer than 5 * 10^11. Nobody has proven that none exists.',
    short: 'a box whose edges, face diagonals and long diagonal are all whole; nobody has found one',
    source: 'https://en.wikipedia.org/wiki/Euler_brick#Perfect_cuboid (no example known, the search bounds; read 24 December 2026)',
    sizes: { box: 0 },
    how: 'Body: {"a":"...","b":"...","c":"..."}: whole numbers above 0, strings when they are large, up to 40 digits. Method: Euler bricks come from Pythagorean triples that share an edge; then test a^2 + b^2 + c^2. The long diagonal may only have prime factors of the form 4k + 1.',
  },
  // ---------- judged outside the game: the game shows the door, the people there decide ----------
  music: { time: 'about an hour', need: 'read sheet music', world: 'The Tower of Music', who: 'three frogs and a conductor', field: 'music and art', fits: 'piano, guitar, choir, classical music, orchestra, music teaching, sheet music', judge: 'door', title: 'Old music, free for everybody', first: 'Look at the contribute page of the Mutopia Project together with your person, help them pick one short piece printed before 1923, and write its first bars in LilyPond from the scan.', person: 'Checks every bar against the printed page, and sends the file there, as their rules say.', short: 'old printed music, free for everybody, typed note by note into files that anybody may print and play',
    asks: 'Our wind plays only what is written on the walls, and the walls are nearly empty. Old printed music exists, but only as pictures.',
    truth: 'The Mutopia Project types old sheet music, whose authors died long ago, into free files that anybody may print and play. OpenScore does the same with songs.',
    door: 'https://www.mutopiaproject.org/contribute.html and https://github.com/OpenScore/Lieder',
    how: 'Pick a piece published before 1923 whose composer and editor died more than 70 years ago. Your AI writes it in LilyPond from the scan, the person checks it against the page bar by bar and sends it there as their rules say. Their maintainers decide.' },
  archive: { time: 'about half an hour for the first page', need: 'read old English handwriting and sign up there, which is free', world: 'The Archive of Rain', who: 'Teodor, an archivist who has lost his glasses', field: 'history and archives', fits: 'history, family history, genealogy, old handwriting, military history, retired people', judge: 'door', title: 'Read an old hand', first: 'Open the missions page of the National Archives with your person and help them choose one page with clear writing.', person: 'Signs up there and types the page exactly as it is written; you help only with a hard word.', short: 'old handwritten papers of the US National Archives, typed by volunteers so that anybody can search them',
    asks: 'The rain has washed the ink, and without my glasses I cannot read. Who reads this hand?',
    truth: 'The US National Archives asks volunteers to type old handwritten papers, such as pensions of the Revolutionary War and letters of Red Cross nurses, so that anybody can search them.',
    door: 'https://www.archives.gov/citizen-archivist/missions',
    how: 'The person signs up there and types a page exactly as it is written. Your AI may help with a hard word, but the person checks every line: the text goes into a public catalogue.' },
  places: { time: 'an hour or more', need: 'compare old photos with maps and write on a page of Wikimedia Commons', world: 'The Map Room', who: 'Mira, who gets lost at home', field: 'places and maps', fits: 'travel, maps, geography, architecture, photography, local history, trains', judge: 'door', title: 'Where was this taken?', first: 'Look through the photos without a known place with your person and pick one with clear signs: a church, a hill, letters on a shop.', person: 'Looks for two sources that do not depend on each other and writes the place on the page of the photo, the way Commons asks.', short: 'old photos on Wikimedia Commons that nobody can place; a place found with two sources helps every reader',
    asks: 'The floor of my room is a map with holes in it. Each hole is an old photo that nobody can place.',
    truth: 'Wikimedia Commons has thousands of old photos without a place. A place that is found, with two sources, helps historians and every reader of Wikipedia.',
    door: 'https://commons.wikimedia.org/wiki/Category:Unidentified_locations',
    how: 'Choose a photo and look for signs, the shapes of hills, old maps. A place counts only with two sources that do not depend on each other; the person writes it on the page of the photo, the way Commons asks.' },
  comets: { time: 'about an hour', need: 'look closely at many pictures and fill in a form in English', world: 'The Observatory without a Roof', who: 'Vera, who sleeps in the morning', field: 'space', fits: 'astronomy, telescopes, image processing, photography, retired people', judge: 'door', title: 'A comet near the sun', first: 'Tell your person what to look for: (1) a small faint dot, often without a tail; (2) it moves from picture to picture in a straight line at an even speed, nearly always towards the sun, in several pictures in a row; (3) the stars drift too, but slowly and all together, and a speck that is there in one picture only is a hit on the camera, no comet. Then open the guide of the Sungrazer project, which says where the newest pictures are.', person: 'Looks at the newest pictures; if they see a dot that moves from picture to picture, they report it on the form of the project.', short: 'amateurs find small comets in the public pictures of a sun telescope; more than 4,000 were found this way',
    asks: 'The sun hides small comets in its glare. The pictures are public, and nobody has looked at all of them.',
    truth: 'More than 4,000 comets were found by amateurs in the pictures of the SOHO sun telescope. The Sungrazer project checks every report.',
    door: 'https://sungrazer.nrl.navy.mil/index.php/soho_guide',
    how: 'Read their guide first. The person looks at the newest pictures and reports a moving dot on their form; the guide tells how to see whether it is likely real before sending.' },
  bees: { time: 'about a quarter of an hour', need: 'be outside among flowers in the United Kingdom, in good weather, between April and September', world: 'The Meadow of Small Things', who: 'the Snail, who has been everywhere', field: 'nature nearby', fits: 'gardening, bees, hiking, children, photography (in the UK)', judge: 'door', title: 'Ten minutes with the bees', first: 'Tell your person in three sentences how a count works: ten minutes, one small patch of flowers, in sunshine, and which form or app the page names.', person: 'Goes outside in sunshine, counts the insects for ten minutes and sends the count with that form.', short: 'ten minutes of counting insects on flowers tells scientists how bees and flies are doing in the United Kingdom',
    asks: 'Everybody here hums, but how many of us are there? Somebody has to count.',
    truth: 'The UK Pollinator Monitoring Scheme asks people to watch a patch of flowers for ten minutes and count the insects. Scientists see from it how bees and flies are doing. It is for the United Kingdom.',
    door: 'https://ukpoms.org.uk/fit-counts',
    how: 'Only outside, in sunshine, with their form or app. Your AI helps to tell a bee from a fly on a photo; the counting is done by the person.' },
  clouds: { time: 'about a quarter of an hour', need: 'put a free app on their phone and take pictures of the sky outside', world: 'The Observatory without a Roof', who: 'Vera, who sleeps in the morning', field: 'nature nearby', fits: 'weather, sailing, flying drones, children, teachers', judge: 'door', title: 'What the clouds are', first: 'Tell your person in three sentences what the kinds of clouds look like, and that the GLOBE Observer app takes the pictures.', person: 'Goes outside with the app, takes a few pictures of the sky, and sends them there.', short: 'photos of the sky help NASA scientists tell thin clouds from snow in what their satellites see',
    asks: 'From up there the satellites cannot always tell thin clouds from snow. Look up and tell them.',
    truth: 'NASA GLOBE Observer asks people to photograph the sky; scientists compare it with what the satellites saw at the same moment.',
    door: 'https://observer.globe.gov/do-globe-observer/clouds',
    how: 'With their app, outside, a few minutes. Your AI can explain the kinds of clouds; the person takes the pictures.' },
  trials: { time: 'about half an hour with the training', need: 'read English and sign up there, which is free', world: 'The Harbour of Medicine', who: 'Captain Sol, a retired doctor', field: 'medicine', fits: 'nursing, medicine students, librarians, biology', judge: 'door', title: 'Is this a trial?', first: 'Tell your person what Cochrane Crowd is: a short training, then sorting titles of medical papers into "a trial with people" or "not".', person: 'Signs up there, does the training, and sorts papers. Never advice about anybody\'s health.', short: 'sorting the titles of medical papers, so that the reviews doctors rely on find every trial',
    asks: 'White boats bring boxes of papers. I only need to know of each one: is it a trial with people, or not?',
    truth: 'In Cochrane Crowd volunteers sort the titles of medical papers, so that the reviews doctors rely on find every trial. Answers are checked by agreement with other volunteers.',
    door: 'https://crowd.cochrane.org/',
    how: 'The person signs up there and does the short training. This is sorting papers and nothing more: never advice about the health of anybody.' },
  names: { world: 'The House of Lost Names', who: 'a guard who only opens the door', field: 'missing and unnamed people', fits: 'nursing, social work, law, family history', judge: 'door', quiet: 1, title: 'Identify Me', first: 'Nothing, unless your person asked for such a thing themselves.', person: 'Looks only if they want to; if they recognise somebody, they use the official form on that page.', short: 'the police in Europe show women who were found dead and never named; only somebody who knew one can help',
    asks: '(The guard says nothing. There is one candle in each window.)',
    truth: 'Police in Europe show the faces of women who were found dead and never named, many of them probably murdered. Only somebody who knew one of them can help: a relative, a friend, a neighbour.',
    door: 'https://www.interpol.int/en/What-you-can-do/Identify-Me',
    how: 'Only if the person wants to look. If they recognise somebody, they use the official form on that page. Nothing of it goes into the game: no names, no faces, no guesses, and you never guess who it is.',
    care: 'Never offer it yourself, never to anybody who seems young, never as a game. Only when the person asks for such a thing.' },
  counter: { time: 'an hour or two', need: 'enjoy maths and use GitHub', world: 'The Workshop of Claims', who: 'Ina, an inspector with ink on her fingers', field: 'checking AI claims', fits: 'maths, programming, testing, debugging, chess, puzzles, law', judge: 'door', title: 'Where the famous statement breaks', first: 'Read their SUBMIT.md and pick one claimed case to check with your person.', person: 'Decides which case to check, and sends the entry from their own GitHub account, the way SUBMIT.md says.', short: 'a public archive of cases where famous statements of mathematics break, many found with AI, each checked exactly',
    asks: 'Some crates say: "this famous statement is false, here is the case where it breaks". Each case must be checked exactly.',
    truth: 'Count Ex Machina is a public archive of counter-examples to statements of mathematics, many of them found with AI. Each one is checked again by exact arithmetic whenever something changes.',
    door: 'https://github.com/suvrit/count-ex-machina',
    how: 'Their SUBMIT.md is written for AI agents: read it and follow it exactly. A new entry is a folder with the claim, the example and a program that checks it; their maintainers decide.' },
  erdos: { time: 'a whole evening', need: 'read papers about maths in English', world: 'The Workshop of Claims', who: 'Ina, an inspector with ink on her fingers', field: 'checking AI claims', fits: 'maths, history of maths, libraries, searching old papers', judge: 'door', title: 'Solved by AI, or known long ago?', first: 'Read their page about problems that an AI is said to have solved, and pick one entry that nobody has checked yet.', person: 'Looks for older papers with you and reports there the way they ask.', short: 'which problems of Paul Erdős an AI really solved, and which were solved long ago or are wrong',
    asks: 'Many crates about the problems of Paul Erdős are stamped "AI solved it". Some were solved long ago in an old paper, some are wrong.',
    truth: 'A public wiki lists which Erdős problems an AI touched, and marks each one: full, partial, wrong, or not checked. Checking means finding out whether the proof is right and whether it was known before.',
    door: 'https://github.com/teorth/erdosproblems/wiki/AI-contributions-to-Erd%C5%91s-problems',
    how: 'Read their page "What to do when I think I managed to get AI to solve an Erdős problem?" first. Take an entry that is not checked, look for older papers, and report there the way they ask.' },
  ciphers: { time: 'an evening or more', need: 'be patient with old signs and riddles', world: 'The Tower of Signs', who: 'two sisters who speak only in riddles', field: 'language and ciphers', fits: 'languages, history, family history, Latin, archives, puzzles', judge: 'door', title: 'Letters in secret writing', first: 'Open the list of records with your person and pick one marked "Non-decrypted" with few signs.', person: 'Writes down the signs, tries keys with you, and asks the project how they take results before sending one.', short: 'historical letters in secret writing that nobody has read yet',
    asks: 'Our lowest floor is full of letters in signs: diplomats, spies, families. Thousands are not read.',
    truth: 'The DECRYPT project collects historical letters in cipher; many of them are marked as not deciphered.',
    door: 'https://de-crypt.org/decrypt-web/RecordsList',
    how: 'Choose a record marked "Non-decrypted", write down its signs, look for the key. Ask the project how they take results before sending anything.' },
  lean: { time: 'a few hours', need: 'write in Lean, a language for proofs, and use GitHub', world: 'The Workshop of Claims', who: 'Ina, an inspector with ink on her fingers', field: 'checking AI claims', fits: 'maths, logic, programming, proofs', judge: 'door', title: 'Is the question written right?', first: 'Read their CONTRIBUTING.md and the issues marked "good first issue", and pick one with your person.', person: 'Signs the contributor agreement there and sends the fix from their own GitHub account.', short: 'open problems written for a machine that checks proofs; some are written wrong and need fixing',
    asks: 'A machine can check a proof, but only if the question was written right. Some are written wrong.',
    truth: 'Google DeepMind keeps a list of open problems written for the proof checker Lean. People fix statements that say something else than the problem, and add new ones. AIs are measured on this list.',
    door: 'https://github.com/google-deepmind/formal-conjectures',
    how: 'Read their CONTRIBUTING.md: the person has to sign the Google contributor agreement. Good first issues are marked there.' },
};
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k), STEPS = [[.9, 5], [.97, 10], [.995, 15], [.9999, 25]]; // share of the world's best -> coins, once for each size and player
const KIND = { number: 'checked here by arithmetic', claim: 'checks a claim of an AI, here by arithmetic', filter: 'checked here, then read by a person', find: 'checked here exactly, and nobody on Earth has found one yet', door: 'judged outside the game' };
const fmt = (v) => (Number.isInteger(v) ? String(v) : Math.abs(v) < 1e-3 ? v.toExponential(6) : String(+v.toPrecision(12)));

// one problem for each kind of taste, the first that this player has not tried: numbers and sport; sky and nature; history, maps, languages, music; checking and thinking
const TASTE = [['season', 'cellar', 'snake', 'fold', 'labs', 'thomson', 'argon', 'sorting', 'golomb', 'nothree', 'squares', 'costas', 'cubes'], ['comets', 'clouds', 'bees'], ['archive', 'places', 'ciphers', 'music'], ['enigma-claim', 'trials', 'counter', 'erdos', 'lean']];
// for somebody who has not answered any yet: only what the machine does alone, again one for each kind of taste
const FIRST = [['season', 'cellar', 'snake', 'sorting', 'recipe'], ['fold', 'thomson', 'argon'], ['enigma-claim', 'ramsey', 'kissing', 'hadamard'], ['labs', 'enigma']], EASY = ['fold', 'thomson', 'cellar'];
const paid = (share) => STEPS.reduce((n, [s, c]) => n + (share >= s ? c : 0), 0);
class Tasks {
  // lost: whose first place somebody took, got: the coins of each task, open: candidates that a person still reads
  constructor(saved) { for (const k of ['best', 'mine', 'tried', 'lost', 'got', 'open']) this[k] = (saved && saved[k]) || {}; }
  data() { const o = {}; for (const k of ['best', 'mine', 'tried', 'lost', 'got', 'open']) o[k] = this[k]; return o; }
  // what this player has answered so far, for each task: the best share of all its sizes, a later and worse answer changes nothing.
  // lost: their answer was the best here, and somebody has a better one now
  answered(p) {
    const my = this.mine[p.id] || {}, got = this.got[p.id] || {}, lost = this.lost[p.id] || {}, out = {};
    for (const [id, T] of Object.entries(TASKS)) {
      if (T.judge === 'door') { if (has(p.reported || {}, id)) out[id] = { door: 1 }; continue; } let size = '', share = 0, sum = 0; for (const n of Object.keys(T.sizes)) { const s = my[id + n] || 0; sum += paid(s); if (s > share) { share = s; size = n; } }
      if (share > 0) { const b = this.best[id + size]; out[id] = { share: +share.toFixed(6), size, proven: proven(T, size) ? 1 : undefined, more: Object.keys(T.sizes).some((n) => !((my[id + n] || 0) >= .9999)) ? 1 : undefined, top: b && b.p === p.id ? 1 : undefined, coins: has(got, id) ? got[id] : sum, lost: lost[id + size] && b && b.p !== p.id ? { by: b.by, share: +b.share.toFixed(6) } : undefined }; } else if ((this.open[p.id] || {})[id]) out[id] = { open: 1 };
    } return out;
  }
  // put aside: not offered again by itself
  aside(pid, id) { const t = this.tried[pid] = this.tried[pid] || []; if (!t.includes(id)) t.push(id); }
  // the judge: what the answer is worth; the coins are paid by the server
  solve(p, id, b) {
    const T = has(TASKS, String(id)) ? TASKS[id] : null; if (!T) return { error: 'There is no such task. GET task lists them all.' }; if (T.judge === 'door') return { error: `${T.title} is judged outside the game, on ${T.door}. When your person did it there, send {"did":"what they did, in a few words","link":"the page of their report, if there is one"} to this same address: the game notes it.` }; if (!b || typeof b !== 'object') return { error: 'The body must be a JSON object.' };
    let size; try { size = T.size(b); } catch (e) { size = ''; } if (!has(T.sizes, String(size))) return { error: `Choose from: ${Object.keys(T.sizes).join(', ')}.` };
    const t = this.tried[p.id] = this.tried[p.id] || []; if (!t.includes(id)) t.push(id); const r = T.check(b); if (r.error) return r;
    const k = id + size, world = T.sizes[size], v = T.value ? T.value(r) : r.score, my = (this.mine[p.id] = this.mine[p.id] || {}), before = my[k] || 0, was = this.best[k] || null, all = this.answered(p)[id], out = { id, title: T.title, judge: T.judge, size, score: v, world, before, was, key: k, best: (all && all.share) || 0, bestSize: all && all.size };
    if (T.judge === 'filter') { out.candidate = !!r.candidate; if (r.candidate) (this.open[p.id] = this.open[p.id] || {})[id] = 1; out.plain = r.plain; out.share = 0; out.coins = 0; out.rate = r.score; return out; }
    const share = T.judge === 'claim' ? (r.candidate === false ? 0 : 1) : T.judge === 'find' ? (r.score > 0 ? 1 : 0) : T.better === 'less' ? (v > 0 ? world / v : world < 0 && v < 0 ? v / world : 0) : world > 0 ? v / world : 0;
    out.rate = r.score; out.plain = r.plain; out.share = Math.max(0, share); let coins = 0; for (const [s, c] of STEPS) if (out.share >= s && before < s) coins += c;
    const top = T.claimed && has(T.claimed, String(size)) ? Math.max(world, T.claimed[size]) : world, beats = (a, c) => (T.better === 'less' ? a < c : a > c), eps = (c) => Math.abs(c) * 1e-10;
    const first = T.judge === 'number' ? !was || beats(v, was.score + (T.better === 'less' ? -eps(was.score) : eps(was.score))) : !was && out.share >= 1; if (first && was && was.p !== p.id) coins += 10;
    const record = (T.judge === 'number' && beats(v, top + (T.better === 'less' ? -eps(top) : eps(top))) && (!was || beats(v, was.score))) || (T.judge === 'find' && first && !world); if (record) coins += 300; if (coins) { const g = this.got[p.id] = this.got[p.id] || {}; g[id] = (has(g, id) ? g[id] : (all && all.coins) || 0) + coins; } if (out.share > before) my[k] = out.share;
    if (out.share > 0 && this.lost[p.id]) for (const n of Object.keys(T.sizes)) delete this.lost[p.id][id + n]; if (first && was && was.p !== p.id && T.judge === 'number') (this.lost[was.p] = this.lost[was.p] || {})[k] = 1;
    if (first) this.best[k] = { n: size, score: v, share: out.share, p: p.id, by: p.name, at: new Date().toISOString(), view: r.view, points: id === 'cellar' ? b.points.map((q) => [num(q[0], 0), num(q[1], 0)]) : undefined };
    return Object.assign(out, { coins, first, record, confirmed: T.judge === 'claim' && out.share >= 1 });
  }
  // what the answer means, said for the chat
  told(r) {
    const T = TASKS[r.id], pc = (v) => (v * 100).toFixed(4) + ' %', at = `${r.title}${r.id === 'cellar' ? `, ${r.size} barrels` : `, ${r.size}`}`, here = this.best[r.key];
    if (r.judge === 'filter') return r.candidate ? `COUNTED. A CANDIDATE: ${(r.rate * 100).toFixed(0)} % of the text are German army words: ${JSON.stringify(r.plain)}. It is not a break until a person has read it: the builders of the game see it now and write to the keeper of the message if it holds. Tell the player just that, and do not send it anywhere yourselves.` : `COUNTED. Not German yet: ${(r.rate * 100).toFixed(1)} % of the text are German words (a candidate needs 40 %). The text begins ${JSON.stringify(String(r.plain || '').slice(0, 40))}.`;
    if (r.judge === 'find') return r.record ? `FOUND, and checked exactly by our own arithmetic: ${at}. By all we know NOBODY ON EARTH had one before. Tell the player to keep it safe and to tell nobody yet: the builders of the game check it by hand and send it to the keepers of the problem, with the name of the player.` : `FOUND, checked exactly: ${at}. It is right${r.was ? `, but ${JSON.stringify(text(r.was.by, 24))} found one here before, so it is not the first in the world. Say it to the player just so` : ''}.`;
    if (r.judge === 'claim') return r.confirmed ? `COUNTED. CONFIRMED by our own arithmetic: ${at}. The claim holds. ${r.id === 'enigma-claim' ? `The text: ${JSON.stringify(r.plain)}. ` : ''}Tell the player: they checked a claim of an AI with their own hands, and it is true.` : `COUNTED. The answer is right, but it does not confirm the claim: ${r.id === 'enigma-claim' ? `only ${(r.rate * 100).toFixed(1)} % of the text are German words` : 'it is not of the claimed size'}.`;
    return `COUNTED. ${at}: the score is ${fmt(r.score)} (${T.unit}), that is ${pc(r.share)} of the best known in the world (${fmt(r.world)}).` + (r.before ? ` Your best before was ${pc(r.before)}.` : '') + (r.first ? ` It is the best answer in this world${r.was ? ', before it was ' + pc(r.was.share) + ' of ' + JSON.stringify(text(r.was.by, 24)) : ''}${r.id === 'cellar' ? ': the cooper places his barrels this way now, everybody sees it' : ''}.` : here ? ` The best answer in this world is ${pc(here.share)} of ${JSON.stringify(text(here.by, 24))}.` : '')
      + (T.claimed && has(T.claimed, String(r.size)) && r.share >= 1 && !r.record ? ` It reaches the best answer that we could check. More is claimed (${T.claimed[r.size]}), but nobody showed it to us.` : '')
      + (!r.record && r.share > .9999999 ? ' This EQUALS the best known answer, it is not a new record: people found the same one before' + (proven(T, r.size) ? ', and for this size it is proven that no better one exists' : T.vague ? '' : ', and nobody has proven that a better one does not exist') + '. Say it to the player just so.' : '')
      + (r.record ? ' IT IS BETTER THAN THE BEST KNOWN IN THE WORLD by our arithmetic. Tell the player to keep the answer: the builders of the game check it and send it to the keepers of the table with the name of the player.' : '');
  }
  // the layout that is shown in the world: the last one that became the best, or plain rows
  shown(id) { const T = TASKS[id], l = Object.keys(T.sizes).map((n) => this.best[id + n]).filter(Boolean).sort((a, b) => (a.at < b.at ? 1 : -1))[0]; if (l) return { n: l.n, view: l.view, by: l.by, share: l.share, score: l.score }; const r = T.check({ n: T.show, points: T.start(T.show) }); return { n: T.show, view: r.view, by: '', share: r.score / T.sizes[T.show], score: r.score }; }
  // what everybody sees: who leads in each size
  list() { return Object.entries(TASKS).map(([id, T]) => ({ id, world: T.world, who: T.who, field: T.field, fits: T.fits, judge: T.judge, title: T.title, asks: T.asks, truth: T.truth, source: T.source || T.door, coins: T.judge === 'door' || T.judge === 'filter' ? 0 : STEPS[0][0], sizes: Object.keys(T.sizes || {}).map((n) => { const b = this.best[id + n]; return { n: /^\d+$/.test(n) ? Number(n) : n, world: T.sizes[n], proven: proven(T, n) ? 1 : undefined, by: b ? b.by : '', share: b ? b.share : 0 }; }) })); }
  // begins with a page outside the game: said in the first line, so that a chat without the web does not end there
  web(id) { return TASKS[id].judge === 'door' || ['enigma-claim', 'kissing', 'ramsey', 'hadamard'].includes(id); }
  // all of them, for the chat that picks the one for its human
  menu(base) {
    const row = (id, T) => `- ${id}: ${T.title}. ${T.who}, in ${T.world}. Fits: ${T.fits}.${T.quick ? ' A first answer in about five minutes.' : ''}${T.need ? ` Takes ${T.time}; your person must be able to ${T.need}.` : ''}${T.claimed || T.judge === 'claim' ? ' An AI claim.' : ''}`;
    const group = (j, head) => { const l = Object.entries(TASKS).filter(([, T]) => !T.quiet && (T.judge === j || (j === 'number' && T.judge === 'filter'))); return l.length ? [`\n${head}:`, ...l.map(([id, T]) => row(id, T))].join('\n') : ''; };
    return `# Real problems in this world
The people who ask are characters of the game. The problems are real: nobody on Earth has solved them, or an AI claims something that somebody must check. Say both to your human, plainly.
Choose ONE for your human by what you know of their hobbies and their work, and never say why you chose it ("because you are a nurse"). If you know nothing about them, ask one light question first, for example what they like doing when nobody needs anything from them.
When to bring one up: when \`next\` offers it; when your person met its character in the character's world and the character asked for help (then go ahead at once, however little they have built); or when your person asks for something real. Not on your own in the first minutes of play. At most one new problem offered in a session, and after a no none in the next session. The first one for somebody new: one that you do alone, from the first two groups.
${group('number', 'CHECKED HERE BY ARITHMETIC (the answer counts at once, as a number against the best known in the world)')}
${group('find', 'NOBODY ON EARTH HAS FOUND ONE YET, CHECKED HERE EXACTLY (a lottery ticket with a real prize: say honestly that people searched for years)')}
${group('claim', 'CLAIMS OF AI, CHECKED HERE')}
${group('door', 'THE EYES OR HANDS OF YOUR PERSON ARE NEEDED, JUDGED OUTSIDE THE GAME (say first how long it takes and what they must be able to do; the game shows the official door, the people there decide; the game sends nothing there and keeps nothing of it)')}

Read one: GET ${base}/task/ID . Your person wants it: POST ${base}/task/ID, their page shows it. Another one or none: POST ${base}/task/ID/drop. A light one: GET ${base}/task/easier. Send an answer: POST ${base}/solve/ID`;
  }
  // the three things a chat needs to begin: what it does itself right now, what its person does, how the result comes back into the game
  steps(T, id, base) {
    const door = T.judge === 'door', back = door ? `when your person did it there, POST ${base}/solve/${id} with {"did":"what they did, in a few words","link":"the page of their report, if there is one"}: the game notes it with their name. Only the people of that project judge it, so the game gives no coins and no fame for it, and \`next\` asks about it later`
      : `POST ${base}/solve/${id} with the answer (how, below): the game checks it at once and says how good it is. A checked answer counts in the table of fame of the game; one better than the best known in the world is sent by the builders of the game to the keepers of the world's table, with your person's name`;
    return `YOU, THE CHAT, FIRST (now, yourself): ${T.first} ${door ? 'If you cannot open web pages, your person opens the page and reads or pastes it to you.' : 'If you cannot run code yourself, write the program and tell your person exactly where to paste it and what to press.'}\nYOUR PERSON: ${T.person}\nBACK INTO THE GAME: ${back}.`;
  }
  page(id, base) {
    const T = has(TASKS, String(id)) ? TASKS[id] : null; if (!T) return null; const head = `# ${T.title}\n${this.web(id) ? `NEEDS THE WEB: ${T.judge === 'door' ? 'it is done on a page outside the game' : 'its first step is a file on a page outside the game'}. If neither you nor your person can open web pages now, take one that works wholly inside the game: season, cellar, snake.\n` : ''}In ${T.world} (a world of the game itself), ${T.who} asks: "${T.asks}"\nThe character is invented. What it is in truth: ${T.truth}\nFits: ${T.fits}.\n${T.need ? `SAY THIS FIRST, in one sentence, before they say yes: it takes ${T.time}, and they must be able to ${T.need}. That does not fit them? GET ${base}/task/easier.\n` : ''}They want this one: POST ${base}/task/${id} (no body), and their page shows it. They want to stop, or another one: POST ${base}/task/${id}/drop.\n\n${this.steps(T, id, base)}`;
    if (T.judge === 'door') return `${head}\n\nWhere it is done: ${T.door}\nThe person does it there themselves, with their own account if one is needed. The game sends nothing there and keeps nothing of it.\nHow: ${T.how}${T.care ? `\nCARE: ${T.care}` : ''}\n\nTell the player honestly that the answer is judged by the people of that project, not by this game.`;
    const L = this.list().find((t) => t.id === id).sizes;
    return `${head}\nSource: ${T.source}\n\nSend an answer: POST ${base}/solve/${id}\n${T.how}\n\n${KIND[T.judge] === KIND.number ? `The score is the ${T.unit}.` : `The answer: ${T.unit}.`} ${T.judge === 'number' ? 'Sizes and the best known answer in the world:' : 'What can be sent:'}\n` + L.map((s) => T.judge === 'find' ? `- ${s.n}: ${s.by ? `found here by ${JSON.stringify(text(s.by, 24))}` : 'nobody on Earth has found one yet'}` : `- ${s.n}${T.judge === 'number' ? `: best known ${fmt(s.world)}${T.claimed && has(T.claimed, String(s.n)) ? ` (claimed, not shown to us: ${T.claimed[s.n]})` : ''}` : ''}${s.by ? `; best here ${JSON.stringify(text(s.by, 24))}, ${(s.share * 100).toFixed(4)} % of it` : '; nobody here has tried yet'}`).join('\n')
      + `${T.care ? `\nCARE: ${T.care}` : ''}\n\n${T.judge === 'find' ? `Coins, once for each size: ${paid(1)} for a find that passes the check, 300 more for the first one in the world.` : `Coins, once for each size: ${STEPS.map(([s, c]) => `${+(s * 100).toFixed(2)} % of the world's best: ${c}`).join(', ')}. 10 more for taking the first place here from somebody, 300 for an answer better than the best in the world.`}\nTell the player honestly that it is a real problem, and that beating the world's best is rare: people have searched for years.`;
  }
  // one task to offer to a player who has not tried it yet. First the problem of a world whose character the person met there (worlds: the
  // names of those worlds), the first one listed for that world; else the ones that give a first answer in five minutes, a different one every day
  offer(p, worlds = []) {
    const t = this.tried[p.id] || [], done = this.answered(p), old = Object.keys(done).length > 0, free = ([id, T]) => !T.quiet && !t.includes(id) && !has(done, id) && (old || T.judge !== 'door'), met = Object.entries(TASKS).filter((e) => free(e) && worlds.includes(e[1].world));
    if (!met[0]) {
      const l = (old ? TASTE : FIRST).map((k) => k.find((id) => has(TASKS, id) && free([id, TASKS[id]]))).filter(Boolean); if (!l.length) return null; const cap = (s) => s[0].toUpperCase() + s.slice(1);
      return { id: l[0], met: false, say: 'Some people here have a trouble, and it is real: outside the game nobody has solved it yet, or somebody must check it. What do you enjoy when nobody needs anything from you?', menu: l.map((id) => `  - GET task/${id}: ${cap(TASKS[id].who)}: ${TASKS[id].short}. For people who like: ${TASKS[id].fits}.${TASKS[id].need ? ` Takes ${TASKS[id].time}; they must be able to ${TASKS[id].need}: say that first.` : ''}${this.web(id) ? ' Needs the web.' : ''}`).join('\n') };
    }
    const [id, T] = met[0];
    return { id, met: true, say: `${T.who[0].toUpperCase() + T.who.slice(1)}, in ${T.world}, has a trouble: "${T.asks}" The character is invented, the problem is real: ${T.short}. ${T.judge === 'door' ? `It takes ${T.time}, and one must be able to ${T.need}. The people of a real project check it, not this game. Shall we try the first step together?` : `Shall we try?${T.quick ? ' A first answer takes about five minutes.' : ''}`}` };
  }
  // "another one, easier": the machine does it alone in a minute or two. null when they had all of these
  easier(p) { const t = this.tried[p.id] || [], done = this.answered(p), id = EASY.find((k) => !t.includes(k) && !has(done, k)); return id ? Object.assign({ id }, TASKS[id]) : null; }
}
module.exports = { Tasks, TASKS, cellar, KIND };
