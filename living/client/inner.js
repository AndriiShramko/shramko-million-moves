// The way into an inner world and out of it. The page never decides where its person is: every answer of the server says it (live.js), whoever opened
// the way, this button or the chat of the person, and settle() takes the page there.
import { learn as beyond } from './beyond.js';
import { far, paint } from './ground.js';
import { arrived, mine } from './me.js';
import { get, own, post } from './net.js';
import { inside, placeName } from './place.js';
import { colour } from './soil.js';
import { $, CH, here } from './state.js';
import { THREE as T } from './three.js';
import { toast } from './windows.js';
import { WORDS as S } from './words.js';

const GRASS = far.material.color.clone();
const tint = () =>
  here.place ? far.material.color.copy(new T.Color(colour()).convertSRGBToLinear()) : far.material.color.copy(GRASS);

// what the server says about the inner world this page is in; its law may have changed the colour of the ground
function learn(p) {
  if (!here.place || !p || p.id !== here.place.id) return;
  const look = () => JSON.stringify(here.place.world),
    was = look();
  Object.assign(here.place, {
    name: p.name,
    empty: !!p.empty,
    towns: p.towns,
    splat: p.splat,
    elsewhere: p.elsewhere,
    world: p.world ? own(p.world) : null,
  });
  beyond(p.elsewhere);
  if (look() === was) return;
  tint();
  for (const ch of CH.values()) paint(ch);
}
// the person stands in another place now ('' is the common land): whoever flies, drives or races lands first, then the eye goes to the person.
// false: they have already gone on, the next answer says where
async function settle(id) {
  const p = id ? (await get('map?l=-1:0')).place : null;
  if (id && (!p || p.id !== id)) return false;
  if (here.RC.on) here.RC.land();
  if (p) p.world = p.world ? own(p.world) : null;
  here.F.enter(p ? inside(p) : undefined);
  here.place = p;
  beyond(p ? p.elsewhere : null);
  here.F.live([]);
  here.RC.live(undefined);
  tint();
  await mine();
  if (here.me) arrived(here.me);
  return true;
}
// a tap: the server moves the person, and the next answer brings the page after them. false: it said no, and why stands on the page
async function go(where) {
  try {
    await post('inside', where);
    return true;
  } catch (e) {
    toast(S['iw_' + e.message] || S.lost, 6000);
    return false;
  }
}
const out = async () => !here.place || go({ out: 1 });

const B = $('inner');
B.onclick = async () => {
  B.disabled = true;
  await go(here.place ? { out: 1 } : { in: B.dataset.to || here.me.id });
  B.disabled = false;
};

export { go, learn, out, placeName, settle };
