// The numbers and words around what was solved. Nothing here does anything.
'use strict';
const { AREAS } = require('../jobs.js');
const DAY = 864e5,
  WEEK = 7 * DAY,
  // the quarters: what players brought from their own life has no field on its card, so it has a quarter of its own, the first one
  QUARTERS = ['people', ...AREAS],
  // small, middle, big, new to everybody. Only a keeper says which (prizes.js)
  SIZE = { small: 1, middle: 2, big: 3, fresh: 4 },
  // what a result that solved a problem of this size counts in the table; other deeds: a result that held, a check that was right, a find that came alive, a part of long work
  // (works/part.js), somebody else who says "it helped me too"
  WORTH = { end: [0, 2, 4, 8, 16], held: 1, right: 1, found: 1, part: 1, too: 1 },
  JOB = [1, 3, 6, 12], // a task of the list that a keeper has taken in, by its size, as in works/terms.js
  YOUNG = 1, // what players whom nobody trusted has visited say (fame.js, trusted) counts so much for one person, all of them together
  FLOORS = 8,
  PAGE = 50;
// what the one who had the trouble says, and what others say who have the same
const GRADES = { yes: 'it helped', part: 'it helped partly', no: 'it did not help' };
const month = (t) => new Date(t).toISOString().slice(0, 7);

module.exports = { DAY, WEEK, QUARTERS, SIZE, WORTH, JOB, YOUNG, FLOORS, PAGE, GRADES, month };
