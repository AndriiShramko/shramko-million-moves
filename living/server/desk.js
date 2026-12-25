// The desk of the problems (problems.js): what a chat hears after each of its words, which letters go to whom, what the page of the game asks
// for, and the board in the world of the one who brought a problem (board.js). The laws are in problems.js, here are only the sentences.
'use strict';
const { Problems } = require('./problems.js'),
  { KIND, JUDGE } = require('./problems/terms.js'),
  { Folder } = require('./folder.js'),
  say = require('./found-words.js'),
  { whose } = require('./prizes.js'),
  { some } = require('./stake.js'),
  { DID, ACTS, Say } = require('./desk/say.js'),
  { Tower } = require('./desk/tower.js'),
  { Offer } = require('./desk/offer.js');

class Desk {
  // o: P the problems, W() the world, q, picks (pick.js), base the address of the game, mark(p), made(p, by, move) a new thing for the diary, act(p) this person did something
  constructor(o) {
    Object.assign(
      this,
      {
        mark: () => {},
        made: () => {},
        act: () => {},
        fame: null,
        q: (s) => JSON.stringify(String(s)),
        sign: () => '0000000000',
        door: () => '',
        folder: new Folder(''),
      },
      o,
    );
    this.stale = new Set();
    this.fresh = new Map();
  }
  letter(pid, o, e) {
    const p = this.W().players.get(pid);
    if (!p) return;
    if ((o.what === 'checked' || o.what === 'solved') && this.tower(o.id, pid)) o = Object.assign({}, o, { tower: 1 });
    this.W().inbox(p, 'problem', Object.assign({}, o, { e: e ? e.n : undefined }));
    this.mark(p);
  }
  // what this player found somewhere, and others have looked at it: it is good and open to everybody. For the sign in their world (works.js, plaque)
  finds(p) {
    return this.P.mine(p.id)
      .filter((s) => s.card.found && ['open', 'sleeping', 'solved', 'known'].includes(s.state))
      .map((s) => ({ id: s.id, title: s.card.title, state: s.state }));
  }
  // when they last found one: 0 never. For the offer to look for one (path.js, seek)
  hunted(p) {
    let t = 0;
    for (const i of this.P.of.get(p.id) || [])
      for (const e of this.P.all.get(i).ev)
        if (e.k === 'brought' && e.p === p.id && !e.off && e.card.found) t = Math.max(t, e.at);
    return t;
  }
  static line(e, q) {
    const it = `the problem ${q(e.title)} (${e.id})`,
      see = `GET problem/${e.id}`,
      own = say.letters(e, it, see);
    if (own) return own;
    return (
      {
        looked: () => `${q(e.who)} looked at ${it} and says it is a good one`,
        open: () => `${q(e.who)} looked at ${it} too: it stands in everybody's list now`,
        back: () =>
          `${q(e.who)} says what is still missing in ${it}: ${q(e.text)}. Help your person to find the words, then POST problem/${e.id} with what changes`,
        known: () =>
          `${q(e.who)} says that ${it} is solved already, ${see} shows where. That is good news: look at it together. It is the answer? POST problem/${e.id}/solved {"known":true}`,
        taken: () => `${q(e.who)} works on ${it} now`,
        result: () =>
          `${q(e.who)} sent something for ${it}, ${KIND[e.kind] || 'a result'}: ${q(e.text)}. ${see} shows all of it`,
        checked: () =>
          `${q(e.who)} tried the result of your person for ${it} and got the same: ${q(e.text)}.${e.tower ? ' Say in half a sentence what they have of it: their name stands on the tower at the board now, there to go and see, and their fame has grown' : ' It counts now, and their fame has grown: half a sentence for that'}`,
        again: () =>
          `${q(e.who)} tried the result of your person for ${it} and got something else: ${q(e.text)}. That helps too: ${see}, look where the difference comes from`,
        hidden: () =>
          `the card of ${it} rests until a keeper of the game has looked at it, because two players reported it. Say it calmly: nothing is lost`,
        share: () =>
          `${it} is solved, and a result of your person held: ${some(e.coins)} that others had laid on it are theirs now. Tell it first, in one glad sentence`,
        refund: () => `${some(e.coins)} that your person had laid on ${it} came back to them`,
        staked: () => `${q(e.who)} laid ${some(e.coins)} on ${it}, for those who help to solve it`,
        solved: () =>
          `SOLVED: ${it}. ${e.own ? 'Your person said so themselves' : q(e.who) + ' says so'}${e.text ? ` (${q(e.text)})` : ''}. ${e.land ? `This one is worth ${e.land} fields ${whose(e.land)}: a keeper of the game looks at the work first, and the land comes only after their yes. Say that in half a sentence and promise no day. ` : ''}Your person ${
            (Array.isArray(e.did) ? e.did : [])
              .map((d) => DID[d])
              .filter(Boolean)
              .join(', ') || 'was there'
          }. Tell it first, as a feast, in one line${e.tower ? ', and in half a sentence what they can go and see: the tower at the board is whole, and their name stands on it. Their fame has grown too' : ''}`,
      }[e.what] || (() => `something new at ${it}, ${see}`)
    )();
  }
  // ---------- fame (fame.js) ----------
  // what somebody else confirmed becomes a fact on the player: a result that held, the one that solved a problem, a check that was right
  held(pid, id, step, o) {
    const F = this.fame,
      p = this.W().players.get(pid),
      r = this.P.get(id);
    if (!F || !p || !r) return;
    const s = this.P.state(r),
      f = this.W().players.get(s.finder);
    F.prob(p, 'held', `${id}:${o.result}`, o.by);
    F.first(p, 'solve');
    F.proud(
      p,
      'solved',
      `Your result for a real problem, ${this.q(this.P.title(r))}, was tried by somebody else, and it holds.`,
    );
    /* what a find brings to the one who found it: found-prize.js */ if (f && f.id !== pid && !s.card.found)
      F.prob(f, 'took', id, pid);
  }
  ended(pid, id, step, o) {
    const F = this.fame,
      p = this.W().players.get(pid),
      r = this.P.get(id);
    if (!F || !p || !r) return;
    F.prob(p, 'end', id, o.by);
    F.proud(p, 'solved', `A real problem is solved with your result, and it holds: ${this.q(this.P.title(r))}.`);
  }
}
for (const o of [Tower, Offer, Say]) for (const k of Object.getOwnPropertyNames(o)) Desk.prototype[k] = o[k];

module.exports = { Desk, Problems, ACTS, JUDGE };
