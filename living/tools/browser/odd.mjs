// What happens to people rarely, and then hurts: the line breaks, the phone is turned, there is no mouse, the language has long words.
//   node living/tools/browser/odd.mjs <address of a world> [folder for pictures]
import fs from 'node:fs';
import { PC, ai, done, must, open, player, see, shot, shut, until, wait } from './browser.mjs';

const LANG = new URL('../../client/lang/', import.meta.url),
  SMALL = { width: 360, height: 640, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  ACROSS = { ...SMALL, width: 740, height: 360, isLandscape: true };

// buttons that a person can not use: outside the picture, under something else, or with words that do not fit
const bad = (p) =>
  p.evaluate(() => {
    const out = [];
    for (const b of document.querySelectorAll('button')) {
      const r = b.getBoundingClientRect();
      if (!r.width || getComputedStyle(b).visibility === 'hidden') continue;
      const name = `#${b.id || b.className} "${b.textContent.trim().slice(0, 40)}"`,
        x = r.x + r.width / 2,
        y = r.y + r.height / 2,
        top = document.elementFromPoint(x, y);
      if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1)
        out.push(`${name} is outside`);
      else if (top && top !== b && !b.contains(top) && !top.contains(b))
        out.push(`${name} is under #${top.id || top.className}`);
      if (b.scrollWidth > b.clientWidth + 2) out.push(`${name}: the words are wider than the button`);
    }
    if (document.documentElement.scrollWidth > innerWidth + 1) out.push('the page can be pushed sideways');
    return out;
  });

see('the line breaks and comes back: the page goes on by itself and shows what was built meanwhile', async () => {
  const eva = await player('Eva'),
    p = await open(eva, PC, { forgive: /ERR_INTERNET_DISCONNECTED|Failed to fetch|NetworkError/ }),
    marks = () => p.evaluate(() => document.body.innerText.includes('Lantern'));
  await p.setOfflineMode(true);
  await wait(6000);
  await ai(
    eva,
    'make',
    "({name:'Lantern',things:{Lantern:{at:[0,4],look:[[0,0,0,1,3,1,'#ffcc00']],think(){return {label:'Lantern'}}}}})",
  );
  must(!(await marks()), 'the page shows something without a line, so this check looks at nothing');
  await p.setOfflineMode(false);
  await until(
    p,
    () => document.body.innerText.includes('Lantern'),
    'the page does not come back after the line was cut',
    40,
  );
  await shut(p);
});

see('a small phone, tall and across, turned while the page is open: every button can be reached', async () => {
  const p = await open(null, SMALL);
  for (const [n, view] of [
    ['tall', SMALL],
    ['across', ACROSS],
    ['tall again', SMALL],
  ]) {
    await p.setViewport(view);
    await wait(1500);
    await shot(p, 'phone-' + n.replace(' ', '-'));
    const l = await bad(p);
    must(!l.length, `${n}: ${l.join('; ')}`);
  }
  await shut(p);
});

see('without a mouse: the key Tab reaches every button of the page, Enter opens it, Escape closes it', async () => {
  const p = await open(null, PC),
    met = new Set(),
    blind = [];
  for (let i = 0; i < 40; i++) {
    await p.keyboard.press('Tab');
    const e = await p.evaluate(() => {
      const a = document.activeElement,
        s = getComputedStyle(a);
      return { id: a.id, seen: s.outlineStyle !== 'none' || s.boxShadow !== 'none' };
    });
    if (e.id && !met.has(e.id) && !e.seen) blind.push(e.id);
    met.add(e.id);
  }
  for (const id of ['ai', 'wb', 'fly', 'bell', 'lang']) must(met.has(id), `Tab never comes to #${id}`);
  must(!blind.length, 'one does not see where one is on: ' + blind.join(', '));
  for (const [button, box] of [
    ['ai', 'panel'],
    ['wb', 'worlds'],
    ['fly', 'hangar'],
  ]) {
    await p.focus('#' + button);
    await p.keyboard.press('Enter');
    await wait(700);
    must(await p.evaluate((b) => !document.getElementById(b).hidden, box), `Enter on #${button} does not open ${box}`);
    await p.keyboard.press('Escape');
    await wait(400);
    must(await p.evaluate((b) => document.getElementById(b).hidden, box), `Escape does not close ${box}`);
  }
  await shut(p);
});

// the languages whose short words are the longest: what fits there fits everywhere
const long = fs
  .readdirSync(LANG)
  .filter((f) => f.endsWith('.json'))
  .map((f) => {
    const words = Object.values(JSON.parse(fs.readFileSync(new URL(f, LANG), 'utf8'))).filter(
      (v) => typeof v === 'string' && v.length < 40,
    );
    return [f.slice(0, -5), words.reduce((n, v) => n + v.length, 0) / (words.length || 1)];
  })
  .sort((a, b) => b[1] - a[1])
  .slice(0, 3)
  .map(([l]) => l);
see(`the longest words (${long.join(', ')}) fit into the buttons of a small phone`, async () => {
  for (const lang of long) {
    const p = await open(null, SMALL, { lang });
    must((await p.evaluate(() => document.documentElement.lang)) === lang, `the page does not speak ${lang}`);
    await shot(p, 'long-' + lang);
    let l = await bad(p);
    must(!l.length, `${lang}: ${l.join('; ')}`);
    // players translate the page into their own language, and nobody looks at each: a word that is a third longer has to fit as well
    await p.evaluate(() => {
      for (const b of document.querySelectorAll('button')) {
        const t = b.textContent.trim();
        if (t.length > 3 && b.getClientRects().length) b.append(t.slice(0, Math.ceil(t.length / 3)));
      }
    });
    await wait(300);
    await shot(p, 'longer-' + lang);
    l = await bad(p);
    must(!l.length, `${lang} and a third longer: ${l.join('; ')}`);
    await p.evaluate(() => document.getElementById('fly').click());
    await wait(900);
    l = (await bad(p)).filter((x) => /wider|sideways/.test(x));
    must(!l.length, `${lang}, the window to fly: ${l.join('; ')}`);
    await shut(p);
  }
});

await done();
