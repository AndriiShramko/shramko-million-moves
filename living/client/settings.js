// The screen "Set up everything" inside the window of the flight: every setting of pilot.js in folded groups, a search over all of them, the
// curves of the sticks, the switches of a radio, the keys, and the pilot's own profiles. The first window of the flight stays short: which
// drone, how strong it is and how it is steered. Words of the settings come from the simulator (G.texts) in the languages it has.
(function () {
  'use strict';
  // the help of the simulator speaks here about its own keys and scans: the world has a sentence of its own (fs_…H), or none
  const QUIET = ['crosshair.shape', 'crosshair.color', 'crosshair.opacity'],
    UNIT = { deg: '°', pct: '%', x: '×', per_s: 'fsPerS', ms: 'fsMs', s: 'fsS', mps: 'fsMps', mps2: 'fsMps2' },
    NS = 'http://www.w3.org/2000/svg',
    LINES = [
      ['roll', '#e4572e'],
      ['pitch', '#2f7dd1'],
      ['yaw', '#4f9a3c'],
    ];
  const SWITCHES = ['arm', 'respawn.rewind', 'respawn.start', 'pause.toggle', 'hud.toggle'];

  // h: S, G, P (pilot.js), el, btn, copy(text, button, word), radio() the shared input of radio.js or null, back(), live(id) a value has changed, drone() the drone is another one
  window.MMSettings = function ({ S, G, P, set, el, btn, copy, radio, back, live, drone }) {
    const lang = (document.documentElement.lang || 'en').split('-')[0],
      T = Object.assign({}, G.texts.en, G.texts[lang]),
      W = Object.assign({}, G.words.en, G.words[lang]),
      fill = (t, o) => String(t || '').replace(/\{(\w+)\}/g, (m, n) => (o && o[n] !== undefined ? o[n] : m)),
      t = (k, o) => fill(T[k], o),
      mine = (id) => 'fs_' + id.replace(/\W/g, '_');
    // a long word at the head of a narrow column may break between its syllables
    const soft = (x) =>
      x.replace(/([аеёиоуыэюяaeiouy])(?=[бвгджзклмнпрстфхцчшщbcdfghjklmnpqrstvwxz][аеёиоуыэюяaeiouy]..)/gi, '$1\u00ad');
    const label = (id) => S[mine(id)] || T['set.' + id] || id,
      help = (id) =>
        S[mine(id) + 'H'] !== undefined ? S[mine(id) + 'H'] : QUIET.includes(id) ? '' : T['set.' + id + '.help'] || '',
      option = (id, o) => S[mine(id) + '_' + o] || T['set.' + id + '.opt.' + o] || o,
      unit = (u) => (u ? S[UNIT[u]] || UNIT[u] || '' : '');
    let box = null,
      wide = new Set(),
      rows = [],
      heads = [],
      flipping = '',
      timer = 0,
      note = '';

    const refresh = () => {
        for (const r of rows) r();
        for (const h of heads) h();
      },
      touch = (id) => {
        live(id);
        refresh();
      };
    // one line of the screen: its name, what sets it, the way back to the first value, and what it does
    function row(id, control, again, extra) {
      const d = el('div', 'fs-row'),
        top = el('div', 'fs-top'),
        name = el('span', 'n', label(id)),
        r = btn(
          '↺',
          () => {
            P.reset(id);
            again();
            touch(id);
          },
          'fs-re',
        ),
        h = help(id);
      d.dataset.id = id;
      r.title = S.fsFirst;
      r.setAttribute('aria-label', S.fsFirst + ': ' + label(id));
      top.append(name, control, r);
      d.append(top);
      if (extra) d.append(extra);
      if (h) d.append(el('p', 'dim', h));
      const idle = P.with(id) ? el('span', 'fs-idle', S['fsOnly_' + P.with(id)]) : null;
      if (idle) name.append(' ', idle);
      rows.push(() => {
        if (idle) idle.hidden = P.works(id);
        r.style.visibility = P.changed(id) ? '' : 'hidden';
        d.classList.toggle('set', P.changed(id));
        d.classList.toggle('off', !P.shown(id));
        again();
      });
      return d;
    }
    function plain(id) {
      const d = P.D[id];
      if (d.type === 'bool') {
        const c = el('input');
        c.type = 'checkbox';
        c.setAttribute('role', 'switch');
        c.setAttribute('aria-label', label(id));
        c.onchange = () => {
          P.put(id, c.checked);
          touch(id);
        };
        return row(id, c, () => {
          c.checked = P.get(id);
        });
      }
      if (d.type === 'enum') {
        const c = el('select');
        c.setAttribute('aria-label', label(id));
        for (const o of d.options) {
          const e = el('option', '', option(id, o));
          e.value = o;
          c.append(e);
        }
        c.onchange = () => {
          P.put(id, c.value);
          touch(id);
        };
        return row(id, c, () => {
          c.value = P.get(id);
        });
      }
      const pair = el('span', 'fs-num'),
        a = el('input'),
        b = el('input');
      for (const e of [a, b]) {
        e.min = d.min;
        e.max = d.max;
        e.step = d.step;
        e.setAttribute('aria-label', label(id));
      }
      a.type = 'range';
      b.type = 'number';
      b.inputMode = 'decimal';
      const u = el('span', 'u', unit(d.unit));
      a.oninput = () => {
        b.value = a.value;
      };
      a.onchange = () => {
        P.put(id, +a.value);
        touch(id);
      };
      b.onchange = () => {
        if (b.value !== '') P.put(id, +b.value);
        touch(id);
      };
      pair.append(a, b, u);
      return row(id, pair, () => {
        const v = P.get(id);
        if (document.activeElement !== b) b.value = v;
        a.value = v;
      });
    }
    const cell = (name, v, f) => {
      const i = el('input');
      i.type = 'number';
      i.inputMode = 'decimal';
      i.setAttribute('aria-label', name);
      i.value = v;
      i.onchange = () => f(i.value, i);
      return i;
    };
    function chart(all, title) {
      const s = document.createElementNS(NS, 'svg'),
        top = Math.max(1, ...all.flatMap((e) => e[1]));
      s.setAttribute('viewBox', '0 0 220 110');
      s.setAttribute('class', 'fs-chart');
      s.setAttribute('role', 'img');
      s.setAttribute('aria-label', title);
      for (const [color, l] of all) {
        const p = document.createElementNS(NS, 'polyline');
        p.setAttribute('fill', 'none');
        p.setAttribute('stroke', color);
        p.setAttribute('stroke-width', '2.4');
        p.setAttribute(
          'points',
          l
            .map((v, i) => (4 + (i / (l.length - 1)) * 212).toFixed(1) + ',' + (106 - (v / top) * 100).toFixed(1))
            .join(' '),
        );
        s.append(p);
      }
      return s;
    }

    // ---------- the curves of the sticks ----------
    function rates() {
      const id = 'tune.rates',
        body = el('div', 'fs-tab'),
        pick = el('select');
      let seen = '';
      pick.setAttribute('aria-label', t('rates.type'));
      for (const k of Object.keys(G.RATE_FIELDS)) {
        const o = el('option', '', t('rates.typeName.' + k));
        o.value = k;
        pick.append(o);
      }
      pick.onchange = () => {
        const from = P.get(id);
        if (from.type === pick.value) return;
        P.put(id, G.fitRates(from, pick.value).config);
        touch(id);
      };
      const put = (c) => {
        P.put(id, c);
        touch(id);
      };
      const again = () => {
        const c = P.get(id),
          sig = JSON.stringify(c);
        if (sig === seen) return;
        seen = sig;
        pick.value = c.type;
        const F = G.RATE_FIELDS[c.type],
          g = el('div', 'fs-grid'),
          full = G.fullStickRates(c),
          deg = (v) => Math.round(v) + ' ' + S.fsDps;
        g.append(
          el('span'),
          ...F.map((f) => el('span', 'h', soft(t('rates.field.' + f.name)))),
          el('span', 'h', soft(t('rates.max'))),
        );
        for (const [a, color] of LINES) {
          const n = el('span', 'n', W['axis.' + a]);
          n.style.color = color;
          g.append(
            n,
            ...F.map((f) => {
              const i = cell(W['axis.' + a] + ', ' + t('rates.field.' + f.name), G.shownText(f, c[a][f.key]), (v) => {
                const r = G.readField(f, v);
                if (r.ok) put(G.withField(P.get(id), a, f.key, r.stored));
                else {
                  seen = '';
                  refresh();
                }
              });
              i.step = f.scale;
              i.min = +(f.min * f.scale).toFixed(3);
              i.max = +(f.max * f.scale).toFixed(3);
              return i;
            }),
            el('b', '', deg(full[a])),
          );
        }
        const more = el('div', 'fs-more'),
          lim = cell(t('rates.limit'), c.rateLimit, (v) => {
            const r = G.readRateLimit(v);
            if (r.ok) put(Object.assign(G.copyRates(P.get(id)), { rateLimit: r.stored }));
            else {
              seen = '';
              refresh();
            }
          }),
          l = el('label', '', t('rates.limit') + ' ');
        lim.min = G.RATE_LIMIT_MIN;
        lim.max = G.RATE_LIMIT_MAX;
        l.append(lim, el('span', 'u', S.fsDps));
        more.append(l);
        if (c.type === 'QUICK') {
          const q = el('input'),
            ql = el('label', 'c');
          q.type = 'checkbox';
          q.checked = !!c.quickRcExpo;
          q.onchange = () => put(Object.assign(G.copyRates(P.get(id)), { quickRcExpo: q.checked }));
          ql.append(q, ' ' + t('rates.quickRcExpo'));
          more.append(ql);
        }
        const cb = btn(t('rates.copy'), () => copy(G.ratesCli(P.get(id)), cb, t('rates.copy')));
        body.replaceChildren(
          g,
          chart(
            LINES.map(([a, color]) => [color, G.curveSamples(c, a, 41)]),
            t('rates.chart', { roll: Math.round(full.roll), pitch: Math.round(full.pitch), yaw: Math.round(full.yaw) }),
          ),
          more,
          cb,
        );
      };
      return row(id, pick, again, body);
    }
    function throttle() {
      const id = 'tune.throttle',
        body = el('div', 'fs-tab'),
        more = el('div', 'fs-more'),
        draw = el('div'),
        put = (k, v) => {
          if (v !== '') P.put(id, Object.assign({}, P.get(id), { [k]: +v }));
          touch(id);
        },
        a = cell('Mid', 0, (v) => put('mid', v)),
        b = cell('Expo', 0, (v) => put('expo', v));
      for (const i of [a, b]) {
        i.min = 0;
        i.max = 100;
      }
      const la = el('label', '', 'Mid '),
        lb = el('label', '', 'Expo ');
      la.append(a);
      lb.append(b);
      more.append(la, lb);
      body.append(more, draw);
      return row(
        id,
        el('span'),
        () => {
          const c = P.get(id);
          if (document.activeElement !== a) a.value = c.mid;
          if (document.activeElement !== b) b.value = c.expo;
          draw.replaceChildren(
            chart([['#6b4fb3', Array.from({ length: 41 }, (_, i) => G.throttleCurve(i / 40, c))]], label(id)),
          );
        },
        body,
      );
    }
    function pid() {
      const id = 'tune.pid',
        g = el('div', 'fs-grid five'),
        all = [];
      g.append(el('span'), ...['P', 'I', 'D', 'F'].map((n) => el('span', 'h', n)));
      for (const [a, color] of LINES) {
        const n = el('span', 'n', W['axis.' + a]);
        n.style.color = color;
        g.append(n);
        for (let k = 0; k < 4; k++) {
          const i = cell(W['axis.' + a] + ', ' + 'PIDF'[k], 0, (v) => {
            const c = JSON.parse(JSON.stringify(P.get(id)));
            if (v !== '') c[a][k] = +v;
            P.put(id, c);
            touch(id);
          });
          i.min = 0;
          i.max = 250;
          all.push([i, a, k]);
          g.append(i);
        }
      }
      return row(
        id,
        el('span'),
        () => {
          const c = P.get(id);
          for (const [i, a, k] of all) if (document.activeElement !== i) i.value = c[a][k];
        },
        g,
      );
    }
    // what a pilot has on the real drone: the text of the command line, never run, only read
    function betaflight() {
      const d = el('div', 'fs-row'),
        a = el('textarea'),
        out = el('p', 'fact');
      d.dataset.find = 'betaflight diff cli inav';
      d.dataset.with = 'other';
      a.rows = 3;
      a.placeholder = 'diff all';
      a.setAttribute('aria-label', S.fsBf);
      a.spellcheck = false;
      const go = btn(S.fsBfGo, () => {
        const r = P.betaflight(a.value),
          names = {
            rates: label('tune.rates'),
            throttle: label('tune.throttle'),
            pid: label('tune.pid'),
            idle: label('physics.idlePct'),
          };
        if (!r || (!r.got.length && !r.aux.length)) {
          out.textContent = S.fsBfNo;
          return;
        }
        const got = r.got.map((k) => names[k]),
          R = radio(),
          p = R && R.profile();
        if (p && r.aux.length) {
          const w = G.switchesFromBetaflight(r.aux, p.channels);
          if (w.switches.ranges.length) {
            R.setProfile(
              Object.assign({}, p, {
                switches: G.importOver(p.switches || G.switchesFromProfile(p), w.switches).switches,
              }),
            );
            got.push(t('switches.title'));
          }
        }
        out.textContent = got.length ? S.say('fsBfGot', { list: got.join(', ') }) : S.fsBfNo;
        a.value = '';
        touch('tune.rates');
      });
      d.append(el('div', 'fs-top', ''), el('p', 'dim', S.fsBfH), a, go, out);
      d.firstChild.append(el('span', 'n', S.fsBf));
      return d;
    }

    // ---------- the sticks and the switches of a radio ----------
    const source = (i, p) => {
      const n = G.inputName(i, radio().dev.kind, p.channels);
      return n.kind === 'ch'
        ? 'CH' + n.n
        : n.kind === 'chs'
          ? `CH${n.a}/${n.b}`
          : n.kind === 'button'
            ? fill(W['armSource.button'], { n: n.n })
            : n.kind === 'buttons'
              ? fill(W['armSource.button'], { n: n.a + '/' + n.b })
              : S.say('fsAxis', { n: n.n });
    };
    // the arm switch that the setup found, when no range was given to it here
    const armOf = (a) =>
      !a
        ? '–'
        : a.kind === 'button'
          ? fill(W['armSource.button'], { n: a.bit + 1 })
          : a.kind === 'axis'
            ? 'CH' + (a.index + 1)
            : S.fkSpace;
    function hands() {
      const d = el('div');
      let seen = null;
      const again = () => {
        const R = radio(),
          p = R && R.profile(),
          sig = JSON.stringify([p, flipping, note]);
        if (sig === seen) return;
        seen = sig;
        d.textContent = '';
        if (!p) {
          d.append(el('p', 'dim', S.fsNoRadio));
          return;
        }
        const H = (x) => el('h4', '', x),
          name = (fn) => W['axis.' + fn],
          save = (q) => {
            R.setProfile(q);
            seen = null;
            refresh();
          };
        // the order of the channels: a channel that another stick had changes places with it
        d.append(H(S.fsChannels), el('p', 'dim', S.fsChannelsH));
        for (const fn of ['roll', 'pitch', 'throttle', 'yaw']) {
          const r = el('div', 'fs-line'),
            s = el('select'),
            n = Math.max(R.channels(), ...Object.values(p.axes).map((a) => a.index + 1));
          s.setAttribute('aria-label', name(fn));
          for (let i = 0; i < Math.min(n, 16); i++) {
            const o = el('option', '', 'CH' + (i + 1));
            o.value = i;
            s.append(o);
          }
          s.value = p.axes[fn].index;
          s.onchange = () => {
            const x = JSON.parse(JSON.stringify(p.axes)),
              other = Object.keys(x).find((k) => k !== fn && x[k].index === +s.value),
              own = x[fn];
            if (other) {
              x[fn] = x[other];
              x[other] = own;
            } else x[fn] = Object.assign({}, own, { index: +s.value });
            save(Object.assign({}, p, { axes: x }));
          };
          const v = btn(W['btn.reverse'], () => {
            const x = JSON.parse(JSON.stringify(p.axes));
            x[fn].invert = !x[fn].invert;
            save(Object.assign({}, p, { axes: x }));
          });
          v.setAttribute('aria-pressed', String(!!p.axes[fn].invert));
          r.append(el('span', 'n', name(fn)), s, v);
          d.append(r);
        }
        const sw = p.switches || G.switchesFromProfile(p),
          into = (q) => {
            flipping = '';
            save(Object.assign({}, p, { switches: q }));
          },
          flip = (what) => {
            flipping = what;
            note = '';
            R.flip((input, lo, hi) => {
              note = t(what === 'mode' ? 'switches.assignedMode' : 'switches.assigned', {
                fn: S['fs_sw_' + what.replace('.', '_')] || t('switches.fn.' + what),
                src: source(input, p),
                lo,
                hi,
              });
              into(
                what === 'mode'
                  ? G.setModePositions(sw, input, G.defaultSwitchModes())
                  : G.assignRange(sw, what, input, lo, hi),
              );
            });
            again();
          },
          ask = (what) =>
            flipping === what
              ? btn(
                  S.fsFlip,
                  () => {
                    flipping = '';
                    R.flip(null);
                    again();
                  },
                  'hot',
                )
              : btn(S.fsAssign, () => flip(what));
        d.append(H(t('switches.title')), el('p', 'dim', S.fsSwitchesH));
        const mi = G.modeInput(sw),
          m = el('div', 'fs-line');
        m.append(el('span', 'n', t('switches.mode')), el('span', 'v', mi ? source(mi, p) : '–'), ask('mode'));
        if (mi)
          m.append(
            btn(t('switches.remove'), () =>
              into({ v: 1, ranges: sw.ranges.filter((r) => r.fn !== 'angle' && r.fn !== 'horizon') }),
            ),
          );
        d.append(m);
        if (mi) {
          const at = G.modePositions(sw, mi),
            l = el('div', 'fs-line sub');
          ['low', 'mid', 'high'].forEach((k, i) => {
            const s = el('select'),
              b = el('label', '', t('switches.pos.' + k) + ' ');
            for (const o of ['acro', 'horizon', 'angle']) {
              const e = el('option', '', o[0].toUpperCase() + o.slice(1));
              e.value = o;
              s.append(e);
            }
            s.value = at[i];
            s.onchange = () => {
              const q = [...at];
              q[i] = s.value;
              into(G.setModePositions(sw, mi, q));
            };
            b.append(s);
            l.append(b);
          });
          d.append(l);
        }
        for (const fn of SWITCHES) {
          const l = el('div', 'fs-line'),
            r = sw.ranges.find((e) => e.fn === fn),
            light = el('i', 'fs-light');
          light.dataset.fn = fn;
          l.append(
            light,
            el('span', 'n', S['fs_sw_' + fn.replace('.', '_')] || t('switches.fn.' + fn)),
            el('span', 'v', r ? source(r.input, p) : fn === 'arm' ? armOf(p.arm) : '–'),
            ask(fn),
          );
          if (r)
            l.append(btn(t('switches.remove'), () => into({ v: 1, ranges: sw.ranges.filter((e) => e.fn !== fn) })));
          d.append(l);
        }
        if (note) d.append(el('p', 'fact', note));
        if (p.switches)
          d.append(
            btn(S.fsSwBack, () => {
              const q = Object.assign({}, p);
              delete q.switches;
              note = '';
              save(q);
            }),
          );
      };
      rows.push(again);
      d.dataset.find = [S.fsChannels, t('switches.title'), t('switches.mode'), 'CH AETR TAER arm switch'].join(' ');
      d.className = 'fs-row';
      d.dataset.with = 'other';
      return d;
    }
    // which switch is on right now
    function lights() {
      if (!box || !box.isConnected) {
        clearInterval(timer);
        timer = 0;
        return;
      }
      const R = radio(),
        p = R && R.profile(),
        f = R && R.raw;
      if (!p || !f) return;
      const sw = p.switches || G.switchesFromProfile(p);
      for (const i of box.querySelectorAll('.fs-light')) i.classList.toggle('on', G.fnOn(sw, i.dataset.fn, f));
    }

    function keys() {
      const d = el('div', 'fs-row'),
        l = el('div', 'fs-keys'),
        out = el('p', 'fact');
      d.dataset.find = [S.fsKeys, 'keyboard WASD', ...Object.keys(P.KEYS).map((a) => S['fk_' + a])].join(' ');
      d.dataset.with = 'other';
      d.append(el('h4', '', S.fsKeys), el('p', 'dim', S.fsKeysH), l, out);
      const again = () => {
        l.textContent = '';
        for (const a of Object.keys(P.KEYS)) {
          const b = btn(P.keyName(P.key(a)), () => {
            b.textContent = S.fsPress;
            b.classList.add('hot');
            const off = () => {
                removeEventListener('keydown', on, true);
                b.onblur = null;
                again();
              },
              on = (e) => {
                e.preventDefault();
                e.stopImmediatePropagation();
                out.textContent = '';
                if (e.code !== 'Escape' && !P.setKey(a, e.code)) out.textContent = S.fsKeyNo;
                off();
                touch('keys');
              };
            addEventListener('keydown', on, true);
            b.onblur = off;
          });
          b.setAttribute('aria-label', S['fk_' + a] + ': ' + P.keyName(P.key(a)));
          const r = el('div', 'fs-line');
          r.append(el('span', 'n', S['fk_' + a]), b);
          l.append(r);
        }
        if (P.keysChanged())
          l.append(
            btn(S.fsFirst, () => {
              set.keys = {};
              P.reset();
              again();
              touch('keys');
            }),
          );
      };
      again();
      return d;
    }

    // ---------- first of all ----------
    // the few settings that most people look for; each of them stands in its own group too
    function often() {
      const d = el('div', 'fs-often');
      d.append(el('h3', '', S.fsOften), ...P.often().map(plain));
      return d;
    }
    // everything as on the first day
    function anew() {
      const d = el('div', 'fs-anew'),
        out = el('p', 'fact'),
        b = btn(S.fsAnew, () => {
          P.fresh();
          drone();
          touch('*');
          out.textContent = S.fsAnewDone;
        });
      d.dataset.find = S.fsAnew + ' ' + S.fsAnewFind;
      out.setAttribute('role', 'status');
      d.append(b, out);
      heads.push(() => {
        const n = P.count();
        b.hidden = !n;
        if (n) out.textContent = '';
      });
      return d;
    }

    // ---------- the drone and the profiles ----------
    const model = (id) => (S['fl_' + id] ? S['fl_' + id] + ' · ' : '') + G.drones[id].name.replace(/ class,/, ',');
    function drones() {
      const d = el('div', 'fs-row'),
        top = el('div', 'fs-top'),
        s = el('select');
      s.setAttribute('aria-label', S.flDrone);
      d.dataset.find = S.flDrone + ' ' + Object.keys(G.drones).map(model).join(' ');
      for (const id of Object.keys(G.drones)) {
        const o = el('option', '', model(id));
        o.value = id;
        s.append(o);
      }
      s.onchange = () => {
        set.drone = s.value;
        P.reset();
        drone();
        refresh();
      };
      rows.push(() => {
        s.value = set.drone;
      });
      top.append(el('span', 'n', S.flDrone), s);
      d.append(top, el('p', 'dim', S.fsDroneH));
      return d;
    }
    function profiles() {
      const d = el('div', 'fl-dev fs-prof'),
        out = el('p', 'fact'),
        list = el('div', 'fl-chips'),
        name = el('input'),
        text = el('input');
      out.setAttribute('role', 'status');
      name.maxLength = 40;
      name.placeholder = S.fsName;
      name.setAttribute('aria-label', S.fsName);
      text.placeholder = S.fsPaste;
      text.setAttribute('aria-label', S.fsPaste);
      text.spellcheck = false;
      const use = (o, called) => {
        const was = set.drone;
        P.apply(o);
        if (set.drone !== was) drone();
        touch('*');
        out.textContent =
          S.say('fsUsed', { name: called || o.name || S.fsNoName, drone: model(set.drone).split(' · ')[0] }) +
          ' ' +
          S.say('fsSet', { n: P.count() }) +
          (o.left ? ' ' + S.say('fsLeft', { n: o.left, list: o.odd.slice(0, 4).join(', ') }) : '') +
          (o.fit ? ' ' + S.say('fsFit', { n: o.fit, list: o.bent.slice(0, 4).map(label).join(', ') }) : '');
        draw();
      };
      const undo = btn(S.fsUndo, () => {
          const was = set.drone;
          if (P.undo()) {
            if (set.drone !== was) drone();
            touch('*');
            out.textContent = S.fsUndone;
          }
        }),
        draw = () => {
          list.textContent = '';
          for (const e of set.saved) {
            const g = el('span', 'fs-saved'),
              x = btn('×', () => {
                P.forget(e.name);
                draw();
              });
            x.setAttribute('aria-label', S.say('fsForget', { name: e.name }));
            x.title = x.getAttribute('aria-label');
            g.append(
              btn(e.name, () => use(P.read(e.line), e.name)),
              x,
            );
            list.append(g);
          }
          undo.hidden = !set.before;
        };
      const r1 = el('div', 'fs-two'),
        r2 = el('div', 'fs-two'),
        cb = btn(S.fsCopy, () => copy(P.line(name.value), cb, S.fsCopy));
      r1.append(
        name,
        btn(S.fsSave, () => {
          if (P.save(name.value)) {
            out.textContent = S.say('fsSaved', { name: P.tidy(name.value) });
            name.value = '';
            draw();
          } else name.focus();
        }),
        cb,
      );
      r2.append(
        text,
        btn(S.fsUse, () => {
          const o = P.read(text.value);
          if (!o || (!o.n && !o.drone)) {
            out.textContent = S.fsBad;
            return;
          }
          text.value = '';
          use(o);
        }),
      );
      d.append(el('h3', '', S.fsMine), el('p', 'dim', S.fsMineH), list, r1, r2, undo, out);
      d.dataset.find = S.fsMine + ' ' + S.fsPaste;
      draw();
      return d;
    }

    // ---------- the whole screen ----------
    const special = { 'tune.rates': rates, 'tune.throttle': throttle, 'tune.pid': pid };
    function show(into) {
      box = into;
      box.textContent = '';
      rows = [];
      heads = [];
      flipping = '';
      note = '';
      const head = el('div', 'row fs-head'),
        find = el('input'),
        none = el('p', 'dim', S.fsNone),
        build = el('p', 'fact', S.fsBuild),
        groups = [];
      find.type = 'search';
      find.placeholder = S.fsFind;
      find.setAttribute('aria-label', S.fsFind);
      none.hidden = true;
      const prof = profiles(),
        first = often(),
        zero = anew();
      let every = set.by !== 'touch';
      head.append(
        btn('← ' + S.fsBack, () => {
          const R = radio();
          if (R) R.flip(null);
          back();
        }),
        find,
      );
      box.append(el('h2', '', S.fsAll), head, first, build, zero, prof, none);
      heads.push(() => {
        build.hidden = !P.own();
      });
      for (const [g, ids] of P.GROUPS) {
        const d = el('details', 'fs-group'),
          sum = el('summary'),
          n = el('span', 'fs-n'),
          inner = [],
          again = btn(S.fsAgain, () => {
            P.reset(...ids);
            if (g === 'sticks') set.keys = {};
            P.reset();
            touch('*');
          });
        d.dataset.g = g;
        d.open = wide.has(g);
        d.ontoggle = () => {
          if (!find.value) {
            if (d.open) wide.add(g);
            else wide.delete(g);
          }
        };
        sum.append(el('b', '', S['fg_' + g]), n, el('span', 'dim', S['fg_' + g + 'H']));
        if (g === 'drone') inner.push(drones());
        for (const id of ids) inner.push(special[id] ? special[id]() : plain(id));
        if (g === 'rates') inner.push(betaflight());
        if (g === 'sticks') inner.push(hands(), keys());
        d.append(sum, ...inner, again);
        box.append(d);
        groups.push([d, inner]);
        heads.push(() => {
          const k =
            ids.filter((id) => P.shown(id) && P.changed(id)).length + (g === 'sticks' && P.keysChanged() ? 1 : 0);
          n.textContent = k ? S.say('fsN', { n: k }) : '';
          again.hidden = !k;
        });
      }
      // fingers on a glass: what only a radio, a gamepad or a keyboard needs waits behind one button, and the search finds it anyway
      const more = btn(
        S.fsEvery,
        () => {
          every = true;
          find.oninput();
        },
        'fs-every',
      );
      box.append(more);
      const fits = (r) => every || (r.dataset.id ? P.works(r.dataset.id) : r.dataset.with !== 'other');
      find.oninput = () => {
        const q = find.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
        let any = false;
        for (const [d, inner] of groups) {
          let hit = false;
          const whole = q.length && q.every((w) => d.querySelector('b').textContent.toLowerCase().includes(w));
          for (const r of inner) {
            const id = r.dataset.id,
              text = (
                (r.dataset.find || '') +
                ' ' +
                (id ? [id, label(id), help(id), ...(P.D[id].options || []).map((o) => option(id, o))].join(' ') : '')
              ).toLowerCase(),
              ok = q.length ? whole || q.every((w) => text.includes(w)) : fits(r);
            r.hidden = !ok;
            hit = hit || ok;
          }
          d.hidden = !hit;
          d.open = q.length ? hit : wide.has(d.dataset.g);
          any = any || hit;
        }
        none.hidden = any;
        const about = (e) => !q.length || q.every((w) => e.dataset.find.toLowerCase().includes(w));
        prof.hidden = !about(prof);
        zero.hidden = !about(zero);
        first.hidden = !!q.length;
        more.hidden = every || !!q.length;
        none.hidden = any || !prof.hidden || !zero.hidden;
      };
      find.oninput();
      refresh();
      clearInterval(timer);
      timer = setInterval(lights, 120);
    }
    return { show, label, refresh };
  };
})();
