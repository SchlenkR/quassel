import { abs, between, clamp, cos, curve, ease, fade, floor, max, min, mix, PI, R, sin, turned, X, Y, type ActivityScene, type Point } from "./kit";
import { each, hold, SECONDS, story, track } from "./stage";

const BOLT: Point[] = [[1.6, -7], [-4, 1], [-0.4, 1], [-1.6, 7], [4, -1.4], [0.4, -1.4]];

export const basicScenes: Record<string, ActivityScene> = {
  golf: {
    seconds: SECONDS,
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
    seconds: SECONDS,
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
  trampoline: {
    seconds: SECONDS,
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
  basketball: {
    seconds: SECONDS,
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
    seconds: SECONDS,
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
  bolt: {
    seconds: SECONDS,
    draw(pen, u) {
      const e = fade(u, 0.16, 0.3);
      const flicker = u > 0.18 && u < 0.5 && floor(u * 28) % 2 ? 0.35 : 1;
      if (e < 0.5) pen.dot(X, Y, R * (1 - e * 2), e);
      if (e > 0.1) pen.shape(turned(BOLT, X, Y, 0, e), 1, flicker);
    },
  },
  breathe: {
    seconds: SECONDS,
    draw(pen, u) {
      const v = sin(u * PI * 2) ** 2 * mix(0.6, 1, u);
      pen.dot(X, Y, R + v * 1.1, v);
    },
  },
  stretch: story(SECONDS, (p, t) => {
    const [tail, head] = track(t, [[0.4, 8, 8], [1.1, 8, 24], [1.7, 24, 24], [2.2, 24, 24], [3, 24, 46], [3.6, 46, 46], [4, 46, 46], [4.6, 8, 46], [5, 8, 8]]);
    p.bar((tail + head) / 2, Y, head - tail + R * 2, R * 2, 1);
    p.ball(tail, Y);
  }),
  dots: story(SECONDS, (p, t) => {
    for (const index of each(3)) {
      const lit = max(0, sin(t * 4 - index * 0.9)) * hold(t, 0.4, 0.8, 4.2, 4.6);
      if (index === 0) p.ball(X, Y, 2.2, 1, 1, lit);
      else p.dot(X + index * 8, Y, 2.2, lit);
    }
  }),
};
