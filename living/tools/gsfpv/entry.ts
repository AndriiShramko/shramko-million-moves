// What the world takes from the drone simulator ShramkoGSFPV (https://github.com/AndriiShramko/ShramkoGSFPV, MIT, by the same author):
// the model of the drone, the reading of radios and gamepads with the setup wizard, and the easy way to fly by keys, mouse and fingers.
// build.mjs makes living/client/gsfpv.js out of this file. Nothing is changed on the way: a repair of the model belongs into the simulator.
import { S, Sim, MODE_CHANNEL, SIM_CORE_VERSION, attitude, compileParams, hoverSolve, modeFromChannel } from '@gsfpv/sim-core';
import { ArmGate, ArmLatch, CalibrationWizard, RestWatch, knownProfile, mapFrame, profileArmLevel, profileInMode, profileStyle, profileToSave, radioSetsMode, recognise, sideOf, STICK_LAYOUT, knobsFrom, hidDisplayName } from '@gsfpv/input';
import { HidSource } from '@fly/devices/hid';
import { GamepadSource } from '@fly/devices/gamepad';
import { findSavedGamepad, findSavedHid } from '@fly/devices/reconnect';
import { recogniseSource } from '@fly/devices/known';
import { GameAssist, mouseToAim } from '@fly/play/game';
import { AutoArm } from '@fly/play/assist';
import { CentrePilot } from '@fly/play/centre-pilot';
import { GroundCache, groundClearance } from '@fly/play/ground';
import whoop from '@gsfpv/presets/meteor65pro-1s.json';
import cine from '@gsfpv/presets/pavo20pro-3s.json';
import five from '@gsfpv/presets/nazgulf5v3-6s.json';
import race from '@gsfpv/presets/machr5sport-6s.json';

declare const GSFPV_COMMIT: string;
declare const GSFPV_WORDS: Record<string, Record<string, string>>;

(globalThis as Record<string, unknown>).GSFPV = {
    commit: GSFPV_COMMIT, model: SIM_CORE_VERSION, words: GSFPV_WORDS, drones: { whoop, cine, five, race },
    S, Sim, MODE_CHANNEL, attitude, compileParams, hoverSolve, modeFromChannel,
    ArmGate, ArmLatch, CalibrationWizard, RestWatch, knownProfile, mapFrame, profileArmLevel, profileInMode, profileStyle, profileToSave, radioSetsMode, recognise, sideOf, STICK_LAYOUT, knobsFrom, hidDisplayName,
    HidSource, GamepadSource, findSavedHid, findSavedGamepad, recogniseSource,
    GameAssist, mouseToAim, AutoArm, CentrePilot, GroundCache, groundClearance,
};
