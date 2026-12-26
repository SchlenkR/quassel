import { abs, between, clamp, cos, curve, ease, fade, floor, linear, max, min, mix, PI, R, sin, turned, X, Y, type ActivityScene, type Pen, type Point } from "./kit";

type Key = readonly [at: number, ...values: number[]];

const track = (u: number, keys: readonly Key[], smooth = true): number[] => {
  const index = max(0, keys.filter(([at]) => at <= u).length - 1);
  const from = keys[index];
  const to = keys[min(keys.length - 1, index + 1)];
  const v = from === to ? 0 : (smooth ? between : linear)(u, from[0], to[0]);
  return from.slice(1).map((value, position) => mix(value, to[position + 1], v));
};
const ball = (pen: Pen, x: number, y: number, e: number, radius = 2.1) => pen.dot(mix(X, X + x, e), mix(Y, Y + y, e), mix(R, radius, e), e);
const at = (points: readonly Point[]): Point[] => points.map(([x, y]) => [X + x, Y + y]);
const stroke = (pen: Pen, points: readonly Point[], e: number, tint = 0, width = 1.4) => pen.line(at(points), tint, { width, opacity: e });
const disc = (x: number, y: number, radiusX: number, radiusY: number, lowest = Infinity, highest = -Infinity): Point[] => Array.from({ length: 40 }, (_, index) => {
  const angle = index / 40 * 2 * PI;
  return [X + x + cos(angle) * radiusX, max(Y + highest, min(Y + lowest, Y + y + sin(angle) * radiusY))];
});
const range = (count: number) => Array.from({ length: count }, (_, index) => index);

export const playfulScenes: Record<string, ActivityScene> = {
  bowling: {
    seconds: 3,
    draw(pen, u) {
      const e = fade(u);
      const [x] = track(u, [[0, 0], [0.12, 0], [0.42, 32], [0.5, 40], [0.66, 40], [0.9, 0]]);
      stroke(pen, [[-3, 5.6], [48, 5.6]], e * 0.5, 0, 1);
      for (const index of range(4)) {
        const fall = between(u, 0.36 + index * 0.035, 0.5 + index * 0.035);
        const angle = fall * (1.3 + (index % 2) * 0.35);
        const foot: Point = [X + 30 + index * 3.6, Y + 4.8];
        pen.line(turned([[0, 0], [0, -6.5]], foot[0], foot[1], angle), 0, { width: 2, opacity: e * (1 - between(u, 0.62, 0.78)) });
      }
      ball(pen, x, 2.6, e, 2.5);
    },
  },
  pinball: {
    seconds: 2.6,
    draw(pen, u) {
      const e = fade(u, 0.12, 0.12);
      const [x, y] = track(u, [[0, 2, 1], [0.12, 4, 3], [0.2, 4, 3], [0.32, 16.6, 1], [0.44, 29.2, 3.6], [0.54, 25.4, -2.6], [0.64, 30.4, -0.6], [0.86, 3, 3], [1, 0, 0]], false);
      const kick = between(u, 0.18, 0.22) * (1 - between(u, 0.3, 0.4));
      for (const [bumperX, bumperY, hit] of [[21, -1, 0.32], [34, 2.5, 0.44]]) {
        const glow = max(0, 1 - abs(u - hit) * 14, bumperX === 34 ? 1 - abs(u - 0.64) * 14 : 1 - abs(u - 0.54) * 14);
        pen.ring(X + bumperX, Y + bumperY, 2.8 + glow * 0.8, 2.8 + glow * 0.8, glow, { opacity: e, width: 1.5 });
      }
      stroke(pen, [[-3, 4.4], [5, 6 - kick * 4]], e, 0, 1.8);
      ball(pen, x, y, e, 2);
    },
  },
  curling: {
    seconds: 3.2,
    draw(pen, u) {
      const e = fade(u, 0.12, 0.12);
      const x = 36 * (1 - (1 - linear(u, 0.12, 0.66)) ** 2) * (1 - between(u, 0.8, 0.97));
      for (const radius of [9, 4.5]) pen.ring(X + 36, Y + 4.4, radius * e, radius * 0.2 * e, 0, { width: 1, opacity: e * 0.8 });
      if (u < 0.62) {
        const sweep = sin(u * 90) * 1.6;
        stroke(pen, [[x + 7 + sweep, 4.4], [x + 10 + sweep * 0.4, -3]], e * (1 - between(u, 0.54, 0.62)), 0, 1.2);
      }
      stroke(pen, [[x - 0.4, 0.4], [x - 0.4, -1.6], [x + 2, -1.6]], e, 0, 1.2);
      pen.dot(X + x, mix(Y, Y + 2.6, e), R, e, { scaleX: 1 + 0.3 * e, scaleY: 1 - 0.32 * e });
    },
  },
  darts: {
    seconds: 3,
    draw(pen, u) {
      const e = fade(u, 0.1, 0.12);
      stroke(pen, [[42, -5], [42, 5]], e, 0, 2.2);
      const heights = [1.5, -3, 0];
      heights.forEach((height, index) => {
        const start = 0.12 + index * 0.18;
        const v = linear(u, start, start + 0.12);
        if (index > 0 && u < start - 0.05) return;
        const tip = mix(6, 40, v);
        const y = mix(0, height, v) - sin(v * PI) * 1.6;
        const shake = v === 1 ? sin(u * 160) * max(0, 1 - (u - start - 0.12) * 14) : 0;
        const shown = e * (index > 0 ? between(u, start - 0.05, start) : 1) * (1 - between(u, 0.8, 0.88));
        stroke(pen, [[tip, y], [tip - 7, y + shake]], shown, 1, 1.3);
        stroke(pen, [[tip - 9, y - 1.6 + shake], [tip - 7, y + shake], [tip - 9, y + 1.6 + shake]], shown, 1, 1.2);
      });
      pen.dot(X, Y, R * (1 - between(u, 0, 0.1) + between(u, 0.84, 1)), between(u, 0, 0.1));
    },
  },
  penalty: {
    seconds: 3,
    draw(pen, u) {
      const e = fade(u, 0.12, 0.12);
      const shot = linear(u, 0.24, 0.42);
      const back = between(u, 0.66, 0.92);
      const net = max(0, sin(linear(u, 0.4, 0.6) * PI)) * 2.5;
      stroke(pen, [[37, 5.6], [37, -5], [43, -5]], e, 0, 1.6);
      pen.line(curve([X + 43, Y - 5], [X + 45 + net * 2, Y + 1], [X + 45, Y + 5.6]), 0, { width: 0.9, opacity: e * 0.8 });
      const jump = between(u, 0.26, 0.4) * (1 - between(u, 0.6, 0.72));
      pen.line(turned([[0, 0], [0, -5]], X + 33, Y + 5.4 - jump * 5, -jump * 0.9), 0, { width: 2, opacity: e });
      const run = u < 0.24 ? -1.5 * between(u, 0.12, 0.2) : 0;
      ball(pen, mix(run, 42, shot) * (1 - back), 3.4 - sin(back * PI * 2) ** 2 * 1.5, e);
    },
  },
  catapult: {
    seconds: 3,
    draw(pen, u) {
      const e = fade(u, 0.14, 0.12);
      const angle = mix(mix(0.12, -0.18, between(u, 0.14, 0.28)), 1.15, between(u, 0.3, 0.36)) * (1 - between(u, 0.6, 0.75)) + 0.12 * between(u, 0.6, 0.75);
      const pivot: Point = [X + 8, Y + 3.4];
      const [tip] = turned([[-8, 0]], pivot[0], pivot[1], angle);
      pen.line([tip, turned([[3, 0]], pivot[0], pivot[1], angle)[0]], 0, { width: 1.5, opacity: e });
      stroke(pen, [[5, 6], [8, 3.4], [11, 6]], e, 0, 1.4);
      const flight = linear(u, 0.335, 0.58);
      const roll = between(u, 0.64, 0.9);
      if (flight === 0) ball(pen, tip[0] - X, tip[1] - Y - 2.4, e);
      else if (roll === 0) ball(pen, mix(4, 46, flight), mix(-4, 4.2, flight * flight), e);
      else ball(pen, mix(46, 0, roll), mix(4.2, 0, between(u, 0.8, 0.9)), e);
    },
  },
  halfpipe: {
    seconds: 3.2,
    draw(pen, u) {
      const e = fade(u, 0.12, 0.12);
      const floorAt = (x: number) => 6 - 9 * ((x - 16) / 18) ** 4;
      stroke(pen, range(25).map((index): Point => [-2 + index * 1.5, floorAt(-2 + index * 1.5)]), e);
      const x = 16 - cos(linear(u, 0.1, 0.92) * PI * 4) * 15;
      const slope = -(x - 16) / 18;
      ball(pen, x + slope * 2.4, floorAt(x) - 2.9, e);
    },
  },
  hurdles: {
    seconds: 3,
    draw(pen, u) {
      const e = fade(u, 0.1, 0.1);
      const x = u < 0.56 ? linear(u, 0.1, 0.54) * 44 : 44 * (1 - between(u, 0.6, 0.88));
      const hop = u < 0.54 ? abs(sin(clamp((x - 2) / 40) * PI * 4)) * 6 : 0;
      for (const index of range(4)) {
        const post = 7 + index * 10;
        const knocked = u > 0.56 ? clamp((post + 3 - x) / 4) : 0;
        pen.line(turned([[0, 0], [0, -4.6]], X + post, Y + 6, -knocked * 1.45), knocked > 0 && knocked < 1 ? 1 : 0, { width: 1.6, opacity: e });
      }
      ball(pen, x, 3.6 - hop, e);
    },
  },
  weightlifting: {
    seconds: 3,
    draw(pen, u) {
      const e = fade(u, 0.12, 0.12);
      const [height] = track(u, [[0, 3], [0.16, 3], [0.3, 0.4], [0.4, 0.4], [0.52, -3.2], [0.74, -3.2], [0.8, 3], [0.84, 1.8], [0.88, 3]]);
      const strain = u > 0.52 && u < 0.74 ? sin(u * 110) * 0.5 : 0;
      const push = u > 0.16 && u < 0.78 ? 0.1 : 0;
      stroke(pen, [[-1, height + strain], [21, height - strain]], e, 0, 1.2);
      for (const [x, size] of [[0.6, 2.2], [2.6, 1.5], [17.4, 1.5], [19.4, 2.2]]) {
        const tilt = x < 10 ? strain : -strain;
        stroke(pen, [[x, height - size + tilt], [x, height + size + tilt]], e, 0, 1.8);
      }
      pen.dot(mix(X, X + 10, e), mix(Y, Y + 4 + push, e), mix(R, 2.4, e), e, { scaleX: 1 + push, scaleY: 1 - push });
    },
  },
  tugOfWar: {
    seconds: 3,
    draw(pen, u) {
      const e = fade(u, 0.12, 0.12);
      const [pull] = track(u, [[0, 0], [0.14, 0], [0.22, 4.5], [0.32, -2], [0.44, 5], [0.56, -1], [0.66, 9], [0.8, 9], [0.92, 0]]);
      const shake = u < 0.66 ? sin(u * 100) * 0.35 : 0;
      const slack = between(u, 0.62, 0.7) * 3;
      const left: Point = [X + pull, Y + 2 + shake];
      const right: Point = [X + 34 + pull, Y + 2 - shake + slack * 0.4];
      pen.line(curve(left, [X + 18 + pull, Y + 2 + slack], right), 0, { width: 1.2, opacity: e });
      stroke(pen, [[18 + pull, 0], [18 + pull, 4]], e, 1, 1.6);
      stroke(pen, [[18, 5], [18, 6.2]], e, 0, 1.2);
      for (const offset of [0, 5]) pen.dot(right[0] + offset, right[1], 2 * e);
      pen.dot(mix(X, left[0], e), mix(Y, left[1], e), R, e);
    },
  },
  hulaHoop: {
    seconds: 2.6,
    draw(pen, u) {
      const e = fade(u);
      const angle = u * PI * 9;
      const x = X + 5 * e + sin(angle) * 1.1 * e;
      const y = Y + e;
      const hoopX = x - sin(angle) * 2;
      const drop = between(u, 0.7, 0.84);
      const hoopY = mix(Y + 0.5, Y + 4.6, drop);
      pen.ring(hoopX, hoopY, 7 * e, 1.7 * e, 0, { from: PI, to: 2 * PI, opacity: e });
      pen.dot(x, mix(y, Y, drop), mix(R, 2.6, e), e, { scaleY: 1 + 0.15 * e });
      pen.ring(hoopX, hoopY, 7 * e, 1.7 * e, 0, { from: 0, to: PI, opacity: e });
    },
  },
  skippingRope: {
    seconds: 3,
    draw(pen, u) {
      const e = fade(u, 0.12, 0.12);
      const phase = linear(u, 0.1, 0.9) * PI * 8;
      const swing = cos(phase);
      const hop = max(0, cos(phase)) ** 2 * 4.4;
      const rope = curve([X - 2, Y + 1], [X + 11, Y + 1 + swing * 10.4], [X + 24, Y + 1]);
      const front = sin(phase) > 0;
      if (!front) pen.line(rope, 0, { width: 1.1, opacity: e * 0.6 });
      ball(pen, 11, 3.2 - hop, e, 2.3);
      if (front) pen.line(rope, 0, { width: 1.1, opacity: e });
      for (const x of [-2, 24]) stroke(pen, [[x, 1], [x, 6]], e, 0, 1.6);
    },
  },
  tightrope: {
    seconds: 3.4,
    draw(pen, u) {
      const e = fade(u, 0.1, 0.1);
      const way = 40 * (between(u, 0.12, 0.5) - between(u, 0.56, 0.9));
      const sag = sin(way / 40 * PI) * 2.6;
      const wobble = sin(u * 34) * 0.32 * sin(way / 40 * PI);
      stroke(pen, [[-2, 6.4], [-2, 2.6], [way, 2.6 + sag], [42, 2.6], [42, 6.4]], e, 0, 1.1);
      const y = 0.2 + sag;
      pen.line(turned([[-5.5, 0], [5.5, 0]], mix(X, X + way, e), mix(Y, Y + y - 0.4, e), wobble, e), 0, { width: 1.1, opacity: e });
      ball(pen, way, y, e);
    },
  },
  slinky: {
    seconds: 3,
    draw(pen, u) {
      const e = fade(u, 0.1, 0.12);
      const travel = linear(u, 0.1, 0.82) * 4;
      for (const index of range(7)) {
        const delayed = max(0, travel - index * 0.075);
        const step = floor(min(3.999, delayed));
        const v = travel === 0 ? 0 : ease((delayed - step) / 0.55);
        const level = step % 2 ? index : 6 - index;
        const landed = step % 2 ? 6 - index : index;
        const x = (step + v) * 10;
        const y = 5.6 - mix(level, landed, v) * 0.75 - sin(v * PI) * 5.6;
        pen.ring(mix(X, X + x, e), mix(Y, Y + y, e), 3 * e, 0.9 * e, e, { width: 0.9, opacity: e * (1 - between(u, 0.84, 0.94)) });
      }
      pen.dot(X, Y, R * (1 - between(u, 0, 0.08) + between(u, 0.86, 1)));
    },
  },
  metronome: {
    seconds: 3,
    draw(pen, u) {
      const e = fade(u);
      const angle = sin(linear(u, 0.1, 0.9) * PI * 6) * 0.62 * e;
      const [weight, top] = turned([[0, -6.6], [0, -9.6]], X, Y + 5, angle);
      stroke(pen, [[-2.6, -5], [-5, 6], [5, 6], [2.6, -5]], e, 0, 1.2);
      pen.line([[X, Y + 5], top], 0, { width: 1.1, opacity: e });
      pen.dot(mix(X, weight[0], e), mix(Y, weight[1], e), mix(R, 1.9, e), e);
    },
  },
  clock: {
    seconds: 2.6,
    draw(pen, u) {
      const e = fade(u);
      const turns = ease(linear(u, 0.1, 0.9)) * 2 * PI;
      pen.ring(X, Y, mix(R, 6.1, e), mix(R, 6.1, e), 0, { width: 1.3, opacity: e });
      pen.line(turned([[0, 0], [0, -4.4]], X, Y, turns * 3, e), 1, { width: 1.2, opacity: e });
      pen.line(turned([[0, 0], [0, -2.8]], X, Y, turns / 2 + 1.6, e), 1, { width: 1.5, opacity: e });
      pen.dot(X, Y, mix(R, 1, e), e);
    },
  },
  candle: {
    seconds: 3,
    draw(pen, u) {
      const e = fade(u);
      const wind = between(u, 0.34, 0.44) * (1 - between(u, 0.5, 0.56));
      const lit = 1 - between(u, 0.44, 0.5) + between(u, 0.74, 0.82);
      const flicker = sin(u * 60) * 0.12;
      pen.shape(at([[-2.2, 6.4], [-2.2, 1], [2.2, 1], [2.2, 6.4]]), 0, e);
      stroke(pen, [[0, 1], [0, -0.4]], e, 0, 0.9);
      for (const index of range(3)) {
        const v = linear(u, 0.5 + index * 0.06, 0.72 + index * 0.03);
        if (v > 0 && v < 1) pen.dot(X + sin(v * 7 + index) * 1.6 + v * 3, Y - 1 - v * 5, 0.8, 0, { opacity: (1 - v) * 0.7 });
      }
      pen.dot(X - wind * 2.2, mix(Y, Y - 3, e), mix(R, 1.7, e) * lit, e, { scaleX: 1 + wind * 0.5, scaleY: mix(1, 1.6 + flicker - wind * 0.6, e) });
    },
  },
  lighthouse: {
    seconds: 3.2,
    draw(pen, u) {
      const e = fade(u);
      const sweep = cos(linear(u, 0.12, 0.9) * PI * 4);
      const lamp: Point = [X + 2, Y - 3.6];
      const reach = 40 * sweep;
      if (reach > 1) pen.shape([lamp, [lamp[0] + reach, lamp[1] - 2.6 * sweep], [lamp[0] + reach, lamp[1] + 4.6 * sweep]], 1, e * 0.32);
      pen.shape(at([[0.4, -2], [3.6, -2], [4.8, 6.4], [-0.8, 6.4]]), 0, e);
      pen.dot(mix(X, lamp[0], e), mix(Y, lamp[1], e), mix(R, 1.7 + max(0, sweep) * 0.7, e), e);
      stroke(pen, [[-4, 6.4], [10, 6.4]], e, 0, 1);
    },
  },
  sunrise: {
    seconds: 3.2,
    draw(pen, u) {
      const e = fade(u, 0.12, 0.12);
      const height = mix(10, 1.4, between(u, 0.16, 0.5)) + between(u, 0.68, 0.88) * 9;
      const x = 13 * e;
      stroke(pen, [[-1, 5], [27, 5]], e, 0, 1.2);
      if (u > 0.12 && u < 0.88) pen.shape(disc(x, height, 4.4, 4.4, 4.4), 1, e);
      const rays = between(u, 0.42, 0.54) * (1 - between(u, 0.66, 0.74));
      for (const index of range(5)) pen.line(turned([[5.9, 0], [5.8 + 1.8 * rays, 0]], X + x, Y + 1.4, PI + (index + 0.5) / 5 * PI), 1, { width: 1.2, opacity: rays });
      const dip = between(u, 0, 0.12) - between(u, 0.88, 1);
      pen.dot(X + x, Y + dip * 3, R * (1 - dip), dip);
    },
  },
  umbrella: {
    seconds: 3.2,
    draw(pen, u) {
      const e = fade(u);
      const open = between(u, 0.16, 0.26) * (1 - between(u, 0.82, 0.9));
      const center = 9 * e;
      const roof = -1;
      for (const index of range(12)) {
        const x = (index * 7) % 24 - 3;
        const covered = abs(x - 9) < 8;
        const v = (u * 7 + index * 0.37) % 1;
        const bottom = covered ? roof - 4.6 * Math.sqrt(1 - ((x - 9) / 8.5) ** 2) : 6;
        const y = mix(-6.3, 5, v);
        if (y < bottom - 0.8) stroke(pen, [[x, y], [x, min(bottom, y + 1.5)]], between(u, 0.12, 0.2) * (1 - between(u, 0.76, 0.84)) * 0.9, 1, 0.9);
      }
      pen.shape(disc(center, roof, mix(1, 8.4, open), 5, roof), 0, e * between(u, 0.12, 0.18) * (1 - between(u, 0.86, 0.92)));
      stroke(pen, [[center, roof], [center, 5]], e * open, 0, 1.1);
      pen.dot(X + center - 3.4 * open, mix(Y, Y + 3.8, e), mix(R, 2.2, e), e);
    },
  },
  sprout: {
    seconds: 3.4,
    draw(pen, u) {
      const e = fade(u, 0.12, 0.12);
      const grow = between(u, 0.18, 0.44) * (1 - between(u, 0.82, 0.92));
      const bloom = between(u, 0.44, 0.56);
      const x = X + 4 * e;
      stroke(pen, [[-3, 6.2], [11, 6.2]], e, 0, 1.2);
      const top = Y + 6.2 - grow * 8.4;
      if (grow > 0.05) pen.line(curve([x, Y + 6], [x + 1.6, Y + 3], [x, top]), 0, { width: 1.3, opacity: e });
      const leaf = between(u, 0.3, 0.42) * grow;
      for (const side of [-1, 1]) pen.line(curve([x + 0.6, Y + 4.6], [x + side * 2, Y + 1.4], [x + side * 4.4 * leaf, Y + 2.6]), 0, { width: 1.3, opacity: e * leaf });
      for (const index of range(5)) {
        const fall = linear(u, 0.66 + index * 0.025, 0.84 + index * 0.02);
        const angle = index / 5 * 2 * PI - PI / 2;
        pen.dot(x + cos(angle) * 2.6 * bloom + sin(fall * 8 + index) * 2.4 * fall, top + sin(angle) * 2.6 * bloom + fall * (Y + 5.2 - top - sin(angle) * 2.6), 1.5 * bloom, 1, { opacity: e * (1 - between(fall, 0.7, 1)) });
      }
      pen.dot(x, mix(mix(Y, Y + 5, e), top, grow), mix(R, 1.6, e), e);
    },
  },
  snowball: {
    seconds: 3,
    draw(pen, u) {
      const e = fade(u, 0.12, 0.14);
      const v = linear(u, 0.12, 0.54) ** 1.6;
      const x = v * 36;
      const slope = (position: number) => 1 + position * 0.115;
      stroke(pen, [[-4, slope(-4)], [44, slope(44)]], e * (1 - between(u, 0.76, 0.88)), 0, 1.2);
      stroke(pen, [[42, slope(42)], [42, slope(42) - 5]], e * (1 - between(u, 0.76, 0.88)), 0, 2);
      if (u < 0.54) {
        const radius = mix(R, mix(1.6, 4.3, v), e);
        pen.dot(X + x, mix(Y, Y + slope(x) - radius - 0.4, e), radius, e);
        return;
      }
      const burst = linear(u, 0.54, 0.8);
      for (const index of range(9)) {
        const angle = -PI + index / 8 * PI * 0.95;
        pen.dot(X + 37 + cos(angle) * burst * 9, Y + 2.4 + sin(angle) * burst * 8 + burst * burst * 4, 1.2 * (1 - burst * 0.6), 1, { opacity: 1 - burst });
      }
      pen.dot(X, Y, R * between(u, 0.8, 0.96), 1 - between(u, 0.88, 1));
    },
  },
  dice: {
    seconds: 3,
    draw(pen, u) {
      const e = fade(u, 0.12, 0.12);
      const rolled = 4 * (between(u, 0.12, 0.46) - between(u, 0.54, 0.88));
      const side = 8.4;
      const step = floor(rolled);
      const v = rolled - step;
      const pivot: Point = [X + (step + 0.5) * side, Y + side / 2];
      const angle = v * PI / 2;
      const center = turned([[-side / 2, -side / 2]], pivot[0], pivot[1], angle)[0];
      const half = side / 2 - 0.6;
      const lift = 1.2 * e;
      const corners: Point[] = [[-half, -half], [half, -half], [half, half], [-half, half], [-half, -half]];
      pen.line(turned(corners, center[0], center[1] + lift, angle, mix(0.5, 1, e)), 0, { width: 1.3, opacity: e });
      const faces: Point[][] = [[[0, 0]], [[-2, -2], [2, 2]], [[-2, -2], [0, 0], [2, 2]], [[-2, -2], [2, -2], [-2, 2], [2, 2]], [[-2, -2], [2, -2], [0, 0], [-2, 2], [2, 2]]];
      const face = faces[Math.round(rolled)];
      turned(face, center[0], center[1] + lift, angle).forEach(([x, y]) => pen.dot(x, y, mix(R, face.length === 1 ? 1.5 : 1.1, e), e));
    },
  },
  shellGame: {
    seconds: 4,
    draw(pen, u) {
      const e = fade(u, 0.08, 0.1);
      const swaps = [[0.24, 0, 1], [0.35, 1, 2], [0.46, 0, 1], [0.57, 1, 2]] as const;
      const slots = [0, 1, 2].map((cup) => swaps.reduce<{ x: number; slot: number; depth: number }>((state, [start, a, b]) => {
        if (u < start || (state.slot !== a && state.slot !== b)) return state;
        const v = between(u, start, start + 0.1);
        const goal = state.slot === a ? b : a;
        return { x: mix(state.slot, goal, v), slot: goal, depth: sin(v * PI) * (state.slot === a ? 1 : -1) };
      }, { x: cup, slot: cup, depth: 0 }));
      const lifts = [
        between(u, 0.86, 0.9),
        max(1 - between(u, 0.1, 0.18), between(u, 0.68, 0.73) * (1 - between(u, 0.76, 0.8))),
        between(u, 0.86, 0.9),
      ];
      const hidden = u > 0.18 && u < 0.86;
      const away = between(u, 0.9, 0.98);
      if (!hidden) ball(pen, u < 0.5 ? 2 : mix(2 + slots[0].x * 13, 0, away), 4, e, 2);
      [0, 1, 2].sort((a, b) => slots[a].depth - slots[b].depth).forEach((cup) => {
        const intro = 1 - between(u, 0.1, 0.18);
        const lift = cup === 1 ? max(intro, lifts[1]) : max(intro, lifts[cup]);
        const x = 2 + slots[cup].x * 13;
        const y = 6 + slots[cup].depth * 0.8 - lift * 4.6 - 0.8;
        pen.shape(at([[x - 4, y], [x - 2.4, y - 7 + lift * 1], [x + 2.4, y - 7 + lift * 1], [x + 4, y]]), slots[cup].depth > 0 ? 0.35 : 0, e * mix(1, 0.75, lift) * (1 - between(u, 0.9, 0.96)));
      });
    },
  },
  abacus: {
    seconds: 3.2,
    draw(pen, u) {
      const e = fade(u, 0.12, 0.12);
      for (const x of [-4, 38]) stroke(pen, [[x, -6], [x, 6]], e, 0, 1.5);
      for (const row of [0, 1]) {
        const y = mix(0, row ? 3.2 : -3.2, e);
        stroke(pen, [[-4, y], [38, y]], e * 0.7, 0, 0.9);
        for (const index of range(4)) {
          const go = between(u, 0.16 + (3 - index) * 0.06 + row * 0.2, 0.26 + (3 - index) * 0.06 + row * 0.2);
          const back = between(u, 0.72, 0.84);
          const x = index * 4.6 + 20 * go * (1 - back);
          pen.dot(X + x * e, Y + y, mix(row === 0 && index === 0 ? R : 0, 2, e), row === 0 && index === 0 ? e : go * (1 - back) * 0.6);
        }
      }
    },
  },
  whackAMole: {
    seconds: 3.4,
    draw(pen, u) {
      const e = fade(u, 0.1, 0.1);
      const holes = [2, 16, 30];
      const pops = [[0, 0, 0.18], [1, 0.22, 0.38], [2, 0.42, 0.58], [0, 0.62, 0.78], [1, 0.8, 1]];
      const [hole, from, to] = [...pops].reverse().find(([, start]) => u >= start)!;
      const up = hole === 0 && from === 0 ? 1 - between(u, 0.14, 0.18) : between(u, from, from + 0.04) * (from > 0.7 ? 1 : 1 - between(u, to - 0.04, to));
      const home = between(u, 0.9, 1);
      const x = mix(holes[hole], 0, from > 0.7 ? home : from === 0 ? 1 - between(u, 0, 0.1) : 0);
      const y = mix(6.8 - up * 4.4, 0, 1 - e);
      if (up > 0.05) pen.shape(disc(x, y, mix(R, 2.5, e), mix(R, 2.5, e), mix(9, 5, e)), e);
      for (const spot of holes) pen.ring(X + spot, Y + 5.2, 4.2 * e, 1.1 * e, 0, { width: 1.1, opacity: e });
      const hits = [[0, 0.2], [1, 0.4], [2, 0.6], [0, 0.78]];
      const [target, moment] = hits.find(([, time]) => u < time + 0.1) ?? hits[3];
      const swing = between(u, moment - 0.04, moment) * (1 - between(u, moment + 0.03, moment + 0.09));
      const angle = mix(0.9, 0, swing);
      const place = (points: Point[]) => turned(points, X + holes[target] + 9, Y + 4, angle);
      const shown = e * between(u, 0.1, 0.16) * (1 - between(u, 0.86, 0.9));
      pen.line(place([[0, 0], [-7, -1.4]]), 0, { width: 1.2, opacity: shown });
      pen.line(place([[-8, -3], [-8, 0.6]]), 0, { width: 2.6, opacity: shown });
    },
  },
  peekaboo: {
    seconds: 3.2,
    draw(pen, u) {
      const e = fade(u, 0.12, 0.12);
      const [x, y] = track(u, [[0, 0, 0], [0.1, 0, 3], [0.2, 13, 3], [0.3, 13, 3], [0.36, 9.6, 3], [0.44, 9.6, 3], [0.5, 13, 3], [0.56, 16.4, 3], [0.62, 16.4, 3], [0.68, 13, 3], [0.72, 13, -3.8], [0.8, 13, -3.8], [0.84, 13, 3], [0.94, 0, 2], [1, 0, 0]]);
      pen.dot(X + x, Y + y, mix(R, 2.2, e), e);
      const wall = between(u, 0.02, 0.12) * (1 - between(u, 0.9, 0.98));
      pen.shape(at([[9.6, 6], [9.6, 6 - 8 * wall], [16.4, 6 - 8 * wall], [16.4, 6]]), 0, wall);
      stroke(pen, [[4, 6], [22, 6]], wall, 0, 1.1);
    },
  },
  hamsterWheel: {
    seconds: 3.2,
    draw(pen, u) {
      const e = fade(u, 0.12, 0.12);
      const spin = -(linear(u, 0.12, 0.62) ** 2) * 14 - linear(u, 0.62, 0.9) * 8;
      const center = X + 2 * e;
      const over = between(u, 0.66, 0.86) * 2 * PI;
      const climb = u < 0.66 ? -0.5 * between(u, 0.2, 0.6) - over : -0.5 * (1 - between(u, 0.66, 0.86)) - over;
      pen.ring(center, Y, 6.2, 6.2, 0, { width: 1.2, opacity: e });
      for (const index of range(3)) pen.line(turned([[-6, 0], [6, 0]], center, Y, spin + index * PI / 3), 0, { width: 0.8, opacity: e * 0.45 });
      const angle = PI / 2 + climb;
      const bob = u < 0.66 ? abs(sin(u * 60)) * 0.6 : 0;
      pen.dot(center + cos(angle) * (3.9 - bob) * e, Y + sin(angle) * (3.9 - bob) * e, mix(R, 1.9, e), e);
    },
  },
  clawMachine: {
    seconds: 4,
    draw(pen, u) {
      const e = fade(u, 0.1, 0.1);
      const [x, depth] = track(u, [[0, 24, 0], [0.12, 24, 0], [0.26, 6, 0], [0.36, 6, 5.4], [0.42, 6, 5.4], [0.52, 6, 0], [0.62, 22, 0], [0.7, 26, 0], [0.9, 34, 0]]);
      const closed = between(u, 0.36, 0.41) * (1 - between(u, 0.6, 0.63));
      const held = u > 0.41 && u < 0.61;
      const slip = linear(u, 0.61, 0.68);
      const bounce = u > 0.68 ? abs(sin(linear(u, 0.68, 0.8) * PI * 2)) * 2 * (1 - linear(u, 0.68, 0.8)) : 0;
      const home = between(u, 0.78, 0.94);
      stroke(pen, [[-3, -6.2], [42, -6.2]], e, 0, 1.2);
      const top = -3.8 + depth;
      stroke(pen, [[x, -6.2], [x, top - 1]], e, 0, 1);
      for (const side of [-1, 1]) stroke(pen, [[x, top - 1], [x + side * mix(4, 2.9, closed), top + 0.8], [x + side * mix(3.4, 1.4, closed), top + 3.2]], e, 0, 1.3);
      if (held) pen.dot(X + x, Y + top + 2.2, 2.1, 1);
      else if (u <= 0.41) ball(pen, 6 * between(u, 0, 0.1), 4.2, e);
      else ball(pen, mix(21.5, 0, home), mix(-1.6, 4.2, slip * slip) - bounce, e);
    },
  },
  stamp: {
    seconds: 3,
    draw(pen, u) {
      const e = fade(u, 0.12, 0.12);
      const beats = [0.24, 0.42, 0.6];
      const nearest = beats.findIndex((beat) => u < beat + 0.09);
      const index = nearest < 0 ? 2 : nearest;
      const press = max(0, 1 - abs(u - beats[index]) / 0.05);
      const [x] = track(u, [[0, 2], [0.26, 2], [0.36, 15], [0.44, 15], [0.54, 28], [0.62, 28], [0.86, 0]]);
      const y = mix(-1.6, 3.4, press) * e;
      stroke(pen, [[-4, 6.4], [36, 6.4]], e, 0, 1.1);
      beats.forEach((beat, mark) => {
        if (u > beat && e > 0.02) pen.bar(X + 2 + mark * 13, Y + 5, 6 * e, 1.6 * e, e);
      });
      const shown = e * (1 - between(u, 0.8, 0.9));
      pen.shape(at([[x - 3.6, y + 0.8], [x - 3.6, y - 0.8], [x + 3.6, y - 0.8], [x + 3.6, y + 0.8]]), 0, shown);
      stroke(pen, [[x, y - 0.8], [x, y - 3]], shown, 0, 1.6);
      pen.dot(X + x * e, Y + (y - 3) * e, mix(R, 1.8, e), e * (1 - between(u, 0.86, 1)));
    },
  },
  zipper: {
    seconds: 3,
    draw(pen, u) {
      const e = fade(u, 0.12, 0.12);
      const slide = 42 * (between(u, 0.14, 0.46) - between(u, 0.56, 0.88));
      for (const index of range(17)) {
        const x = 1 + index * 2.6;
        const open = clamp((x - slide) / 14);
        const upper = index % 2 === 0;
        const gap = open * open * 3.8 + open * 0.6;
        const y = upper ? -gap : gap;
        stroke(pen, [[x, y + (upper ? -1.7 : 1.7)], [x, y + (upper ? 0.5 : -0.5)]], e, 0, 1.5);
      }
      const x = mix(0, slide, e);
      pen.dot(X + x, Y, R, e);
      stroke(pen, [[x, 0], [x - 5 * e, 1.4 * e]], e, 1, 1.5);
    },
  },
  scissors: {
    seconds: 3,
    draw(pen, u) {
      const e = fade(u, 0.12, 0.12);
      const cut = 34 * linear(u, 0.14, 0.7);
      const snip = 0.12 + abs(sin(u * PI * 8)) * 0.42;
      const shown = e * (1 - between(u, 0.76, 0.86));
      for (const index of range(12)) {
        const x = 4 + index * 3.8;
        if (x > cut + 6) stroke(pen, [[x, 0], [x + 1.6, 0]], shown, 0, 1.2);
      }
      const spread = min(3.4, cut * 0.12);
      for (const side of [-1, 1]) {
        if (cut > 2) pen.line(curve([X - 1, Y + side * spread], [X + cut * 0.6, Y + side * spread * 0.4], [X + cut + 1, Y]), 0, { width: 1.1, opacity: shown * 0.7 });
        const blade = turned([[8, 0], [-3.4, 0]], X + cut, Y, side * snip * 0.5);
        pen.line(blade, 1, { width: 1.4, opacity: shown });
        const [handle] = turned([[-5.2, 0]], X + cut, Y, side * snip);
        if (cut > 0.5) pen.ring(max(2.8, handle[0]), handle[1], 1.8, 1.6, 1, { width: 1.2, opacity: shown });
      }
      const back = between(u, 0.82, 0.96);
      pen.dot(X + cut * (1 - back), Y, mix(R, 0.9, shown), e);
    },
  },
  signature: {
    seconds: 3.2,
    draw(pen, u) {
      const written = linear(u, 0.12, 0.62);
      const erased = between(u, 0.76, 0.98);
      const e = fade(u, 0.1, 0.1);
      const shape = (v: number): Point => {
        const x = v * 34;
        const height = v < 0.25 ? 6 : 3;
        return [X + x + sin(v * 44) * 2.2 * (v > 0.02 ? 1 : 0), Y + (1 - cos(v * 44)) * -height / 2 + (v < 0.1 ? 0 : 1) + sin(v * 9) * 0.8];
      };
      const points = range(121).map((index) => shape(index / 120)).slice(floor(erased * 120), floor(written * 120) + 1);
      if (points.length > 1) pen.line(points, 1, { width: 1.3, opacity: 1 - between(u, 0.9, 0.98) });
      const underline = between(u, 0.63, 0.72);
      if (underline > 0) pen.line([[X + 34, Y + 5], [X + 34 - 30 * underline, Y + 5.6]], 1, { width: 1.2, opacity: 1 - between(u, 0.8, 0.88) });
      const tip: Point = u < 0.63 ? shape(written) : [X + 34 - 30 * underline, Y + 5 + 0.6 * underline];
      pen.line([tip, [tip[0] + 5, max(5.95, tip[1] - 7)]], 0, { width: 1.7, opacity: e * (1 - between(u, 0.76, 0.82)) });
      pen.dot(X, Y, R * (1 - between(u, 0, 0.12) + between(u, 0.84, 1)), between(u, 0, 0.12) * (1 - between(u, 0.9, 1)));
    },
  },
  morse: {
    seconds: 3.2,
    draw(pen, u) {
      const e = fade(u, 0.1, 0.1);
      const signs = [[0.1, 1], [0.15, 1], [0.22, 1], [0.29, 3], [0.38, 3], [0.47, 3], [0.57, 1], [0.62, 1], [0.67, 1]];
      const speed = 95;
      let press = 0;
      for (const [start, units] of signs) {
        const length = units * 0.022;
        if (u >= start && u <= start + length) press = 1;
        const head = (u - start) * speed;
        const tail = max(0, head - length * speed);
        if (head <= 0 || tail > 46) continue;
        const middle = 6 + (head + tail) / 2;
        const width = max(1.8, head - tail);
        if (middle + width / 2 > 48 || u > 0.98) continue;
        pen.bar(X + middle, Y, max(0.01, width * e * (1 - between(u, 0.88, 0.99))), 1.8 * e * (1 - between(u, 0.88, 0.99)), 1 - middle / 60);
      }
      pen.dot(X, Y, R * (1 - 0.25 * (1 - press) * e), press * e);
    },
  },
  vinyl: {
    seconds: 3.2,
    draw(pen, u) {
      const e = fade(u);
      const spin = u * 16;
      const played = between(u, 0.16, 0.26) * (1 - between(u, 0.8, 0.88));
      pen.dot(X, Y, 6.5 * e, 0, { opacity: e });
      if (e > 0.3) {
        pen.erase(X, Y, 3 * e);
        pen.ring(X, Y, 4.6 * e, 4.6 * e, 1, { width: 0.7, opacity: e * 0.9, from: spin, to: spin + 1.1 });
        pen.ring(X, Y, 4.6 * e, 4.6 * e, 1, { width: 0.7, opacity: e * 0.9, from: spin + PI, to: spin + PI + 1.1 });
      }
      pen.dot(X, Y, mix(R, 1.9, e), e);
      const base: Point = [X + 12, Y - 5];
      const angle = mix(0.12, 0.62, played) + linear(u, 0.26, 0.8) * 0.14 * played;
      pen.line([base, turned([[0, 10]], base[0], base[1], angle)[0]], 0, { width: 1.2, opacity: e });
      pen.dot(base[0], base[1], 1.4 * e);
      for (const index of range(3)) {
        const v = (u * 3 + index / 3) % 1;
        const shown = played * sin(v * PI);
        const x = X + 17 + v * 14;
        const y = Y + 2 - v * 4 + sin(v * 9 + index) * 1;
        pen.dot(x, y, 1.2, 1, { opacity: shown });
        pen.line([[x + 1, y], [x + 1, y - 3]], 1, { width: 0.8, opacity: shown });
      }
    },
  },
  pluckedString: {
    seconds: 3,
    draw(pen, u) {
      const e = fade(u, 0.12, 0.12);
      const pulled = between(u, 0.18, 0.36) * 5;
      const free = u > 0.38;
      const swing = free ? cos((u - 0.38) * 90) * 4.6 * max(0, 1 - (u - 0.38) / 0.4) ** 1.5 : pulled;
      stroke(pen, [[-3, -2.6], [-3, 2.6]], e, 0, 1.6);
      stroke(pen, [[41, -2.6], [41, 2.6]], e, 0, 1.6);
      pen.line(curve([X - 3, Y], [X + 19, Y + swing * 2], [X + 41, Y]), free ? 0.8 * max(0, 1 - (u - 0.38) / 0.4) : 0, { width: 1.1, opacity: e });
      const back = between(u, 0.56, 0.86);
      const x = free ? mix(19, 0, back) : 19 * between(u, 0.04, 0.18);
      const y = free ? mix(mix(3, 4.6, between(u, 0.38, 0.44)), 0, back) : min(4.6, pulled - 1.6);
      ball(pen, x, y, e);
    },
  },
  drum: {
    seconds: 2.6,
    draw(pen, u) {
      const e = fade(u);
      const x = 13 * e;
      const beat = linear(u, 0.14, 0.86) * 12;
      const hit = (offset: number) => abs(sin((beat + offset) * PI / 2)) ** 0.6;
      const shake = (1 - min(hit(0), hit(1))) * 0.5;
      pen.ring(X + x, Y + 1 + shake, 7 * e, 1.7 * e, 0, { width: 1.2, opacity: e });
      stroke(pen, [[x - 7, 1], [x - 6.4, 5.6], [x + 6.4, 5.6], [x + 7, 1]], e, 0, 1.2);
      stroke(pen, [[x - 6.6, 2.4], [x - 3, 5], [x, 2.9], [x + 3, 5], [x + 6.6, 2.4]], e * 0.6, 0, 0.8);
      for (const side of [-1, 1]) {
        const lift = hit(side < 0 ? 0 : 1);
        const tipX = x + side * 2.4;
        const tipY = 0.4 - lift * 5;
        stroke(pen, [[tipX, tipY], [x + side * 10 * e, -4.6 + lift * 0.6]], e, 0, 1.1);
        if (side < 0) pen.dot(mix(X, X + tipX, e), mix(Y, Y + tipY, e), mix(R, 1.4, e), e);
        else pen.dot(X + tipX, Y + tipY, 1.4 * e, 1);
      }
    },
  },
  toaster: {
    seconds: 3,
    draw(pen, u) {
      const e = fade(u, 0.12, 0.12);
      const [x, y] = track(u, [[0, 0, 0], [0.14, 9, -4.6], [0.24, 9, 3], [0.6, 9, 3]]);
      const pop = linear(u, 0.6, 0.82);
      const height = u < 0.6 ? y : 3 - sin(pop * PI) * 7.4;
      const home = between(u, 0.84, 0.97);
      const rattle = u > 0.4 && u < 0.6 ? sin(u * 170) * 0.35 : 0;
      const toast = between(u, 0.5, 0.58) * (1 - home);
      const shown = !(u > 0.24 && u < 0.6) && !(u >= 0.82 && u < 0.84);
      const size = mix(mix(R, 2, e), 2.7, toast);
      if (shown && toast > 0.5) pen.shape(turned([[-2.6, -2], [-1.6, -2.8], [1.6, -2.8], [2.6, -2], [2.6, 2.8], [-2.6, 2.8]], X + 9, Y + max(-3.6, height), pop * PI * 2 * (pop < 1 ? 1 : 0) * 0.5, 0.95), 1);
      else if (shown) pen.dot(X + mix(x, 0, home), Y + mix(height, 0, home) - sin(home * PI) * 2, size, e);
      const body = e * between(u, 0.02, 0.12);
      pen.shape(at([[3, 6], [3, 1.2], [4.4, 0], [13.6, 0], [15, 1.2], [15, 6]]).map(([px, py]) => [px + rattle, py]), 0, body);
      const lever = u > 0.24 && u < 0.6 ? 4 : 1.6;
      stroke(pen, [[15.4 + rattle, lever], [17 + rattle, lever]], body, 0, 1.5);
    },
  },
  popcorn: {
    seconds: 3,
    draw(pen, u) {
      const e = fade(u, 0.12, 0.12);
      const shake = u > 0.14 && u < 0.7 ? sin(u * 130) * 0.3 : 0;
      stroke(pen, [[-3, 2 + shake], [-2, 5.8 + shake], [18, 5.8 + shake], [19, 2 + shake]], e, 0, 1.5);
      stroke(pen, [[19, 3 + shake], [28, 1.6 + shake]], e, 0, 1.7);
      for (const index of range(6)) {
        const start = 0.2 + ((index * 5) % 6) * 0.075;
        const v = linear(u, start, start + 0.2);
        const popped = between(v, 0.05, 0.25);
        const x = 1.4 + index * 2.8 + sin(v * PI) * (index % 2 ? 1 : -1);
        const y = mix(4.2, 3.2, popped) - sin(v * PI) * 7;
        const first = index === 0;
        const px = first ? X + x * e : X + x;
        const py = first ? Y + y * e : Y + y;
        if (popped > 0.3) for (const [dx, dy] of [[-1, 0.4], [1, 0.4], [0, -0.9]]) pen.dot(px + dx * popped * e, py + dy * popped * e, first ? mix(R, 1.4, e) : 1.4, popped, { opacity: first ? 1 : e });
        else pen.dot(px, py, first ? mix(R, 1.1, e) : 1.1 * e, first ? e : 0);
      }
    },
  },
  muncher: {
    seconds: 3,
    draw(pen, u) {
      const e = fade(u, 0.1, 0.1);
      const right = u < 0.54;
      const x = 38 * (linear(u, 0.12, 0.5) - linear(u, 0.58, 0.9));
      const bite = abs(sin(u * PI * 13)) * 0.75 * e;
      for (const index of range(5)) {
        const pellet = 9 + index * 8;
        if (right && pellet > x + 2) pen.dot(X + pellet, Y, 1.1 * e, 0);
      }
      const direction = right ? 0 : PI;
      const radius = mix(R, 4.4, e);
      const mouth: Point[] = range(33).map((index) => {
        const angle = direction + mix(bite, 2 * PI - bite, index / 32);
        return [X + x + cos(angle) * radius, Y + sin(angle) * radius];
      });
      pen.shape([[X + x, Y], ...mouth], e);
    },
  },
  frog: {
    seconds: 3,
    draw(pen, u) {
      const e = fade(u, 0.12, 0.12);
      const shot = between(u, 0.48, 0.54) * (1 - between(u, 0.56, 0.64));
      const caught = u > 0.54;
      const buzz: Point = [30 + sin(u * 26) * 5, -1.4 + cos(u * 37) * 2.4];
      const aim: Point = [30 + sin(0.54 * 26) * 5, -1.4 + cos(0.54 * 37) * 2.4];
      const gulp = sin(linear(u, 0.64, 0.78) * PI);
      pen.ring(X + 2, Y + 5.6, 7 * e, 0.8, 0, { width: 1.1, opacity: e });
      const tip: Point = [mix(3.5, aim[0], shot), mix(2.6, aim[1], shot)];
      if (shot > 0.02) stroke(pen, [[3.5, 2.6], tip], e, 1, 1.4);
      if (!caught) pen.dot(X + buzz[0], Y + buzz[1], 0.9 * between(u, 0.1, 0.2));
      else if (shot > 0.05) pen.dot(X + tip[0], Y + tip[1], 0.9);
      for (const side of [-1.7, 1.9]) pen.dot(X + 1 * e + side * e, Y + (0.4 - gulp * 0.5) * e, 1.4 * e, e);
      pen.dot(X + 1 * e, mix(Y, Y + 3, e), mix(R, 2.9, e), e, { scaleX: 1 + 0.3 * e + gulp * 0.2, scaleY: 1 - 0.12 * e });
      if (e > 0.6) for (const side of [-1.7, 1.9]) pen.erase(X + 1.2 + side, Y + 0.2, 0.55);
    },
  },
  ducks: {
    seconds: 3.4,
    draw(pen, u) {
      const e = fade(u, 0.12, 0.12);
      const swim = linear(u, 0.08, 0.92) * 12;
      const wave: Point[] = range(25).map((index) => [-6 + index * 2.2, 5.6 + sin(index * 1.4 + u * 14) * 0.4]);
      stroke(pen, wave, e * 0.6, 0, 1);
      const duck = (x: number, scale: number, phase: number) => {
        const y = 4 - scale * 1.4 + sin(u * 22 + phase) * 0.5;
        const place = (points: Point[]) => turned(points, X + x, Y + y, sin(u * 22 + phase) * 0.06, scale);
        pen.shape(place([[-4.6, -1.8], [-2, -0.6], [2.4, -0.6], [3.4, 1], [1.6, 2], [-2.4, 2]]), 1, e);
        const [[headX, headY], beak, beakEnd] = place([[2.8, -2.8], [4, -2.6], [5.8, -2.4]]);
        pen.dot(headX, headY, 1.6 * scale, 1, { opacity: e });
        pen.line([beak, beakEnd], 0, { width: 1.1 * scale, opacity: e });
      };
      for (const index of range(3)) duck(18 + swim - index * 6.4 - 7, 0.5, index * 1.3 + 1);
      duck(22 + swim, 1, 0);
      pen.dot(mix(X, X + 22 + swim, between(u, 0, 0.12) - between(u, 0.88, 1)), mix(Y, Y + 2.6, e), mix(R, 1.6, e), e);
    },
  },
  sheep: {
    seconds: 3.6,
    draw(pen, u) {
      const e = fade(u, 0.08, 0.1);
      stroke(pen, [[18, 6.2], [18, 1.6]], e, 0, 1.5);
      stroke(pen, [[23, 6.2], [23, 1.6]], e, 0, 1.5);
      stroke(pen, [[16.6, 3], [24.4, 3]], e, 0, 1.2);
      for (const index of range(3)) {
        const v = linear(u, 0.1 + index * 0.22, 0.42 + index * 0.22);
        if (v <= 0 || v >= 1) continue;
        const jump = sin(linear(v, 0.28, 0.72) * PI);
        const shown = between(v, 0, 0.12) * (1 - between(v, 0.88, 1));
        const x = v * 42;
        const y = 2.6 - jump * 6.2;
        for (const leg of [-1.6, 1.4]) stroke(pen, [[x + leg, y + 1.2], [x + leg - jump * 0.8, y + 3.4 - jump * 0.6]], shown, 0, 1);
        for (const [dx, dy] of [[-1.8, 0], [0, -0.6], [1.6, 0], [0, 0.6]]) pen.dot(X + x + dx, Y + y + dy, 1.8, 1, { opacity: shown });
        pen.dot(X + x + 3.8, Y + y - 0.4, 1.2, 0, { opacity: shown });
      }
      pen.dot(X, Y, R * (1 - between(u, 0.06, 0.13) + between(u, 0.88, 0.99)));
    },
  },
  fish: {
    seconds: 3.2,
    draw(pen, u) {
      const e = fade(u, 0.12, 0.12);
      const x = 32 * (between(u, 0.1, 0.48) - between(u, 0.54, 0.92));
      const facing = mix(1, -1, between(u, 0.46, 0.56)) * (u > 0.96 ? -1 : 1);
      const y = sin(u * 14) * 1.6 * e;
      const flap = sin(u * 46) * 1.5;
      pen.shape([[X + x - facing * 3.4 * e, Y + y], [X + x - facing * 7 * e, Y + y - (2.6 - flap * 0.4) * e], [X + x - facing * 6 * e, Y + y + flap * 0.3], [X + x - facing * 7 * e, Y + y + (2.6 + flap * 0.4) * e]].map(([px, py]): Point => [max(0.4, px), py]), e, e);
      pen.dot(X + x, Y + y, R, e, { scaleX: 1 + 0.65 * e * abs(facing), scaleY: 1 + 0.1 * e });
      if (e > 0.6) pen.erase(X + x + facing * 2.4, Y + y - 0.6, 0.6);
      for (const index of range(3)) {
        const v = linear(u, 0.24 + index * 0.16, 0.44 + index * 0.16);
        if (v > 0 && v < 1) pen.ring(X + 14 + index * 9 + sin(v * 9), Y - v * 5, 0.9, 0.9, 0, { width: 0.7, opacity: 1 - v });
      }
    },
  },
  fishing: {
    seconds: 3.6,
    draw(pen, u) {
      const e = fade(u, 0.12, 0.12);
      const dip = max(0, sin(linear(u, 0.26, 0.34) * PI), sin(linear(u, 0.4, 0.48) * PI)) * 1.8 + between(u, 0.52, 0.56) * 2.2 * (1 - between(u, 0.6, 0.7));
      const pull = between(u, 0.6, 0.7);
      const tip: Point = [12 - pull * 2, -4.6 - pull * 1.2 + dip * 0.4];
      const swing = pull * sin((u - 0.6) * 40) * 2;
      const float: Point = [mix(24, 20 + swing, pull), mix(3 + dip, -1.4, pull)];
      pen.line(curve([X - 4, Y + 5], [X + 6, Y - 1], [X + tip[0], Y + tip[1]]), 0, { width: 1.5, opacity: e });
      stroke(pen, [tip, float], e, 0, 0.7);
      stroke(pen, range(17).map((index): Point => [12 + index * 1.8, 4.7 + sin(index * 1.3 + u * 16) * 0.4]), e * 0.7, 0, 1);
      if (pull > 0.1) {
        const boot: Point[] = [[-1.4, 0], [1.2, 0], [1.2, 2.8], [3.6, 3.2], [3.6, 4.6], [-1.4, 4.6]];
        pen.shape(turned(boot, X + float[0], Y + float[1] + 1.4, -swing * 0.12).map(([px, py]): Point => [px, min(Y + 5.8, py)]), 0, e * pull);
      }
      ball(pen, float[0], float[1], e, 1.7);
    },
  },
  ufo: {
    seconds: 3.6,
    draw(pen, u) {
      const e = fade(u, 0.08, 0.08);
      const [x] = track(u, [[0, 40], [0.06, 40], [0.26, 4], [0.5, 4], [0.66, 34], [0.72, 34], [0.86, 42]]);
      const beam = between(u, 0.27, 0.32) * (1 - between(u, 0.44, 0.48));
      const lifted = between(u, 0.32, 0.46);
      const drop = linear(u, 0.68, 0.76);
      const shipY = -3.6 + sin(u * 24) * 0.4;
      const shown = between(u, 0.04, 0.12) * (1 - between(u, 0.78, 0.86));
      if (beam > 0) pen.shape(at([[x - 1.4, shipY + 1], [x + 1.4, shipY + 1], [x + 4.6, 6.4], [x - 4.6, 6.4]]), 1, beam * 0.28);
      const inside = lifted > 0.98 && drop === 0;
      if (!inside) {
        if (drop === 0) pen.dot(X + 4 * between(u, 0.02, 0.12), Y + mix(4 * between(u, 0.02, 0.12), shipY + 1, lifted), mix(mix(R, 2.2, e), 0.8, lifted), e);
        else pen.dot(X + mix(34, 0, between(u, 0.8, 0.98)), Y + mix(mix(shipY + 1, 4, drop * drop), 0, between(u, 0.86, 0.98)), mix(1, mix(R, 2.2, e), drop), e);
      }
      pen.shape(disc(x, shipY - 0.4, 2.4, 2.4, shipY), 1, shown * 0.8);
      pen.dot(X + x, Y + shipY + 0.4, 1.5, 0, { scaleX: 4, opacity: shown });
    },
  },
  sailboat: {
    seconds: 3.4,
    draw(pen, u) {
      const e = fade(u, 0.12, 0.12);
      const sea = (x: number) => 4.6 + sin(x * 0.42 - u * 16) * 1;
      stroke(pen, range(41).map((index): Point => [-6 + index * 1.35, sea(-6 + index * 1.35)]), e, 0, 1.1);
      const x = 6 + 24 * (between(u, 0.1, 0.5) - between(u, 0.5, 0.9));
      const lean = cos(x * 0.42 - u * 16) * 0.2;
      const place = (points: Point[]) => turned(points, mix(X, X + x, e), mix(Y, Y + sea(x) - 1.6, e), lean, e);
      const side = u < 0.5 ? 1 : -1;
      pen.shape(place([[-5, 0], [5, 0], [3.4, 2.6], [-3.4, 2.6]]), 0, e);
      pen.shape(place([[0, -7.6], [side * 4.4, -1], [0, -1]]), 1, e);
      pen.line(place([[0, -7.6], [0, 0]]), 0, { width: 0.8, opacity: e });
      const dip = between(u, 0, 0.12) - between(u, 0.88, 1);
      pen.dot(mix(X, X + x, e), mix(Y, Y + sea(x), e), R * (1 - dip), e);
    },
  },
  train: {
    seconds: 3.6,
    draw(pen, u) {
      const e = fade(u, 0.1, 0.1);
      const way = 36 * (between(u, 0.1, 0.5) - between(u, 0.56, 0.92));
      stroke(pen, [[-6, 6.2], [50, 6.2]], e * 0.7, 0, 1);
      for (const index of range(3)) {
        const x = way - (index + 1) * 10.4;
        const shown = e * between(x, -3, 1);
        pen.shape(at([[x - 3.8, 3.4], [x - 3.8, -0.6], [x + 4, -0.6], [x + 4, 3.4]]), 0, shown);
        for (const wheel of [-2.2, 2.4]) pen.dot(X + x + wheel, Y + 4.4, 1.2, 0, { opacity: shown });
        stroke(pen, [[x + 4, 2.4], [x + 6.4, 2.4]], shown, 0, 0.9);
      }
      const engine = (points: Point[]) => turned(points, X + way, Y + 1.6 * e, 0, e);
      pen.shape(engine([[-4, 2], [-4, -4.6], [-0.4, -4.6], [-0.4, -1.6], [2.2, -1.6], [2.2, -3.6], [3.8, -3.6], [3.8, -1.6], [5.4, -1.6], [5.4, 2]]), 1, e);
      for (const wheel of [-2.2, 3.2]) pen.dot(X + (way + wheel * e), mix(Y, Y + 4.4, e), mix(R, 1.4, e), e);
      for (const index of range(3)) {
        const v = (u * 5 + index / 3) % 1;
        pen.dot(X + way + 3 - v * 7, Y - 3 - v * 2.6, 0.7 + v * 0.8, 0, { opacity: e * (1 - v) * 0.6 });
      }
    },
  },
  magnifier: {
    seconds: 3,
    draw(pen, u) {
      const e = fade(u, 0.12, 0.12);
      const lens = 38 * (between(u, 0.12, 0.48) - between(u, 0.54, 0.88));
      for (const index of range(8)) {
        const x = index * 5.4;
        const near = clamp(1 - abs(x - lens) / 5.2);
        pen.dot(X + x, Y, mix(index ? 0 : R, mix(1.1, 3, ease(near)), e), near * e);
      }
      pen.ring(X + lens, Y - 0.6 * e, 5 * e, 5 * e, 0, { width: 1.3, opacity: e });
      stroke(pen, [[lens + 3.7 * e, 3.1 * e], [lens + 6.4 * e, 5.8 * e]], e, 0, 1.9);
    },
  },
  magnet: {
    seconds: 3,
    draw(pen, u) {
      const e = fade(u, 0.1, 0.1);
      const pull = linear(u, 0.32, 0.42);
      const push = between(u, 0.66, 0.9);
      const flip = between(u, 0.52, 0.64);
      const tremble = u > 0.16 && u < 0.32 ? sin(u * 150) * 0.5 * linear(u, 0.16, 0.32) : 0;
      const recoil = sin(linear(u, 0.41, 0.5) * PI) * 1.6;
      const center = 38 + recoil;
      const angle = flip * PI;
      const half = (side: number): Point[] => range(11).map((index) => {
        const v = index / 10;
        return v < 0.4 ? [mix(-7, 0, v / 0.4), side * 3.6] : [sin((v - 0.4) / 0.6 * PI / 2) * 3.6, side * cos((v - 0.4) / 0.6 * PI / 2) * 3.6];
      });
      const twist = cos(angle);
      for (const side of [-1, 1]) {
        const points = half(side).map(([x, y]): Point => [X + center + x, Y + y * (abs(twist) < 0.15 ? 0.15 : twist)]);
        pen.line(points, side < 0 ? 1 : 0, { width: 2.6, opacity: e });
      }
      const x = (29 + recoil) * pull * pull * (1 - push) + tremble;
      ball(pen, x, 0, e, 2.3);
    },
  },
};
