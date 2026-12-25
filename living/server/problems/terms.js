// The numbers of a problem that people bring: how long, how many, how large, and the words for how it is judged. Nothing here does anything.
'use strict';
const DAY = 864e5,
  HOLD = 3 * DAY,
  STILL = 14 * DAY,
  SLEEP = 21 * DAY,
  OPEN = 3,
  NEW = 5,
  RESULTS = 20,
  UNCHECKED = 3,
  LINKS = 5,
  LONG = 4000,
  ROWS = 40,
  SIZE = {
    title: 80,
    wrong: 800,
    who: 120,
    known: 600,
    solved: 300,
    own: 200,
    what: 200,
    out: 160,
    by: 60,
    why: 200,
    how: 600,
    result: 3000,
  };
const JUDGE = {
  count: 'a program can count it: one more player has to get the same',
  asker: 'the one who brought it tries it and says "this helps"',
  repeat: 'two other players have to get the same',
  official: 'a place outside the game says so, with a link',
};
const KIND = {
  whole: 'an answer to the step',
  half: 'half of the way',
  failed: 'tried, and it does not work',
  known: 'somebody has solved it already',
};
const FIRST = {
  n: 0,
  what: 'Is it known already, and do we understand the question the way it is meant?',
  by: 'your AI',
  min: 10,
  out: 'one sentence, or a link to where it stands',
};
const EACH = 3,
  ADDED = 20; // steps that one helper adds to a problem, and all helpers together
const NOTES = 3; // so many notes for the keeper from one player, while the land of a solved problem waits

module.exports = {
  DAY,
  HOLD,
  STILL,
  SLEEP,
  OPEN,
  NEW,
  RESULTS,
  UNCHECKED,
  LINKS,
  LONG,
  ROWS,
  SIZE,
  JUDGE,
  KIND,
  FIRST,
  EACH,
  ADDED,
  NOTES,
};
