// The page of a gift, /world/?give=ID#key: the thing goes into the open code of the game from the person's own GitHub account.
import { API } from './net.js';
import { $, esc, here } from './state.js';
import { alone } from './windows.js';
import { WORDS as S } from './words.js';

async function givePage() {
  const id = new URLSearchParams(location.search).get('give');
  if (!id || !/^\w{1,24}$/.test(id) || !here.key) return;
  let g;
  try {
    const r = await fetch(
      API +
        'give?m=' +
        encodeURIComponent(id) +
        (/^[a-z0-9-]{1,40}$/.test(new URLSearchParams(location.search).get('as') || '')
          ? '&name=' + new URLSearchParams(location.search).get('as')
          : ''),
      { cache: 'no-store' },
    );
    if (!r.ok) return;
    g = await r.json();
  } catch (e) {
    return;
  }
  const list = (l) => '<ol>' + l.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ol>',
    put = async (t) => {
      try {
        await navigator.clipboard.writeText(t);
      } catch (e) {
        const a = document.createElement('textarea');
        a.value = t;
        document.body.append(a);
        a.select();
        document.execCommand('copy');
        a.remove();
      }
    };
  $('give-in').innerHTML =
    `<h2>${esc(S.say(g.problem ? 'gvHeadP' : 'gvHead', { title: g.title }))}</h2><p>${esc(S.say('gvBy', { name: g.by }))}${g.said ? ' ' + esc(S.say('gvSaid', { said: g.said })) : ''}</p><p><b>${esc(g.problem ? S.gvPublicText : g.said ? S.gvPublic : S.gvPublicCode)}</b></p><p>${esc(g.problem ? S.gvFree : S.gvLicence)}</p>` +
    `<div class="row"><button class="big hot" id="gv-have" type="button">${esc(S.gvHave)}</button><button class="big" id="gv-new" type="button">${esc(S.gvNew)}</button></div><p id="gv-s" role="status"></p>` +
    `<div id="gv-acc" hidden><h3>${esc(S.gvAccHead)}</h3>${list([S.gvAccA, S.gvAccB, S.gvAccC])}</div><h3>${esc(S.gvStepsHead)}</h3>${list([S.gvStepA, S.gvStepB, g.fits ? S.gvStepC : S.gvStepPaste, S.gvStepD, S.gvStepE, S.gvStepF])}<p class="dim">${esc(S.gvPass)}</p>`;
  alone('give');
  $('give').hidden = false;
  $('gv-have').onclick = async () => {
    if (!g.fits) await put(g.file);
    window.open(g.link, '_blank', 'noopener');
    $('gv-s').textContent = g.fits ? S.gvOpened : S.gvCopied;
  };
  $('gv-new').onclick = () => {
    window.open('https://github.com/signup', '_blank', 'noopener');
    $('gv-acc').hidden = false;
    $('gv-s').textContent = S.gvSignup;
  };
}

export { givePage };
