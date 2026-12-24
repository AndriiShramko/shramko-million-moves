// Work that is never over: whoever does it once leaves it there for the next one. Each entry is a door to a page of its own (go) and stands in the
// one list of tasks (jobs.js), so it is offered in the game, on the page and as an issue on GitHub like every other task.
// Its words live in one place, the words of the page (client/lang), so whoever translates the page translates them too.
'use strict';
const EN = require('../client/lang/en.json');

// door: the name of its words, door:find:title and so on, and c_door_find is the sentence for the person's own AI
// here: what somebody does who reads it on GitHub and has no AI in the game
const DOORS = [
  {
    ref: 'job/find-a-problem',
    door: 'find',
    go: 'problem/hunt',
    kind: 'world',
    judge: 'looks',
    hard: 'easy',
    minutes: 10,
    likes: ['science', 'hunt', 'code'],
    here: '**Here.** Open a new issue with the form "I found an unsolved problem": what nobody knows, the page where it stands, and since when.',
  },
];
const PARTS = ['title', 'what', 'first', 'done', 'gain'];

// the same shape as every other entry of the list
function doors() {
  return DOORS.map((d) => {
    const words = Object.fromEntries(PARTS.map((k) => [k, EN[`door:${d.door}:${k}`]]));
    return Object.assign({ state: 'open' }, d, words);
  });
}
module.exports = { doors, PARTS };
