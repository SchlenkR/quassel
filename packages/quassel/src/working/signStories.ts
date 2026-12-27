import { abs, between, clamp, cos, curve, ease, floor, linear, max, min, mix, PI, R, sin, turned, type ActivityScene, type Point } from "./kit";
import { beat, each, hold, outline, polygon, range, sides, story, stroke, teeth, track } from "./stage";

const SOS = [[0, 1], [2, 1], [4, 1], [8, 3], [12, 3], [16, 3], [22, 1], [24, 1], [26, 1]] as const;
const SOS_UNITS = 27;
const HEARTBEATS = [
  [0, 0], [4, 0], [6, -1.6], [8, 0], [9, 1.2], [11, -3.6], [13, 2.6], [14.5, 0], [19, 0], [21, -1.6], [23, 0], [24, 1.4], [26.2, -4.9], [28.6, 4.4], [30.2, 0],
  [34, 0], [35.4, -2.6], [36.8, 1.8], [38, 0], [44, 0],
] as const;
const BRACE: Point[] = [[3.2, -5.4], [1.7, -5], [1.4, -4], [1.4, -1.6], [0, 0], [1.4, 1.6], [1.4, 4], [1.7, 5], [3.2, 5.4]];
const PAPER_PLANE: Point[] = [[7, 0], [-5, -4.6], [-2.6, 0], [-5, 4.6]];
const FORMS: ((angle: number) => number)[] = [
  () => 0.9,
  (angle) => polygon(3, angle) * 1.34,
  (angle) => polygon(4, angle) * 1.2,
  (angle) => polygon(5, angle) * 1.12,
  (angle) => 1 + 0.28 * cos(angle * 5),
  () => 0.9,
];
const TURNS = [2.1, -1.6, 1.3, -1.2, 2];
const MORPHS = [0.5, 1.5, 2.5, 3.5, 4.6];

/** Straight, a loop, a climb, a turn and the long glide home. */
const flight = (v: number): Point => {
  if (v < 0.17) return [mix(8, 28, v / 0.17), mix(12, 15, ease(v / 0.17))];
  if (v < 0.41) {
    const angle = PI / 2 - (v - 0.17) / 0.24 * 2 * PI;
    return [28 + 6.5 * cos(angle), 12 + 3 * sin(angle)];
  }
  if (v < 0.6) return [mix(28, 49, (v - 0.41) / 0.19), mix(15, 12.5, ease((v - 0.41) / 0.19))];
  if (v < 0.67) {
    const angle = PI / 2 - (v - 0.6) / 0.07 * PI;
    return [49 + 3 * cos(angle), 10.5 + 2 * sin(angle)];
  }
  return [mix(49, 8, (v - 0.67) / 0.33), mix(8.5, 12, ease((v - 0.67) / 0.33))];
};

/** Scenes of dots, lines and small signs. */
export const signStories: Record<string, ActivityScene> = {
  blink: story(5.2, (p, t) => {
    const lids = max(beat(t, 0.8, 1.15), beat(t, 1.95, 2.13), beat(t, 2.2, 2.38), beat(t, 3.15, 3.35), 0.7 * hold(t, 4, 4.2, 4.5, 4.7));
    p.ball(8 + 5 * hold(t, 2.65, 2.9, 3.6, 3.85), 12, R, 1 + 0.2 * lids, 1 - 0.86 * lids);
  }),
  glide: story(5.6, (p, t) => {
    const at = (time: number) => track(time, [[0.3, 8], [1.4, 22], [1.8, 22], [2.9, 48], [3.4, 48], [5.1, 8]])[0];
    const speed = min(1, abs(at(t + 0.03) - at(t - 0.03)) / 2.4);
    p.ball(at(t), 12, R, 1 + 0.6 * speed, 1 - 0.22 * speed);
  }),
  hop: story(5.4, (p, t) => {
    const hops = [[0.5, 0.85, 1.8], [0.95, 1.4, 3.2], [1.5, 2.1, 5.6], [2.1, 2.5, 2.6], [2.5, 2.75, 1], [3.5, 4.3, 7.3], [4.3, 4.65, 1.8]];
    const height = hops.reduce((sum, [from, to, top]) => sum + top * beat(t, from, to), 0);
    const crouch = hold(t, 2.95, 3.3, 3.42, 3.52);
    const landing = hops.reduce((most, [, to]) => max(most, 1 - abs(t - to) / 0.07), 0);
    const squash = 1 + 0.4 * crouch + 0.3 * landing;
    p.ball(8, 15.6 + crouch * 0.8 - height, R, squash, 1 / squash);
  }),
  stroll: story(5.8, (p, t) => {
    const [x] = track(t, [[0.3, 8], [1.8, 30.86], [2.5, 30.86], [3.5, 48], [3.9, 48], [5.2, 8]]);
    const step = t < 3.9 ? abs(sin((x - 8) / 5.715 * PI)) * 3 : 0;
    p.ball(x, 13.4 - step - 1.8 * beat(t, 1.95, 2.2) - 4 * beat(t, 3.52, 3.88));
  }),
  spinner: story(5.2, (p, t) => {
    const closing = between(t, 2.7, 4.5);
    const from = 2.6 * t - PI / 2 + 5 * closing;
    p.ring(9, 12, 4.7, 4.7, 0, { width: 1.8, opacity: 0.22 });
    p.ring(9, 12, 4.7, 4.7, 1, { width: 1.8, from, to: from + 0.5 + 5 * (between(t, 0.5, 2.5) - closing) });
    p.ball(9, 12, 0);
  }),
  caret: story(5.8, (p, t) => {
    const typed = floor(track(t, [[1, 0], [1.6, 3], [1.8, 4], [2.6, 9], [2.8, 10], [3.1, 12], [4.1, 12], [4.8, 0]], false)[0]);
    for (const [start, length] of [[0, 3], [4, 5], [10, 2]]) {
      const letters = clamp((typed - start) / length) * length;
      if (letters > 0) p.bar(6 + (start + letters / 2) * 2.7, 12, letters * 2.7, 2.4, 0);
    }
    const x = 8 + typed * 2.7;
    const hidden = (t > 0.55 && t < 0.8) || (t > 3.4 && t < 3.7);
    if (!hidden) p.bar(x, 12, 1.9, 12.6, 1);
    p.ball(x, 12, 0);
  }),
  shapes: story(6, (p, t) => {
    const index = max(0, MORPHS.filter((start) => t >= start).length - 1);
    const v = between(t, MORPHS[index], MORPHS[index] + 0.55);
    const angle = MORPHS.reduce((sum, start, turn) => sum + between(t, start, start + 0.55) * TURNS[turn], -PI / 2);
    p.shape(turned(outline(4.6, (at) => mix(FORMS[index](at), FORMS[index + 1](at), v)), 9, 12, angle), 1);
    p.ball(9, 12, 0);
  }),
  tide: story(5.6, (p, t) => {
    const [crest, width] = track(t, [[0.3, -2, 1], [2.1, 6.4, 1.1], [2.6, 7, 1.5], [4.9, -3.5, 2.2]]);
    for (const index of each(7)) {
      const size = Math.exp(-(((index - crest) / width) ** 2));
      if (index === 0) p.ball(8, 12, 1 + 1.8 * size, 1, 1, size);
      else p.dot(8 + index * 6.4, 12, 1 + 1.8 * size, size);
    }
  }),
  wave: story(5.8, (p, t) => {
    const strength = sin(t / 5.8 * PI) ** 2;
    for (const index of each(5)) {
      const height = sin(t * 4.4 - index * 0.85) * strength;
      if (index === 0) p.ball(8, 12 + height * 4.4, 2.3, 1, 1, max(0, -height));
      else p.dot(8 + index * 8, 12 + height * 4.4, 2.3, max(0, -height));
    }
  }),
  orbit: story(5.8, (p, t) => {
    const near = 1 - between(t, 2, 4.3);
    const angle = 1.5 * t + 0.6 * t * t;
    const center = 8 + 13 * hold(t, 0.3, 1.2, 4.7, 5.4);
    const reach = 13 * between(t, 0.3, 1.2) * near;
    for (const side of sin(angle) > 0 ? [-1, 1] : [1, -1]) {
      const depth = sin(angle) * side * near;
      const x = center + cos(angle) * side * reach;
      if (side > 0) p.ball(x, 12 + depth * 3.4, R + depth * 0.7 + 1.3 * beat(t, 4.2, 4.7));
      else p.dot(x, 12 + depth * 3.4, (R + depth * 0.7) * (1 - between(t, 4.1, 4.3)), 0.1);
    }
  }),
  split: story(5.8, (p, t) => {
    for (const index of [3, 2, 1, 0]) {
      const pair = index < 2 ? 0 : 20;
      const [x] = track(t, [[0.4, 0], [1.1, pair], [1.7, pair], [2.4, index * 10], [3, index * 10], [3.5, [0, 15, 15, 30][index]], [3.7, [0, 15, 15, 30][index]], [4.2, 15], [4.5, 15], [5.3, 0]]);
      const radius = R - 0.6 * hold(t, 0.4, 2.4, 3.1, 4.2);
      if (index === 0) p.ball(8 + x, 12, radius + 1.2 * beat(t, 4.1, 4.5));
      else p.dot(8 + x, 12, radius, 1);
    }
  }),
  cradle: story(6, (p, t) => {
    const swing = t < 0.95 ? -between(t, 0.35, 0.9) : -cos((t - 0.95) * 4.3) * Math.exp((0.95 - t) * 0.42) * (1 - between(t, 4.9, 5.5));
    for (const index of each(5)) {
      const angle = 1.05 * (index === 0 ? max(0, -swing) : index === 4 ? max(0, swing) : 0);
      const x = 15 + index * 5 + (index ? 1 : -1) * sin(angle) * 10;
      const y = 14.6 - (1 - cos(angle)) * 13;
      if (index === 0) p.ball(x, y, 2.4, 1, 1, angle > 0.03 ? 1 : 0.2);
      else p.dot(x, y, 2.4, angle > 0.03 ? 1 : 0);
    }
  }),
  leapfrog: story(6, (p, t) => {
    const leaps = [[0, 0.5, 1.15], [1, 1.25, 1.85], [2, 1.95, 2.5], [0, 2.55, 3.05]];
    const cheer = 3.4 * beat(t, 3.2, 3.6);
    const back = 28 * between(t, 3.9, 5.3);
    for (const index of [2, 1, 0]) {
      const own = leaps.filter(([frog]) => frog === index);
      const x = 8 + index * 7 + own.reduce((sum, [, from, to]) => sum + 21 * between(t, from, to), 0) - back;
      const y = 15.2 - own.reduce((sum, [, from, to]) => sum + 7.2 * sin(between(t, from, to) * PI), 0) - cheer;
      if (index === 0) p.ball(x, y, 2.5);
      else p.dot(x, y, 2.5, y < 14.5 - cheer ? 1 : 0);
    }
  }),
  juggle: story(6, (p, t) => {
    const throws = [
      [[0.5, 1.15, 5], [1.55, 2.15, 6.5], [2.55, 3.15, 7.4], [3.65, 4.6, 8.6]],
      [[1.2, 1.8, 6], [2.2, 2.8, 7.4], [3.2, 3.8, 7]],
      [[1.9, 2.5, 7], [2.9, 3.5, 7.4]],
    ];
    for (const index of [2, 1, 0]) {
      const moved = throws[index].reduce((sum, [from, to]) => sum + linear(t, from, to), index % 2);
      const height = throws[index].reduce((sum, [from, to, top]) => sum + top * beat(t, from, to), 0);
      const x = 13 + 13 * (1 - abs((moved % 2) - 1)) + [0, 3.4, -4.4][index];
      if (index === 0) p.ball(x, 16.2 - height, 2.2);
      else p.dot(x, 16.2 - height, 2.2);
    }
  }),
  morse: story(5.4, (p, t) => {
    const sent = linear(t, 0.45, 3.1) * SOS_UNITS;
    const height = 1.9 * (1 - between(t, 4.5, 4.9));
    const pressed = SOS.some(([start, units]) => sent > start && sent < start + units);
    for (const [start, units] of SOS) {
      const head = sent - start;
      const tail = max(0, head - units);
      if (head > 0 && height > 0.05) p.bar(14.5 + (head + tail) * 0.78, 12, (head - tail) * 1.56, height, 1);
    }
    p.ball(8, 12, pressed ? R : R * 0.75, 1, 1, pressed ? 1 : 0);
  }),
  line: story(5.8, (p, t) => {
    const [done] = track(t, [[0.9, 0], [1.4, 0.28], [1.8, 0.3], [2.4, 0.62], [2.9, 0.66], [3.5, 1], [4, 1], [5.2, 0]]);
    const x = 8 + 40 * done;
    const end = t < 3.8 ? 8 + 40 * between(t, 0.3, 0.9) : x;
    if (end > x) stroke(p, [[8, 12], [end, 12]], 2, 0, 0.45);
    stroke(p, [[8, 12], [x, 12]], 2, 1);
    p.ball(x, 12, 2.5 + 0.9 * beat(t, 3.45, 3.9));
  }),
  heartbeat: story(5.8, (p, t) => {
    const at = (x: number): Point => [8 + x, 12 + track(x, HEARTBEATS, false)[0]];
    const head = 44 * linear(t, 0.4, 3.9);
    const tail = max(head - 27, 44 * linear(t, 3.4, 4.3));
    if (head > tail) p.line(range(90, (v) => at(mix(max(0, tail), head, v))), 0.8, { width: 1.5, opacity: 0.9 });
    const [x, y] = at(head);
    p.ball(mix(x, 8, between(t, 4.2, 5.3)), y, 2);
  }),
  equalizer: story(5.8, (p, t) => {
    const [volume] = track(t, [[0.3, 0.1], [1.4, 0.45], [2, 0.25], [2.5, 1], [4, 1], [4.4, 0.35], [5.2, 0]]);
    for (const index of each(7)) {
      const level = 2.4 + volume * (0.35 + 0.65 * abs(sin(t * (5.1 + index * 0.83) + index * 1.9))) * 10.6;
      p.bar(8 + index * 4.6, 12, 2.4, level, clamp(volume * 1.6));
    }
    p.ball(8, 12, 1.2, 1, 1, clamp(volume * 1.6));
  }),
  signature: story(5.8, (p, t) => {
    const shape = (v: number): Point => [
      8 + v * 34 + sin(v * 44) * 2.2 * (v > 0.02 ? 1 : 0),
      12 + (1 - cos(v * 44)) * -(v < 0.25 ? 6 : 3) / 2 + (v < 0.1 ? 0 : 1) + sin(v * 9) * 0.8,
    ];
    const [written] = track(t, [[0.5, 0], [1.5, 0.34], [1.75, 0.36], [2.9, 1]]);
    const erased = between(t, 4.3, 5.2);
    const underline = between(t, 3.15, 3.5);
    if (written > erased) p.line(range(120, (v) => shape(mix(erased, written, v))), 1, { width: 1.3 });
    if (underline > 0) stroke(p, [[42 - 32 * erased, 17], [42 - 32 * max(underline, erased), 17.6]], 1.2, 1, 1 - between(t, 5, 5.2));
    const tip: Point = t < 3 ? shape(written) : [mix(shape(1)[0], 42, between(t, 2.95, 3.1)) - 32 * underline, mix(shape(1)[1], 17, between(t, 2.95, 3.1)) + 0.6 * underline];
    stroke(p, [tip, [tip[0] + 5, max(5.95, tip[1] - 7)]], 1.7, 0, 1 - between(t, 3.9, 4.2));
    p.ball(8, 12, 0);
  }),
  paperPlane: story(5.8, (p, t) => {
    const v = between(t, 0.2, 5.5) * 0.35 + linear(t, 0.35, 5.35) * 0.65;
    const [x, y] = flight(v);
    const [aheadX, aheadY] = flight(min(1, v + 0.01));
    const [behindX, behindY] = flight(max(0, v - 0.01));
    p.shape(turned(PAPER_PLANE, x, y, Math.atan2(aheadY - behindY, aheadX - behindX), 0.74), 1);
    p.ball(x, y, 0);
  }),
  moon: story(6, (p, t) => {
    const [shade] = track(t, [[0.5, 13], [1.8, 4], [3.8, 4], [5.3, -13]]);
    p.ball(10, 12, 6);
    p.erase(10 + shade, 11.2, 5.9);
    for (const [x, y, from, size] of [[23, 8.6, 1.9, 1.3], [32, 14.4, 2.3, 1], [40, 9.4, 2.7, 0.8]]) {
      const shown = hold(t, from, from + 0.35, 3.9, 4.5);
      const twinkle = 1 + 0.5 * beat(t, from + 0.7, from + 1.1);
      for (const [dx, dy] of [[1, 0], [0, 1]]) stroke(p, [[x - dx * size * twinkle * 1.5, y - dy * size * twinkle * 1.5], [x + dx * size * twinkle * 1.5, y + dy * size * twinkle * 1.5]], 1, 0.6, shown);
    }
  }),
  drop: story(5.8, (p, t) => {
    const x = 22;
    const fallen = linear(t, 1.5, 1.8) ** 2;
    for (const [center, from, reach] of [[x, 1.8, 11], [x, 2.2, 7], [x - 7, 2.55, 3.4], [x + 8, 2.7, 3.4]]) {
      const v = linear(t, from, from + 1.3);
      if (v > 0 && v < 1) p.ring(center, 16.4, 1 + reach * v, 0.3 + reach * 0.16 * v, 1, { width: 1, opacity: 1 - v });
    }
    for (const [side, to] of [[-7, 2.55], [8, 2.7]]) {
      const v = linear(t, 1.85, to);
      if (v > 0 && v < 1) p.dot(x + side * v, 16.4 - 7 * v * (1 - v) * 4 * 0.9, 1.1, 1);
    }
    const hanging = between(t, 0.4, 1.5);
    const back = between(t, 4, 4.5);
    if (t < 1.8) p.ball(x, 7.8 + 0.6 * hanging + 7.7 * fallen, 1.8 + 0.8 * hanging, 1, 1 + 0.12 * hanging);
    else p.ball(mix(x, 8, between(t, 4.5, 5.4)), 16.4 - 4.4 * back, R * back);
  }),
  eye: story(6, (p, t) => {
    const [open] = track(t, [[0.4, 0.06], [0.9, 0.45], [1.15, 0.06], [1.7, 1], [3.1, 1], [3.2, 0.06], [3.32, 1], [3.5, 1], [3.6, 0.06], [3.72, 1], [4.5, 1], [4.75, 0.5], [5.2, 0.5], [5.4, 0.06]]);
    const [look] = track(t, [[1.9, 0], [2.05, -3], [2.5, -3], [2.7, 3], [3.7, 3], [3.95, 0]]);
    p.ball(14 + look, 12, 2.1 + 0.5 * hold(t, 4, 4.15, 4.4, 4.7), 1, max(0.2, open));
    for (const side of sides) stroke(p, curve([6, 12], [14, 12 + side * 9.8 * open], [22, 12]), 1.5, 1);
  }),
  gear: story(5.8, (p, t) => {
    const [angle] = track(t, [[0.4, 0], [1.3, 0.8], [1.9, 0.8], [3.7, 4.6], [4, 4.6], [4.2, 4.2], [4.4, 4.2], [5.3, 5.6]]);
    const joined = hold(t, 1.2, 1.8, 4.6, 5.2);
    const x = mix(34, 17.4, joined);
    p.shape(turned(teeth(5, 8), 9, 12, angle), 1);
    p.erase(9, 12, 1.8);
    if (joined > 0.02) {
      p.shape(turned(teeth(3.2, 5), x, 12, PI - angle * 1.6), 0, joined);
      p.erase(x, 12, 1.1);
    }
    p.ball(9, 12, 0);
  }),
  yoyo: story(5.8, (p, t) => {
    const [length, angle] = track(t, [[0.4, 3, 0], [0.8, 8.6, 0], [1.25, 3, 0], [1.6, 3, 0.2], [2, 10.4, 1], [2.7, 9.6, -0.95], [3.4, 9.6, 0.7], [4, 9.4, -0.35], [4.4, 9.2, 0], [4.9, 3, 0]]);
    const x = 17 + sin(angle) * length * 1.15;
    const y = 5.8 + cos(angle) * length;
    stroke(p, [[17, 5.8], [x, y]], 1);
    p.ball(x, y, 2.9);
    p.erase(x + cos(t * 17) * 1.4, y + sin(t * 17) * 1.4, 0.65);
  }),
  braces: story(5.8, (p, t) => {
    const [gap] = track(t, [[0.4, 3.2], [1, 6.5], [1.6, 6.5], [2.1, 12.5], [3.5, 12.5], [3.9, 4.6], [4.2, 6.5], [4.8, 6.5], [5.3, 3.6]]);
    const more = hold(t, 2, 2.4, 3.4, 3.7);
    for (const side of sides) {
      stroke(p, BRACE.map(([x, y]): Point => [18 + side * (gap + 3.2 - x), 12 + y]), 1.5, 1);
      p.dot(18 + side * 6 * more, 12 - 2.6 * beat(t, side < 0 ? 2.5 : 2.9, side < 0 ? 2.8 : 3.2), 1.8 * more, 1);
    }
    p.ball(18, 12 - 2.6 * beat(t, 2.7, 3), 1.9);
  }),
  semicolon: story(5.8, (p, t) => {
    const x = 11;
    const wink = hold(t, 3.3, 3.42, 3.8, 3.95);
    const smile = hold(t, 2.1, 2.7, 4.6, 5.1);
    p.ball(x, mix(12, 8.4, hold(t, 0.4, 0.9, 5, 5.3)), 2, 1 + 0.5 * wink, 1 - 0.75 * wink);
    p.dot(x, mix(12, 14.6, hold(t, 0.4, 0.9, 5, 5.3)), 2, 1);
    p.line([[x + 0.9, 15], [x + 0.7, 16.8], [x - 1.2, 17.7]], 1, { width: 1.6, part: hold(t, 1.2, 1.6, 4.7, 5) });
    p.line(curve([x + 8, 6.4], [x + 14.5, 12], [x + 8, 17.6]), 1, { width: 1.8, part: smile });
  }),
  sparks: story(5.8, (p, t) => {
    for (const [x, start, count, reach] of [[15, 1.05, 7, 7], [38, 2.65, 11, 13]]) {
      const v = linear(t, start, start + 1.7);
      if (v === 0 || v === 1) continue;
      const spread = 1 - (1 - v) ** 3;
      for (const index of each(count)) {
        const angle = index / count * 2 * PI + 0.4;
        p.dot(x + cos(angle) * reach * spread, 11 + sin(angle) * 4.6 * spread + 2 * v * v, 1.3 - 0.5 * v, index % 3 ? 1 : 0.2, { opacity: 1 - v ** 2 });
      }
    }
    if (t < 1.1) p.ball(15, 16.2 - 5.2 * (1 - (1 - linear(t, 0.45, 1.05)) ** 2), 1.9, 1, 1.25);
    else if (t < 2.7) p.ball(38, 16.2 - 5.2 * (1 - (1 - linear(t, 2, 2.65)) ** 2), 1.9 * between(t, 1.7, 1.95), 1, 1.25);
    else p.ball(8, 12, R * between(t, 4, 4.5));
  }),
  loop: story(5.8, (p, t) => {
    const at = (angle: number): Point => [26 + cos(angle) * 18, 12 + sin(2 * angle) * 4.2];
    const head = PI + 2 * PI * (0.5 * ease(linear(t, 0.2, 5.3)) + 0.5 * linear(t, 0.2, 5.3));
    for (const index of each(16)) {
      const angle = head - (16 - index) * 0.055;
      if (angle > PI) p.dot(...at(angle), 0.6 + index * 0.12, 1, { opacity: index / 24 * (1 - between(t, 5, 5.4)) });
    }
    p.ball(...at(head));
  }),
};
