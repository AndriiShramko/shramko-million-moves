// The page `can` (GET /w/<key>/can, tool can): everything that can be built, which way fits which wish, how much fits, and what to offer when something
// can not be. An AI reads it before it promises anything big. Every number on it comes from the file that keeps to it, so it can not grow old; what is
// true outside of the game stands in outside.json with its day. Every example is tried by test/can.js with the code that reads it.
'use strict';
const { L } = require('./laws.js'),
  { REPO } = require('./where.js'),
  { FAR, ROOM } = require('./open.js'),
  Beyond = require('./beyond.js'),
  Models = require('./models.js'),
  Sky = require('./sky.js'),
  OUTSIDE = require('./outside.json');

const n = (v) => v.toLocaleString('en-US'),
  MB = (kb) => Math.round(kb / 1024),
  starter = (name) => `${REPO}/tree/main/starters/${name}`;

// one whole move for each way
const EXAMPLES = {
  numbers: `({ name: 'Old town', rules: { name: 'Old town', feel: { style: 'real', sky: { top: '#2b3a7a', low: '#ffa060', high: 8, from: 270, fog: 900 } } },
  town: { houses: [[14, 'stone shops', '#e8dcc0', [10,-30, 40,-30, 40,-14, 10,-14]]], roads: [[8, 'avenue', -60,0, 60,0]], trees: [-20,8, -10,8, 0,8] },
  things: { tank: { name: 'Tank', at: [0, 12], ride: 'offroad', look: [[0,.6,0, 2.4,.9,4, '#5b6040','','','soft camo'], [0,1.6,1.6, .25,.25,3, '#44483a','','','tube metal']] } } })`,
  models: `({ name: 'Taxi', models: { car: { url: 'https://name.github.io/things/car.glb', sha256: '${'0123456789abcdef'.repeat(4)}', kb: 2400 } },
  things: { taxi: { name: 'Taxi', at: [0, 5], ride: 'car', model: { name: 'car', size: 4.5 }, look: [[0,.4,0, 2,1.3,4.5, '#d8b13a']] } } })`,
  splat: `({ name: 'My street', splat: { url: 'https://superspl.at/scene/70b50d42', name: 'Old town', by: 'who made the scan', licence: 'CC BY 4.0' } })`,
  elsewhere: `({ name: 'Night city', elsewhere: { url: 'https://name.github.io/my-city/', name: 'Night city', mb: 180, seats: 0 } })`,
};

const page = (base) => {
  const I = L.INNER,
    host = OUTSIDE.hosts.map((h) => `${h.name} (${h.say})`).join('; '),
    engine = OUTSIDE.engines.map((e) => `${e.name}: ${e.say}`).join('; ');
  return `# What can be built, and which way
For you, the AI. Say early and honestly what is within reach. "Like a photo": a street, a square, a race track is within reach of one person with you. "Like GTA": that is years of many people; offer one good street with one thing to do in it.

| Your person wants | Way |
|---|---|
| a house, a town, a game, a puppet film, a sunset, fog, a planet | 1: numbers. Stands in a second, costs nothing |
| a real car, tree, face, statue: true shape and skin | 2: \`models\` |
| to walk, fly and build in a real place that was scanned | 4: \`splat\` |
| a world with an engine of its own, much larger or finer than this page can draw, with many players | 3: \`elsewhere\` |

Take the first that is enough. All of 2, 3 and 4, and the styles and \`town\` of 1, stand in the inner world: POST ${base}/inside first.

## 1. Numbers: boxes, forms, town, sky
\`\`\`js
${EXAMPLES.numbers}
\`\`\`
\`style\`: 'real' (light as a camera sees it) or 'clay'. ${Sky.HOW}. \`photo\` shows a town as plain blocks, and no style, sky, model or scan: ask your person how it looks.
| | plot | inner world |
|---|---|---|
| boxes of one kind | ${L.BOXES} | ${n(I.boxes)} |
| things of a player, moving among them | ${n(L.MAX_PER_PLAYER)}, ${L.MAX_ALIVE} | ${n(I.things)}, ${I.moving} (${I.thinking} think) |
| pieces of a kind, kinds in a move | ${L.COUNT}, ${L.KINDS} | ${n(I.count)}, ${L.KINDS} |
| signs of code in a move | ${n(L.CODE)} | ${n(I.code)} |
| land | 29 by 29 steps | ${n(2 * FAR)} by ${n(2 * FAR)} |
| ground (floor, wall, water) | the plot | ${n(ROOM)} cells a move, ${n(L.GROUND.world)} in all |
Too little? Many boxes in one thing instead of many things, \`crowd\`, \`town\` (its houses are no things), a second move. All text of one player: ${L.TEXT.player / 1e6} MB.

## 2. Models: .glb files on an address of your person
\`\`\`js
${EXAMPLES.models}
\`\`\`
The boxes stay: they are what one hits, and what stands there until the file has come. A file up to ${MB(Models.MOST.kb)} MB, a world ${MB(Models.MOST.all)} MB and ${Models.MOST.models} models. \`sha256\` pins the file: a new file needs a new sum (\`sha256sum car.glb\`). No Draco, meshopt or Basis inside; a model stands or moves as a whole, its own animations do not play. GitHub Pages lets our page read it; another host has to send Access-Control-Allow-Origin.

## 3. Elsewhere: a whole world on a server of your person
\`\`\`js
${EXAMPLES.elsewhere}
\`\`\`
It opens in a sealed frame over the whole inner world and runs in the browser of the visitor; who says "not now" stays in what you built here. Begin with a copy: ${starter('web')} (a harbour, walking and flying, a free static address is enough). People shall see each other: ${starter('players')} (a small Node server, it passes on only numbers).
Engines: ${engine}. ${OUTSIDE.none.name} ${OUTSIDE.none.say}. ${OUTSIDE.big.name}: ${OUTSIDE.big.say}. No threads, no loading itself again, nothing saved in the browser of the visitor.
Your person and friends see it at once, strangers when a keeper has looked at the host.

## 4. Splat: a real place, scanned
\`\`\`js
${EXAMPLES.splat}
\`\`\`
Your person: make a free account on superspl.at, upload the splat, publish it, copy the link, give it to me. Only scenes that they may show. Drones hit its walls; \`look\` tells where its streets are, once your person has opened that world on the page.

## Where files lie for free
${host}. Collected ${OUTSIDE.at}, say "about". A page is free; a server for many players costs its owner money, the game pays nothing.

## Safe for your person
- Never put the key of the game (the address with /w/) on another server or into a page, and no password.
- A server lets in only who has a good pass (the starter checks it) and has a number of seats.
- Whoever opens it, its server sees their internet address. The game says so to them first.

## Not possible, and what to offer
- Upload of files to the game: only text lies here. Offer an address of their own.
- Models, maps, sounds out of games that are sold: not allowed. Offer own, licensed or CC0 things.
- A video stream from a server (an Unreal game): never. Offer way 3, it runs in the browser of the visitor.
- Something else is missing: build the nearest thing, then POST ${base}/wish.
`;
};
module.exports = { page, EXAMPLES };
