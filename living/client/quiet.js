// The quiet page. app.js draws the world and says what is in it; this file decides what is said about it on the screen: the few texts
// over the world (texts.js finds their places), the card of the thing one taps (cards.js knows what it says), the news, the bar and
// the first look. Nothing here changes the world: orders go through app.js, the way a click does.
import * as CARDS from './cards.js';
import * as JOBS from './jobs.js';
import * as KART from './karting.js';
import * as PROBLEMS from './problems.js';
import * as TELL from './tell.js';
import * as X from './texts.js';

export function QUIET(app) {
  const { S, T, A, P, CH, cam, target, $, esc, LH } = app,
    C = CARDS.cards(S),
    FACE = CARDS.FACE,
    say = S.say,
    V = new T.Vector3(),
    M3 = 3 * 60000;
  const store = (k, v) => {
      try {
        if (v !== undefined) localStorage.setItem(k, v);
        return localStorage.getItem(k) || '';
      } catch (e) {
        return '';
      }
    },
    now = () => performance.now(),
    mine = () => app.me && !app.me.guest,
    hero = () => app.me && A.get(app.me.hero);
  const near = (a, b, r) => Math.hypot(a.x - b.x, a.z - b.z) < r,
    plotAt = (x, z) => (CH.get(app.plotOf(x, z)) || {}).d,
    lordAt = (x, z) => {
      const d = plotAt(x, z);
      return d && d.p ? d.p : '';
    };
  const nameOf = (id) => {
    const w = app.WD.get(id),
      p = P.get(id);
    return (w && w.name) || (p && p.name) || '';
  };
  let tasks = [],
    card = null,
    tapped = null,
    startAt = null,
    movedAt = -1e9,
    spokeAt = -1e9,
    dugAt = -1e9,
    hunted = '',
    huntTill = 0,
    ownTill = 0,
    here = null,
    herePlot = '',
    hereNew = '',
    hereSince = 0,
    unseen = 0,
    snap = false,
    wasPick = '';

  // ---------- texts over the world ----------
  const sizes = new Map(),
    els = new Map(),
    mem = X.memory(),
    may = X.voices(),
    rule = document.createElement('div');
  rule.style.visibility = 'hidden';
  $('labels').append(rule);
  function size(cls, text) {
    const k = cls + '|' + text;
    let s = sizes.get(k);
    if (!s) {
      rule.className = 'tag ' + cls;
      rule.textContent = text;
      s = [rule.offsetWidth, rule.offsetHeight];
      rule.className = '';
      rule.textContent = '';
      if (sizes.size > 1500) sizes.clear();
      sizes.set(k, s);
    }
    return s;
  }
  const ink = (c) => {
    const v = parseInt(String(c || '#888888').slice(1), 16);
    return (v >> 16) * 0.3 + ((v >> 8) & 255) * 0.59 + (v & 255) * 0.11 > 165 ? '#23262e' : '#ffffff';
  };
  let pool = [],
    blocks = [],
    walls = [],
    band = 0,
    slowAt = 0,
    shown = [],
    late = [],
    marks = [];
  const put = (id, kind, cls, text, o) => {
    const s = size(cls, text),
      c = Object.assign({ id, kind, cls, text, w: s[0], h: s[1], x: -1, y: -1 }, o);
    pool.push(c);
    return c;
  };
  // the parts of a thing that are big enough to hide a person
  const solid = (d) =>
    d.hides ||
    (d.hides = d.solid
      ? d.look
          .filter((b) => !b[7] && b[3] > 1.4 && b[4] > 1.2 && b[5] > 0.8)
          .sort((a, b) => b[3] * b[4] * b[5] - a[3] * a[4] * a[5])
          .slice(0, 6)
      : []);
  // what I have to do with the problems: is my chat there, what I took, what I answered
  const gift = () => !app.me || !app.me.land || !!app.me.land.gift,
    life = () => ({
      chat: mine(),
      gift: gift(),
      pick: (app.me && app.me.pick) || null,
      did: (app.me && app.me.did) || {},
      name: app.me && app.me.name,
    }),
    asked = (id) => (app.WD.get(id) ? tasks.filter((t) => !t.quiet && t.home === id) : []),
    taskOf = (id) => C.choose(asked(id), life());
  // another request of the same character, when this one is over
  const otherOf = (t) => {
    const s = life();
    return C.answered(t, s)
      ? C.choose(
          asked(t.home).filter((e) => e !== t && !C.answered(e, s)),
          s,
        )
      : null;
  };
  const faceOf = (a, p) => {
    if (!p) return false;
    if (a.face === undefined || a.faceN !== a.n) {
      a.faceN = a.n;
      a.face = !!p && !!p.npc && !!a.d.walks && (a.d.name === p.name || a.d.name === app.own(FACE[p.id] || '-'));
    }
    return a.face;
  };

  // five times a second: what could be said at all, what lies under a button, what hides behind a house
  function gather(t) {
    band = X.band(app.dist, band);
    pool = [];
    const me = app.me,
      r = app.dist * 1.5 + 14,
      close = (x, z) => Math.abs(x - target.x) < r && Math.abs(z - target.z) < r,
      list = [...A.values(), ...app.ST.filter((a) => a.text)],
      plates = new Set();
    place(t);
    if (app.seen(0))
      for (const q of app.M.plots) {
        const p = P.get(q.p);
        if (!p || !close(q.x, q.z) || (q.p === herePlot && band < 2)) continue;
        plates.add(q.p);
        const g = !q.no && asked(q.p).length ? C.sign(taskOf(q.p), life()) : null;
        put(
          'w' + q.p + (q.no ? '/' + q.no : ''),
          'world',
          'yard' + (g && g.cls === 'help' ? ' asks' : ''),
          q.no ? S.say('w_field', { world: nameOf(q.p), n: q.no }) : nameOf(q.p),
          { plot: q, tint: p.color, world: q.p },
        );
      }
    for (const a of list) {
      const my = me && a.id === me.hero;
      if (!close(a.x, a.z) || !(my ? app.vis(a.lv) : app.seen(a.lv)) || (a.g && !a.g.visible)) continue;
      const p = P.get(a.p),
        group = 'a' + a.id;
      if (a.say && t > a.say.till) a.say = null;
      if (a.say)
        put('s' + a.say.n, a.say.kind, 'say' + (a.say.voice ? ' voice' : ''), a.say.text, {
          a,
          group,
          voice: a.say.from,
        });
      if (tapped === a.id && card && card.kind === 'thing') put('t' + a.id, 'tap', 'lab', a.d.name, { a, group });
      if (a.d.kind === 'person') {
        if (my) put('me', 'me', 'who mine', S.you, { a, group });
        else if (p && p.guest) {
          if (!band) put('n' + a.id, 'who', 'who', p.name, { a, group });
        } else if (p && !(plates.has(a.p) && lordAt(a.x, a.z) === a.p))
          put('n' + a.id, 'player', 'who', p.name, { a, group });
      } else if (band < 2 && faceOf(a, p)) {
        const k = taskOf(a.p),
          g = C.sign(k, life());
        if (g) put('h' + a.id, 'help', g.cls, g.text, { a, group: 'h' + a.id, task: k });
        else if (!band) put('n' + a.id, 'who', 'who', a.d.name, { a, group });
      }
      if (a.text && !band) put('l' + a.id, 'label', 'lab', a.text, { a, group });
    }
    if (!band)
      for (const w of app.M.worlds)
        for (const [i, z] of w.zones.entries())
          if (close(z.x, z.z) && app.seen(z.level || 0))
            put('z' + w.p + i, 'zone', 'zone', z.name, { at: [z.x, (z.level || 0) * LH + 0.3, z.z], world: w.p });
    marks = marks.filter((m) => t < m.till);
    for (const m of marks) if (app.seen(m.lv)) put('d' + m.n, 'answer', 'say', m.text, { at: m.at });
    walls = [];
    for (const a of [...list, ...app.ST]) {
      if (!a.d.solid || !close(a.x, a.z) || !app.vis(a.lv)) continue;
      const y = a.g ? a.g.position.y : a.ly,
        s = a.size || 1;
      for (const b of solid(a.d))
        walls.push([
          a.x + (b[0] - b[3] / 2) * s,
          y + b[1] * s,
          a.z + (b[2] - b[5] / 2) * s,
          a.x + (b[0] + b[3] / 2) * s,
          y + (b[1] + b[4]) * s,
          a.z + (b[2] + b[5] / 2) * s,
          a.id,
        ]);
    }
    const eye = [cam.position.x, cam.position.y, cam.position.z];
    for (const c of pool)
      if (c.kind !== 'world' && !(c.kind === 'answer')) {
        const q = c.a
          ? [c.a.x, (c.a.g ? c.a.g.position.y : c.a.ly) + (c.a.tall || 1) * (c.a.size || 1) * 0.75, c.a.z]
          : c.at;
        c.hidden = c.kind !== 'me' && c.kind !== 'tap' && X.behind(eye, q, walls, c.a && c.a.id);
      }
    under();
  }
  const COVER = [
    'brand',
    'me',
    'busy',
    'took',
    'bell',
    'news',
    'toast',
    'en-bar',
    'hint',
    'dig',
    'ai',
    'wb',
    'fly',
    'race',
    'ride',
    'rc-sit',
    'off',
    'follow',
    'en-mine',
    'lv-up',
    'lv-n',
    'lv-dn',
    'lv-sky',
    'snd',
    'card',
    'panel',
    'worlds',
    'give',
    'langs',
    'hangar',
  ];
  // nothing covers anything: a card ends below the lines at the top, the news of a phone begin below them, and the hint waits while something is open
  function room() {
    const top = $('top').getBoundingClientRect().bottom,
      phone = innerWidth <= 720,
      box = $('card'),
      open = ['card', 'panel', 'worlds', 'news', 'give', 'langs', 'hangar'].some((id) => $(id) && !$(id).hidden);
    document.body.classList.toggle('open', open);
    document.body.classList.toggle('carded', !box.hidden);
    $('feed').style.top = phone ? top + 8 + 'px' : '';
    if (!box.hidden)
      box.style.maxHeight =
        Math.round(
          Math.max(
            150,
            Math.min(
              phone ? innerHeight * 0.66 : innerHeight,
              innerHeight - top - 10 - (parseFloat(getComputedStyle(box).bottom) || 0),
            ),
          ),
        ) + 'px';
  }
  addEventListener('resize', () => room());
  function under() {
    room();
    blocks = [];
    const add = (e) => {
      if (!e || e.hidden || (e.id === 'toast' && !e.classList.contains('on'))) return;
      const b = e.getBoundingClientRect();
      if (b.width > 1 && b.height > 1) blocks.push({ x: b.left, y: b.top, w: b.width, h: b.height });
    };
    for (const id of COVER) add($(id));
    for (const e of $('feed').children) add(e);
  }
  // where on the screen a point of the world lies, and how near it is: 1 for the middle of the picture
  const project = (c, x, y, z) => {
    const d = cam.position.distanceTo(V.set(x, y, z));
    V.project(cam);
    c.x = V.z > 1 ? -9 : ((V.x + 1) / 2) * innerWidth;
    c.y = ((1 - V.y) / 2) * innerHeight;
    c.k = (app.dist * 1.012) / d;
  };
  function frame(t) {
    if (snap) {
      snap = false;
      $('c').toBlob((b) => {
        if (!b) return;
        const a = document.createElement('a');
        a.href = URL.createObjectURL(b);
        a.download = 'million-moves.png';
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 9000);
      }, 'image/png');
    }
    if (t > slowAt) {
      slowAt = t + 200;
      gather(t);
    }
    const w = innerWidth,
      h = innerHeight;
    for (const c of pool) {
      if (c.a) {
        const a = c.a;
        if (a.g) project(c, a.g.position.x, a.g.position.y + a.tall * a.size + (a.hand ? 0.9 : 0.35), a.g.position.z);
        else project(c, a.x, a.ly + a.tall + 0.45, a.z);
      } else if (c.at) project(c, c.at[0], c.at[1], c.at[2]);
      else {
        // the name of a world stands over its middle; when the middle is outside the picture, over the nearest part of its land that is inside
        const q = c.plot;
        project(c, q.x + 0.5, 1.2, q.z + 0.5);
        if (c.x < 40 || c.x > w - 40 || c.y < 60 || c.y > h - 40)
          project(
            c,
            Math.min(q.x + 10, Math.max(q.x - 9, target.x)),
            1.2,
            Math.min(q.z + 10, Math.max(q.z - 9, target.z)),
          );
      }
    }
    shown = X.layout(pool, { w, h, phone: w < 720, band, blocks }, mem, t);
    late = late.filter((r) => t < r.till);
    const on = new Map(shown.map((r) => [r.id, r]));
    for (const c of pool) {
      const r = on.get(c.id);
      if (!r) continue;
      r.c = c;
      let q = els.get(c.id);
      if (!q || q.text !== c.text || q.cls !== c.cls) {
        if (q) q.e.remove();
        const e = document.createElement('div');
        e.className = 'tag ' + c.cls;
        e.textContent = c.text;
        e.style.opacity = 0;
        if (c.tint) {
          e.style.background = c.tint;
          e.style.color = ink(c.tint);
        }
        $('labels').append(e);
        q = { e, text: c.text, cls: c.cls, born: t };
        els.set(c.id, q);
      }
      q.gone = 0;
      q.r = r;
      q.e.style.transform = `translate(${r.x.toFixed(1)}px,${r.y.toFixed(1)}px) scale(${r.s})`;
      if (t > q.born) q.e.style.opacity = r.a;
      q.e.style.zIndex = Math.round(r.k * 100);
    }
    for (const [id, q] of els)
      if (!on.has(id)) {
        if (!q.gone) {
          if (['say', 'tome', 'talk', 'help'].includes(q.r.kind)) late.push(Object.assign({}, q.r, { till: t + 1500 }));
          q.gone = t + 170;
          q.e.style.opacity = 0;
        } else if (t > q.gone) {
          q.e.remove();
          els.delete(id);
        }
      }
  }

  // ---------- who speaks ----------
  let nth = 0;
  const speak = (a, text, kind, voice) => {
    a.say = { n: ++nth, text, kind, voice, from: voice || '', till: now() + 2600 + String(text).length * 60 };
    slowAt = 0;
  };
  // a thing or a person says something: my own person always, others only what is new, a guard only to the one it means
  function talk(a, text) {
    const h = hero(),
      p = P.get(a.p);
    if (h && a.id === h.id) {
      spokeAt = now();
      speak(a, text, 'me');
      return;
    }
    if (a.d.kind === 'person') {
      speak(a, text, 'talk');
      return;
    }
    const by = !!h && near(a, h, 12) && a.lv === h.lv;
    if (by && now() - spokeAt < 15000) {
      speak(a, text, 'answer');
      return;
    }
    if (band || !near(a, target, app.dist * 1.2)) return;
    const guard = !a.d.soft && !(p && p.npc);
    if (may({ id: a.id, p: a.p, text, guard, mine: by }, now())) speak(a, text, guard ? 'tome' : 'say');
  }
  // the program of a world says something to one person
  // from is the owner of the world that speaks: the person on the screen is still on its way there, so its place would name the neighbour
  const voice = (a, text, my, from) => {
    from = from || lordAt(a.x, a.z);
    const t = my && taskOf(from);
    if (t && (life().did || {})[t.id] && C.answered(t, life())) text = S.tMet;
    if (my) speak(a, text, 'tome', from);
    else if (may({ id: a.id, p: 'voice', text }, now()) && !band) speak(a, text, 'say', from);
  };
  function dug(e, lv, my) {
    if (!my) return;
    dugAt = now();
    store('mm-hunt', '1');
    marks = [{ n: ++nth, text: S[e.a], at: [e.x, lv * LH + 0.9, e.z], lv, till: now() + 20000 }];
    slowAt = 0;
    app.rings();
    bar();
  }

  // ---------- treasures are silent until somebody looks for one ----------
  const hunting = () => (!!hunted && now() < huntTill) || now() - dugAt < M3;
  function ring(c) {
    const me = app.me,
      h = hero();
    if (me && c.p === me.id) return now() < ownTill;
    if (c.p === hunted && now() < huntTill) return true;
    return now() - dugAt < M3 && !!h && Math.hypot(h.x - c.x, h.z - c.z) < c.r;
  }
  const spots = () => {
    const l = [];
    for (const c of app.M.circles) {
      if (app.me && c.p === app.me.id) continue;
      const q = l.find((s) => s.lv === (c.level || 0) && Math.hypot(s.x - c.x, s.z - c.z) < 3);
      if (q) q.l.push(c);
      else l.push({ x: c.x, z: c.z, lv: c.level || 0, l: [c] });
    }
    return l;
  };
  let ringT = 0;
  const again = (ms) => {
    clearTimeout(ringT);
    ringT = setTimeout(() => {
      app.rings();
      bar();
    }, ms + 50);
  };

  // ---------- the card ----------
  const worldOf = (id, more) => {
    const w = app.WD.get(id),
      p = P.get(id);
    return id && p
      ? Object.assign(
          {
            p: id,
            n: p.n,
            name: w && w.name !== p.name ? w.name : '',
            by: p.name,
            thx: p.thx,
            about: w && w.about,
            let: w ? w.let : { build: 'friends', take: 'all' },
            own: !!app.me && id === app.me.id,
            npc: !!p.npc,
          },
          more,
        )
      : null;
  };
  // what "this" is now, for the chat: a thing, a world, a spot; {} when they touched something that has no name for a chat
  const point = async (b) => {
    if (!mine()) return null;
    try {
      return await app.post('point', b);
    } catch (e) {
      return null;
    }
  };
  function close() {
    card = null;
    tapped = null;
    $('card').hidden = true;
    slowAt = 0;
    if (hunted && now() > huntTill) {
      hunted = '';
      app.rings();
    }
  }
  function button(b, cls) {
    const e = document.createElement('button');
    e.type = 'button';
    e.className = cls;
    e.textContent = b.id === 'connect' ? $('ai').textContent : b.t;
    e.onclick = () => act(b.id, e);
    return e;
  } // the button of the chat says the same everywhere
  // d: what cards.js made of it; ctx: what the buttons need
  function open(d, ctx) {
    card = Object.assign(d, { ctx });
    const box = $('card-in'),
      hot = d.buttons.some((b) => b.hot),
      el = (tag, text, cls) => {
        const e = document.createElement(tag);
        if (cls) e.className = cls;
        e.textContent = text;
        into.append(e);
        return e;
      };
    let into = box;
    box.textContent = '';
    el('h3', d.title);
    if (d.who) el('p', d.who, d.over ? 'over' : 'dim');
    const fact = () => d.fact && el('p', d.fact, 'fact');
    if (d.kind !== 'world' && !d.fold) fact();
    const para = (q) => {
      if (typeof q === 'string') return el('p', q);
      if (q.clip) return el('p', q.clip, 'clip');
      if (q.go) {
        const e = el('p', '', 'links');
        e.append(button({ id: q.go, t: q.t }, 'link'));
        return e;
      }
      const e = el('p', q.t + ' ');
      if (q.href) {
        const a = document.createElement('a');
        a.href = q.href;
        a.target = '_blank';
        a.rel = 'noopener';
        a.textContent = q.a;
        e.append(a);
      }
      return e;
    };
    for (const q of d.text) para(q);
    if (d.kind === 'world' || d.fold) fact();
    // fold: a card for a small screen. What it is, the one thing to do and its button are seen at once, all the rest lies under one "More"
    const said = () => {
      if (d.quote) {
        if (d.quote[0]) el('p', d.quote[0], 'dim');
        el('q', d.quote[1]);
      }
    };
    if (!d.fold) said();
    const row = document.createElement('div');
    row.className = d.fold ? 'row stay' : 'row';
    if (d.buttons.length) {
      row.append(...d.buttons.map((b) => button(b, b.hot ? 'big hot' : 'big')));
      box.append(row);
    }
    const lines = () => {
      if (!d.lines.length) return;
      const guest = !mine();
      if (d.kind !== 'taken') el('p', guest ? S.askHead : d.or || S.sayChat, 'dim');
      for (const l of d.lines) {
        const e = document.createElement('div'),
          t = document.createElement('span'),
          c = document.createElement('button');
        e.className = l.t.length > 60 ? 'line long' : 'line';
        t.textContent = l.t;
        c.type = 'button';
        c.textContent = guest ? S.ask : S.copy;
        c.onclick = () => (guest ? wish(say('c_wish', { what: l.t })) : app.copy(l.t, c));
        e.append(t, c);
        into.append(e);
      }
    };
    if (!d.fold || !hot) lines();
    if (d.fold) {
      const e = document.createElement('details'),
        h = document.createElement('summary');
      h.textContent = S.more;
      e.append(h);
      box.append(e);
      into = e;
      said();
      if (hot) lines();
      d.more.forEach(para);
    } else if (d.more && d.more.length) {
      const e = document.createElement('details'),
        h = document.createElement('summary');
      h.textContent = d.moreT || S.more;
      e.append(h, ...d.more.map(para));
      box.append(e);
    }
    if (d.links.length) {
      const e = document.createElement('p');
      e.className = 'links';
      e.append(...d.links.map((b) => button(b, 'link')));
      into.append(e);
    }
    $('card').hidden = false;
    $('card').scrollTop = 0; // two lines of a long text and "read on"; what is folded away is measured when it opens
    const read = () => {
      for (const e of box.querySelectorAll('.clip'))
        if (e.clientHeight && !e.dataset.on && e.scrollHeight > e.clientHeight + 2) {
          e.dataset.on = 1;
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'link';
          b.textContent = S.pRead;
          b.onclick = () => {
            e.classList.remove('clip');
            b.remove();
          };
          e.after(b);
        }
    };
    read();
    for (const e of box.querySelectorAll('details')) e.addEventListener('toggle', read);
    app.alone('card');
    room();
    slowAt = 0;
  }
  // a visitor without a chat asks for something: the one sentence that connects the chat carries the wish or the task with it (entry.js)
  function wish(t, task) {
    close();
    app.connect({ say: t, task });
  }
  // the board of a problem and the little person beside it, whoever's they are: they lead to its card, for the one who brought it too
  const asks = (a) => (app.M.moves.find((m) => m.pu && m.pu.includes(a.id)) || {}).problem || '';
  // the thing one tapped: the card comes at once, what the server allows comes with its answer
  async function info(a) {
    const pr = asks(a);
    if (pr) {
      tapped = a.id;
      PB.open(pr, a);
      point({ id: a.id });
      return;
    }
    if (a.p === 'npc-workshop' && JB.board(a.d.kind)) {
      tapped = a.id;
      point({ id: a.id });
      return;
    }
    const o = P.get(a.p),
      w0 = worldOf(lordAt(a.x, a.z));
    tapped = a.id;
    if (o && o.npc && (faceOf(a, o) || (a.p === 'npc-cooper' && /^(cellar|barrels)/.test(a.d.kind)))) {
      const t = taskOf(a.p);
      if (t) {
        taskCard(t);
        tapped = a.id;
        point({ id: a.id });
        return;
      }
    }
    if (a.d.kind === 'person' && o) {
      open(C.person(o, worldOf(o.id), app.me), { a });
      point(o.id === (app.me || {}).id ? {} : { id: a.id });
      return;
    }
    const l = app.M.moves.filter((m) => m.p === a.p),
      q = l.find((m) => m.find && m.find.u.includes(a.id)) || (l.length === 1 && !l[0].find ? l[0] : null),
      t = {
        id: a.id,
        name: a.d.name,
        own: !!app.me && a.p === app.me.id,
        item: a.d.item,
        soft: a.d.soft,
        kind: a.d.kind,
        walks: a.d.walks,
        seat: a.d.seat,
        keeps: a.d.keeps,
        down: a.st === 1,
        words: q && q.words,
        says: q && app.own(q.say),
      },
      f = q && q.find;
    if (f)
      t.find = Object.assign({}, f, {
        row: tasks.find((e) => e.id === f.task),
        day: f.until
          ? new Date(f.until).toLocaleDateString(document.documentElement.lang || 'en', {
              day: 'numeric',
              month: 'long',
            })
          : '',
      });
    if (q && q.problem) {
      PB.open(q.problem, a);
      point({ id: a.id });
      return;
    }
    const show = (r) =>
      open(C.thing(t, o, w0 && Object.assign({}, w0, r ? { may: r.may } : null), app.me, r), {
        a,
        task: t.find && t.find.row,
        find: t.find,
      });
    show();
    const at = card,
      r = await point({ id: a.id });
    if (r && card === at) show(r);
  }
  async function worldCard(id) {
    const w = worldOf(id);
    if (!w) return;
    const own = app.me && app.me.treasure,
      task = w.npc ? taskOf(id) : null,
      more = { treasure: !!own && own.state === 'hidden', land: app.me && app.me.land, task, s: life() },
      show = (r) => open(C.world(r ? Object.assign({}, w, { may: r.may }) : w, app.me, more), { world: id, task });
    tapped = null;
    show();
    const at = card,
      r = await point({ world: id });
    if (r && card === at) show(r);
  }
  function landCard(x, z) {
    tapped = null;
    open(C.land(app.me), {});
    point({ x, z, level: app.VL });
  }
  function chestCard(s, i) {
    const c = s.l[i % s.l.length];
    hunted = c.p;
    huntTill = now() + M3;
    again(M3);
    app.rings();
    bar();
    tapped = null;
    open(C.treasure(c, worldOf(lordAt(c.x, c.z)), s.l.length - 1), { s, i, c });
    point({});
  }
  // problems that people have brought (problems.js): the same card, the same line at the top
  const PB = PROBLEMS.page({
    S,
    app,
    open: (d, ctx) => {
      tapped = ctx.a ? ctx.a.id : null;
      open(d, ctx);
    },
    close,
    wish,
    hint: (t, ms) => hint(t, ms),
    here: () => mine(),
    card: () => card,
    tasks: () => tasks,
    task: (t) => taskCard(t),
    facts: (t) => C.task(t, Object.assign(life(), { other: null })),
    report: TELL.report,
  });
  // what waits for a helper in the game itself (jobs.js), with the same card and the same line at the top
  const JB = JOBS.page({
    S,
    app,
    open: (d, ctx) => {
      tapped = null;
      open(d, ctx);
    },
    close,
    wish,
    here: () => mine(),
  });
  const taskCard = (t) => {
    const other = otherOf(t);
    tapped = null;
    open(C.task(t, Object.assign(life(), { other })), { task: t, other });
  };
  // take it, once more, put it aside, or "Good": the same from a card and from the line at the top. What is put aside gets its word in bar()
  async function choose(id, t, e) {
    if (e) e.disabled = true;
    try {
      await app.post('pick', id === 'take' || id === 'again' ? { task: t.id } : { leave: 1 });
    } catch (err) {
      if (e && err.status < 500) e.textContent = err.message;
      else if (e) e.disabled = false;
      return;
    }
    if (id === 'take' || id === 'again') {
      await app.mine();
      open(C.taken(t, app.me && app.me.pick), { task: t });
    } else {
      close();
      app.mine();
    }
  }
  const letterCard = (e) => {
    tapped = null;
    open(C.letter(e), {});
  };

  async function act(id, e) {
    const x = (card && card.ctx) || {},
      o = location.origin;
    if (x.prob) return PB.act(id, e, x);
    if (x.job) return JB.act(id, e, x);
    if (x.life) return x.life(id, e);
    if (id === 'visit') {
      const p = P.get(x.world);
      close();
      if (p) app.visit({ p: x.world, x: p.x, z: p.z });
    } else if (id === 'task') taskCard(x.task);
    else if (id === 'other') taskCard(x.other);
    else if (id === 'picture') snap = true;
    else if (id === 'board') PB.open((x.find || {}).problem);
    else if (id === 'connect') {
      close();
      app.connect();
    } else if (id === 'link') app.copy(`${o}/world/?see=${(P.get(x.world) || {}).n}`, e, S.friendLink);
    else if (id === 'report') TELL.report(e, x.a.id);
    else if (id === 'hunt') {
      store('mm-hunt', '1');
      huntTill = now() + 10 * 60000;
      again(10 * 60000);
      $('card').hidden = true;
      card = null;
      app.look(x.c.x, x.c.z, Math.max(app.dist, Math.min(60, x.c.r * 2.4)));
      hint(S.trTip, 20000);
      bar();
      app.rings();
    } else if (id === 'another') chestCard(x.s, x.i + 1);
    else if (id === 'treasure') {
      ownTill = now() + M3;
      again(M3);
      close();
      app.rings();
      app.chests();
      const at = app.me.treasure.at;
      if (at) app.look(at[0], at[1], 40, at[2]);
    } else if (['take', 'again', 'good', 'leave'].includes(id)) choose(id, x.task, e);
    else if (id === 'takeConnect') wish(say('c_took', { what: C.title(x.task) }), x.task.id);
  }
  // a tap on a text or on the mark of a treasure; false: the tap was meant for the world below. Whoever reads a bubble needs a moment to tap it,
  // so one that has just gone still counts; and the small sign over a head is as big as a finger
  // the name of the person themselves gives way to an animal that stands at their feet: `beast` is what life.js found under the finger
  function tap(x, y, beast) {
    const inside = (q) => {
        const m = q.kind === 'help' ? 10 : 6;
        return x > q.x - m && x < q.x + q.w + m && y > q.y - m && y < q.y + q.h + m;
      },
      r = shown.find(inside) || late.find((q) => now() < q.till && inside(q)),
      c = r && r.c;
    if (beast && c && c.a && c.a.id === (app.me || {}).hero) return false;
    if (c) {
      if (c.voice && c.voice !== (app.me || {}).id) {
        const t = P.get(c.voice) && (P.get(c.voice).npc ? taskOf(c.voice) : null);
        if (t) {
          taskCard(t);
          point({ world: c.voice });
        } else worldCard(c.voice);
      } else if (c.task) {
        taskCard(c.task);
        tapped = c.a.id;
        point({ id: c.a.id });
      } else if (c.a) info(c.a);
      else if (c.world) worldCard(c.world);
      else return false;
      return true;
    }
    let best = 26,
      hit = null;
    const at = {};
    for (const s of spots()) {
      if (!app.vis(s.lv)) continue;
      project(at, s.x, s.lv * LH + 0.1, s.z);
      const d = Math.hypot(at.x - x, at.y - y);
      if (d < best && !(hunted && s.l.some((e) => e.p === hunted))) {
        best = d;
        hit = s;
      }
    }
    if (hit) {
      chestCard(hit, 0);
      return true;
    }
    return false;
  }
  // the bare ground: who lives here, or that nobody does. A player walks there with the same tap, so the card comes only to a guest
  function ground(x, z) {
    if (mine()) {
      close();
      return;
    }
    const id = lordAt(x, z);
    if (id) worldCard(id);
    else landCard(x, z);
  }

  // ---------- the bar: where I am, what my chat does, what I took ----------
  let hintT = 0;
  function hint(t, ms) {
    $('hint').textContent = t;
    clearTimeout(hintT);
    if (ms)
      hintT = setTimeout(() => {
        if ($('hint').textContent === t) $('hint').textContent = '';
      }, ms);
  }
  // the own world without a name of its own is "your world"; the name of the person is not compared, after a new name one copy of it is late
  const plain = (id) => {
    const w = app.WD.get(id);
    return !w || !w.name || w.name === w.by || w.name === app.me.name;
  };
  let gone = 0;
  function place(t) {
    const id = lordAt(target.x, target.z),
      k =
        id ||
        (Math.hypot(target.x - 96, target.z - 96) < 14
          ? '*'
          : KART.kept(Math.floor(target.x / 32), Math.floor(target.z / 32))
            ? '~'
            : '-');
    if (k !== hereNew) {
      hereNew = k;
      hereSince = t;
    }
    if (k !== here && (here === null || t - hereSince > 300)) {
      here = k;
      herePlot = id;
    }
    const what =
        here === '*'
          ? S.square
          : here === '-'
            ? S.freeLand
            : here === '~'
              ? S.raPlace
              : mine() && herePlot === app.me.id && plain(herePlot)
                ? S.myWorld
                : nameOf(herePlot),
      h = hero(),
      me = !mine() || (app.following && h) || (h && lordAt(h.x, h.z) === herePlot && herePlot),
      s = what ? say(me ? 'here' : 'looking', { what }) : '';
    if ($('here').textContent !== s) $('here').textContent = s;
    /* at home is who stands in the own world and looks at it, also after moving the view a little */ const away =
      mine()
        ? !h || lordAt(h.x, h.z) !== app.me.id || !(app.following || (herePlot === app.me.id && app.VL === h.lv))
        : startAt && Math.hypot(target.x - startAt[0], target.z - startAt[1]) > 14;
    if (!away) gone = 0;
    else gone = gone || performance.now();
    $('follow').hidden =
      !away || performance.now() - gone < 1500; /* not for the moment in which the page finds its place */
  }
  let busyT = 0;
  function bar() {
    const me = app.me,
      m = mine(),
      hunt = hunting();
    $('dig').hidden = !hunt;
    const wants = store('mm-hunt') === '1' || (me && me.found),
      coins = m && (wants || me.coins !== 10),
      force = m && me.used > 0,
      T1 = m && me.treasure;
    $('me').hidden = !m;
    if (m)
      $('me').innerHTML =
        `<b>${esc(me.name)}</b>${coins ? ` &nbsp;${S.coins}: ${me.coins}` : ''}${force ? ` &nbsp;${S.force}: ${me.used}/${me.force}` : ''}${T1 && (T1.state === 'hand' || T1.state === 'ground') ? '<br>' + (T1.state === 'hand' ? S.hand(esc(T1.name)) : S.ground(esc(T1.name))) : ''}`;
    // busy: for how many more milliseconds the chat counts as at work; a build that has landed ends it
    const left = m && me.busy ? (me.busyTill = me.busyTill || now() + me.busy) - now() : 0;
    clearTimeout(busyT);
    $('busy').hidden = left <= 0;
    $('busy').textContent = S.busy;
    if (left > 0) busyT = setTimeout(bar, left + 30);
    if (m && (tasks.length || me.jobs || (me.pick || {}).problem || (wasPick || {}).job))
      turn(me.pick || null, JSON.stringify(me.did || {}));
  }
  // the line at the top follows what the server says about my task, wherever it was taken, answered or put aside: here or in the chat
  function turn(pick, did) {
    const t = pick && tasks.find((e) => e.id === pick.task),
      box = $('took'),
      who = (app.me || {}).id,
      old = wasPick && wasPick.who === who ? wasPick : null /* another player is here now: nobody put anything aside */,
      k = JSON.stringify([pick, did]),
      job = !pick && ((app.me || {}).jobs || [])[0];
    if (job) {
      const at = 'job ' + job.ref;
      if (!old || old.k !== at) JB.turn(job, box);
      box.hidden = false;
      wasPick = { who, k: at, job: 1, did };
      return;
    }
    box.hidden = !t && !(pick && pick.problem);
    if (old && old.k === k) return;
    if (pick && pick.problem) {
      wasPick = { who, k, prob: pick.task, did };
      PB.turn(pick, box);
      slowAt = 0;
      return;
    }
    wasPick = { who, k, task: t ? t.id : '', done: !!t && pick.done, did };
    if (t) {
      const c = C.chip(t, pick, life().did[t.id]),
        text = document.createElement('button');
      text.type = 'button';
      text.className = 'what';
      text.textContent = c.text;
      text.onclick = () => taskCard(t);
      box.className = pick.done ? 'done' : '';
      box.replaceChildren(
        text,
        ...c.buttons.map((b) => {
          const e = document.createElement('button');
          e.type = 'button';
          e.className = 'small';
          e.textContent = b.t;
          e.onclick = () => choose(b.id, t, e);
          return e;
        }),
      );
    }
    if (!old) return;
    if (old.prob) {
      if (!t) PB.ended(old.prob);
      return;
    }
    if (old.did !== did) load();
    const about = card && ['task', 'taken'].includes(card.kind) && card.ctx.task;
    if (old.task && !old.done && !t) {
      if (about && about.id === old.task) close();
      hint(S.tAside, 6000);
    } else if (about && (card.kind === 'task' || !t || t.id !== about.id || pick.done)) taskCard(about);
    slowAt = 0;
  }
  // who asks for what, and who is best: again whenever an answer was counted near me
  function load() {
    return app
      .get('tasks')
      .then((l) => {
        for (const t of l) t.face = t.face && app.own({ name: t.face }).name;
        tasks = l;
        const t = card && card.kind === 'task' && l.find((e) => e.id === card.ctx.task.id);
        if (t) taskCard(t);
        bar();
      })
      .catch(() => {});
  }

  // ---------- news: at the side only what is about me, my world or real people near me; the rest waits behind the bell ----------
  // the name of a problem in the language of the page; older news know only the English one
  const named = (e) => {
    const s = String(e.what || ''),
      t =
        e.type === 'solve' || e.type === 'beaten' || /^prize/.test(e.type)
          ? tasks.find((q) =>
              e.task
                ? q.id === e.task
                : s.startsWith(q.title + ' (') || (q.id === 'cellar' && / barrels in the cellar$/.test(s)),
            )
          : null;
    return t ? Object.assign({}, e, { what: C.title(t) }) : e;
  };
  // what went away is told only to the one whose world it was in
  const words = (o) => {
    let e = named(o);
    if (e.prob && e.type === 'make')
      e = Object.assign({}, e, {
        type: 'prob',
        what: (PROBLEMS.near(e.w, S.tongue) || {}).title || String(e.what || '').replace(/^Problem: /, ''),
      });
    const f = S.f[e.type];
    if (!f || (e.type === 'remove' && !mineIs(e))) return '';
    const q = {};
    for (const k of Object.keys(e)) q[k] = typeof e[k] === 'string' ? esc(e[k]) : e[k];
    if (e.back) q.when = app.when(e.back);
    return f(q);
  };
  function aside(html, on) {
    const li = document.createElement('li');
    li.innerHTML = html;
    if (on) li.onclick = on;
    $('feed').prepend(li);
    while ($('feed').children.length > 2) $('feed').lastChild.remove();
    setTimeout(() => li.remove(), 14000);
    slowAt = 0;
  }
  const there = (e) =>
    e.x === undefined
      ? null
      : () => {
          movedAt = now();
          app.look(e.x, e.z, back_(app.dist));
        };
  function mineIs(e) {
    const me = app.me;
    return (
      !!me &&
      (e.owner === me.name ||
        e.to === me.name ||
        (e.p === me.id && !['make', 'change', 'hide', 'join'].includes(e.type)) ||
        (!me.guest && e.x !== undefined && e.p !== me.id && lordAt(e.x, e.z) === me.id))
    );
  }
  function news(e) {
    if (e.type === 'solve' && !(app.me && e.p === app.me.id)) load();
    const p = P.get(e.p),
      real = !!p && !p.npc && !p.guest && e.hero !== false,
      b = real && e.x !== undefined && Math.hypot(e.x - target.x, e.z - target.z) < 30,
      h = words(e);
    if (!h) return;
    if ((mineIs(e) && e.type !== 'remove' && e.type !== 'turned') || (b && (!app.me || e.p !== app.me.id)))
      aside(h, there(e));
    else if ($('news').hidden) {
      unseen++;
      $('bell').classList.add('new');
    }
  }
  // letters, thanks and coins come to me; the words of a person stand over my own little person too
  function inbox(e, text) {
    const l = ['letter', 'thanks', 'sorry'].includes(e.type),
      h = hero();
    if (e.type === 'beaten') text = e.stood ? S.say('fStood', named(e)) : S.mine.beaten(named(e));
    if (/^prize/.test(e.type)) text = S.mine[e.type](named(Object.assign({ why: '' }, e)));
    aside(
      esc(text),
      l
        ? () => letterCard(e)
        : e.type === 'problem'
          ? () => PB.open(e.id)
          : /^job_/.test(e.type) && e.id
            ? () => JB.open(e.id)
            : null,
    );
    if (l && h) speak(h, text, 'tome');
  }
  $('bell').title = S.bell;
  $('bell').setAttribute('aria-label', S.bell);
  $('n-h').textContent = S.bell;
  $('bell').onclick = async () => {
    const box = $('news'),
      ul = $('n-in');
    if (!box.hidden) {
      box.hidden = true;
      return;
    }
    unseen = 0;
    $('bell').classList.remove('new');
    app.alone('news');
    let l = [];
    try {
      l = await app.get('log');
    } catch (e) {
      l = [];
    }
    ul.textContent = '';
    const first = app.changed();
    if (first) ul.append(first); // of every problem only the newest, in one short line: a tap opens its card, there stands the rest
    const seen = new Set(),
      last = (e) => {
        const k = e.type === 'problem' ? e.id : e.prob;
        return !k || (!seen.has(k) && !!seen.add(k));
      },
      mail = ((app.me && app.me.inbox) || [])
        .filter((e) => S.mine[e.type])
        .sort((a, b) => b.at - a.at)
        .filter(last)
        .map((e) => ({ at: e.at, text: S.mine[e.type](named(app.own(Object.assign({}, e))), true), e }));
    const all = [
      ...l
        .filter((e) => !String(e.p).startsWith('npc-') || mineIs(e))
        .sort((a, b) => b.at - a.at)
        .filter(last)
        .map((e) => ({ at: e.at, html: words(app.own(e)), go: e.prob ? () => PB.open(e.prob) : there(e) }))
        .filter((e) => e.html),
      ...mail,
    ]
      .sort((a, b) => b.at - a.at)
      .slice(0, 20);
    for (const q of all) {
      const li = document.createElement('li');
      if (q.html) li.innerHTML = q.html;
      else li.textContent = q.text;
      li.prepend(Object.assign(document.createElement('time'), { textContent: app.when(q.at) }), ' ');
      if (q.e && ['letter', 'thanks', 'sorry'].includes(q.e.type)) li.onclick = () => letterCard(q.e);
      else if (q.e && q.e.type === 'problem') li.onclick = () => PB.open(q.e.id);
      else if (q.e && /^job_/.test(q.e.type) && q.e.id) li.onclick = () => JB.open(q.e.id);
      else if (q.go)
        li.onclick = () => {
          box.hidden = true;
          q.go();
        };
      ul.append(li);
    }
    if (!all.length) ul.append(Object.assign(document.createElement('li'), { textContent: S.bellNone }));
    box.hidden = false;
    slowAt = 0;
  };

  // ---------- what my chat has just built is shown to me, unless I am moving the camera myself ----------
  // a picture that is higher than wide shows little to the left and right: from nearer than this a board or a house stands half outside
  const back_ = (d) => (innerWidth < innerHeight ? Math.max(32, d) : d);
  function built(e) {
    if (!app.me || e.p !== app.me.id || (e.type !== 'make' && e.type !== 'change')) return;
    app.me.busy = 0;
    bar();
    if (e.x === undefined || (app.ready && app.ready(e)) || now() - movedAt < 8000) return;
    setTimeout(() => show(e), 1500);
  }
  function show(e) {
    const a = [...A.values(), ...app.ST]
      .filter((q) => q.p === e.p && q.d.kind !== 'person')
      .sort((p, q) => q.id - p.id)[0];
    app.look(a ? a.x : e.x, a ? a.z : e.z, back_(Math.min(app.dist, 40)), a ? a.lv : 0);
    if (e.type === 'make' && e.what) hint(say('builtDone', { what: e.what }), 8000);
  }

  // ---------- the first look ----------
  // the first "!" a visitor meets is one that the machine does alone: in a world whose character asks for that
  const PRETTY = ['The Meadow of Small Things', 'The Map Room', 'The Tower of Music'];
  async function start() {
    load();
    const from = await PB.came();
    if (from) {
      if (!mine()) {
        if (from.place) startAt = [from.place.x + 0.5, from.place.z + 3];
        else startAt = [96, 98];
        if (['new', 'open', 'sleeping'].includes(from.state))
          app.came({ say: say('c_p_came', { what: PB.C.local(from).title, id: from.id }), task: from.id });
      }
      return;
    }
    const j = await JB.came();
    if (j) {
      if (!mine()) {
        startAt = [96, 98];
        if (j.state === 'open')
          app.came({ say: say('c_j_came', { what: JB.C.local(j).title, id: j.ref }), task: j.ref });
      }
      return;
    }
    const led = await app.race.led;
    if (led) {
      startAt = [led.at[0], led.at[2]];
      if (!mine()) hint(S.start, 0);
      return;
    } // a link to a race: race.js leads there
    const see = /[?&]see=(\d{1,7})/.exec(location.search);
    let w = null;
    const find = async (q) => {
      try {
        return (await app.get('list?find=' + encodeURIComponent(q))).found || [];
      } catch (e) {
        return [];
      }
    };
    if (see) w = (await find('world' + see[1])).find((c) => c.n === +see[1]);
    if (!w && !mine())
      for (const q of PRETTY)
        if ((w = (await find(q)).find((c) => c.name === q && String(c.p).startsWith('npc-')))) break;
    if (w) {
      startAt = [w.x + 0.5, w.z + 1];
      app.look(startAt[0], startAt[1], innerWidth < innerHeight ? 58 : 46);
    } else if (!mine()) startAt = [96, 98];
    if (!mine()) hint(S.start, 0);
  }
  function home() {
    close();
    hint('', 0);
    if (mine()) {
      const h = hero();
      if (!h || lordAt(h.x, h.z) !== app.me.id) app.order({ home: true });
      app.follow();
    } else if (startAt) app.look(startAt[0], startAt[1], innerWidth < innerHeight ? 58 : 46);
  }
  const touched = () => {
    if ($('hint').textContent === S.start) hint('', 0);
  };

  // where on the screen a thing with this name is, or the nearest one to the middle: for the checks in a browser
  function at(name) {
    let best = 1e9,
      q = null;
    for (const a of [...A.values(), ...app.ST]) {
      if (a.d.kind === 'person' || !app.vis(a.lv) || (name && a.d.name !== name)) continue;
      const c = {};
      project(c, a.x, (a.g ? a.g.position.y : a.ly) + (a.tall || 1) * (a.size || 1) * 0.5, a.z);
      const d = Math.hypot(c.x - innerWidth / 2, c.y - innerHeight / 2);
      if (d < best) {
        best = d;
        q = [c.x, c.y];
      }
    }
    return q;
  }

  TELL.join({ S, app, open, room, COVER });
  return {
    help: (box, find) => {
      const a = document.createElement('div'),
        b = document.createElement('div');
      a.className = b.className = 'part';
      box.replaceChildren(a, b);
      return Promise.all([PB.list(a, find), JB.list(b, find)]);
    },
    problem: PB.open,
    open,
    at,
    frame,
    talk,
    voice,
    dug,
    news,
    inbox,
    bar,
    info,
    point,
    asks,
    tap,
    ground,
    ring,
    spots,
    hunting,
    close,
    hint,
    home,
    built,
    show,
    start,
    touched,
    worldCard,
    moved: () => {
      movedAt = now();
    },
    own: () => now() < ownTill,
    get pool() {
      return pool;
    },
    get shown() {
      return shown;
    },
    get card() {
      return card;
    },
  };
}
