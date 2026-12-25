// What a player can do with a problem, one method for each deed. Each looks whether it may be done, writes one row, or says why not and what helps.
// Methods of Problems (../problems.js): inside them `this` is all problems.
'use strict';
const path = require('path'),
  shelf = require('../shelf.js'),
  { text } = require('../laws.js'),
  gate = require('../gate.js'),
  { odd } = require('../shape.js'),
  { DAY, HOLD, OPEN, NEW, RESULTS, UNCHECKED, SIZE, KIND, EACH, ADDED } = require('./terms.js'),
  { has, q, nasty, whole, link, plain, rows, flat, allLinks, words, bare, cut } = require('./clean.js'),
  { readCard, readStep, spoken, opened } = require('./card.js'),
  { day } = require('./page.js');

const Deeds = {
  // ---------- what a player may do ----------
  // every one gives { error } or { say, r, e }. p a player, by the key of the browser or chat that does it, ip the address
  room(id, open) {
    const r = this.get(id),
      s = r && this.state(r);
    if (!r || s.state === 'gone') return { error: `There is no problem ${q(text(id, 12))}. GET problem lists them.` };
    if (open && s.state === 'hidden')
      return {
        error: 'This card rests until a keeper of the game has looked at it. It can not be worked on before that.',
      };
    if (open && s.state === 'closed')
      return { error: 'The one who brought it has closed it. GET problem lists the others.' };
    return { r, s };
  },
  bring(p, o, by, ip) {
    const c = readCard(o);
    if (c.error) return c;
    const same = this.mine(p.id).find(
      (s) => s.card.title.toLowerCase() === c.card.title.toLowerCase() && !['closed', 'gone'].includes(s.state),
    );
    if (same)
      return {
        error: `Your person has brought this one already: ${same.id}. To change it: POST problem/${same.id} with the fields that change.`,
        code: 409,
        id: same.id,
      };
    const f = c.card.found;
    if (f) {
      // one that was found: is it here already, from the same place or under the same name? And how many of theirs may wait at a time (found-way.js)
      const t = this.twin(c.card);
      if (t) return t;
      const full = this.mayFind(p.id);
      if (full) return { error: full };
    }
    const live = f
      ? []
      : this.mine(p.id).filter(
          (s) => !s.card.found && (['new', 'open', 'back', 'sleeping'].includes(s.state) || s.state === 'hidden'),
        );
    if (live.length >= OPEN)
      return {
        error: `Three problems of one person at a time, so that each one gets help. Theirs: ${live.map((s) => `${s.id} ${q(s.card.title)}`).join(', ')}. One of them is over? POST problem/${live[0].id}/still {"answer":"close"}.`,
      };
    if (!this.limit('problem', ip || p.id, NEW, 86400))
      return {
        error: `${NEW} new problems a day from one place, so that others can keep up with looking at them. Tomorrow it goes on; keep the card.`,
      };
    const like = this.like(c.card),
      r = { id: 'r' + this.nid++, at: this.now(), ev: [] };
    this.all.set(r.id, r);
    this.head();
    this.save(r);
    const e = this.add(r, 'brought', p.id, by, { card: c.card });
    this.shelf(r, 'new', p.id, c.card.title);
    return { r, e, like };
  },
  // is this find here already, under another name or from the same place? id: its own number, when its words are changed
  twin(c, id) {
    const here = [...this.all.values()].filter((r) => r.id !== id).map((r) => this.state(r));
    const finds = here.filter((s) => s.card && s.card.found && !['gone', 'closed', 'hidden'].includes(s.state));
    const ground = (s) => ({
      ref: 'problem/' + s.id,
      title: s.card.title,
      what: s.card.wrong,
      from: [s.card.found.url],
    });
    const t = gate.twin({ title: c.title, what: c.wrong, from: [c.found.url] }, [
      ...this.known(),
      ...finds.map(ground),
    ]);
    return (
      t && {
        error: `This one is here already: ${t.ref} ${q(t.title)}. GET ${t.ref} shows it, and your person can begin with it at once.`,
        code: 409,
        id: t.ref,
      }
    );
  },
  like(c) {
    const a = words(`${c.title} ${c.wrong}`),
      out = [];
    for (const r of this.all.values()) {
      const s = this.state(r);
      if (!s.card || ['gone', 'hidden', 'closed'].includes(s.state)) continue;
      const b = words(`${s.card.title} ${s.card.wrong}`);
      let n = 0;
      for (const w of b) if (a.has(w)) n++;
      if (n >= 4 && n / Math.min(a.size, b.size) > 0.4) out.push([n, s]);
    }
    return out
      .sort((x, y) => y[0] - x[0])
      .slice(0, 3)
      .map((e) => e[1]);
  },
  change(p, id, o, by) {
    const { r, s, error } = this.room(id);
    if (error) return { error };
    if (s.finder !== p.id)
      return {
        error:
          'Only the one who brought it changes the card. You can add a step (POST problem/' +
          r.id +
          '/step) or send what you found out.',
      };
    const shut = this.shut(s, o);
    if (shut) return { error: shut };
    const c = readCard(
      o,
      s.card,
      s.steps.reduce((m, x) => Math.max(m, x.n), 0),
    );
    if (c.error) return c;
    delete c.card.steps;
    const same = (k) =>
        JSON.stringify((k === 'solved' ? bare(c.card[k]) : c.card[k]) || '') === JSON.stringify(s.card[k] || ''),
      what = ['title', 'wrong', 'who', 'known', 'solved', 'by', 'own', 'links'].filter((k) => !same(k));
    if (c.card.found && (what.includes('title') || what.includes('wrong'))) {
      const t = this.twin(c.card, r.id);
      if (t) return t;
    }
    if (this.frozen(s) && what.length) {
      delete c.card.words;
      return this.later(p, r, s, by, 'change', {
        card: c.card,
        what:
          what
            .filter((k) => k !== 'links')
            .map((k) => `${k}: ${flat(c.card[k] || '')}`)
            .join(' / ') || 'other links',
      });
    }
    if (o.words === undefined && !c.gone.length) delete c.card.words;
    else if (!this.limit('problem-words', p.id, 40, 86400))
      return { error: 'The words of a card changed often enough today. Tomorrow it goes on.' };
    const e = this.add(r, 'change', p.id, by, { card: c.card });
    return { r, e, gone: c.gone };
  },
  look(p, id, o, by) {
    o = o || {};
    const strange = odd(o);
    if (strange) return { error: strange };
    const { r, s, error } = this.room(id, 1);
    if (error) return { error };
    if (s.by === p.id)
      return { error: 'They brought it themselves: somebody else has to look at it. It can be worked on meanwhile.' };
    if (s.by && this.near(s.by, p.id))
      return {
        error:
          'It was brought from the same house, and a look from there does not count: somebody from somewhere else has to look at it. What does count from the same house: working on it, a step, a result, a thing built for it.',
      };
    if ([...s.looks.keys()].some((k) => k !== p.id && this.near(k, p.id)))
      return {
        error:
          'Somebody from the same house has looked at it already, one look counts for each house. What does count: a step, a result, trying the result of somebody from another house.',
      };
    const bad = nasty(o.why, true, SIZE.why);
    if (bad) return { error: bad };
    const why = plain(o.why).slice(0, SIZE.why);
    let l = null;
    if (o.known) {
      l = link(o.known);
      if (l.error) return l;
    }
    if (o.ok !== true && o.ok !== false && !l)
      return {
        error:
          'Say it with {"ok":true}, with {"ok":false,"why":"what is missing, in one friendly sentence"} or, if it is solved already, with {"known":"https://..."}. Four questions: is it clear, is it real, is it allowed, is it new?',
      };
    if (o.ok === false && !l && !why)
      return {
        error: 'What is missing? One friendly sentence in "why": the one who brought it reads it and can put it right.',
      };
    const e = this.add(r, 'look', p.id, by, l ? { ok: false, link: l, why } : { ok: o.ok, why }),
      t = this.state(r);
    const opens = t.state === 'open' && s.state !== 'open';
    if (s.finder && !(opens && s.card.found))
      /* of a find that is open now works.js tells, with the sign */ this.tell(
        s.finder,
        {
          what: l ? 'known' : opens ? 'open' : o.ok ? 'looked' : 'back',
          id: r.id,
          title: t.card.title,
          k: p.id,
          who: p.name,
          text: l ? l.host : why,
        },
        e,
      );
    return { r, e, was: s.state, s: t };
  },
  step(p, id, o, by) {
    const { r, s, error } = this.room(id, 1);
    if (error) return { error };
    if (s.finder !== p.id && !s.helpers.some((h) => h.p === p.id))
      return {
        error:
          'New steps come from the one who brought it and from those who help already. Take a step first, or look at the card.',
      };
    const raw = [],
      c = readStep(o, raw);
    if (c.error) return c;
    if (raw.length)
      return { error: 'A step says it in words, without a link. Links belong to the card or to a result.' };
    const many = this.crowd(s, p);
    if (many) return { error: many };
    if (s.steps.length >= 30)
      return { error: 'Thirty steps are enough for one problem. Send what you found out, or bring a new problem.' };
    const n =
      s.steps.reduce(
        (m, x) => Math.max(m, x.n),
        r.ev.reduce((m, x) => Math.max(m, x.k === 'step' ? x.s : 0), 0),
      ) + 1;
    return { r, e: this.add(r, 'step', p.id, by, { s: n, step: c.step }), n };
  },
  // may this helper add another step? A few from each, and some room stays for the one who brought it. The reason, or ''
  crowd(s, p) {
    if (s.finder === p.id) return '';
    const added = s.steps.filter((x) => x.from && x.from !== s.by);
    if (added.filter((x) => x.from === p.id).length >= EACH)
      return `Three steps from one helper are enough for ${s.id}. Your person has found out more? Send it as a result: POST problem/${s.id}/result.`;
    return added.length >= ADDED
      ? `Helpers have added ${ADDED} steps to ${s.id} already. Taking one of them helps more now: GET problem/${s.id}.`
      : '';
  },
  take(p, id, n, by) {
    const { r, s, error } = this.room(id, 1);
    if (error) return { error };
    if (['solved', 'known'].includes(s.state))
      return {
        error: `This one is ${s.state === 'solved' ? 'solved' : 'known already'}. GET problem lists what is open.`,
      };
    const h = this.held(p.id, r.id);
    if (h && (n === undefined || h.x.n === Number(n))) {
      if (this.touched.size > 5000) this.touched.clear();
      this.touched.set(p.id + r.id, this.now());
      return { r, s, x: h.x, again: 1 };
    }
    const full = !h && this.full(p.id);
    if (full) return { error: full, full: 1 };
    const x = n === undefined ? this.free(s, p) : s.steps.find((e) => e.n === Number(n));
    if (n !== undefined && !x) return { error: `There is no step ${text(n, 6)}. GET problem/${r.id} shows the steps.` };
    if (!x)
      return {
        error: `Every step has somebody, is done, or waits for somebody who tries its result. Trying one helps most now (GET problem/${r.id}), or add a new small step.`,
      };
    if (x.taken) {
      const f = this.free(s, p);
      return {
        error: `${this.name(x.taken.p, x.taken.at)} works on step ${x.n} until ${day(x.taken.at + HOLD)}.${f ? ` Step ${f.n} is free: ${q(f.what)}.` : ' Nothing else is free there now.'} A result to any step is welcome all the same.`,
      };
    }
    const first = !s.helpers.some((e) => e.p === p.id);
    const e = this.add(r, 'take', p.id, by, { s: x.n });
    if (first && s.finder && s.finder !== p.id)
      this.tell(s.finder, { what: 'taken', id: r.id, title: s.card.title, k: p.id, who: p.name }, e);
    return { r, e, x, s: this.state(r) };
  },
  drop(p, by, id) {
    const h = this.held(p.id, id);
    if (!h) return { error: 'Nothing was taken.' };
    const r = this.all.get(h.s.id);
    return { r, e: this.add(r, 'drop', p.id, by), s: h.s, x: h.x };
  },
  result(p, id, o, by) {
    o = o || {};
    const { r, s, error } = this.room(id, 1);
    if (error) return { error };
    const raw = (Array.isArray(o.links) ? o.links : o.links ? [o.links] : []).map(String),
      t = rows(o.text, raw),
      kind = String(o.kind || 'whole');
    if (!has(KIND, kind))
      return {
        error: `kind is one of: ${Object.entries(KIND)
          .map(([k, v]) => `${k} (${v})`)
          .join(', ')}.`,
      };
    if (t.length < 10)
      return {
        error:
          'Say what came out, in words another person can check: "text". "I tried this and it does not work" is a result too (kind "failed").',
      };
    if (t.length > SIZE.result)
      return {
        error: `The result has ${Math.max(t.length, String(o.text).length)} letters, ${SIZE.result} fit. Say what came out and how to check it; the long part goes as a file into the folder of the problem (GET problem/${r.id}/give).`,
      };
    const bad = nasty(o.text);
    if (bad) return { error: bad };
    const l = allLinks(raw);
    if (l.error) return l;
    if (kind === 'known' && !l.links.length) return { error: 'Solved already? Then give the link to where it stands.' };
    const now = this.now(),
      all = [];
    for (const i of this.of.get(p.id) || [])
      for (const x of this.state(this.all.get(i)).results) if (x.p === p.id) all.push([i, x]);
    const twin = all.find(([i, x]) => i === r.id && x.text === t);
    if (twin) return { error: `This one is there already: result ${twin[1].n}.` };
    if (all.filter(([, x]) => x.at + DAY > now).length >= RESULTS)
      return {
        error: `${RESULTS} results a day are the most one person can send: others have to keep up with trying them. Tomorrow it goes on.`,
      };
    const wait = all.filter(([, x]) => !x.checks.length && x.kind !== 'failed' && x.at + 7 * DAY > now);
    if (kind !== 'failed' && wait.length >= UNCHECKED)
      return {
        error: `Three of their results wait for somebody who tries them (${wait.map(([i, x]) => `${i}/${x.n}`).join(', ')}). Trying a result of somebody else helps more now: GET problem shows which ones wait.`,
      };
    const h = this.held(p.id, r.id),
      n = o.step !== undefined ? Number(o.step) : h ? h.x.n : 0;
    if (!s.steps.some((x) => x.n === n))
      return { error: `There is no step ${text(o.step, 6)}. GET problem/${r.id} shows the steps.` };
    let thing;
    if (o.thing !== undefined && o.thing !== null && o.thing !== '') {
      const id = String(o.thing),
        m = /^m\d{1,9}$/.test(id) && this.W().moves.get(id);
      if (!m || m.p !== p.id || m.problem)
        return {
          error: `"thing" is the number of something your person has built here, like m123, and it has to stand in the world now. ${text(id, 12)} ${!m ? 'does not stand there' : m.problem ? 'is a board of a problem' : 'was built by somebody else'}.`,
        };
      thing = id;
    }
    if (this.frozen(s)) return this.later(p, r, s, by, 'result', { s: n, kind, text: t, links: l.links, thing });
    const e = this.add(r, 'result', p.id, by, { s: n, kind, text: t, links: l.links, thing });
    if (s.finder && s.finder !== p.id)
      this.tell(
        s.finder,
        { what: 'result', id: r.id, n: e.n, title: s.card.title, k: p.id, who: p.name, kind, text: cut(flat(t), 160) },
        e,
      );
    return { r, e, s: this.state(r) };
  },
  check(p, id, n, o, by) {
    o = o || {};
    const { r, s, error } = this.room(id, 1);
    if (error) return { error };
    const x = s.results.find((e) => e.n === Number(n));
    if (!x) return { error: `There is no result ${text(n, 6)}. GET problem/${r.id} shows them.` };
    if (x.p === p.id) return { error: 'This is their own result: somebody else has to try it.' };
    if (this.near(x.p, p.id))
      return {
        error:
          'This result comes from the same house, and a trial from there does not count: somebody from somewhere else has to try it. What does count from the same house: a step or a result of their own.',
      };
    if (x.checks.some((c) => c.p !== p.id && this.near(c.p, p.id)))
      return {
        error:
          'Somebody from the same house has tried it already, one trial counts for each house. What does count: a step, a result of their own, trying the result of somebody else.',
      };
    const same = o.same === true || o.same === 'yes' ? true : o.same === false || o.same === 'no' ? false : null,
      how = plain(o.how).slice(0, SIZE.how);
    if (same === null)
      return { error: 'Say {"same":true} or {"same":false}, and in "how" one or two sentences: how it was tried.' };
    if (how.length < 10)
      return { error: 'How was it tried? One or two sentences in "how": a yes without a way to it helps nobody.' };
    const bad = nasty(o.how, false, SIZE.how) || whole(o.how, SIZE.how, 'how');
    if (bad) return { error: bad };
    if (this.frozen(s)) return Object.assign(this.later(p, r, s, by, 'check', { res: x.n, same, how }), { x });
    const e = this.add(r, 'check', p.id, by, { res: x.n, same, how }),
      t = this.state(r),
      y = t.results.find((a) => a.n === x.n);
    this.tell(
      x.p,
      { what: same ? 'checked' : 'again', id: r.id, n: x.n, title: s.card.title, k: p.id, who: p.name, text: how },
      e,
    );
    return { r, e, s: t, x: y, was: x.mark };
  },
  solved(p, id, o, by) {
    o = o || {};
    const { r, s, error } = this.room(id, 1);
    if (error) return { error };
    if (s.state === 'solved') return { error: 'It is solved already, everybody who took part has heard it.' };
    const part = s.finder === p.id || s.helpers.some((h) => h.p === p.id);
    let l = null;
    if (o.link) {
      l = link(o.link);
      if (l.error) return l;
    }
    const bad = nasty(o.text, true);
    if (bad) return { error: bad };
    if (o.known) {
      if (s.finder !== p.id)
        return {
          error:
            'Known already? Say it as a look: POST problem/' +
            r.id +
            '/look {"known":"https://..."}. The one who brought it hears it at once.',
        };
      const k = [...s.looks.values()].reverse().find((e) => e.link);
      if (!l && k) l = k.link;
      if (!l) return { error: 'Where does the answer stand? Give its link.' };
      const e = this.add(r, 'solved', p.id, by, { known: 1, link: l });
      this.shelf(r, 'known', p.id, s.card.title);
      return { r, e, s: this.state(r) };
    }
    if (!part) return { error: 'Whoever took part can say that it is solved. Try a result first, or take a step.' };
    const res =
        o.result !== undefined
          ? Number(o.result)
          : (
              s.results
                .filter((x) => x.kind === 'whole' && x.mark !== 'wrong')
                .sort((a, b) => b.yes - a.yes || b.n - a.n)[0] || {}
            ).n,
      x = s.results.find((e) => e.n === res),
      need = this.lacks(s, x, { p: p.id, link: l });
    if (need) return { error: 'Not yet. ' + need };
    // a keeper pays for work that is there: a "pay" that stood in the list before this moment is kept with it, and counts for nothing
    this.hands();
    const e = this.add(r, 'solved', p.id, by, {
        res,
        text: plain(o.text).slice(0, SIZE.why),
        link: l || undefined,
        word: spoken(this.keep[r.id]),
      }),
      t = this.state(r),
      land = (t.state === 'solved' && this.prizes && this.prizes.size(r)) || undefined;
    // who gets how much, if land comes for it, is written down now: what is sent or said after this moment makes no share bigger or smaller
    if (t.state === 'solved' && this.prizes) {
      e.team = this.prizes.team(t);
      if (land) e.class = (this.keep[r.id] || {}).class;
      e.open = opened(this.keep[r.id]);
      this.save(r, e);
    }
    this.shelf(r, 'solved', p.id, s.card.title);
    for (const h of this.part(t))
      if (h.p !== p.id || h.p === s.finder)
        this.tell(
          h.p,
          {
            what: 'solved',
            id: r.id,
            title: s.card.title,
            k: p.id,
            who: p.name,
            did: h.did,
            text: cut(e.text, 160),
            own: h.p === p.id || undefined,
            land,
          },
          e,
        );
    return { r, e, s: t };
  },
  // something was built anew in place of the old one: a result that pointed at the old one points at the new one
  moved(pid, a, b) {
    for (const i of this.of.get(pid) || []) {
      const r = this.all.get(i);
      for (const e of (r && r.ev) || [])
        if ((e.k === 'result' || e.did === 'result') && e.p === pid && e.thing === a) {
          e.thing = b;
          this.save(r, e);
        }
    }
  },
  still(p, id, o, by) {
    const { r, s, error } = this.room(id);
    if (error) return { error };
    if (s.finder !== p.id) return { error: 'Only the one who brought it can say this.' };
    const a = String((o || {}).answer || '');
    if (!['yes', 'rest', 'lead', 'close'].includes(a))
      return {
        error:
          'answer is one of: yes (it is still a problem), rest (let it sleep, it can wake up any time), lead (others may lead it), close (it is over).',
      };
    const bad = nasty(o.why, true, SIZE.why);
    if (bad) return { error: bad };
    const w = { a, why: plain(o.why).slice(0, SIZE.why) };
    return this.frozen(s)
      ? this.later(p, r, s, by, 'still', w)
      : { r, e: this.add(r, 'still', p.id, by, w), s: this.state(r) };
  },
  asked(r) {
    r.asked = this.now();
    this.save(r);
  },
  report(p, id, o, by, ip) {
    const { r, s, error } = this.room(id);
    if (error) return { error };
    if (s.by === p.id)
      return { error: 'It is their own card. They do not want it here any more? POST problem/' + r.id + '/withdraw.' };
    if (!this.limit('report', ip || p.id, 6, 3600)) return { error: 'Thank you, that is enough for now.' };
    const why = plain((o || {}).why).slice(0, 60);
    if (r.ev.some((e) => e.k === 'report' && !e.off && e.p === p.id)) return { r, s, again: 1 };
    const e = this.add(r, 'report', p.id, by, { why }),
      t = this.state(r);
    this.shelf(r, t.state === 'hidden' ? 'hidden' : 'reported', p.id, s.card.title, why);
    if (t.state === 'hidden' && s.state !== 'hidden' && s.finder)
      this.tell(s.finder, { what: 'hidden', id: r.id, title: s.card.title }, e);
    return { r, e, s: t, seen: this.read(r, e) };
  },
  shelf(r, what, pid, title, why) {
    if (this.dir)
      shelf.add(path.join(this.dir, 'problems.jsonl'), {
        at: new Date(this.now()).toISOString(),
        id: r.id,
        what,
        by: pid,
        title: text(title, 80),
        why: why || undefined,
      });
  },

  // ---------- a stranger played with somebody's key: what they did here is taken back, and back again (acts.js) ----------
  off(pid, id, n, b) {
    const r = this.all.get(id),
      e = r && r.ev.find((x) => x.n === n && x.p === pid);
    if (!e || e.off || (e.k === 'stake' && this.stakes && !this.stakes.off(e))) return false;
    const s = this.state(r);
    if (this.frozen(s) && !['stake', 'later', 'report'].includes(e.k)) e.held = s.end.n;
    e.off = b;
    this.save(r, e);
    this.changed(r, null);
    return true;
  },
  stands(pid, id, n) {
    const r = this.all.get(id),
      e = r && r.ev.find((x) => x.n === n && x.p === pid);
    return !!e && !e.off;
  },
  on(pid, id, n, b) {
    const r = this.all.get(id),
      e = r && r.ev.find((x) => x.n === n && x.p === pid);
    if (!e || e.off !== b || (e.k === 'stake' && this.stakes && !this.stakes.on(e))) return false;
    delete e.off;
    delete e.held;
    this.save(r, e);
    this.changed(r, null);
    return true;
  },
  // everybody in whose box a letter about this deed may lie
  heard(id) {
    const r = this.all.get(id);
    return r ? [...new Set(r.ev.map((e) => e.p).filter(Boolean))] : [];
  },
};

module.exports = { Deeds };
