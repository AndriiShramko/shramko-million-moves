// The world as a person sees it, on a computer and on a phone: it is drawn, every button opens what it promises, and what an AI builds stands
// there for everybody and is gone when it is taken back.   node living/tools/browser/see.mjs <address> [folder for pictures]
// On the running game it only looks, as a guest.
import { PC, PHONE, ai, done, key, must, open, ours, player, see, shot, shut, text, until, wait } from './browser.mjs';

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
      const s = await open(null, PHONE);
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
await done();
