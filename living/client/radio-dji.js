// A DJI controller with a screen (RC 2 and its family) as a radio of the game. It is no joystick for the computer: its sticks come over DJI's
// own USB channel. Opening that channel, waiting for it and asking again by itself is the work of the simulator (G.DjiWatch); this file
// says to the person what is missing until the sticks come. After that it is a radio like any other, and radio.js has it.
//
//   const D = window.MMRadioDji({ S, G, el, box, changed, close, opened, back })
//   D.connect(note)   after a press: the list of Chrome, then the wait. note(text) is the line under the buttons
//   D.resume()        a controller that the person allowed before: go on with it without a press
//   D.draw()          the panel into box(), only when something changed
//   D.leave()         stop waiting
//   D.busy            the panel has something to say, so it takes the place of the choice
//   D.owns(device)    is this device such a controller
//
// opened(source, name)   the sticks come      back(isBack, device)   it went silent, or is there again
(function () {
  'use strict';
  const PICK_MS = 5000,
    HELP_MS = 120000,
    SOURCE = 'https://github.com/AndriiShramko/ShramkoGSFPV/tree/main/tools/rc-setup';
  // what the panel says for each kind of trouble: [headline, sentence, what it waits for]
  const PANEL = {
    setup: ['rcTitle', 'rcSetup', 'rcSaySetup'],
    rights: ['rcTitle', 'rcRights', 'rcSayRights'],
    busy: ['rcBusyT', 'rcBusy', 'rcSayBusy'],
    silent: ['rcSilentT', '', 'rcSaySilent'],
    differs: ['rcDiffersT', 'rcDiffers', 'rcSayDiffers'],
  };
  const WAITS = { absent: 'rcSayAway', opening: 'rcSayOpen', silent: 'rcSaySilent', differs: 'rcSayDiffers' };

  window.MMRadioDji = function ({ S, G, el, box, changed, close, opened, back }) {
    // the wait that goes on now: device, look, steps, kind (key of PANEL, '' = nothing to say yet), state, away, from, watch, timer
    let now = null,
      drawn = null;

    function leave() {
      if (!now) return;
      now.watch.stop();
      clearInterval(now.timer);
      now = drawn = null;
    }
    // Windows has no driver for the channel yet, Linux no right to open it; anywhere else somebody else holds it
    function kindOf(state, before) {
      if (state === 'silent' || state === 'differs') return state;
      if (state === 'refused') return { windows: 'setup', linux: 'rights' }[G.systemOf()] || 'busy';
      return before || (state === 'absent' ? 'silent' : '');
    }

    async function connect(note) {
      const api = G.usbApi();
      if (!api) {
        note(S.rcNoApi);
        return;
      }
      let picked;
      try {
        picked = await G.chooseDji(api);
      } catch (e) {
        note(String(e.message || e));
        return;
      }
      if (!picked) {
        note(S.rcNone);
        return;
      }
      const { device, look } = picked,
        name = G.shownName(look);
      if (look.verdict === 'connect') note(S.say('rcStick', { name }));
      else if (look.verdict !== 'rc2') note(S.say('rcOther', { name }));
      else {
        note(S.rcOpening);
        wait(device, look);
      }
    }
    async function resume() {
      if (now) return;
      const device = (await G.grantedDji())[0];
      if (device) wait(device, G.lookAt(device));
    }

    function wait(device, look) {
      leave();
      const me = (now = {
        device,
        look,
        steps: new G.DjiSteps(),
        kind: '',
        state: 'opening',
        away: 0,
        from: 0,
        watch: null,
        timer: 0,
      });
      me.steps.add('picked', { id: look.id });
      const say = (state) => {
        if (now !== me) return;
        const first = !me.kind;
        me.state = state;
        me.kind = kindOf(state, me.kind);
        if (state !== 'absent') me.away = 0;
        else if (!me.away) me.away = performance.now();
        if (first && me.kind) {
          me.from = performance.now();
          me.timer = setInterval(draw, 500);
          changed();
        }
        draw();
      };
      const ready = (radio) => {
        if (now !== me) {
          radio.close();
          return;
        }
        leave();
        read(radio, look);
      };
      me.watch = new G.DjiWatch({ device, steps: me.steps, say, ready });
      me.watch.now();
    }
    async function read(radio, look) {
      G.tellWhenLost(radio);
      const source = new G.HidSource();
      try {
        await source.open(radio);
      } catch (e) {
        changed();
        return;
      }
      opened(source, G.shownName(look));
    }
    G.onRadioLost((why, returns, device) => back(why === 'back', device));

    // ---------- the panel ----------
    const button = (text, press, hot) => {
      const b = el('button', hot ? 'big hot' : '', text);
      b.type = 'button';
      b.onclick = press;
      return b;
    };
    const link = (cls, text, href) => {
      const a = el('a', cls, text);
      a.href = href;
      a.target = '_blank';
      a.rel = 'noopener';
      return a;
    };
    const steps = (...lines) => {
      const list = el('ol', 'rc-steps');
      list.append(...lines.map((t) => el('li', '', t)));
      return list;
    };
    const copy = (label, text) => {
      const b = button(
        label,
        () =>
          navigator.clipboard.writeText(text()).then(
            () => {
              b.textContent = S.rcCopied;
            },
            () => {},
          ),
        true,
      );
      return b;
    };
    // the list for "it answers in another way": what the computer sees, without the serial number
    const report = () =>
      G.reportText(
        now.look,
        (key, o) => (key === 'usb.report.head' ? o.name : key.replace('usb.part.', '')),
        now.steps.lines(),
      );

    const BODY = {
      setup() {
        const get = link('rc-get', S.rcGet, G.RC_SETUP.url);
        get.onclick = () => {
          now.from = -HELP_MS;
          draw();
        };
        return [get, el('p', 'dim', `${G.RC_SETUP.file}, ${G.setupFacts()}`), steps(S.rcStep1, S.rcStep2, S.rcStep3)];
      },
      rights() {
        const line = G.udevLine(now.device.productId);
        return [el('code', 'rc-code', line), copy(S.rcCopy, () => line), steps(S.rcLinux1, S.rcLinux2, S.rcStep3)];
      },
      busy: () => [button(S.rcAgain, () => now && now.watch.now(), true)],
      silent: () => [],
      differs: () => [el('code', 'rc-code', report()), copy(S.rcCopyList, () => `${S.rcTell}\n${report()}`)],
    };
    // what the program of the simulator does to the computer, and the way back
    function about() {
      const d = el('details', 'rc-more');
      d.append(
        el('summary', '', S.rcWhat),
        el('p', 'dim', S.rcHonest),
        el('p', 'dim rc-sum', `SHA-256 ${G.RC_SETUP.sha256}`),
        link('', S.rcSource, SOURCE),
      );
      return d;
    }
    function build(into) {
      const kind = now.kind,
        [title, sentence] = PANEL[kind],
        wait = el('p', 'rc-say'),
        row = el('div', 'row');
      const says = el('span'),
        help = el('p', 'rc-help', S.rcHelp);
      const pick = button(S.rcPick, () =>
        connect((t) => {
          says.textContent = t;
        }),
      );
      wait.setAttribute('role', 'status');
      wait.append(el('i'), says);
      row.append(pick, button(S.rcBack, close));
      into.replaceChildren(
        el('h3', '', S.say(title, { name: G.shownName(now.look) })),
        ...(sentence ? [el('p', '', S[sentence])] : []),
        ...BODY[kind](),
        wait,
        help,
        ...(kind === 'setup' ? [about()] : []),
        row,
      );
      return { into, kind, says, help, pick };
    }
    function draw() {
      const into = box();
      if (!now || !now.kind || !into) return;
      if (!drawn || drawn.into !== into || drawn.kind !== now.kind) drawn = build(into);
      const t = performance.now(),
        far = now.state === 'absent' && t - now.away >= PICK_MS;
      const text = S[far ? 'rcSayPick' : WAITS[now.state] || PANEL[now.kind][2]];
      if (drawn.says.textContent !== text) drawn.says.textContent = text;
      drawn.help.hidden = now.kind !== 'setup' || (now.from >= 0 && t - now.from < HELP_MS);
      drawn.pick.hidden = !far;
    }

    return {
      connect,
      resume,
      leave,
      draw,
      owns: (device) => device instanceof G.DjiRc2Device,
      get busy() {
        return !!(now && now.kind);
      },
    };
  };
})();
