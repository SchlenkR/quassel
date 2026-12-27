import { abs, between, cos, curve, fade, max, min, mix, PI, R, sin, turned, X, Y, linear, type ActivityScene, type Pen, type Point } from "./kit";
import { SECONDS, track } from "./stage";

const ball = (pen: Pen, x: number, y: number, e: number, radius = 2.1) => pen.dot(mix(X, X + x, e), mix(Y, Y + y, e), mix(R, radius, e), e);
const at = (points: readonly Point[]): Point[] => points.map(([x, y]) => [X + x, Y + y]);
const stroke = (pen: Pen, points: readonly Point[], e: number, tint = 0, width = 1.4) => pen.line(at(points), tint, { width, opacity: e });
const disc = (x: number, y: number, radiusX: number, radiusY: number, lowest = Infinity, highest = -Infinity): Point[] => Array.from({ length: 40 }, (_, index) => {
  const angle = index / 40 * 2 * PI;
  return [X + x + cos(angle) * radiusX, max(Y + highest, min(Y + lowest, Y + y + sin(angle) * radiusY))];
});
const range = (count: number) => Array.from({ length: count }, (_, index) => index);

export const playfulScenes: Record<string, ActivityScene> = {
  curling: {
    seconds: SECONDS,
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
    seconds: SECONDS,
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
    seconds: SECONDS,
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
    seconds: SECONDS,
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
    seconds: SECONDS,
    draw(pen, u) {
      const e = fade(u, 0.12, 0.12);
      const floorAt = (x: number) => 6 - 9 * ((x - 16) / 18) ** 4;
      stroke(pen, range(25).map((index): Point => [-2 + index * 1.5, floorAt(-2 + index * 1.5)]), e);
      const x = 16 - cos(linear(u, 0.1, 0.92) * PI * 4) * 15;
      const slope = -(x - 16) / 18;
      ball(pen, x + slope * 2.4, floorAt(x) - 2.9, e);
    },
  },
  weightlifting: {
    seconds: SECONDS,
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
    seconds: SECONDS,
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
    seconds: SECONDS,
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
    seconds: SECONDS,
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
    seconds: SECONDS,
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
  metronome: {
    seconds: SECONDS,
    draw(pen, u) {
      const e = fade(u);
      const angle = sin(linear(u, 0.1, 0.9) * PI * 6) * 0.62 * e;
      const [weight, top] = turned([[0, -6.6], [0, -9.6]], X, Y + 5, angle);
      stroke(pen, [[-2.6, -5], [-5, 6], [5, 6], [2.6, -5]], e, 0, 1.2);
      pen.line([[X, Y + 5], top], 0, { width: 1.1, opacity: e });
      pen.dot(mix(X, weight[0], e), mix(Y, weight[1], e), mix(R, 1.9, e), e);
    },
  },
  candle: {
    seconds: SECONDS,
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
  umbrella: {
    seconds: SECONDS,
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
  snowball: {
    seconds: SECONDS,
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
  abacus: {
    seconds: SECONDS,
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
  peekaboo: {
    seconds: SECONDS,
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
    seconds: SECONDS,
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
    seconds: SECONDS,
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
  scissors: {
    seconds: SECONDS,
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
  vinyl: {
    seconds: SECONDS,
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
    seconds: SECONDS,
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
  toaster: {
    seconds: SECONDS,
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
    seconds: SECONDS,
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
  fishing: {
    seconds: SECONDS,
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
  sailboat: {
    seconds: SECONDS,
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
    seconds: SECONDS,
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
  magnet: {
    seconds: SECONDS,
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
