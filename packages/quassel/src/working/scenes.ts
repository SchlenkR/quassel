import { basicScenes } from "./basicScenes";
import type { ActivityScene } from "./kit";
import { motionScenes } from "./motionScenes";
import { objectScenes } from "./objectScenes";
import { playfulScenes } from "./playfulScenes";

type Repeat = readonly [from: number, to: number, times: number];

/** Parts of short scenes that start and end on the same picture and play again. */
const REPEATS: Record<string, Repeat> = {
  golf: [0.467, 0.692, 1],
  seesaw: [0.417, 0.667, 1],
  yoyo: [0.242, 0.642, 1],
  trampoline: [0.583, 0.833, 1],
  bubbleGum: [0.033, 0.958, 1],
  hop: [0.033, 0.942, 2],
  split: [0.042, 0.958, 1],
  blink: [0.250, 0.683, 4],
  stroll: [0.033, 0.958, 1],
  semicolon: [0.033, 0.958, 1],
  caret: [0.150, 0.517, 1],
  braces: [0.258, 0.592, 2],
  eye: [0.708, 0.808, 2],
  moon: [0.250, 0.750, 1],
  planet: [0.192, 0.692, 1],
  gear: [0.292, 0.717, 1],
  shapes: [0.033, 0.958, 1],
  bolt: [0.167, 0.608, 3],
  sparks: [0.033, 0.958, 1],
  drop: [0.033, 0.958, 1],
  heartbeat: [0.033, 0.958, 1],
  loop: [0.033, 0.958, 1],
  equalizer: [0.350, 0.533, 3],
  paperPlane: [0.125, 0.875, 1],
  pinball: [0.192, 0.842, 1],
  hulaHoop: [0.167, 0.392, 1],
  clock: [0.450, 0.633, 1],
  drum: [0.333, 0.575, 1],
  rebound: [0.033, 0.958, 1],
  pulley: [0.342, 0.758, 1],
  rocket: [0.075, 0.958, 1],
  tapeMeasure: [0.158, 0.783, 1],
  hammer: [0.308, 0.492, 2],
  clapperboard: [0.033, 0.958, 1],
  camera: [0.450, 0.742, 2],
  book: [0.133, 0.525, 1],
  wastebasket: [0.392, 0.608, 1],
  trombone: [0.417, 0.583, 2],
  pancake: [0.367, 0.542, 2],
  toast: [0.033, 0.958, 1],
  cookie: [0.033, 0.958, 1],
  scales: [0.225, 0.667, 1],
  wateringCan: [0.158, 0.825, 1],
  crab: [0.383, 0.583, 2],
  woodpecker: [0.308, 0.475, 2],
  spider: [0.042, 0.950, 1],
  windsock: [0.150, 0.592, 1],
  volcano: [0.200, 0.342, 2],
};

function repeat(scene: ActivityScene, [from, to, times]: Repeat): ActivityScene {
  const extra = (to - from) * times;
  return {
    seconds: scene.seconds * (1 + extra),
    draw(pen, progress) {
      const position = progress * (1 + extra);
      if (position < to) scene.draw(pen, position);
      else if (position < to + extra) scene.draw(pen, from + (position - to) % (to - from));
      else scene.draw(pen, position - extra);
    },
  };
}

const single: Record<string, ActivityScene> = { ...basicScenes, ...motionScenes, ...playfulScenes, ...objectScenes };

/** The built-in scenes of the activity indicator. */
export const activityScenes: Record<string, ActivityScene> = Object.fromEntries(Object.entries(single)
  .map(([name, scene]) => [name, REPEATS[name] ? repeat(scene, REPEATS[name]) : scene]));
