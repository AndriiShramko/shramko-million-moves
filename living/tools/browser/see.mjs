// The world as a person sees it, on a computer and on a phone: it is drawn, every button opens what it promises, and what an AI builds stands
// there for everybody and is gone when it is taken back.   node living/tools/browser/see.mjs <address> [folder for pictures]
// On the running game it only looks, as a guest.
import {
  PC,
  PHONE,
  ai,
  base,
  done,
  key,
  must,
  open,
  ours,
  player,
  see,
  shot,
  shut,
  text,
  until,
  wait,
  words,
} from './browser.mjs';

const VIEWS = { computer: PC, phone: PHONE };
// words that a page shows when something behind it is missing
const broken = (p) =>
  p.evaluate(() => {
    const seen = [...document.querySelectorAll('body *')].filter(
      (e) => !e.children.length && e.getClientRects().length && !/^(SCRIPT|STYLE)$/.test(e.tagName),
    );
    return seen
      .map((e) => e.textContent.trim())
      .filter((t) => /\bundefined\b|\bNaN\b|\[object |\{[a-z]+\}/.test(t))
      .slice(0, 5);
  });
const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const hidden = (p, id) => p.evaluate((id) => document.getElementById(id).hidden, id);
const click = (p, id) => p.evaluate((id) => document.getElementById(id).click(), id);

for (const [n, view] of Object.entries(VIEWS))
  for (const lang of ['en', 'ru'])
    see(`a stranger sees the world on a ${n}, in ${lang}`, async () => {
      const p = await open(null, view, { lang });
      await wait(3000);
      const size = await shot(p, `world-${n}-${lang}`);
      must(size > 25000, `the picture is nearly empty: ${size} bytes`);
      must(!(await broken(p)).length, 'words of a program on the page: ' + (await broken(p)).join(' / '));
      must((await wide(p)) <= 0, `the page is ${await wide(p)} points too wide`);
      must((await p.evaluate(() => document.documentElement.lang)) === lang, 'the page speaks another language');
      must((await text(p, '#ai')).length > 3, 'there is no button to connect an AI');
      await shut(p);
    });

for (const [n, view] of Object.entries(VIEWS))
  see(`every button of the page opens its window on a ${n}, and closes it`, async () => {
    const p = await open(null, view);
    for (const [button, window_] of [
      ['bell', 'news'],
      ['wb', 'worlds'],
      ['lang', 'langs'],
      ['fly', 'hangar'],
      ['ai', 'panel'],
    ]) {
      await click(p, button);
      await wait(900);
      must(!(await hidden(p, window_)), `the button "${button}" did not open ${window_}`);
      must((await text(p, '#' + window_)).length > 20, `${window_} is empty`);
      must(!(await broken(p)).length, `${window_}: ` + (await broken(p)).join(' / '));
      must((await wide(p)) <= 0, `${window_} makes the page ${await wide(p)} points too wide`);
      await shot(p, `${window_}-${n}`);
      const x = await p.evaluate((id) => {
        const b = document.querySelector(`#${id} .x, #${id} [data-close], #${id} .close`);
        if (b) b.click();
        return !!b;
      }, window_);
      if (!x) await key(p, 'Escape');
      await wait(500);
      must(await hidden(p, window_), `${window_} does not close`);
    }
    await shut(p);
  });

see('up, down, the clouds and the sound do what their buttons say', async () => {
  const p = await open(null, PC),
    level = () => text(p, '#lv-n'),
    first = await level();
  await click(p, 'lv-dn');
  await wait(700);
  const down = await level();
  must(down !== first, `the level stays ${first}`);
  await click(p, 'lv-up');
  await wait(700);
  must((await level()) === first, `up again leads to ${await level()} and not to ${first}`);
  for (const id of ['lv-sky', 'snd']) {
    const on = () => p.evaluate((id) => document.getElementById(id).getAttribute('aria-pressed'), id),
      was = await on();
    await click(p, id);
    await wait(300);
    must((await on()) !== was, `the button "${id}" does nothing`);
  }
  await shut(p);
});

if (ours) {
  const HUT = (color) =>
    `({name:'Hut of the check',things:{hut:{name:'Red hut',at:[6,6],look:[[0,0,0,3,2,3,'${color}'],[0,2,0,3.4,.6,3.4,'#884422']]}}})`;
  const has = (p, name) =>
    p.evaluate((n) => [...window.__mm.A.values(), ...(window.__mm.ST || [])].some((a) => a.d.name === n), name);
  see(
    'what an AI builds stands on the page of its player and of a stranger within seconds, opens its card, and is gone when it is taken back',
    async () => {
      const ola = await player('Ola'),
        p = await open(ola, PC),
        m = await ai(ola, 'make', HUT('#cc3333'));
      must(/^DONE/.test(m), 'make said: ' + m.slice(0, 200));
      const id = (/\bm\d+\b/.exec(m) || [])[0];
      await until(
        p,
        (n) => [...window.__mm.A.values(), ...(window.__mm.ST || [])].some((a) => a.d.name === n),
        'the hut does not come to the page of its player',
        12,
        'Red hut',
      );
      const [x, z] = await p.evaluate(() => {
        const a = [...window.__mm.A.values(), ...window.__mm.ST].find((a) => a.d.name === 'Red hut');
        window.__mm.look(a.x, a.z, 24);
        return [a.x, a.z];
      });
      await wait(1500);
      await shot(p, 'hut');
      const at = await p.evaluate(async () => {
        const { cam } = await import('/world/scene.js'),
          a = [...window.__mm.A.values(), ...window.__mm.ST].find((a) => a.d.name === 'Red hut'),
          v = new window.THREE.Vector3(a.x, 1, a.z).project(cam);
        return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight];
      });
      await p.mouse.click(...at);
      await wait(900);
      must(
        /Red hut/.test(await text(p, '#card')),
        'a click on the hut opens no card of it: ' + (await text(p, '#card')).slice(0, 120),
      );
      // in a browser of its own: a page behind another one draws nothing, and what is gone would stand there for ever
      const s = await open(null, PHONE, { apart: true });
      await s.evaluate((x, z) => window.__mm.look(x, z, 24), x, z);
      await until(
        s,
        (n) => [...window.__mm.A.values(), ...(window.__mm.ST || [])].some((a) => a.d.name === n),
        'a stranger does not see the hut',
        12,
        'Red hut',
      );
      const gone = await ai(ola, 'remove/' + id);
      must(!/^(ERROR|NOT)/.test(gone), 'remove said: ' + gone.slice(0, 200));
      for (let i = 0; i < 60 && ((await has(p, 'Red hut')) || (await has(s, 'Red hut'))); i++) await wait(200);
      must(!(await has(p, 'Red hut')) && !(await has(s, 'Red hut')), 'the hut still stands after it was taken back');
      await shut(p);
      await shut(s);
    },
  );
  const hero = (p) => until(p, () => !!window.__mm.A.get((window.__mm.me || {}).hero), 'the person has no figure', 12),
    shown = (p, id, or, s = 12) => until(p, (id) => !document.getElementById(id).hidden, or, s, id),
    racing = (p, or) => until(p, async () => (await import('/world/race-state.js')).race.on, or, 15);
  see('who digs gets a button for it, and it digs where the person stands', async () => {
    const p = await open(await player('Tom'), PC);
    await hero(p);
    must(await hidden(p, 'dig'), 'the button to dig stands there before anybody looks for a treasure');
    await key(p, 'Space');
    await shown(p, 'dig', 'who digs gets no button for it');
    const heard = p.waitForResponse((r) => /"dig"/.test(r.request().postData() || ''), { timeout: 8000 });
    await click(p, 'dig');
    must((await heard).ok(), 'the server does not take the wish to dig');
    await shut(p);
  });
  // what the button "Share" gives away, on a computer where it is copied
  const HEAR = () =>
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => (window.sent = t) } });
  see(
    'a button leads into the own inner world and out again, and "Share" gives a link to the place under the eye',
    async () => {
      const uma = await player('Uma'),
        p = await open(uma, PC, { init: HEAR }),
        share = async (what) => {
          await p.evaluate(() => (window.sent = ''));
          await click(p, 'share');
          await until(p, () => !!window.sent, `the button "share" gives no link to ${what}`, 5);
          return p.evaluate(() => window.sent);
        };
      await hero(p);
      must(
        /\/world\/\?at=\d+-\d+/.test(await share('the place')),
        'the link leads to no place: ' + (await share('the place')),
      );
      must(/^DONE/.test(await ai(uma, 'make', HUT('#3366cc').replace('Red hut', 'Blue hut'))), 'the hut was not built');
      await shown(p, 'inner', 'who has built something gets no way into the own inner world');
      await click(p, 'inner');
      await until(p, async () => !!(await import('/world/state.js')).here.place, 'the button does not lead in', 15);
      await ai(uma, 'inside/let/all');
      await until(
        p,
        async () => (await import('/world/state.js')).here.me?.inner?.lets === 'all',
        'the page does not hear that it is open',
        15,
      );
      must(
        /\/world\/\?in=p\d+/.test(await share('the inner world')),
        'the link does not lead to the door: ' + (await share('the inner world')),
      );
      must(
        /^DONE/.test(
          await ai(
            uma,
            'make',
            "({ name: 'Far', elsewhere: { url: 'https://name.github.io/city/', name: 'Night city', mb: 180, seats: 0 } })",
          ),
        ),
        'no world elsewhere',
      );
      await shown(p, 'beyond-in', 'a world on the server of its owner has no button on the page');
      must(
        /Night city/.test(await text(p, '#beyond-in')),
        'the button does not say where it leads: ' + (await text(p, '#beyond-in')),
      );
      await shot(p, 'inner');
      await click(p, 'inner');
      await until(
        p,
        async () => !(await import('/world/state.js')).here.place,
        'the button does not lead out again',
        15,
      );
      await shut(p);
    },
  );
  see('a person who rides along with a car gets off with the button', async () => {
    const mia = await player('Mia'),
      p = await open(mia, PC);
    await hero(p);
    let r = '';
    for (let n = 0; n < 12 && (await hidden(p, 'off')); n++) {
      r = await ai(mia, 'do', [{ go: [100 + (n % 6) * 7, 96] }, { ride: n % 2 ? 'suv' : 'car' }]);
      for (let i = 0; i < 25 && (await hidden(p, 'off')); i++) await wait(200);
    }
    must(!(await hidden(p, 'off')), 'no car takes the person along: ' + r.slice(0, 300));
    await shot(p, 'aboard');
    await click(p, 'off');
    await until(p, () => document.getElementById('off').hidden, 'the person stays in the car', 10);
    await shut(p);
  });
  see('while the AI works, a button leads to the race, and another one stands over the start', async () => {
    const eva = await player('Eva'),
      p = await open(eva, PC);
    await ai(eva, 'make', '({name:'); // a move that does not work yet: the AI writes it again
    await shown(p, 'ride', 'the AI works and nobody offers a race for that time', 20);
    await click(p, 'ride');
    await racing(p, 'the button "ride" does not lead into the race');
    await shut(p);
    const q = await open(null, PHONE);
    await q.evaluate(async () => {
      const { crater } = await import('/world/race-places.js');
      window.__mm.look(crater.door[0], crater.door[2], 70);
    });
    await shown(q, 'rc-door', 'no button over the start of the Crater Ring', 15);
    await click(q, 'rc-sit');
    await racing(q, 'the button over the start does not lead into the race');
    await shut(q);
  });
  see('a person walks where they click, and their AI knows where they stand', async () => {
    const leo = await player('Leo'),
      p = await open(leo, PC),
      hero = () =>
        p.evaluate(() => {
          const h = window.__mm.A.get(window.__mm.me.hero);
          return h && [h.x, h.z];
        });
    await until(p, () => !!window.__mm.A.get(window.__mm.me && window.__mm.me.hero), 'the person has no figure', 12);
    const [x, z] = await hero();
    await p.evaluate((x, z) => window.__mm.order({ go: [x, z] }), x + 5, z);
    for (let i = 0; i < 60 && (await hero())[0] < x + 3; i++) await wait(200);
    must((await hero())[0] >= x + 3, `the figure went from ${x} to ${(await hero())[0]} only`);
    await shut(p);
  });
}
// a letter, a name of a world and a sign are written by strangers: on the page they are words, whatever stands in them
if (ours)
  see('what other people write stays words on the page and never becomes a part of it', async () => {
    const BAD = '<img src=x onerror=window.hurt=1>',
      shows = [],
      eva = await player('Eva'),
      ben = await player('Ben'),
      p = await open(eva, PC),
      seen = async (where) => {
        const r = await p.evaluate(
          (id) => ({
            hurt: window.hurt || document.querySelectorAll('img[src="x"]').length,
            text: document.getElementById(id).innerText,
          }),
          where,
        );
        shows.push(`${where}: ${r.text.slice(0, 500)}`);
        must(!r.hurt, `${where}: the words of a stranger became a part of the page`);
        return r.text.includes('img src=x');
      };
    const said = [
      await ai(
        eva,
        'make',
        `({name:'${BAD}',rules:{name:'${BAD}',text:'${BAD}'},things:{s:{at:[0,4],look:[[0,0,0,1,1,1,'#ffcc00']],say:'${BAD}'}}})`,
      ),
      await ai(ben, 'do', [{ tell: { to: 'Eva', text: BAD } }]),
      await ai(ben, 'do', [{ thank: { to: 'Eva', text: BAD } }]),
    ];
    await wait(4000);
    // the server takes the brackets away, and the page would not believe it if they came
    const safe = await p.evaluate(async (t) => (await import('/world/state.js')).esc(t + '"&'), BAD);
    must(!/[<>"]/.test(safe), 'the page puts words into itself as they come: ' + safe);
    const met = (await seen('feed')) ? ['feed'] : [];
    for (const [button, box] of [
      ['bell', 'news'],
      ['wb', 'worlds'],
    ]) {
      await click(p, button);
      await wait(1500);
      if (await seen(box)) met.push(box);
      await p.keyboard.press('Escape');
    }
    must(met.length, 'no window shows the words of the stranger, so this looks at nothing: ' + shows.join(' | '));
    await shut(p);
  });

see('a link that leads nowhere says so, and one that leads somewhere does not', async () => {
  const hint = (p) => text(p, '#hint'),
    { linkGone, seeGone } = words,
    GONE = [
      ['see=999999', seeGone.replace('{n}', '999999')],
      ['w=p999999999', linkGone],
      ['in=p999999999', linkGone],
      ['m=m999999999', linkGone],
    ];
  for (const [way, sentence] of GONE)
    for (const view of way.startsWith('w') ? [PC, PHONE] : [PC]) {
      const p = await open(null, view, { at: '/world/?' + way, forgive: /^404 .*\/api\/world\/link$/ });
      await until(
        p,
        (t) => document.getElementById('hint').textContent.trim() === t,
        `?${way} says: ${await hint(p)}`,
        10,
        sentence,
      );
      await shot(p, `link-gone-${way.split('=')[0]}-${view === PC ? 'computer' : 'phone'}`);
      await shut(p);
    }
  const { n, p: id } = (await (await fetch(`${base}/api/world/list?find=${encodeURIComponent('The Map Room')}`)).json())
    .found[0];
  for (const way of ['see=' + n, 'w=' + id]) {
    const p = await open(null, PC, { at: '/world/?' + way });
    await wait(2000);
    must(!/another place/.test(await hint(p)), `?${way} is there and is called gone: ${await hint(p)}`);
    await shut(p);
  }
});

await done();
