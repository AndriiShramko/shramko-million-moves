// Racing: a car on the Crater Ring, or whatever a player has made a course for: a boat, a ship between the stars. This file puts the parts together
// (race-*.js) and draws one picture after the other; what the page and the drones ask for is what MMRace gives back. ribbon.js: the road and the model;
// karting.js and arena.js: the Crater; course.js and stage.js: the courses of players. The server is told what was pressed, drives the same car once more, judges laps and
// coins and says where the others are (../server/race.js). Virtual drivers follow from the clock alone, on every page alike.
// Racing changes nothing in anybody's world. The page looks from here while race.on.
import { drive, mends, reset } from './race-drive.js';
import { readyHands, u, wish } from './race-hands.js';
import { hud, ready, readyHud } from './race-hud.js';
import { again, clock, send, sending, sentAt } from './race-net.js';
import { cars, live, others, shown } from './race-others.js';
import { arena, best, crater, pl, pose, readyPlaces, world } from './race-places.js';
import { go, invited, land, led, pause, readySeat, resume, take } from './race-seat.js';
import { hum } from './race-sound.js';
import { near, readyStart, sit, tap } from './race-start.js';
import { app, clamp, eye, lend, race, scene, target } from './race-state.js';
import { camera, LOOKS, looks, pace, readyView, spirit } from './race-view.js';
import * as W from './ribbon.js';
import * as stage from './stage.js';

// called by the page for every picture, before it is drawn. seen: the ground is in sight
function frame(now, dt, seen) {
  if (race.on) {
    wish(now, dt);
    if (!race.paused && race.c) {
      drive(now, dt);
      const w = world([race.c.x, 0, race.c.z]);
      target.set(clamp(w[0], 4, app.EDGE - 4), 0, clamp(w[2], 4, app.EDGE - 4));
      pose(
        pl,
        race.mine,
        race.c.x,
        race.c.y + race.c.up,
        race.c.z,
        race.c.yaw,
        race.c.air
          ? clamp(race.c.vy * 0.03, -0.3, 0.3)
          : race.c.sl * Math.sign(Math.sin(race.c.yaw) * race.c.tx - Math.cos(race.c.yaw) * race.c.tz || 1) +
              race.c.vu / Math.max(8, W.speed(race.c)),
        race.c.vx * Math.sin(race.c.yaw) - race.c.vz * Math.cos(race.c.yaw),
        u.steer,
        race.c.slide,
        dt,
      );
      if (race.mine.userData.sh) race.mine.userData.sh.visible = !race.c.air;
    }
    camera(now, dt);
    pace(now);
    const f = LOOKS[looks][3];
    scene.fog.near = f * 0.35;
    scene.fog.far = f;
    if (!sending && !race.away && now - sentAt >= (race.paused ? 1000 : 100)) send(now);
    hum(race.paused || race.st === 'wait' ? 0 : 1);
  }
  const e = race.on ? eye.position : app.fly.on ? app.fly.eye.position : app.cam.position,
    own1 = race.on && pl !== crater ? pl : null;
  crater.near = arena.frame(now, race.on || seen, e, app.fly.on, app.fly.goal);
  stage.frame(now, (lv) => (race.on || app.fly.on ? lv >= 0 : app.vis(lv)), e, app.fly.on, app.fly.goal, own1);
  others(now, dt);
  if (race.on) {
    spirit(now, dt);
    hud(now);
  } else sit(now);
}

export function MMRace(pages) {
  lend(pages);
  readyPlaces();
  readyHands();
  readyView();
  readyHud();
  readyStart();
  readySeat();
  return {
    get on() {
      return race.on;
    },
    go,
    led,
    eye,
    frame,
    live,
    take,
    land,
    tap,
    ready,
    invited,
    near,
    get state() {
      return {
        st: race.st,
        c: race.c,
        g: race.g,
        heat: race.heat,
        slot: race.slot,
        cars,
        arena,
        stage,
        pl,
        best,
        times: race.times,
        res: race.res,
        looks,
        sum: race.sum,
        by: race.by,
        u,
        me: race.me,
        paused: race.paused,
        shown,
        clock,
        full: race.full,
        mends,
        grabbed: race.grabbed,
        unsaid: race.log.length,
      };
    },
    reset,
    again,
    pause,
    resume,
  };
}
