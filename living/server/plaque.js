// The sign that stands in the world of somebody whose work is in the game for everybody (works.js): two posts, a board, their name and what they did.
// It is an ordinary move, written here instead of by an AI. The words go in as strings of JSON, so no word of anybody can become a part of the program.
'use strict';
const { lines, spot } = require('./board.js'); const WOOD = '#6b4a2f', BRASS = '#e0b84c', PAPER = '#fff8e6', INK = '#2b2d42', LEAF = '#4dc98f';
// at most four things stand on it; there are more: the last line says how many. One or two have room for their whole title
function sign(who, what, at) {
  const J = JSON.stringify, l = what.slice(0, what.length > 4 ? 3 : 4), rows = l.flatMap((t) => lines(t, 34, l.length < 3 ? 3 : 1)); if (what.length > 4) rows.push(`and ${what.length - 3} more`); const h = .62, H = rows.length * h, y = 1.3;
  const look = [[-2.9, 0, 0, .26, y + H + 1.5, .26, WOOD], [2.9, 0, 0, .26, y + H + 1.5, .26, WOOD], [0, y - .1, 0, 6, H + 1.4, .2, WOOD], [0, y, .1, 5.6, H + .1, .06, PAPER], [0, y + H + .2, .12, 5.6, .85, .08, LEAF], [0, y + H + .34, .18, 5.3, .56, .04, '#ffffff', 'words', `${String(who).slice(0, 20)} MADE THE GAME BETTER`], [0, y + H + 1.3, 0, 6.6, .24, .7, WOOD], [0, y + H + 1.54, 0, .5, .5, .5, BRASS, 'glow'], ...rows.map((t, i) => [0, y + H - (i + 1) * h + .06, .15, 5.3, h - .12, .03, INK, 'words', t])];
  return `({\n  // The game wrote this sign. It grows when more of your work is in the game, as long as nobody changes it by hand.\n  name: ${J('Made the game better')},\n  things: { sign: { name: ${J('A sign: ' + String(who).slice(0, 24) + ' made the game better')}, at: ${J([at[0], at[1]])}, look: ${J(look)} } },\n})`;
}
module.exports = { sign, spot };
