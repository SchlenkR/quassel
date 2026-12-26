import { abs, between, clamp, cos, curve, ease, fade, floor, max, min, mix, PI, R, sin, turned, X, Y, type ActivityScene, type Point } from "./kit";

const outline = (radius: number, shape: (angle: number) => number): Point[] => Array.from({ length: 72 }, (_, index) => {
  const angle = index / 72 * 2 * PI;
  return [cos(angle) * radius * shape(angle), sin(angle) * radius * shape(angle)];
});
const polygon = (corners: number, angle: number) => {
  const step = 2 * PI / corners;
  return cos(PI / corners) / cos((((angle % step) + step) % step) - step / 2);
};

const BILLIARD_BALLS = [
  { x: 20, y: 0, dx: 15, dy: -2 },
  { x: 24.6, y: -2.4, dx: 13, dy: -2.4 },
  { x: 24.6, y: 2.4, dx: 14, dy: 2.2 },
  { x: 29.2, y: -4.6, dx: 9, dy: -0.3 },
  { x: 29.2, y: 0, dx: 17, dy: 1 },
  { x: 29.2, y: 4.6, dx: 8, dy: 0.3 },
];
const BRACE: Point[] = [[3.2, -5.4], [1.7, -5], [1.4, -4], [1.4, -1.6], [0, 0], [1.4, 1.6], [1.4, 4], [1.7, 5], [3.2, 5.4]];
const BOLT: Point[] = [[1.6, -7], [-4, 1], [-0.4, 1], [-1.6, 7], [4, -1.4], [0.4, -1.4]];
const PAPER_PLANE: Point[] = [[7, 0], [-5, -4.6], [-2.6, 0], [-5, 4.6]];
const PULSE: Point[] = [[0, 0], [9, 0], [11, -2.5], [13, 0], [15, 0], [17, 3], [20, -4.6], [23, 4.2], [25, 0], [38, 0]];
const SHAPES: ((angle: number) => number)[] = [
  () => 1,
  (angle) => polygon(4, angle) * 1.2,
  (angle) => polygon(3, angle) * 1.45,
  () => 1,
  () => 1,
];

export const basicScenes: Record<string, ActivityScene> = {
  golf: {
    seconds: 2.8,
    draw(pen, u) {
      const e = fade(u, 0.12, 0.1);
      const hole = X + 34;
      if (e > 0.05) {
        const flutter = sin(u * 30) * 0.8;
        pen.line([[X - 3, Y + 6], [hole - 3, Y + 6]], 0, { width: 1.3, opacity: e * 0.7 });
        pen.line([[hole + 3, Y + 6], [hole + 10, Y + 6]], 0, { width: 1.3, opacity: e * 0.7 });
        pen.line([[hole + 3.4, Y + 6], [hole + 3.4, Y - 6]], 0, { width: 1.2, opacity: e });
        pen.shape([[hole + 3.6, Y - 6.4], [hole + 10, Y - 4 + flutter], [hole + 3.6, Y - 1.6]], 1, e);
      }
      if (u < 0.48) {
        pen.dot(mix(X, hole, between(u, 0.14, 0.48)), Y + 3 * e + max(0, u - 0.45) * 60, mix(R, 2.2, e), e);
      } else if (u >= 0.68) {
        const back = between(u, 0.68, 0.92);
        pen.dot(mix(hole, X, back), mix(Y + 4, Y, back) - sin(back * PI) * 6, mix(2.2, R, back), 1 - back);
      }
    },
  },
  seesaw: {
    seconds: 2.8,
    draw(pen, u) {
      const e = fade(u, 0.12, 0.12);
      const center = X + 14;
      const lean = u < 0.68 ? mix(-1, 1, clamp((u - 0.36) / 0.04)) : mix(1, -1, clamp((u - 0.68) / 0.04));
      const tilt = lean * 0.17 * e;
      const end = (side: number, length = 12): Point => [center + side * cos(tilt) * length, Y + 3 + side * sin(tilt) * length];
      const flight = (from: number, to: number) => u > from && u < to ? sin((u - from) / (to - from) * PI) * 2.6 : 0;
      if (e > 0.05) {
        pen.line([end(-1, 14 * e), end(1, 14 * e)], 0, { width: 1.6, opacity: e });
        pen.shape([[center, Y + 3.5], [center - 2.4, Y + 6.8], [center + 2.4, Y + 6.8]], 0, e);
      }
      const left = end(-1);
      const right = end(1);
      pen.dot(mix(X, left[0], e), mix(Y, left[1] - 3, e) - flight(0.38, 0.7), mix(R, 2.3, e), e);
      if (u > 0.12) {
        const height = u < 0.36 ? 2.6 * (1 - ((u - 0.12) / 0.24) ** 2) : flight(0.7, 0.95);
        pen.dot(right[0], right[1] - 3 - height, 2.3 * between(u, 0.12, 0.2) * (1 - between(u, 0.88, 0.98)));
      }
    },
  },
  yoyo: {
    seconds: 2.2,
    draw(pen, u) {
      const e = fade(u, 0.12, 0.12);
      const drop = u < 0.9 ? max(0, sin((u < 0.5 ? u - 0.1 : u - 0.5) / 0.4 * PI)) : 0;
      const y = mix(Y, Y - 3.5 + drop * 7.4, e);
      if (e > 0.05) pen.line([[X, Y - 6.4], [X, y]], 0, { width: 1, opacity: e });
      pen.dot(X, y, mix(R, 2.9, e), e);
      if (e > 0.4) pen.dot(X + cos(u * 38) * 1.4, y + sin(u * 38) * 1.4, 0.7, 0, { opacity: e });
    },
  },
  trampoline: {
    seconds: 2.4,
    draw(pen, u) {
      const e = fade(u, 0.12, 0.12);
      const jumps = (u - 0.1) / 0.8 * 3;
      const jumping = jumps > 0 && jumps < 3;
      const air = jumping ? sin((jumps % 1) * PI) : 0;
      const sag = jumping && air < 0.3 ? (1 - air / 0.3) * 2 : 0;
      const height = [3.4, 5.2, 4][max(0, min(2, floor(jumps)))];
      const x = X + 4 * e;
      if (e > 0.05) {
        pen.line(curve([x - 9 * e, Y + 3.4], [x, Y + 3.4 + sag * 2], [x + 9 * e, Y + 3.4]), 0, { width: 1.5, opacity: e });
        for (const side of [-1, 1]) {
          pen.line([[x + side * 9 * e, Y + 3.4], [x + side * 9 * e, Y + 6.2]], 0, { width: 1.5, opacity: e });
        }
      }
      pen.dot(x, mix(Y, Y + 0.8 + sag * 0.9 - air * height, e), mix(R, 2.3, e), e);
    },
  },
  domino: {
    seconds: 3,
    draw(pen, u) {
      const e = fade(u, 0.12, 0.14);
      const upright = between(u, 0.72, 0.84);
      const push = u < 0.3 ? between(u, 0.12, 0.28) : 1 - between(u, 0.74, 0.9);
      pen.dot(X + push * 3.2, Y + 3 * e, mix(R, 2.4, e), e);
      for (let index = 0; index < 7; index++) {
        const start = 0.26 + index * 0.045;
        const fall = between(u, start, start + 0.1) * (1 - upright) * (index === 6 ? 1.45 : 1.02);
        const base: Point = [X + 8.6 + index * 5, Y + 5.8];
        pen.line([base, [base[0] + sin(fall) * 9 * e, base[1] - cos(fall) * 9 * e]], fall > 0.05 && fall < 0.95 ? 1 : 0, { width: 1.9, opacity: e });
      }
    },
  },
  bubbleGum: {
    seconds: 2.2,
    draw(pen, u) {
      if (u < 0.62) {
        const v = ease(u / 0.6);
        const x = X + 3.5 * v;
        const radius = mix(R, 6, v) + (v > 0.8 ? sin(u * 70) * 0.25 : 0);
        pen.dot(x, Y, radius, v, { opacity: mix(1, 0.35, v) });
        pen.ring(x, Y, radius - 0.6, radius - 0.6, 1, { width: 1.2, opacity: v });
        pen.ring(x, Y, radius - 2.4, radius - 2.4, 1, { width: 1.2, opacity: v, from: -2.5, to: -1.8 });
        return;
      }
      const burst = (u - 0.62) / 0.2;
      const settle = between(u, 0.82, 1);
      const x = X + 3.5 * (1 - settle);
      if (burst < 1) {
        for (let index = 0; index < 7; index++) {
          const angle = index / 7 * 2 * PI + 0.3;
          pen.line(turned([[5 + burst, 0], [5.6 + burst * 0.7, 0]], x, Y, angle), 1, { width: 1.3, opacity: 1 - burst });
        }
      }
      pen.dot(x, Y, R * between(u, 0.64, 0.8) * (1 + 0.25 * sin(settle * PI * 2)), 1 - settle);
    },
  },
  billiards: {
    seconds: 3,
    draw(pen, u) {
      const hit = 0.34;
      const e = fade(u, 0.12, 0.14);
      const scatter = u < hit ? 0 : (1 - (1 - min(1, (u - hit) / 0.3)) ** 2) * (1 - between(u, 0.72, 0.86));
      for (const { x, y, dx, dy } of BILLIARD_BALLS) {
        pen.dot(X + x + dx * scatter, Y + y + dy * scatter , 2 * e);
      }
      const cue = u < 0.16 ? -1.5 * between(u, 0.08, 0.16) : mix(-1.5, 15.4, clamp((u - 0.16) / (hit - 0.16)));
      pen.dot(X + mix(cue, 0, between(u, 0.62, 0.88)), Y, mix(R, 2.3, e), e);
    },
  },
  basketball: {
    seconds: 3,
    draw(pen, u) {
      const e = fade(u, 0.12, 0.12);
      const hoop = X + 30;
      const rim = Y - 3;
      const shot = (u - 0.16) / 0.36;
      const fall = (u - 0.52) / 0.16;
      const back = between(u, 0.7, 0.94);
      if (e > 0.05) {
        const net = fall > 0 && fall < 1 ? sin(fall * PI) * 1.4 : 0;
        pen.line([[hoop + 5, Y - 6], [hoop + 5, Y + 1]], 0, { width: 1.6, opacity: e });
        pen.line([[hoop - 4, rim], [hoop + 5, rim]], 1, { width: 1.5, opacity: e });
        for (const x of [-3.6, 0, 3.6]) {
          pen.line([[hoop + x, rim + 0.6], [hoop + x * 0.55, rim + 4.4 + net]], 0, { width: 0.9, opacity: e * 0.8 });
        }
      }
      const radius = mix(R, 2.3, e);
      if (shot <= 0) pen.dot(X, Y + 3 * e, radius, e);
      else if (shot < 1) pen.dot(mix(X, hoop, shot), mix(Y + 3, rim, shot) - sin(shot * PI) * 3.6, radius, e);
      else if (fall < 1) pen.dot(hoop, mix(rim, Y + 4.4, fall * fall), radius, e);
      else pen.dot(mix(hoop, X, back), mix(Y + 4.4, Y, back) - abs(sin((u - 0.68) / 0.26 * PI * 2)) * 3 * (1 - back), radius, e);
    },
  },
  stairs: {
    seconds: 3,
    draw(pen, u) {
      const steps = 5;
      const width = 8;
      const level = (index: number) => -2.4 + index * 1.6;
      const e = fade(u, 0.12, 0.12);
      const walked = clamp((u - 0.14) / 0.5) * (steps - 1);
      const step = min(steps - 2, floor(walked));
      const v = walked - step;
      const back = between(u, 0.7, 0.9);
      if (e > 0.05) {
        const treads = Array.from({ length: steps }, (_, index): Point[] => [
          [X - 3.6 + index * width, Y + level(index) + 2.2],
          [X - 3.6 + (index + 1) * width, Y + level(index) + 2.2],
        ]).flat();
        pen.line(treads, 0, { width: 1.3, part: ease(u / 0.14), opacity: e * 0.8 });
      }
      const y = Y + mix(level(step), level(step + 1), v * v) - sin(v * PI) * 2.2;
      pen.dot(mix(X + walked * width, X, back), mix(Y, mix(y, Y, back) - sin(back * PI) * 3.4, ease(u / 0.12)), mix(R, 2.2, e), e);
    },
  },
  hop: {
    seconds: 1.2,
    draw(pen, u) {
      const height = u < 0.55 ? sin(u / 0.55 * PI) * 4.6 : sin((u - 0.55) / 0.45 * PI) * 2.6;
      const squash = 1 + 0.3 * max(0, 1 - abs(u - 0.55) / 0.06);
      pen.dot(X, Y + fade(u, 0.1, 0.1) - height, R, fade(u, 0.25, 0.25), { scaleX: squash, scaleY: 1 / squash });
    },
  },
  split: {
    seconds: 1.5,
    draw(pen, u) {
      const e = fade(u, 0.35, 0.35);
      pen.dot(X, Y, R, e);
      pen.dot(X + e * 10, Y, R, e);
    },
  },
  blink: {
    seconds: 1.1,
    draw(pen, u) {
      const closed = abs(u - 0.3) < 0.09 || abs(u - 0.62) < 0.09;
      pen.dot(X, Y, R, fade(u, 0.25, 0.25), { scaleY: closed ? 0.16 : 1 });
    },
  },
  stroll: {
    seconds: 2,
    draw(pen, u) {
      const way = u < 0.5 ? ease(u / 0.45) : 1 - between(u, 0.58, 1);
      pen.dot(X + way * 36, Y - abs(sin(way * PI * 4)) * 3, R, fade(u, 0.25, 0.25));
    },
  },
  semicolon: {
    seconds: 1.6,
    draw(pen, u) {
      const e = fade(u, 0.25, 0.25);
      pen.dot(X, Y - 3.6 * e, mix(R, 2, e), e);
      pen.dot(X, Y + 3 * e, mix(R, 2, e), e);
      if (e > 0.2) pen.line([[X + 0.9, Y + 3.4], [X + 0.7, Y + 5.2], [X - 1.2, Y + 6]], e, { part: (e - 0.2) / 0.8 });
    },
  },
  caret: {
    seconds: 2.2,
    draw(pen, u) {
      const e = fade(u, 0.14, 0.14);
      const hidden = u > 0.2 && u < 0.8 && floor((u - 0.2) / 0.12) % 2 === 1;
      if (!hidden) pen.bar(X, Y, mix(R * 2, 2, e), mix(R * 2, 14, e), e);
    },
  },
  braces: {
    seconds: 1.8,
    draw(pen, u) {
      const e = fade(u, 0.25, 0.25);
      const x = X + 3 * e;
      const scale = e * (1 + 0.12 * sin(u * PI * 6));
      pen.dot(x, Y, mix(R, 1.9, e), e);
      for (const side of [-1, 1]) {
        pen.line(BRACE.map(([px, py]) => [x + side * (8 - px) * scale, Y + py * scale]), e, { width: 1.5, opacity: e });
      }
    },
  },
  eye: {
    seconds: 2.4,
    draw(pen, u) {
      const e = fade(u, 0.18, 0.18);
      const x = X + 2 * e;
      const look = 2.4 * (2 * between(u, 0.46, 0.5) - between(u, 0.28, 0.32) - between(u, 0.66, 0.7));
      const open = abs(u - 0.76) < 0.04 ? 0.12 : 1;
      const lid = 9.5 * e * open;
      pen.dot(x + look, Y, mix(R, 2.1, e), e, { scaleY: max(0.25, open) });
      if (e < 0.1) return;
      for (const side of [-1, 1]) {
        pen.line(curve([x - 8 * e, Y], [x, Y + side * lid], [x + 8 * e, Y]), e, { width: 1.5, opacity: e });
      }
    },
  },
  moon: {
    seconds: 2.6,
    draw(pen, u) {
      const e = fade(u, 0.2, 0.2);
      pen.dot(X, Y, mix(R, 6, e), e);
      if (u > 0.18 && u < 0.82) pen.erase(X + mix(13, -13, between(u, 0.18, 0.82)), Y - 1, 5.9);
    },
  },
  planet: {
    seconds: 2.6,
    draw(pen, u) {
      const e = fade(u, 0.2, 0.2);
      const x = X + 2 * e;
      const angle = u * PI * 4;
      const tilt = -0.38;
      const half = (front: boolean) => {
        if (e < 0.05) return;
        pen.ring(x, Y, 8.6 * e, 2.7 * e, 0.2, { opacity: e, rotation: tilt, from: front ? 0 : PI, to: front ? PI : 2 * PI });
        if (sin(angle) > 0 !== front) return;
        const [[moonX, moonY]] = turned([[cos(angle) * 8.6 * e, sin(angle) * 2.7 * e]], x, Y, tilt);
        pen.dot(moonX, moonY, 1.5, 0, { opacity: e });
      };
      half(false);
      pen.dot(x, Y, mix(R, 4, e), e);
      half(true);
    },
  },
  gear: {
    seconds: 2.2,
    draw(pen, u) {
      const e = fade(u, 0.25, 0.25);
      const teeth = outline(mix(R, 5.6, e), (angle) => 1 + e * 0.17 * max(-1, min(1, sin(angle * 8) * 2.4)));
      pen.shape(turned(teeth, X, Y, ease(u) * PI * 1.25), e);
      pen.erase(X, Y, 2 * e);
    },
  },
  shapes: {
    seconds: 2.4,
    draw(pen, u) {
      const e = fade(u, 0.25, 0.25);
      const index = min(3, floor(u * 4));
      const v = ease((u * 4 - index) * 1.5);
      const morph = outline(mix(R, 4.4, e), (angle) => mix(SHAPES[index](angle), SHAPES[index + 1](angle), v));
      pen.shape(turned(morph, X, Y, -PI / 6 + ease(u) * PI * 4 / 3), e);
    },
  },
  bolt: {
    seconds: 1.3,
    draw(pen, u) {
      const e = fade(u, 0.16, 0.3);
      const flicker = u > 0.18 && u < 0.5 && floor(u * 28) % 2 ? 0.35 : 1;
      if (e < 0.5) pen.dot(X, Y, R * (1 - e * 2), e);
      if (e > 0.1) pen.shape(turned(BOLT, X, Y, 0, e), 1, flicker);
    },
  },
  sparks: {
    seconds: 1.5,
    draw(pen, u) {
      const v = u < 0.5 ? 1 - (1 - ease(u * 2)) ** 2 : 1 - ease(u * 2 - 1);
      pen.dot(X + 2 * v, Y, R * (1 - v), v);
      for (let index = 0; index < 8; index++) {
        const angle = index / 8 * 2 * PI + u * 1.6;
        pen.dot(X + (2 + cos(angle) * 5.5) * v, Y + sin(angle) * 5.5 * v, 0.6 + 0.7 * v, 1, { opacity: v * 3 });
      }
    },
  },
  drop: {
    seconds: 1.9,
    draw(pen, u) {
      const x = X + 3 * fade(u, 0.2, 0.2);
      if (u < 0.42) {
        const y = u < 0.25 ? -3.6 * ease(u / 0.25) : -3.6 + 7 * ((u - 0.25) / 0.17) ** 2;
        pen.dot(x, Y + y, R, ease(u / 0.2), { scaleY: u > 0.27 ? 1.25 : 1 });
        return;
      }
      for (const delay of [0, 0.14]) {
        const ripple = (u - 0.42 - delay) / 0.4;
        if (ripple > 0 && ripple < 1) pen.ring(X + 3, Y + 4.4, 2 + ripple * 8, 0.6 + ripple * 1.2, 1, { opacity: 1 - ripple });
      }
      const back = between(u, 0.68, 0.98);
      pen.dot(x, Y + mix(4.4, 0, back), R * back, 1 - back);
    },
  },
  heartbeat: {
    seconds: 2.4,
    draw(pen, u) {
      const trace = turned(PULSE, X, Y, 0);
      const end = pen.line(trace, 0.8, { width: 1.5, part: min(1, u / 0.55), opacity: (1 - between(u, 0.6, 0.8)) * 0.85 });
      const back = between(u, 0.66, 1);
      if (u < 0.66) pen.dot(end[0], end[1], R * mix(1, 0.85, ease(u / 0.1)), ease(u / 0.1));
      else pen.dot(mix(X + 38, X, back), Y, R * mix(0.85, 1, back), 1 - back);
    },
  },
  loop: {
    seconds: 2.4,
    draw(pen, u) {
      const head = ease(u) * 2 * PI + PI;
      const at = (angle: number): Point => [X + 11 + cos(angle) * 11, Y + sin(2 * angle) * 3.8];
      for (let index = 14; index > 0; index--) {
        const angle = head - index * 0.085;
        if (angle <= PI) continue;
        const [x, y] = at(angle);
        pen.dot(x, y, R * (1 - index / 18), 1, { opacity: (1 - index / 15) * 0.6 * (1 - between(u, 0.85, 1)) });
      }
      const [x, y] = at(head);
      pen.dot(x, y, R, fade(u, 0.25, 0.25));
    },
  },
  equalizer: {
    seconds: 2,
    draw(pen, u) {
      const e = fade(u, 0.25, 0.25);
      for (let index = 0; index < 5; index++) {
        const level = 3 + abs(sin(u * 17 + index * 1.9)) * 10;
        pen.bar(X + index * 4.6 * e, Y, mix(R * 2, 2.4, e), mix(R * 2, level, e), e);
      }
    },
  },
  paperPlane: {
    seconds: 2.4,
    draw(pen, u) {
      const angle = between(u, 0.12, 0.88) * 2 * PI;
      const scale = ease(u / 0.16) * (1 - between(u, 0.84, 1));
      const x = X + (1 - cos(angle)) * 17;
      const y = Y - sin(angle) * 2.6;
      pen.dot(x, y, R * (1 - scale), scale);
      if (scale > 0.05) pen.shape(turned(PAPER_PLANE, x, y, Math.atan2(-cos(angle) * 2.6, sin(angle) * 17), scale * 0.78), 1);
    },
  },
};
