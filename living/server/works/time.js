// How much time the AI of somebody has left: four sizes of a task, from ten minutes to a weekend. The page, the AI of a player and a link in a
// post (/world/?jobs=hour) use the same four words. The minutes of a task are those to a first result that counts, its person included.
// Methods of Works (../works.js): inside them `this` is the whole list and who is at it.
'use strict';
const { q } = require('./terms.js');
// a word, and the most minutes that a task of this size takes
const SIZES = [
    ['10min', 20],
    ['hour', 60],
    ['evening', 180],
    ['weekend', Infinity],
  ],
  TIMES = SIZES.map((e) => e[0]),
  WORDS = {
    '10min': 'ten to twenty minutes',
    hour: 'up to an hour',
    evening: 'an evening, one to three hours',
    weekend: 'a weekend or longer',
  };
const timeOf = (minutes) => SIZES.find(([, most]) => !(minutes > most))[0];
// what somebody meant: one of the four words, or how many minutes or hours there are; '' : none of these
function meant(s) {
  s = String(s === undefined || s === null ? '' : s)
    .trim()
    .toLowerCase();
  if (TIMES.includes(s)) return s;
  const m = /^(\d{1,4}) ?(?:(m|min|minutes?)|(h|hours?))?$/.exec(s);
  return m && Number(m[1]) ? timeOf(m[1] * (m[3] ? 60 : 1)) : '';
}
// what a task costs, as far as anybody has measured it, all on 25.12.2026, Claude Code with the model sonnet: the seats of York in 41 seconds, a new
// open question found in 80 and in 62, the glowing seas (an hour on its card) in 114, from the yes to what was handed in. The page says the same
// (client/lang, jCost, jCostBig). A new measurement changes all of them
const COST =
  'They ask what it costs: only time of yours, out of what they already pay for you, and nothing else. Measured until now: small tasks took one AI 41 to 80 seconds, one of an hour about two minutes. What part of a weekly limit that is, and how much a big task takes, nobody has measured: say so, and name no number of your own. The minutes of a task are a guess for the two of you together, you alone are mostly quicker. They can stop you at any time, and a half result counts as well: hand it in and say where the next one goes on.';
const NONE = `NOT DONE. time is ${TIMES.join(', ')}, or a number of minutes.`;

const Time = {
  // how many wait for each size
  times(l = this.sorted()) {
    const n = Object.fromEntries(TIMES.map((t) => [t, 0]));
    for (const j of l) n[timeOf(j.minutes)]++;
    return n;
  },
  // what the regular menu says about it, in one line
  clock(at) {
    const n = this.times();
    return `They say how long you may work, or that something is left of what they pay for you this week or month: GET ${at}/job?time=${TIMES[0]} (${n[TIMES[0]]} tasks), ${TIMES.slice(
      1,
    )
      .map((t) => `${t} (${n[t]})`)
      .join(', ')}.`;
  },
  // the tasks of one size, as the AI of a player reads them. line(j): one task in a line
  timed(p, at, word, all, line) {
    const time = meant(word);
    if (!time) return NONE;
    const sent = new Set((p.sent || []).filter((e) => e.do !== 'more').map((e) => e.ref)),
      l = this.sorted()
        .filter((j) => timeOf(j.minutes) === time && !sent.has(j.ref))
        .sort(
          (a, b) =>
            (a.kind === 'game') - (b.kind === 'game') ||
            !!b.door - !!a.door ||
            /^task/.test(a.ref) - /^task/.test(b.ref),
        ),
      n = this.times(),
      show = (k) =>
        l
          .filter((j) => (j.kind === 'game') === k)
          .slice(0, all ? 99 : k ? 3 : 9)
          .map((j) => `- ${j.ref}: ${line(j)}`),
      world = show(false),
      game = show(true);
    return [
      `# Tasks for ${WORDS[time]}. Your person wants you to do something good with the time you have. Offer ONE of them, in your own words and in their language, the one that fits what they like; tell it as a story: what nobody knows yet, and what you would do first. They want another one: the next. Never read this list out.`,
      world.length ? `REAL ONES, OPEN IN THE WORLD:\n${world.join('\n')}` : '',
      game.length ? `THE GAME ITSELF, only when they want to help here:\n${game.join('\n')}` : '',
      world.length || game.length ? '' : 'Nothing of this size waits now. Take a neighbour of it.',
      `Read its page before you offer it: GET ${at}/job/ID (the word before the colon). It says what to do, whether it wants the eyes or an account of your person, and how it becomes theirs when they say yes: most by POST ${at}/job/ID/take, for three days. The time you name is the one of that task. ${COST}`,
      ['evening', 'weekend'].includes(time)
        ? `They let you work on one of these alone, for hours or days: GET ${at}/job/ID/long is the order for it.`
        : '',
      `Another size: ${TIMES.filter((t) => t !== time)
        .map((t) => `GET ${at}/job?time=${t} (${n[t]})`)
        .join(
          ', ',
        )}.${!all && l.length > world.length + game.length ? ` All ${l.length} of this one: GET ${at}/job/all?time=${time}.` : ''} The same list for people: ${q(`${this.base}/world/?jobs=${time}`)}.`,
    ]
      .filter(Boolean)
      .join('\n\n');
  },
};

module.exports = { COST, TIMES, timeOf, meant, NONE, Time };
