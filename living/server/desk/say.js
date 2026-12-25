// What a chat hears after each of its words about a problem. Methods of Desk (../desk.js): inside them `this` is the desk.
'use strict';
const { HOLD, KIND } = require('../problems/terms.js'),
  { day } = require('../problems/page.js'),
  { text } = require('../laws.js'),
  { odd, tame } = require('../shape.js'),
  { hunt } = require('../hunt.js'),
  say = require('../found-words.js'),
  { some } = require('../stake.js');
const { find: FIND } = require('../laws.js').L.PRIZE;
const ACTS = [
  'list',
  'read',
  'hunt',
  'drafts',
  'new',
  'change',
  'look',
  'take',
  'drop',
  'result',
  'check',
  'solved',
  'step',
  'still',
  'stake',
  'withdraw',
  'report',
  'give',
];
const DID = {
  found: 'found it',
  looked: 'looked whether it is clear',
  worked: 'worked on it',
  sent: 'sent a result',
  tried: 'found out what does not work',
  checked: 'tried the results of others',
};

const Say = {
  // ---------- the folder on GitHub (folder.js): the card by the one who brought it, a result by the one who sent it ----------
  // id: r12 and n the number of a result, or r12_15 from the page with the steps
  gift(p, id, n, by) {
    const m = /^(r\d{1,9})(?:_(\d{1,6}))?$/.exec(String(id || ''));
    if (!m) return null;
    if (m[2]) n = m[2];
    const r = this.P.get(m[1]),
      s = r && this.P.state(r);
    if (!s || ['gone', 'hidden', 'closed'].includes(s.state)) return null;
    const x = n === undefined || n === null || n === '' ? null : s.results.find((e) => e.n === Number(n));
    if (x ? x.p !== p.id : n || s.finder !== p.id) return null;
    if (!x && s.card.found && this.foundWay)
      return ['ready', 'main'].includes(this.foundWay.stage(s))
        ? Object.assign(this.foundWay.gift(p, s), {
            by: p.name,
            said: '',
            page: `${this.base}/world/?give=${r.id}${this.door(p, by)}`,
          })
        : null;
    if (!this.folder.dirs.has(r.id) && !r.dir) {
      r.dir = this.folder.name(r, s.card.title);
      this.P.save(r);
    }
    const me = {
      id: p.id,
      name:
        text(p.name, 40)
          .replace(/[()\r\n]/g, '')
          .trim() || 'a player',
      mark: this.sign(p),
    };
    return Object.assign(this.folder.gift(r, s, x, me), {
      by: p.name,
      said: x ? text(x.text, 200) : s.card.own || '',
      page: `${this.base}/world/?give=${r.id}${x ? '_' + x.n : ''}${this.door(p, by)}`,
      head: (ext) => this.folder.head(s, x || { n: 0 }, ext, me),
    });
  },
  file(p, id, n) {
    const [, k, ext] = /^(\d+)?(?:\.(\w+))?$/.exec(String(n || '')) || [],
      g = this.gift(p, id, k);
    return g ? { text: ext && ext !== 'md' && g.n ? g.head(ext) : g.file } : null;
  },
  give(p, at, id, n, b, by) {
    const { r, s, error } = this.P.room(id, 1);
    if (error) return 'NOT DONE. ' + error;
    if (!n && s.finder === p.id && s.card.found && this.foundWay) {
      const g = this.gift(p, id, n, by);
      return say.give(
        this.foundWay.stage(s),
        s,
        g,
        g && g.page,
        g ? this.folder.commands(g, at) : [],
        at,
        this.q,
        (l) => this.P.frame(l),
        p,
      );
    }
    const own = s.results.filter((x) => x.p === p.id),
      g = this.gift(p, id, n, by),
      url = `${at}/problem/${r.id}/give`;
    if (!g)
      return `NOT DONE. ${n ? 'Only the one who sent a result gives its file.' : 'Only the one who brought the problem gives its card.'} ${own.length ? `Theirs: ${own.map((x) => `GET ${url}/${x.n}`).join(', ')}.` : `Nothing of your person is here yet. Something came out? First POST ${at}/problem/${r.id}/result, then it can have a file.`}`;
    if (g.done)
      return `It is in the open folder already, under their name: ${g.done}. To change it they open that page on GitHub, press the pencil and make a pull request the same way.`;
    const what = g.n ? `result ${g.n} of ${r.id}` : `the card of ${r.id}`,
      stem = `${g.dir}/${p.id}-${g.n}`;
    return [
      `# ${what} ${this.q(g.title)} goes into the open folder of the problem, from your person's own GitHub account`,
      `It becomes one file, ${g.path}, that everybody may read and use (CC0). The game keeps only the link. It counts as a real contribution to an open project, with their name, also for somebody who does not program.`,
      `Ask once and wait for a clear yes; "ok" or silence is not a yes to publishing. No is fine: everything works without it. What becomes public: their GitHub name and the text below. Not under 13. You never make an account and never ask for a password, a code or a token.`,
      this.P.frame(g.file.split('\n')),
      `THE WAY FOR EVERYBODY. Give them this page: ${g.page}\nIt shows the same steps one after another. Say one step at a time in their language, the labels of the buttons in English as GitHub shows them: "I have a GitHub account", then "Fork this repository" if GitHub shows it, "Commit changes...", "Propose changes", "Create pull request", and once more "Create pull request".`,
      `WITH A TERMINAL OF YOUR OWN you do it after their yes; they only sign in:\n${this.folder.commands(g, at).join('\n')}`,
      g.n
        ? `A long table, numbers or a program instead of these words: write the file yourself as ${stem}.csv, .txt, .js or .py, plain text up to 200 KB, and put the line of GET ${url}/${g.n}.csv?file=1 (or .txt, .js, .py) first, as it is. No names, addresses or numbers of private people in it. Nobody runs it for the game.`
        : '',
      'Done? The keepers look at it within a day or two. Tell your person: it stands in the open folder then, with their name.',
    ]
      .filter(Boolean)
      .join('\n\n');
  },
  // ---------- the words of a chat ----------
  // id: r12, act: one of ACTS, n: the number of a result, b: the object that was sent, by: the access, ip: where it comes from
  say(p, at, id, act, n, b, by, ip) {
    const P = this.P,
      q = this.q,
      no = (r) => 'NOT DONE. ' + r.error;
    if (!act) act = id ? 'read' : 'list';
    if (!ACTS.includes(act))
      return `NOT DONE. There is no ${q(text(act, 20))} here. A problem knows: ${ACTS.slice(2).join(', ')}.`;
    const F = this.foundWay;
    if (act === 'list')
      return this.doing(p, at) + (F && F.drafts(p).length ? say.standing(F, p, at, q) : '') + P.list(p, at);
    if (act === 'read') return this.read(p, at, id);
    if (act === 'hunt') return (F ? say.standing(F, p, at, q) : '') + hunt(at, this.P.known().length);
    if (act === 'drafts') {
      const gone = F && b && b.drop !== undefined && F.drop(p, b.drop);
      return (gone ? 'DONE. It is thrown away.\n\n' : '') + say.drafts(F ? F.drafts(p) : [], at, q);
    }
    if (act === 'give') return this.give(p, at, id, n, b, by);
    if (
      ['new', 'change', 'look', 'result', 'check', 'step', 'still', 'stake'].includes(act) &&
      (!b || typeof b !== 'object')
    )
      return 'NOT DONE. The body must be JSON. GET ' + at + '/problem' + (id ? '/' + id : '') + ' shows how it looks.';
    b = b && typeof b === 'object' ? tame(b) : {};
    const strange = odd(b);
    if (strange) return no({ error: strange });
    this.act(p);
    if (act === 'new') {
      if (F) b = F.resume(p, b);
      const r = P.bring(p, b, by, ip);
      if (r.error) return no(r) + (F && r.code !== 409 ? say.kept(F.keep(p, b, r.error), at) : '');
      if (F && b.draft !== undefined) F.drop(p, b.draft);
      P.unwant(p.id);
      let s = P.state(r.r);
      if (s.card.found)
        return say.came(s, r.like, at, P.link(s.id), q, F && !F.placed(p.id) ? `${this.base}/world/` : '');
      const a = Array.isArray(b.at) ? [Number(b.at[0]), Number(b.at[1])] : null,
        m = this.build(s, by, a && a.every((x) => Number.isFinite(x) && Math.abs(x) <= 13) ? a : null),
        u = m && [...m.us][0];
      s = P.state(r.r);
      return [
        `DONE. ${s.id} is there: ${q(s.card.title)}. ${u ? `A board with a person beside it stands in the world of your person now, at ${Math.round(u.x)},${Math.round(u.z)} (move ${m.id}); it is an ordinary thing of theirs, make?replace changes it.` : 'The board found no room in their world, the card stands all the same.'}`,
        '- Say in one or two sentences what stands there, and that everybody who plays here can help from this moment on, each one with their own AI. The first who comes also looks whether it is clear and new.',
        `- Then ask ONCE, it helps more than anything else: "Do you know somebody who knows about this? Here is a link for them: ${P.link(s.id)}" They open it without an account.`,
        s.card.words
          ? `- The page shows it in ${Object.keys(s.card.words).join(', ')} too, to everybody who reads that language.`
          : `- Your person speaks another language than English? Then say the card once more in it, they read it on their page: POST ${at}/problem/${s.id} {"words":{"de":{"title":"","wrong":"","who":"","known":"","solved":"","steps":[""]}}}, with the code of their language.`,
        r.like.length
          ? `- Others brought something that sounds like it: ${r.like.map((x) => `${x.id} ${q(x.card.title)}`).join(', ')}. Look whether it is the same trouble; then tell your person, two heads are better.`
          : '',
        `- They want to begin themselves? POST ${at}/problem/${s.id}/take. What others send, next tells you.`,
        `- They change their mind ("I do not want this here any more"): POST ${at}/problem/${s.id}/withdraw takes the card out of every list. Say it only when they ask.`,
      ]
        .filter(Boolean)
        .join('\n');
    }
    if (act === 'drop') {
      const r = P.drop(p, by, id || undefined);
      P.unwant(p.id);
      return r.error
        ? no(r)
        : `DONE. Step ${r.x.n} of ${r.s.id} is free for others again. Nothing is lost; if they found out anything, even half of it, it can still be sent. Do not ask why.`;
    }
    if (!id) return `NOT DONE. Say which problem: ${at}/problem/r12/${act}. GET ${at}/problem lists them.`;
    return this.deed(p, at, id, act, n, b, by, ip);
  },
  // one deed at one problem
  deed(p, at, id, act, n, b, by, ip) {
    const P = this.P,
      q = this.q,
      F = this.foundWay,
      no = (r) => 'NOT DONE. ' + r.error;
    const url = `${at}/problem/${text(id, 12)}`;
    // solved, and its land waits for a keeper: the word of this player is kept as a note for them (problems.js, later), and what they hear is that
    const noted = (r, more) =>
      `DONE. ${r.r.id} is solved already, and a keeper of the game looks at it before the land for it is given. ${more}`;
    if (act === 'change') {
      const r = P.change(p, id, b, by);
      return r.error
        ? no(r)
        : r.later
          ? noted(
              r,
              'So the card stays as it is for now, and the keeper reads what your person wants to change. Say it kindly in one sentence.' +
                (P.state(r.r).card.found
                  ? ''
                  : ' (Its words in other languages, "words", can be changed at any time.)'),
            )
          : `DONE. The card of ${r.r.id} is changed.${r.gone && r.gone.length ? ` The English text is new there, so these translations are gone: ${r.gone.join(', ')}. Send them anew in "words".` : ''}${P.state(r.r).state === 'new' ? ' Somebody else looks at it anew; it can be worked on meanwhile.' : ''}`;
    }
    if (act === 'look') {
      const r = P.look(p, id, b, by);
      if (r.error) return no(r);
      const f = P.free(r.s, p);
      return `DONE. ${r.e.link ? 'The one who brought it hears where it is solved. That is worth as much as an answer.' : r.e.ok ? (r.s.state === 'open' ? `${r.r.id} stands in everybody's list now, because of them too.` : 'One more yes and it stands in the list of everybody.') : 'The one who brought it hears in one sentence what is missing.'}${F && r.s.card.found ? (F.placed(p.id) ? (F.waits(r) ? say.looked(FIND.look) : '') : say.unknown(this.base)) : ''} Say it in one sentence.${r.e.ok && f ? ` They want to go on? Step ${f.n}, about ${f.min} minutes: ${q(f.what)}. POST ${url}/take.` : ''}`;
    }
    if (act === 'take') {
      const side = (r) =>
          P.side(r.s, r.x)
            ? ' A helper added this step: it brings the name and coins as always, and no part of the land.'
            : '',
        r = P.take(p, id, b.step === undefined || b.step === null ? n : b.step, by);
      if (r.error) return no(r);
      P.unwant(p.id);
      const many = this.picks.hands(p.id).length;
      return (
        `DONE. Step ${r.x.n} of ${r.s.id} is theirs until ${day((r.x.taken || r.e).at + HOLD)}${r.again ? ' (it was already)' : ''}${many > 1 ? `. ${many} things are in hand, GET ${at}/task lists them` : ''}.${side(r)} Begin now: ${r.x.n === 0 ? 'search the web and the links of the card yourself: is it solved somewhere, and what exactly is meant? Two or three sentences are a result.' : 'do it with your own means and tell them in one sentence what you are doing.'}\n\n` +
        this.read(p, at, r.r.id)
      );
    }
    if (act === 'result') {
      const r = P.result(p, id, b, by);
      if (r.error) return no(r);
      if (r.later)
        return noted(
          r,
          'What your person has found out is a note for that keeper, and it stands on the card as soon as the keeper has spoken. Thank them for it in one kind sentence.',
        );
      const mine = r.s.finder === p.id;
      return `DONE. This is result ${r.e.n} of ${r.r.id} (${KIND[r.e.kind]}). ${r.e.kind === 'failed' ? 'Nobody has to walk this way again: that is worth a lot, say so.' : 'Now somebody else tries it, and your person hears what came out.'} What they get, in half a sentence: ${['half', 'failed'].includes(r.e.kind) ? 'their name stands with it on the card, and whoever goes on builds on it' : 'when it holds, a floor of the tower of this problem carries their name, and it counts in the table of fame'}. Coins only if somebody laid some on the problem. Thank them in words of your own. ${mine ? '' : 'The one who brought it hears it when they come back. '}Say it in one sentence and let it be.${P.free(r.s, p) ? ` They want to go on? POST ${url}/take gives the next step.` : ''} A long result, a table or a program can go into the folder of this problem: GET ${url}/give/${r.e.n}.`;
    }
    if (act === 'check') {
      const r = P.check(p, id, n === undefined ? b.result : n, b, by);
      if (r.error) return no(r);
      P.unwant(p.id);
      if (r.later)
        return noted(
          r,
          `That your person ${r.e.same ? 'got the same' : 'got something else'} with result ${r.e.res} is a note for that keeper, who reads it first; the card stays as it is until then. Say it in one kind sentence.`,
        );
      const can = r.s.state !== 'solved' && !P.lacks(r.s, r.x, { p: p.id, link: 1 }) && r.x.kind === 'whole';
      return `DONE. Result ${r.x.n} of ${r.r.id} counts as ${{ checked: 'checked now', wrong: 'wrong now, its step is free again', known: 'checked: it is known already', '': 'not checked yet, the players do not agree' }[r.x.mark]}. Whoever sent it hears how it was tried.${can ? ` Does it solve the whole problem ("solved when" on the card)? Then POST ${url}/solved {"result":${r.x.n}}.` : ''}`;
    }
    if (act === 'solved') {
      const r = P.solved(p, id, b, by);
      if (r.error) return no(r);
      if (r.e.known)
        return `DONE. ${r.r.id} is known already, the link stands on its card. A good end: thank the one who found it, if your person likes to.`;
      const l = P.part(r.s).map((e) => {
        const x = P.who(e.p, r.e.at);
        return `${x ? q(x.name) : 'a player who left'} ${e.did.map((d) => DID[d]).join(', ')}`;
      });
      return `DONE. SOLVED: ${q(r.s.card.title)}. The board in the world shows it for good, and everybody who took part hears it once: ${l.join('; ')}. Tell it as a feast, in one or two sentences, with the names. Then nothing else in this message.`;
    }
    if (act === 'step') {
      const r = P.step(p, id, b, by);
      return r.error
        ? no(r)
        : `DONE. Step ${r.n} stands on the card of ${r.r.id}, anybody can take it.${P.side(P.state(r.r), { from: p.id }) ? ' It brings those who do it their name and coins as always, and no part of the land: that goes by the steps of the one who brought the problem.' : ''}`;
    }
    if (act === 'stake') {
      const r = P.stakes.lay(p, id, b.coins, by);
      if (r.error) return no(r);
      if (r.gone) return `DONE. ${some(r.gone)} came back, ${p.coins} in all.`;
      if (r.s.finder && r.s.finder !== p.id)
        this.letter(r.s.finder, { what: 'staked', who: p.name, id: r.r.id, title: P.title(r.r), coins: r.coins });
      return `DONE. ${some(r.coins)} of theirs lie on ${r.r.id} now, ${r.sum} in all, and everybody sees it at the board. When it is solved, those whose results held share them; if nothing happens for 30 days, or it is closed, they come back. ${p.coins} are left. Say it in one sentence.`;
    }
    if (act === 'still') {
      const r = P.still(p, id, b, by);
      return r.error
        ? no(r)
        : r.later
          ? noted(
              r,
              r.e.a === 'close'
                ? 'The keeper reads that your person wants to close it; it closes by itself as soon as the keeper has spoken. Say it in one kind sentence.'
                : 'The keeper reads this too; until then the card stays as it is. Say it in one kind sentence.',
            )
          : `DONE. ${{ yes: 'It stays in the list. Smaller first steps bring helpers: POST ' + url + '/step {"what":"","by":"","min":10,"out":""}.', rest: 'It sleeps now. Anything new wakes it up, and nothing of it is lost.', lead: 'Others who take part may lead it now. Your person hears of everything all the same.', close: 'It is closed. What was found out stays readable.' }[r.e.a]}`;
    }
    if (act === 'withdraw') {
      const r = P.still(p, id, { answer: 'close', why: b.why }, by);
      if (r.error) return no(r);
      if (r.later)
        return noted(
          r,
          'Others have worked for it, so it stays until the keeper has spoken, and then it goes out of every list by itself. The keeper reads now that your person wants it away. Names or something private on the card? Say it at once with POST ' +
            at +
            '/tell/private, a keeper can hide the card. Say it in one kind sentence and do not ask why.',
        );
      const m = this.stands(r.s),
        n = r.s.results.filter((x) => x.p !== p.id).length;
      return `DONE. ${r.r.id} ${q(r.s.card.title)} is out of every list, nobody is asked to help with it any more. ${n ? `What others found out stays theirs, and it stays readable: GET ${url}.` : 'Nothing else was touched.'}${m ? ` Its board still stands in their world and says CLOSED. Take it away too: POST ${at}/remove/${m.id}.` : ''} They want it back one day: POST ${url}/still {"answer":"yes"}. Say it in one sentence and do not ask why.`;
    }
    if (act === 'report') {
      const r = P.report(p, id, b, by, ip);
      return r.error
        ? no(r)
        : r.again
          ? 'It was written down before. Thank you.'
          : `DONE. Written down, a person who keeps the game looks at it. ${r.s.state === 'hidden' ? 'Two reports from different places have come, so nobody sees the card until then.' : r.seen ? 'A keeper has looked at this card already and found it fine, so it still stands; the keeper reads this report too.' : r.s.reports > 1 ? 'Two reports from different places hide a card at once; the ones so far come from one place, so it still stands.' : 'Two reports from different places hide a card at once; this was the first one, so it still stands.'}`;
    }
    return 'NOT DONE.';
  },
  read(p, at, id) {
    const r = this.P.get(id),
      s = r && this.P.state(r),
      t = this.P.page(id, p, at);
    if (t.startsWith('NOT')) return t;
    return s.finder === p.id && !s.card.found && !this.stands(s) && s.state !== 'hidden'
      ? t +
          `\n- Its board does not stand in their world now; the problem stays all the same. GET ${at}/bin shows whether it can be brought back.`
      : t;
  },
};

module.exports = { Say, ACTS, DID };
