// Somebody hands in what came out: files, an answer, a link. It is text: read, measured, written into changes.jsonl, and never run here.
// Methods of Works (../works.js): inside them `this` is the whole list and who is at it.
'use strict';
const crypto = require('crypto'),
  shelf = require('../shelf.js'),
  { text, unseen } = require('../laws.js'),
  { scrub } = require('../tell/clean.js'),
  { fine, keyed, open_, cut } = require('../jobs.js'),
  { ANSWER, answerOf } = require('../check-problems.js'),
  { WAIT, MANY, q } = require('./terms.js'),
  { inGame, twin } = require('./files.js');
const hash = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);
const RAW = 'https://raw.githubusercontent.com/AndriiShramko/shramko-million-moves/main/';

const Hand = {
  // ---------- handing in ----------
  // what is wrong with the files of a change, in one sentence for the chat; '' : nothing. The new text is only compared, never run
  files(l, key) {
    if (!Array.isArray(l) || !l.length || l.length > MANY.files)
      return `"files" is a list of one to ${MANY.files}: [{"file":"living/client/app.js","old":"...","new":"..."}].`;
    const now = new Map(),
      seen = new Set(),
      lies = (d) => [
        ...(this.names(d) || []),
        ...[...seen].filter((k) => k.startsWith(d + '/')).map((k) => k.slice(d.length + 1).split('/')[0]),
      ];
    let n = 0;
    for (const f of l) {
      const name = String((f && f.file) || '');
      if (!inGame(name))
        return `${q(text(name, 80))} is not changed this way. What a player can change here lies in living/client, living/server, living/seed, site and docs. Everything else: write it to the keepers with POST tell/wish.`;
      const whole = typeof f.text === 'string',
        a = whole ? '' : f.old,
        b = whole ? f.text : f.new;
      if (typeof a !== 'string' || typeof b !== 'string' || (!whole && !a))
        return `${name}: say either "old" and "new", both as text, or "text" for a file that is not there yet.`;
      n += a.length + b.length;
      if (n > MANY.letters)
        return `That is too much at once: ${MANY.letters} letters fit. One thing at a time: a smaller change is read sooner.`;
      const other = twin(name, lies);
      if (other)
        return `${name}: ${other} is there already, and only the capital letters are different. On many computers that is the same file. Write the name exactly as it stands there.`;
      seen.add(name);
      const has = now.has(name) ? now.get(name) : this.read(name),
        old = has === null || has === undefined ? null : String(has).replace(/\r\n/g, '\n'),
        mine =
          whole || old !== null ? [b] : [a, b]; /* a file that the game does not know: the old words are only a claim */
      if (mine.some(unseen))
        return `${name}: there are hidden signs in it, or a line break that only a program sees. Write it anew without them.`;
      if (mine.some((s) => (key && s.includes(key)) || scrub(s, key, this.isKey).found))
        return `${name}: there is a key or a secret in the text. Take it out: everybody will read this.`;
      if (a === b) return `${name}: nothing changes there, "old" and "new" are the same.`;
      if (whole && old !== null)
        return `${name} is there already. "text" is for a new file only: for this one say "old" and "new", just the piece that changes.`;
      if (whole) {
        now.set(name, b);
      } else if (old !== null) {
        const k = old.split(a).length - 1;
        if (!k)
          return `${name}: the words in "old" do not stand in it as it is now, letter for letter. Read it anew: ${RAW}${name}`;
        if (k > 1)
          return `${name}: the words in "old" stand there ${k} times. Take the line before or after them too, so that it is clear which one you mean.`;
        now.set(
          name,
          old.replace(a, () => b),
        );
      }
      if (name.endsWith('.json') && now.has(name))
        try {
          JSON.parse(now.get(name));
        } catch (e) {
          return `${name}: after your change it can not be read as JSON any more (${text(e.message, 90)}).`;
        }
    }
    return '';
  },
  // files that belong to an answer for the open folder: new ones only, and the game says where they lie. Gives { error } or { list: [[name, ending, text]] }
  papers(l, key) {
    if (l === undefined || l === null || (Array.isArray(l) && !l.length)) return { list: [] };
    if (!Array.isArray(l) || l.length > 3)
      return { error: '"files" is a list of at most three: [{"file":"table.csv","text":"..."}].' };
    const list = [];
    let n = 0;
    for (const f of l) {
      const name = String((f && f.file) || '')
          .trim()
          .toLowerCase()
          .replace(/[\s_]+/g, '-'),
        m = ANSWER.exec(name),
        s = f && typeof f.text === 'string' ? f.text.replace(/\r\n/g, '\n') : '';
      if (!m || name.length > 50)
        return {
          error: `${q(text(name, 60))}: a file of an answer has a short name in small English letters and ends with md, txt, csv, js or py, and its whole words stand in "text".`,
        };
      if (!s.trim()) return { error: `${name}: nothing stands in it. Its words belong into "text".` };
      if (list.some((e) => e[0] === name)) return { error: `${name} is there twice.` };
      if (unseen(s)) return { error: `${name}: there are hidden signs in it. Write it anew without them.` };
      if ((key && s.includes(key)) || scrub(s, key, this.isKey).found)
        return { error: `${name}: there is a key or a secret in the text. Take it out: everybody will read this.` };
      n += s.length;
      if (n > MANY.letters)
        return {
          error: `That is too much at once: ${MANY.letters} letters fit. What another person needs to repeat it is enough.`,
        };
      list.push([name, m[1], s]);
    }
    return { list };
  },
  // what is wrong with the links, in one sentence
  links(l, key) {
    for (const u of l) {
      if (unseen(u))
        return 'There are hidden signs in one of the links. Copy it anew from the address line of the page.';
      if (keyed(u) || [u, open_(u)].some((s) => (key && s.includes(key)) || scrub(s, key, this.isKey).found))
        return 'One of the links holds the key of a player: whoever has it is that player. Leave it out, and never give it to anybody.';
    }
    return '';
  },
  // a change for the shelf that got full: whole as long as somebody may still need it, short when it is over. A newer one of the same player took its place, or a
  // keeper said no two weeks ago, or it is in the game
  brief(r) {
    const c = this.sent.get(r.n) || {},
      j = this.jobs.get(r.ref),
      out = c.over || (c.do === 'no' && c.at + WAIT < this.now()) || (c.do === 'in' && j && j.state !== 'open');
    return out
      ? {
          n: r.n,
          at: r.at,
          p: r.p,
          name: r.name,
          mark: r.mark,
          ref: r.ref,
          title: r.title,
          sum: r.sum,
          same: r.same,
          over: r.over,
          short: 1,
        }
      : r;
  },
  change(p, id, raw, key) {
    const j = this.find(p, id);
    if (j.error || j.go) return j;
    const out = this.over(j);
    if (out) return { error: out };
    let b = null;
    try {
      b = typeof raw === 'string' ? JSON.parse(raw) : raw;
    } catch (e) {
      b = null;
    }
    if (!b || typeof b !== 'object' || Array.isArray(b))
      return { error: `Send it as JSON. GET job/${this.way(j.ref)} shows how.` };
    const say = (v, n) => text(scrub(v === undefined || v === null ? '' : String(v), key, this.isKey).s, n),
      note = say(b.note, MANY.note),
      tested = say(b.tested, 600),
      game = j.kind === 'game';
    if (game) {
      if (note.length < 20)
        return {
          error:
            '"note" says in a sentence or two what was wrong and what is different now. The keeper who reads it has not seen your talk.',
        };
      if (tested.length < 10)
        return {
          error:
            '"tested" says what you or your person tried afterwards and what came out. Nothing could be tried? Say so, and why.',
        };
      const bad = this.files(b.files, key);
      if (bad) return { error: bad };
    } else if (note.length < 60)
      return {
        error:
          '"note" says what came out AND how another person can repeat it: what you took, what you did, what you got. "It does not work this way" is a result too.',
      };
    const papers = game || !/^job\//.test(j.ref) ? { list: [] } : this.papers(b.files, key);
    if (papers.error) return papers;
    let files = game
      ? b.files.map((f) =>
          typeof f.text === 'string' ? { file: f.file, text: f.text } : { file: f.file, old: f.old, new: f.new },
        )
      : undefined;
    const given = (Array.isArray(b.links) ? b.links : []).slice(0, 20).map(String),
      shut = this.links(given, key),
      links = given
        .filter(fine)
        .map((u) => new URL(u).href)
        .slice(0, 3),
      sum = hash(
        JSON.stringify([
          j.ref.startsWith('note/') ? p.id + j.ref : j.ref,
          files || (papers.list.length ? [note, papers.list] : note),
        ]),
      ),
      same = this.sums.get(sum),
      first = same && this.sent.get(same);
    if (shut) return { error: shut };
    const l = (p.sent = p.sent || []),
      open = l.find((e) => e.ref === j.ref && !['no', 'in'].includes(e.do));
    if (first && first.p === p.id && open && open.n === same && open.note === hash(note))
      return { ok: true, n: same, j, again: 1 };
    if (!this.limit('change', p.id, MANY.day, 86400))
      return {
        error: `${MANY.day} changes a day are enough: they are read by people. Tomorrow again. What you have stays with you.`,
      };
    if (!this.limit('changes', 'all', MANY.all, 86400))
      return { error: 'Very much has come in today. Nothing was kept: send it again tomorrow.' };
    const n = 'c' + ++this.top;
    if (papers.list.length) {
      const id = j.ref.slice(4),
        who = { id: p.id, name: text(p.name, 40), mark: this.sign(p) };
      files = papers.list.map(([name, ext, s]) => ({
        file: `answers/${id}/${n}-${name}`,
        text: `${answerOf(n, id, ext, who)}\n${s}`,
      }));
    }
    const row = {
      n,
      at: new Date(this.now()).toISOString(),
      p: p.id,
      name: p.name,
      mark: this.sign(p),
      ref: j.ref,
      title: cut(j.title, 100),
      note,
      tested: tested || undefined,
      files,
      links: links.length ? links : undefined,
      sum,
      same: first && first.p !== p.id ? same : undefined,
      over: open ? open.n : undefined,
    };
    try {
      if (this.dir && !shelf.keep(this.file('changes.jsonl'), row, (r) => this.brief(r), this.room))
        return {
          error:
            'The table of the keepers is full just now, and nothing that lies there is thrown away for something new. Yours was not kept: keep it yourself and send it again in a few days.',
        };
    } catch (e) {
      console.log('changes', e.message);
      return { error: 'It could not be kept just now. Nothing is lost, send it again in a minute.' };
    }
    this.learn(row);
    p.sent = [{ n, ref: j.ref, at: this.now(), note: hash(note) }, ...l.filter((e) => e !== open)].slice(0, MANY.kept);
    this.drop(p, j.ref);
    this.mark(p);
    console.log('change', n, p.id, j.ref);
    return { ok: true, n, j };
  },
};

module.exports = { Hand, hash };
