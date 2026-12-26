// What there is to set for a pilot: the groups, what the world does in another way than the simulator, what goes with which hands, the keys.
const GROUPS = [
  ['fly', 'flight.mode level.angleLimitDeg level.strength level.horizonStrength input.gameSpeed'],
  ['rates', 'tune.rates tune.throttle tune.pid'],
  [
    'cam',
    'camera.uptiltDeg camera.levelDeg camera.handsDeg camera.fovDeg camera.fpvLink camera.linkVideoMs camera.linkControlMs screen.noise',
  ],
  [
    'drone',
    'physics.twr physics.tauMs physics.dragScale physics.ductDrag physics.propInertia physics.propWash physics.idlePct drone.payload battery.drain battery.refill physics.gravity physics.gravityMode',
  ],
  ['wind', 'wind.mode wind.fromDeg wind.speed wind.gust'],
  [
    'crash',
    'crash.brake crash.enabled physics.vCrash physics.vCrashGround respawn.auto respawn.delayS respawn.target respawn.rewindS respawn.unstuck',
  ],
  [
    'sticks',
    'input.thumbs input.stickMode input.throttleStyle input.deadband input.mouseSensitivity input.mouseInvertY',
  ],
  [
    'screen',
    'screen.big screen.mode screen.speed screen.coins screen.lap screen.goal screen.names screen.tips screen.units crosshair.shape crosshair.size crosshair.color crosshair.opacity',
  ],
  ['sound', 'sound.motors sound.volume'],
].map(([n, l]) => [n, l.split(' ')]);
const num = (min, max, step, first, unit) => ({
    type: 'number',
    scope: 'global',
    min,
    max,
    step,
    default: first,
    unit,
  }),
  yes = (first) => ({ type: 'bool', scope: 'global', default: first });
// how far the camera looks up. In acro the drone leans far forward, so there it is the angle of the simulator; held level it leans less, and under
// keys and fingers the camera hangs in a gimbal
const angle = (min, max, first) => ({ type: 'number', scope: 'drone', min, max, step: 1, default: first, unit: 'deg' });
const OURS = {
  'camera.levelDeg': angle(0, 50, { preset: 'camera_uptilt_deg', scale: 0.4, fallback: 8 }),
  'camera.handsDeg': angle(-60, 30, 0),
  'screen.noise': num(0, 100, 5, 0, 'pct'),
  'battery.drain': yes(false), // with a radio another first value: RADIO
  'crash.brake': yes(true),
  'input.deadband': num(0, 25, 1, 0, 'pct'),
  'input.thumbs': yes(false),
  'screen.big': yes(false),
  'screen.mode': yes(true),
  'screen.speed': yes(true),
  'screen.coins': yes(true),
  'screen.lap': yes(true),
  'screen.goal': yes(true),
  'screen.names': yes(true),
  'screen.tips': yes(true),
  'screen.units': { type: 'enum', scope: 'global', options: ['metric', 'imperial'], default: 'metric' },
};
// where the world begins with another value than the simulator, or offers less of it
const OTHER = {
  'wind.mode': { options: ['off', 'custom'], default: 'off', scope: 'global' },
  'wind.fromDeg': { scope: 'global' },
  'wind.speed': { scope: 'global' },
  'wind.gust': { scope: 'global' },
  'respawn.delayS': { default: 1.5 },
  'respawn.rewindS': { default: 2 },
  'battery.refill': { default: 'respawn' },
  'crosshair.shape': { default: 'dot' },
  'crosshair.color': { default: 'white' },
  'crosshair.size': { default: 1 },
  'sound.volume': { default: 50 },
};
// who flies with a radio finds here what the simulator does: a battery that runs down and is full again at the start
const RADIO = { 'battery.drain': true, 'battery.refill': 'start' };
// these were settings of the flight before, and stay where they were kept
const FIELD = { 'flight.mode': 'mode', 'input.gameSpeed': 'speed', 'input.stickMode': 'sticks' };
// the hands, the eyes, the ears and the computer of a pilot do not travel with a profile
const HIS = (id) => /^(input\.(?!gameSpeed)|sound\.|screen\.(units|big)$)/.test(id);
// what does its work only with one way of steering; all the rest works with every way
const WITH = [
  [
    'radio',
    /^(flight\.mode|level\.|tune\.|camera\.(uptilt|level|fpvLink|link)|input\.(stickMode|throttleStyle|deadband))/,
  ],
  ['keys', /^input\.mouse/],
  ['touch', /^input\.thumbs/],
  ['hands', /^(crash\.brake|camera\.hands)/],
];
// the few that most people look for, by the way they steer: they stand first and open
const OFTEN = {
  keys: ['input.gameSpeed', 'crash.brake', 'crash.enabled', 'input.mouseSensitivity', 'screen.big', 'sound.motors'],
  touch: ['input.gameSpeed', 'crash.brake', 'crash.enabled', 'input.thumbs', 'screen.big', 'sound.motors'],
  radio: ['flight.mode', 'camera.uptiltDeg', 'camera.levelDeg', 'camera.fovDeg', 'crash.enabled', 'screen.big'],
};
// whoever changes the drone itself or its air flies an own build: such laps stand in a table of their own
const BUILD = [
  'physics.twr',
  'physics.tauMs',
  'physics.dragScale',
  'physics.ductDrag',
  'physics.propInertia',
  'physics.propWash',
  'physics.idlePct',
  'physics.gravity',
  'physics.gravityMode',
  'physics.vCrash',
  'physics.vCrashGround',
  'crash.enabled',
  'drone.payload',
  'wind.mode',
];
// the first key of every action; the arrows and the right Shift do the same as before beside them. F, G, Esc and Tab have their fixed work
const KEYS = {
    fwd: 'KeyW',
    back: 'KeyS',
    left: 'KeyA',
    right: 'KeyD',
    up: 'Space',
    down: 'ShiftLeft',
    tl: 'KeyQ',
    tr: 'KeyE',
    home: 'KeyR',
    view: 'KeyV',
    mode: 'KeyM',
    camUp: 'Equal',
    camDown: 'Minus',
    pause: 'KeyP',
    sound: 'KeyN',
    start: 'KeyT',
    hud: 'KeyH',
    throttle: 'KeyJ',
  },
  FIXED = [
    'KeyF',
    'KeyG',
    'Escape',
    'Tab',
    'ArrowUp',
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight',
    'ShiftRight',
    'F5',
    'F11',
    'F12',
  ];

export { BUILD, FIELD, FIXED, GROUPS, HIS, KEYS, OFTEN, OTHER, OURS, RADIO, WITH };
