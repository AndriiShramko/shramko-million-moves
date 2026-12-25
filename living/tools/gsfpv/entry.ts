// What the world takes from the drone simulator ShramkoGSFPV (https://github.com/AndriiShramko/ShramkoGSFPV, MIT, by the same author):
// the model of the drone, the reading of radios and gamepads with the setup wizard, the easy way to fly by keys, mouse and fingers, and what a
// pilot can set: the definitions with their ranges and defaults, the rates editor, the switches of a radio and the delay of a video link.
// build.mjs makes living/client/gsfpv.js out of this file. Nothing is changed on the way: a repair of the model belongs into the simulator.
import { S, Sim, Runner, MODE_CHANNEL, SIM_CORE_VERSION, attitude, compileParams, hoverSolve, modeFromChannel, RATE_AXES, RATE_FIELDS, RATE_LIMIT_MIN, RATE_LIMIT_MAX, shownText, readField, readRateLimit, withField, fullStickRates, curveSamples, fitRates, ratesCli, copyRates, throttleCurve, parseBetaflightDiff } from '@gsfpv/sim-core';
import { ArmGate, ArmLatch, CalibrationWizard, RestWatch, knownProfile, mapFrame, profileArmLevel, profileInMode, profileStyle, profileToSave, radioSetsMode, recognise, sideOf, STICK_LAYOUT, knobsFrom, hidDisplayName, ModeSwitchDetector, SwitchActionWatch, assignRange, bandOf, channelUs, fnOn, copySwitches, defaultSwitchModes, importOver, inputName, modeInput, modePositions, readChannelTable, readSwitches, setModePositions, switchesFromBetaflight, switchesFromProfile, tablePairs, validModeSwitch, validSwitchInput } from '@gsfpv/input';
import { HidSource } from '@fly/devices/hid';
import { GamepadSource } from '@fly/devices/gamepad';
import { findSavedGamepad, findSavedHid } from '@fly/devices/reconnect';
import { recogniseSource } from '@fly/devices/known';
import { DjiSteps, DjiWatch, grantedDji } from '@fly/devices/dji-connect';
import { DjiRc2Device, findSavedRc2, namesRc2, onRadioLost, tellWhenLost } from '@fly/devices/dji-rc2-source';
import { chooseDji, lookAt, reportText, shownName, usbApi } from '@fly/devices/usb-look';
import { RC_SETUP, setupFacts, systemOf, udevLine } from '@fly/devices/rc-setup';
import { GameAssist, mouseToAim } from '@fly/play/game';
import { AutoArm } from '@fly/play/assist';
import { CentrePilot } from '@fly/play/centre-pilot';
import { RestFirst } from '@fly/play/lesson-pilot';
import { GroundCache, groundClearance } from '@fly/play/ground';
import { SimClock } from '@fly/simclock';
import { LINK_PRESETS, PoseDelay, latencyOfLink } from '@fly/session/latency';
import { PAYLOADS } from '@fly/drones3d/payloads';
import { CRASH_DEFS } from '@gsfpv/defs/crash';
import { FLIGHT_DEFS } from '@gsfpv/defs/flight';
import { CAMERA_DEFS } from '@gsfpv/defs/camera';
import { CROSSHAIR_DEFS } from '@gsfpv/defs/crosshair';
import { DRONE_DEFS } from '@gsfpv/defs/drone';
import { INPUT_DEFS } from '@gsfpv/defs/input';
import { PLAY_DEFS } from '@gsfpv/defs/play';
import { SOUND_DEFS } from '@gsfpv/defs/sound';
import { TUNE_DEFS } from '@gsfpv/defs/tune';
import { WIND_DEFS } from '@gsfpv/defs/wind';
import whoop from '@gsfpv/presets/meteor65pro-1s.json';
import cine from '@gsfpv/presets/pavo20pro-3s.json';
import five from '@gsfpv/presets/nazgulf5v3-6s.json';
import race from '@gsfpv/presets/machr5sport-6s.json';
import air65 from '@gsfpv/presets/air65-1s.json';
import air65champ from '@gsfpv/presets/air65champ-1s.json';
import air65iichamp from '@gsfpv/presets/air65iichamp-1s.json';
import pavopico from '@gsfpv/presets/pavopico-2s.json';
import pavo20pro2 from '@gsfpv/presets/pavo20pro2-3s.json';
import pavo20pro24s from '@gsfpv/presets/pavo20pro2-4s.json';
import taurusx8 from '@gsfpv/presets/taurusx8-komodo-6s.json';

declare const GSFPV_COMMIT: string;
declare const GSFPV_WORDS: Record<string, Record<string, string>>;
declare const GSFPV_TEXTS: Record<string, Record<string, string>>;
declare const GSFPV_TAKEN: string[];

const all = [...FLIGHT_DEFS, ...CRASH_DEFS, ...CAMERA_DEFS, ...CROSSHAIR_DEFS, ...DRONE_DEFS, ...INPUT_DEFS, ...PLAY_DEFS, ...SOUND_DEFS, ...TUNE_DEFS, ...WIND_DEFS], defs: Record<string, unknown> = {};
for (const id of GSFPV_TAKEN) defs[id] = all.find((d) => d.id === id);

(globalThis as Record<string, unknown>).GSFPV = {
    commit: GSFPV_COMMIT, model: SIM_CORE_VERSION, words: GSFPV_WORDS, texts: GSFPV_TEXTS, defs,
    drones: { whoop, cine, five, race, air65, air65champ, air65iichamp, pavopico, pavo20pro2, pavo20pro24s, taurusx8 },
    S, Sim, Runner, SimClock, MODE_CHANNEL, attitude, compileParams, hoverSolve, modeFromChannel,
    ArmGate, ArmLatch, CalibrationWizard, RestWatch, knownProfile, mapFrame, profileArmLevel, profileInMode, profileStyle, profileToSave, radioSetsMode, recognise, sideOf, STICK_LAYOUT, knobsFrom, hidDisplayName,
    HidSource, GamepadSource, findSavedHid, findSavedGamepad, recogniseSource,
    GameAssist, mouseToAim, AutoArm, CentrePilot, RestFirst, GroundCache, groundClearance,
    RATE_AXES, RATE_FIELDS, RATE_LIMIT_MIN, RATE_LIMIT_MAX, shownText, readField, readRateLimit, withField, fullStickRates, curveSamples, fitRates, ratesCli, copyRates, throttleCurve, parseBetaflightDiff,
    ModeSwitchDetector, SwitchActionWatch, assignRange, bandOf, channelUs, fnOn, copySwitches, defaultSwitchModes, importOver, inputName, modeInput, modePositions, readChannelTable, readSwitches, setModePositions, switchesFromBetaflight, switchesFromProfile, tablePairs, validModeSwitch, validSwitchInput,
    DjiRc2Device, DjiSteps, DjiWatch, grantedDji, findSavedRc2, namesRc2, onRadioLost, tellWhenLost, chooseDji, lookAt, reportText, shownName, usbApi, RC_SETUP, setupFacts, systemOf, udevLine,
    LINK_PRESETS, PoseDelay, latencyOfLink, PAYLOADS,
};
