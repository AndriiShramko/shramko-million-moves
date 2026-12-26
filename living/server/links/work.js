// What a link to real work means (../links.js): a problem that somebody has brought, a task of the one list, or all tasks of one size. Nothing is told here
// that the card on the page does not show to everybody. A problem that was reported is quiet from the first report on, until a keeper has read it.
// Methods of Links: inside them `this` is what a link means. desk() the problems (../desk.js), works() the list of tasks (../works.js), words() the words of the game.
'use strict';
const { TIMES } = require('../works/time.js');
const NUMBER = /^r\d{1,9}$/,
  REF = /^(?:known|job|task)\/[a-z0-9][a-z0-9-]{0,39}$/,
  FATE = { new: 'open', open: 'open', sleeping: 'open', solved: 'solved', known: 'known' },
  DONE = { open: 'open', repaired: 'done', over: 'done', stays: 'stays' },
  TRY = 10; // minutes to try the result of somebody else, as the page says it (client/lang, pTryNow)
// a sentence of a card, without the places where its links stand
const plain = (s) =>
  String(s || '')
    .replace(/\s*\(link(?: \d{1,3})?\)/g, '')
    .trim();

const Work = {
  problem(id) {
    const desk = this.desk(),
      r = desk && desk.P && NUMBER.test(id) ? desk.P.get(id) : null,
      s = r && desk.P.state(r);
    if (!s || !FATE[s.state] || s.reports) return null;
    const p = desk.P.who(s.by, s.at),
      name = this.fits(s.card.title),
      by = p ? this.fits(p.name) : '';
    if (!name || !by || this.shut(p.id)) return null;
    const m = desk.stands(s);
    if (m && this.shut(m.id)) return null;
    const next = desk.P.next(s, null),
      said = {};
    for (const [k, t] of Object.entries(s.card.words || {}))
      said[k] = { name: this.fits(t.title || ''), about: this.fits(plain(t.wrong)), helps: this.fits(plain(t.who)) };
    return this.signed(
      {
        kind: 'problem',
        id,
        name,
        by,
        about: this.fits(plain(s.card.wrong)),
        helps: this.fits(plain(s.card.who)),
        said,
        state: FATE[s.state],
        from: s.card.found ? s.card.found.host : '',
        minutes: next.do === 'try' ? TRY : next.do === 'take' ? next.x.min : 0,
        path: `/world/?problem=${id}`,
        work: 1,
        ...this.board(m),
      },
      m && s.last ? [[m.id, s.last.at]] : [],
    );
  },
  // where the board of a problem stands in the world of who brought it; nothing: a calm card without a place
  board(m) {
    const W = this.W(),
      at = m && this.reach([m]);
    if (!at || this.spoiled(W, at.x, at.z, at.r)) return { calm: 1 };
    const host = W.ownerAt(at.x, at.z);
    return { x: at.x, z: at.z, r: at.r, top: at.top, w: W, host: host || '', lv: ([...m.us][0] || {}).lv || undefined };
  },
  // ref: known/..., job/... or task/...
  job(ref) {
    const works = this.works(),
      j = works && REF.test(ref) ? works.jobs.get(ref) : null;
    if (!j || !DONE[j.state]) return null;
    const said = {};
    for (const lang of Object.keys(this.words().base)) {
      const t = (j.said || {})[lang] || {},
        own = (k) => this.words().base[lang].words[k],
        head = j.door ? `door:${j.door}` : ref.replace('/', ':');
      if (lang !== 'en')
        said[lang] = {
          name: t.title || own(head + ':title'),
          about: t.what || own(head + (j.door ? ':what' : ':use')) || '',
        };
    }
    return this.signed({
      kind: 'job',
      id: ref.replace('/', '-'),
      name: j.title,
      by: '',
      about: plain(j.what),
      said,
      state: DONE[j.state],
      game: j.kind === 'game' ? 1 : undefined,
      minutes: j.minutes,
      path: `/world/?job=${ref}`,
      work: 1,
      calm: 1,
    });
  },
  // the list, or the tasks of one size of it. Any other word means the whole list, as on the page (client/jobs-time.js)
  jobs(time) {
    const works = this.works();
    if (!works) return null;
    const one = TIMES.includes(time) ? time : 'all',
      n = works.times();
    return {
      ...this.signed({ kind: 'jobs', id: one, name: one, by: '', path: `/world/?jobs=${one}`, work: 1, calm: 1 }),
      n: one === 'all' ? Object.values(n).reduce((a, b) => a + b, 0) : n[one],
    };
  },
  // the number of a picture says which card it is of: a stroke cannot stand in it
  jobCard(id) {
    return this.job(id.replace('-', '/'));
  },
};
module.exports = { Work };
