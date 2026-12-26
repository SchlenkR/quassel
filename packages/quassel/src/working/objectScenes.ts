import { abs, between, cos, curve, fade, floor, linear, max, min, mix, PI, R, sin, turned, X, Y, type ActivityScene, type Pen, type Point } from "./kit";

type Stage = Pen & {
  ball(x: number, y: number, radius?: number, scaleX?: number, scaleY?: number, tint?: number): void;
};

const scene = (seconds: number, paint: (stage: Stage, time: number) => void): ActivityScene => ({
  seconds,
  draw(pen, progress) {
    const size = fade(progress, min(0.23, 0.34 / seconds), min(0.27, 0.43 / seconds));
    if (size === 0) {
      pen.dot(X, Y, R);
      return;
    }
    const px = (x: number) => mix(X, x, size);
    const py = (y: number) => mix(Y, y, size);
    const point = ([x, y]: Point): Point => [px(x), py(y)];
    paint({
      ball(x, y, radius = R, scaleX = 1, scaleY = 1, tint = 1) {
        pen.dot(px(x), py(y), mix(R, radius, size), tint * size, {
          scaleX: mix(1, scaleX, size),
          scaleY: mix(1, scaleY, size),
        });
      },
      dot(x, y, radius = R, tint, options) {
        pen.dot(px(x), py(y), radius * size, tint, options);
      },
      erase(x, y, radius) {
        pen.erase(px(x), py(y), radius * size);
      },
      bar(x, y, width, height, tint) {
        pen.bar(px(x), py(y), width * size, height * size, tint);
      },
      line(points, tint, options) {
        const [x, y] = pen.line(points.map(point), tint, { ...options, width: (options?.width ?? 1.8) * size });
        return [X + (x - X) / size, Y + (y - Y) / size];
      },
      ring(x, y, rx, ry, tint, options) {
        pen.ring(px(x), py(y), rx * size, ry * size, tint, { ...options, width: (options?.width ?? 1.4) * size });
      },
      shape(points, tint, opacity) {
        pen.shape(points.map(point), tint, opacity);
      },
    }, progress);
  },
});

const stroke = (p: Pen, points: readonly Point[], width = 1.4, tint = 0, opacity = 1) =>
  p.line(points, tint, { width, opacity });
const arc = (v: number) => 4 * v * (1 - v);
const beat = (t: number, start: number, end: number) => arc(linear(t, start, end));
const range = (n: number, fn: (v: number) => Point): Point[] =>
  Array.from({ length: n + 1 }, (_, i) => fn(i / n));
const ground = (p: Pen, left: number, right: number, y = 17.5) =>
  stroke(p, [[left, y], [right, y]], 1.1, 0, 0.6);
const wheel = (p: Pen, x: number, y: number, r: number) => p.ring(x, y, r, r, 0, { width: 1.5 });
const sides = [-1, 1];

export const objectScenes: Record<string, ActivityScene> = {
  skippingStone: scene(3, (p, t) => {
    const times = [0.09, 0.36, 0.55, 0.68, 0.77];
    const heights = [6.8, 4.7, 2.8, 1.3];
    const travel = linear(t, times[0], times[4]);
    const back = between(t, 0.78, 1);
    const x = mix(8 + 43 * travel, 8, back);
    let lift = 0;
    for (let i = 0; i < heights.length; i++) {
      lift += heights[i] * beat(t, times[i], times[i + 1]);
      const age = linear(t, times[i + 1], times[i + 1] + 0.22);
      if (age > 0 && age < 1) {
        const splash = 8 + 43 * linear(times[i + 1], times[0], times[4]);
        p.ring(splash, 16, 1 + 6 * age, 0.5 + age, 0, { width: 1.15, opacity: 1 - age });
      }
    }
    ground(p, 5, 55, 16.4);
    p.ball(x, 14.7 - lift - 3 * arc(back), 2.1, 1.35, 0.68);
  }),

  rebound: scene(1.95, (p, t) => {
    const approach = linear(t, 0.15, 0.39);
    const tension = beat(t, 0.39, 0.56);
    const recoil = linear(t, 0.56, 0.89);
    const bend = 9 * tension - 2 * beat(t, 0.56, 0.68) + beat(t, 0.68, 0.8);
    for (const k of [-1, 0, 1]) {
      const x = 35 + k * 2.8;
      stroke(p, curve([x, 6.2], [x + 2 * bend, 12], [x, 17.8]), 1.2);
    }
    for (const k of [-1, 1]) {
      const x = 35 + bend * 0.75;
      stroke(p, [[x - 3, 12 + k * 2.9], [x + 3, 12 + k * 2.9]], 1);
    }
    p.ball(8 + 21.6 * (approach - arc(recoil / 2)) + 9 * tension, 12, 2.3, 1 - 0.2 * tension, 1 + 0.2 * tension);
  }),

  rug: scene(3, (p, t) => {
    const x = 8 + 39 * between(t, 0.08, 0.74) * (1 - between(t, 0.74, 1));
    const under = between(x, 11, 17) * (1 - between(x, 38, 44)) * (1 - between(t, 0.74, 0.79));
    const surface = (at: number) => 15 - 6.3 * under * Math.exp(-(((at - x) / 5) ** 2));
    p.ball(x, 12 - 2 * beat(t, 0.74, 1), 2.65);
    const cloth = range(40, v => [13 + 29 * v, surface(13 + 29 * v)]);
    p.shape([...cloth, [42, 16.6], [13, 16.6]], 0);
    stroke(p, cloth, 1.6);
    for (const end of [13, 42]) stroke(p, [[end, surface(end)], [end + (end === 13 ? -2.5 : 2.5), 16.6]], 1.5);
  }),

  croquet: scene(3, (p, t) => {
    const swing = 0.5 * beat(t, 0.08, 0.29) - 0.14 * beat(t, 0.29, 0.46);
    const travel = linear(t, 0.29, 0.86);
    const x = 13 + 39 * (1 - (1 - travel) ** 1.6);
    ground(p, 3, 56);
    const head = turned([[0, 8]], 7.5, 6.6, swing)[0];
    stroke(p, [[7.5, 6.6], head], 1.5);
    stroke(p, turned([[-1.95, 0], [1.95, 0]], ...head, swing), 3.8);
    for (const arch of [25, 39]) stroke(p, [[arch - 2, 17], [arch - 2, 10.7], [arch, 9.5]], 1.25, 0, 0.65);
    p.ball(x, 14.8 - 1.4 * beat(t, 0.29, 0.44), 2.2);
    for (const arch of [25, 39]) stroke(p, [[arch, 9.5], [arch + 2, 10.7], [arch + 2, 17]], 1.5);
  }),

  drawbridge: scene(3.25, (p, t) => {
    const open = between(t, 0.19, 0.38) - between(t, 0.58, 0.76);
    const boat = linear(t, 0.27, 0.71);
    for (const side of sides) {
      const x = 27 + side * 11;
      stroke(p, [[x + 11 * side, 14.5], [x, 14.5], [x, 18]], 1.7);
      stroke(p, [[x, 14.5], [x - side * 10.9 * cos(open * 0.88), 14.5 - 10.9 * sin(open * 0.88)]], 1.65);
    }
    const ship = 10 + boat * 34;
    p.shape([[ship - 5, 15.4], [ship + 5, 15.4], [ship + 2.5, 18.1], [ship - 3, 18.1]], 1, arc(boat));
    stroke(p, [[ship - 1, 15.4], [ship - 1, 12.6], [ship + 1.4, 12.6]], 1.5, 1, arc(boat));
    const wait = 2 * beat(t, 0.32, 0.45) + 1.3 * beat(t, 0.52, 0.62);
    p.ball(7 + 5 * between(t, 0.04, 0.27) + 32 * between(t, 0.73, 0.96), 11.4 - wait, 2.25);
  }),

  kickflip: scene(3, (p, t) => {
    const jump = linear(t, 0.26, 0.71);
    const x = 12 + 29 * between(t, 0.06, 0.86);
    const y = 13.9 - 4.35 * arc(jump);
    const flip = cos(2 * PI * jump);
    const angle = -0.29 * sin(2 * PI * jump);
    ground(p, 3, 54);
    const deck: Point[] = [[-9.4, -1.6 * flip], [-6.6, 0], [6.6, 0], [9.4, -1.6 * flip]];
    for (const side of sides) {
      const [wx, wy] = turned([[side * 5.2, 2.4 * flip]], x, y, angle)[0];
      if (side === -1) p.ball(wx, wy, 1.65);
      else p.dot(wx, wy, 1.65, 1);
    }
    stroke(p, turned(deck, x, y, angle), 1.55 + 1.1 * (1 - abs(flip)));
  }),

  parachute: scene(3, (p, t) => {
    const deploy = between(t, 0.1, 0.24);
    const deflate = between(t, 0.72, 0.92);
    const x = 12 + 9 * between(t, 0.14, 0.73) + 2.3 * sin(4 * PI * t);
    const y = 10 + 3.8 * deploy + 3.1 * between(t, 0.23, 0.71);
    const top = y - 4.8 * deploy + 4.8 * deflate;
    const span = 8.6 * deploy * (1 - 0.5 * deflate);
    const cx = x - 1.6 * cos(4 * PI * t) * deploy - 7 * deflate;
    for (const side of sides) stroke(p, [[x, y], [cx + side * span, top]], 1.05, 0, deploy);
    const canopy = curve([cx - span, top], [cx, top - 6.5 * deploy * (1 - deflate)], [cx + span, top]);
    p.shape([...canopy, [cx + span / 2, top - 1], [cx, top], [cx - span / 2, top - 1]], 1, deploy);
    stroke(p, canopy, 1.2, 1, deploy);
    p.ball(x, y, 1.95);
  }),

  freestyle: scene(3, (p, t) => {
    const phase = 3 * PI * linear(t, 0.05, 0.91);
    const x = 15 + 26 * linear(t, 0.04, 0.89);
    const lift = abs(sin(phase));
    const reach = 2 * (phase / PI - floor(phase / PI)) - 1;
    const y = 14.6;
    stroke(p, [[x - 3, y], [x + 6 * reach - 5, y - 7 * lift], [x + 10 * reach, y - 4.1 * lift]], 2, 0, min(1, lift * 4));
    p.ball(x + 2.5, 12.1 - 1.1 * lift, 2.4);
    stroke(p, range(55, v => [3 + 50 * v, 15.8 + 1.1 * sin(10 * PI * v + phase)]), 1.45);
    for (let i = 0; i < 2; i++) p.dot(x - 9 - i * 3, 13 - lift * (2 + i), 1.1 * lift);
  }),

  coaster: scene(3, (p, t) => {
    const height = (x: number) => 14.5 - 6.2 * Math.exp(-(((x - 19) / 7) ** 2)) - 3.3 * Math.exp(-(((x - 40) / 5.5) ** 2));
    for (const x of [10, 19, 28, 40, 50]) stroke(p, [[x, 18], [x, height(x) + 1.6]], 1.2, 0, 0.7);
    stroke(p, range(54, v => [4 + 51 * v, height(4 + 51 * v) + 1.6]), 1.45);
    const lead = 16 + 5 * between(t, 0, 0.32) + 18 * between(t, 0.28, 0.56) + 14 * between(t, 0.53, 0.94);
    for (let i = 2; i >= 0; i--) {
      const x = lead - i * 5.7;
      const y = height(x) - 1.3;
      const angle = Math.atan((height(x + 1) - height(x - 1)) / 2);
      if (i === 0) p.ball(x, y, 2);
      stroke(p, turned([[-1.25, 0], [1.25, 0]], x, y, angle), 3.5, i === 0 ? 1 : 0);
    }
  }),

  pulley: scene(2.55, (p, t) => {
    const tug = between(t, 0.12, 0.34) + between(t, 0.41, 0.63) - 2 * between(t, 0.63, 0.88)
      - 0.22 * beat(t, 0.34, 0.41);
    const left = 11 + 2.7 * tug;
    const right = 16.4 - 2.7 * tug;
    stroke(p, [[7, left], [7, 8.5], [7.6, 6.8], [9.5, 6], [24.5, 6], [26.4, 6.8], [27, 8.5], [27, right]], 1.2);
    for (const x of [9.5, 24.5]) {
      p.ring(x, 8.5, 2.5, 2.5, 0, { width: 1.15 });
      stroke(p, turned([[-2, 0], [2, 0]], x, 8.5, -1.4 * tug), 1.1);
    }
    p.bar(27, right, 6.8, 4.4);
    p.ball(7, left, 2.25);
  }),

  wheelie: scene(3, (p, t) => {
    const x = 6 + 28 * between(t, 0.02, 0.94);
    const tilt = -0.29 * beat(t, 0.24, 0.69);
    const bike = (points: Point[]) => turned(points, x, 14.8, tilt);
    wheel(p, x, 14.8, 3.25);
    wheel(p, ...bike([[13, 0]])[0], 3.25);
    stroke(p, bike([[0, 0], [4, -4.5], [6.8, 0], [0, 0], [4, -4.5], [11, -4.5], [6.8, 0]]), 1.05);
    stroke(p, bike([[13, 0], [10.5, -5.7], [12.4, -5.7]]), 1.3);
    stroke(p, bike([[2.2, -6.1], [5, -6.1]]), 1.65);
    const crank = t * 19;
    const pedal = bike([[6.8 + 1.5 * cos(crank), 1.5 * sin(crank)]])[0];
    stroke(p, [bike([[6.8, 0]])[0], pedal], 1, 1);
    p.ball(...pedal, 1.6);
  }),

  speedBump: scene(3, (p, t) => {
    const x = 6 + 37 * between(t, 0.06, 0.92);
    const road = (at: number) => 15.8 - 3.1 * Math.exp(-(((at - 27) / 4) ** 2));
    stroke(p, range(54, v => [3 + 54 * v, road(3 + 54 * v) + 2.3]), 1.15, 0, 0.6);
    const angle = Math.atan((road(x + 10) - road(x)) / 10);
    const body: Point[] = [[-3, -1.6], [-3, -4.2], [0, -4.4], [2, -7.2], [7, -7.2], [10, -4.3], [13, -3.4], [13, -1.6]];
    stroke(p, turned(body, x, road(x), angle), 1.45);
    stroke(p, turned([[-2, -3.5], [11.6, -3.5]], x, road(x), angle), 2.4);
    p.dot(x + 10, road(x + 10), 1.95);
    p.ball(x, road(x), 2);
  }),

  tipper: scene(3, (p, t) => {
    const x = 13 + 4 * (between(t, 0.6, 0.94) - between(t, 0.05, 0.27));
    const tilt = -0.44 * (between(t, 0.24, 0.49) - between(t, 0.65, 0.82));
    const roll = between(t, 0.33, 0.68);
    const cargo = turned([[8 - roll * 12.5, -2.45]], x + 1, 13.5, tilt)[0];
    const down = linear(t, 0.54, 0.71);
    const settle = 1.25 * beat(t, 0.71, 0.81);
    stroke(p, [[x, 14], [x + 19, 14]], 1.7);
    p.shape([[x + 13, 14], [x + 13, 8], [x + 17, 8], [x + 20, 12], [x + 20, 14]]);
    for (const offset of [3.7, 16]) p.dot(x + offset, 16.4, 2.2);
    stroke(p, turned([[-1, -0.5], [0, 0], [11, 0], [11, -3.2]], x + 1, 13.5, tilt), 1.5);
    p.ball(mix(cargo[0], 3.2, down), mix(cargo[1], 16.6, down * down) - settle, 2);
  }),

  submarine: scene(3, (p, t) => {
    const x = 11 + 24 * between(t, 0.02, 0.93);
    const dive = between(t, 0.26, 0.72);
    const y = 11.6 + 3.8 * dive;
    const tube = y - 5.7;
    stroke(p, [[x, y], [x, tube], [x + 2.5, tube]], 1.65);
    p.bar(x, y, 18, 6.7);
    p.shape([[x - 6, y], [x - 11, y - 3], [x - 11, y + 3]]);
    p.ball(x + 4.7, y, 1.8);
    stroke(p, range(42, v => [3 + 45 * v, 8.7 + 0.75 * sin(11 * PI * v - t * 14)]), 1.18, 0, 0.8);
    for (let i = 0; i < 4; i++) {
      const bubble = linear(t, 0.35 + i * 0.1, 0.63 + i * 0.1);
      const radius = arc(bubble);
      if (radius > 0) p.ring(x - 11 - 7 * bubble, y - 6 * bubble, radius, radius, 1, { width: radius });
    }
  }),

  helicopter: scene(3, (p, t) => {
    const air = beat(t, 0.12, 0.81);
    const x = 15 + 24 * between(t, 0.14, 0.84);
    const y = 14.2 - 3.4 * air;
    const tail = x - 11;
    stroke(p, [[x, y], [tail, y - 2], [tail - 1.5, y - 4.4]], 1.7);
    stroke(p, [[x, y - 5], [x, y + 4]], 1.3);
    stroke(p, [[x - 4, y + 4], [x + 4.5, y + 4], [x + 6, y + 3.1]], 1.2);
    p.bar(x + 1, y, 11, 5.9);
    p.ball(x + 3.4, y - 0.3, 2);
    const reach = 2.5 + 6.8 * abs(cos(37 * t));
    stroke(p, [[x - reach, y - 5], [x + reach, y - 5]], 1.45, 1);
    stroke(p, turned([[-2, 0], [2, 0]], tail, y - 2, t * 39), 1.3);
  }),

  forklift: scene(3, (p, t) => {
    const approach = between(t, 0.09, 0.42);
    const back = between(t, 0.58, 0.91);
    const lift = between(t, 0.41, 0.61) - between(t, 0.85, 0.98);
    const x = 6 + 13 * (approach - back);
    const fork = 17.6 - 5.6 * lift;
    p.bar(x + 3.7, 13.9, 12, 4.5);
    for (const d of [0, 8]) p.dot(x + d, 17, 1.8);
    stroke(p, [[x + 1, 12], [x + 1, 7.4], [x + 7, 7.4], [x + 7, 12]], 1.4);
    stroke(p, [[x + 11, 6.3], [x + 11, 17.4]], 1.7);
    stroke(p, [[x + 11, fork], [x + 21, fork]], 1.45);
    p.ball(35 - 13 * back, fork - 3.7, 3.05);
  }),

  busStop: scene(3.2, (p, t) => {
    const depart = between(t, 0.62, 0.92);
    const x = 4 + 8 * between(t, 0.04, 0.33) + 18 * depart;
    const board = between(t, 0.34, 0.6);
    const door = between(t, 0.27, 0.39) - between(t, 0.57, 0.68);
    stroke(p, [[38, 17.5], [38, 8.6]], 1.3);
    wheel(p, 38, 8.3, 2.45);
    stroke(p, [[x, 14.8], [x, 7.3], [x + 19, 7.3], [x + 20, 9.5], [x + 20, 15.1], [x, 15.1]], 1.75);
    for (const i of [5, 10, 14]) stroke(p, [[x + i, 8], [x + i, 13]], 1.1);
    stroke(p, [[x, 12.6], [x + 19 - 5 * door, 12.6]], 1.45);
    for (const i of [4, 16]) p.dot(x + i, 16.8, 2);
    p.ball(35 - 6 * board + 18 * depart, 15.3 - 5.2 * board - 2.4 * arc(board), 1.9);
  }),

  rocket: scene(2.15, (p, t) => {
    const launch = linear(t, 0.3, 0.83);
    const x = 16 - 2.5 * beat(t, 0.1, 0.34) + 32 * launch ** 2;
    const y = 12 - 1.3 * launch;
    for (const side of sides) {
      p.shape([[x - 1, y + side * 2], [x - 8, y + side * 5.2], [x - 8, y + side * 2]]);
    }
    const flame = (4 + 1.45 * sin(62 * t)) * between(t, 0.08, 0.18);
    p.shape([[x - 8, y - 1.65], [x - 8 - flame, y], [x - 8, y + 1.65]], 1);
    p.shape([[x - 7, y - 3], [x + 3, y - 3], [x + 9, y], [x + 3, y + 3], [x - 7, y + 3]]);
    p.ball(x + 1.4, y, 1.85);
    for (let i = 0; i < 4; i++) {
      const v = linear(t, 0.37 + i * 0.09, 0.67 + i * 0.09);
      p.dot(x - 11 - 13 * v, y + (i % 2 ? 2 : -2) * v, 1.25 * arc(v), 0, { opacity: 1 - v });
    }
  }),

  suitcase: scene(3, (p, t) => {
    const roll = between(t, 0.22, 0.78);
    const handle = between(t, 0.06, 0.23) - between(t, 0.77, 0.89);
    const angle = 0.48 * (between(t, 0.17, 0.31) - between(t, 0.68, 0.81));
    const x = 11 + 26 * roll;
    const y = 17 - 0.6 * abs(sin(roll * 5 * PI));
    const points = (list: Point[]) => turned(list, x, y, angle);
    const top = -7 - 4 * handle;
    stroke(p, points([[-1, -6], [-1, top], [2, top]]), 1.5);
    stroke(p, points([[-6, -1.5], [-6, -7.5], [0, -7.5], [0, -1.5], [-6, -1.5]]), 1.6);
    stroke(p, points([[-3, -7.2], [-3, -1.6]]), 1.15);
    p.dot(...points([[-6, 0]])[0], 1.25);
    p.ball(x, y, 1.7);
  }),

  cableCar: scene(3, (p, t) => {
    const x = 10 + 31 * between(t, 0.05, 0.83);
    const base = (at: number) => 6.1 + 1.55 * sin((at - 4) * PI / 44);
    const angle = 0.24 * sin(13 * t);
    const y = base(x);
    stroke(p, range(24, v => [4 + 44 * v, base(4 + 44 * v)]), 1.25);
    const cabin = (list: Point[]) => turned(list, x, y, angle);
    stroke(p, cabin([[0, 0], [0, 3.5]]), 1.3);
    stroke(p, cabin([[-5, 3.4], [5, 3.4], [5, 8.9], [-5, 8.9], [-5, 3.4]]), 1.45);
    stroke(p, cabin([[-4.7, 8.4], [4.7, 8.4]]), 2.3);
    p.ball(...cabin([[0, 5.9]])[0], 1.8);
  }),

  tapeMeasure: scene(2.25, (p, t) => {
    const pull = between(t, 0.14, 0.61) - between(t, 0.61, 0.79);
    const x = 17 + 27 * pull + 4 * beat(t, 0.79, 0.89);
    stroke(p, [[11, 15], [x, 15]], 2.1, 1);
    for (let i = 1; i < 10; i++) {
      const tick = x - 3 * i;
      const amount = between(tick, 15, 17);
      if (amount > 0) stroke(p, [[tick, 14.7], [tick, 14 - (i % 3 === 0 ? 2.8 : 1.4)]], 1, 1, amount);
    }
    stroke(p, [[x, 13], [x, 17.4]], 1.8);
    p.bar(10, 11.6, 12.5, 10.1);
    p.ball(10, 11.6, 2.75);
  }),

  hammer: scene(2.3, (p, t) => {
    const sink = between(t, 0.27, 0.31) + between(t, 0.49, 0.53) + between(t, 0.71, 0.75);
    const nail = 12.45 + 1.4 * sink;
    const raise = beat(t, 0.09, 0.27) + beat(t, 0.31, 0.49) + beat(t, 0.53, 0.71) + beat(t, 0.75, 0.97);
    const gap = (1.45 + 1.3 * sink) * raise;
    const y = nail - 2.5 - gap;
    const angle = 0.46 * raise - 0.17;
    ground(p, 3, 29);
    stroke(p, [[10, 17.4], [10, nail]], 1.6, 1);
    p.ball(10, nail, 1.1, 2.1, 0.82);
    stroke(p, turned([[0, 0], [15, 0]], 10, y, angle), 1.95);
    stroke(p, turned([[0, -1.6], [0, 1.2]], 10, y, angle), 3.2);
  }),

  ironing: scene(3, (p, t) => {
    const run = between(t, 0.11, 0.73);
    const x = 11 + 26 * run - 5 * between(t, 0.73, 0.91);
    const cloth: Point[] = [[4, 17.4]];
    for (let i = 0; i < 5; i++) {
      const peak = 20 + i * 6;
      cloth.push([peak - 2.8, 17.4], [peak, 17.4 - 4.1 * (1 - between(19 + run * 27, peak - 2, peak + 2))]);
    }
    stroke(p, [...cloth, [47, 17.4]], 1.3);
    stroke(p, [[x - 5, 12], [x - 5, 7.7], [x + 1, 7.7], [x + 3.4, 12]], 1.6);
    p.shape([[x - 6, 15.9], [x - 6, 11], ...curve([x, 11], [x + 6, 11], [x + 9, 15.9])], 1);
    p.ball(x - 3.5, 13.4, 1.45, 1, 1, 0);
    for (const i of [0, 1]) {
      const steam = linear(t, 0.45 + i * 0.1, 0.71 + i * 0.1);
      const h = 12 - 4.8 * steam;
      stroke(p, [[x + 7, h], [x + 8.5, h - 1.5]], 1.2, 0, arc(steam));
    }
  }),

  paintRoller: scene(3, (p, t) => {
    const pass = between(t, 0.08, 0.53);
    const back = between(t, 0.52, 0.92);
    const x = 15 + 31 * (pass - back);
    const y = 10.7 + 2.6 * between(t, 0.46, 0.61);
    stroke(p, [[15, 10.2], [15 + 31 * pass, 10.2]], 5.7, 1, 0.44);
    stroke(p, [[46, 13.9], [46 - 31 * back, 13.9]], 5.8, 1, 0.68);
    stroke(p, [[x - 1, y + 4.6], [x - 4, y + 4.6], [x - 5, y], [x - 10, y]], 1.15);
    p.ball(x - 10.8, y, 1.45, 1.85, 1, 0);
    p.bar(x, y, 4.2, 9.5, 1);
  }),

  handSaw: scene(3, (p, t) => {
    const cut = between(t, 0.11, 0.77);
    const x = 10 + 3.7 * sin(7 * PI * cut);
    const y = 9.3 + cut * 5;
    const off = between(t, 0.69, 0.87);
    stroke(p, [[6, 15.9], [23, 15.9]], 2.9);
    stroke(p, [[26 + 2 * off, 15.9], [34 + 2 * off, 15.9 + off * 1.55]], 2.9);
    const teeth: Point[] = [[x, y - 2.7], [x + 22, y - 1.2]];
    for (let i = 7; i >= 0; i--) teeth.push([x + 2.7 * i + 1, y + 1.5], [x + 2.7 * i, y]);
    p.shape(teeth, 1);
    p.ball(x - 1, y - 0.95, 2.9, 1.25, 1, 0);
    p.erase(x - 1, y - 0.95, 1.4);
  }),

  clapperboard: scene(1.65, (p, t) => {
    const lift = between(t, 0.07, 0.45) - between(t, 0.45, 0.56) + 0.19 * beat(t, 0.56, 0.68);
    const y = 11.6 + 0.7 * beat(t, 0.56, 0.67);
    stroke(p, [[6, y], [6, y + 5.7], [22, y + 5.7], [22, y], [6, y]], 1.65);
    const top = (a: number, b: number): Point => turned([[a, b]], 6, y - 1.6, -0.22 * lift)[0];
    stroke(p, [top(0, 0), top(16, 0)], 2.85);
    for (let i = 3; i < 16; i += 4) stroke(p, [top(i - 1, 0.9), top(i + 0.5, -0.9)], 1.35, 1);
    p.ball(6.6, y - 0.9, 1.85);
    for (const i of [-1, 1]) {
      const knock = linear(t, 0.55, 0.74);
      stroke(p, [[24 + knock, y + i], [26 + 2 * knock, y + i * 2.5]], 1.25, 1, arc(knock));
    }
  }),

  camera: scene(1.9, (p, t) => {
    const click = beat(t, 0.48, 0.63);
    const zoom = 0.7 * beat(t, 0.15, 0.53) + 0.46 * beat(t, 0.63, 0.8);
    const y = 12.9 + click * 0.7;
    stroke(p, [[5, y - 4.3], [9, y - 4.3], [10, y - 6.3], [15, y - 6.3], [16, y - 4.3], [21, y - 4.3], [21, y + 4.3], [5, y + 4.3], [5, y - 4.3]], 1.55);
    p.bar(6.5, y - 5.6 + click, 3.2, 1.3);
    p.ball(13, y, 2.65 + zoom - 1.7 * click);
    p.dot(18.5, y - 2, 0.85);
    for (const angle of [-0.67, 0, 0.67]) stroke(p, turned([[2, 0], [2 + 4 * click, 0]], 21.8, 10.1, angle), 1.3, 1, click);
  }),

  book: scene(2.65, (p, t) => {
    const x = 16;
    const turn = linear(t, 0.1, 0.88) * 2;
    const page = between(turn, 0, 1) + between(turn, 1, 2);
    for (const side of sides) {
      const edge = x + 11 * side;
      const curl = 1.5 + 0.9 * sin(page * PI) * side;
      const outline: Point[] = [...curve([x, 17.4], [x + 4 * side, 14 - curl], [edge, 15]), [edge, 8.3], ...curve([edge, 8.3], [x + side * 4, 7 - curl], [x, 10.8]), [x, 17.4]];
      stroke(p, outline, 1.35);
    }
    const angle = PI * (page % 1);
    const edge = x + 10 * cos(angle);
    const top = 8.4 - 3.1 * sin(angle);
    p.shape([[x, 10.8], [edge, top], [edge, top + 6.5], [x, 17.4]], 1, sin(angle));
    p.ball(x, 16.8, 1.45);
  }),

  wastebasket: scene(2.85, (p, t) => {
    const toss = linear(t, 0.1, 0.43);
    const rebound = linear(t, 0.57, 0.89);
    const x = 30 - 22 * ((1 - toss) ** 1.9 + rebound ** 1.9);
    const y = 13.6 - 6.25 * (arc(toss) + arc(rebound));
    const shake = 0.85 * sin(t * 85) * beat(t, 0.43, 0.57);
    const open = between(t, 0.13, 0.26) - between(t, 0.4, 0.46) + between(t, 0.5, 0.58) - between(t, 0.76, 0.86);
    p.ball(x, y, 2.05);
    const rim = 30 + shake;
    p.shape([[rim - 5, 11], [rim + 5, 11], [rim + 3.6, 18.1], [rim - 3.6, 18.1]]);
    const lid = rim + open * 10;
    stroke(p, turned([[-5.7, 0], [5.7, 0]], lid, 10 - open, 0.4 * open), 1.8);
    p.bar(lid + open * 0.55, 8.6 - open, 3.4, 1.85);
  }),

  trombone: scene(2.45, (p, t) => {
    const slide = 11 * beat(t, 0.12, 0.47) + 6 * beat(t, 0.47, 0.67) + 13 * beat(t, 0.67, 0.92);
    const end = 22 + slide;
    stroke(p, [[5, 12.5], [end, 12.5], [end + 1.5, 14.4], [end, 16.3], [11, 16.3], [9, 14.4], [9, 10.7], [11, 8.8], [20, 8.8]], 1.35);
    p.shape([[14, 8.2], [20.5, 5.6], [20.5, 12], [14, 9.5]], 1);
    p.ball(5, 12.5, 1.55, 0.75, 1.6);
    stroke(p, [[end - 3, 12.5], [end - 3, 16.3]], 1.1);
    for (const k of [0, 1]) {
      const v = (t * 3 + k / 2) % 1;
      p.ring(21 + v * 9, 8.7, 1.5, 2.2, 0, { from: -1.35, to: 1.35, opacity: arc(v), width: 1.2 });
    }
  }),

  pancake: scene(2.45, (p, t) => {
    const flip = linear(t, 0.23, 0.68);
    const jerk = beat(t, 0.12, 0.3) - 0.55 * beat(t, 0.66, 0.84);
    const x = 20 + 4 * sin(flip * PI) + 1.8 * jerk;
    const y = 16.4 - 1.75 * jerk;
    const pan = (points: Point[]) => turned(points, x, y, -0.08 * jerk);
    stroke(p, pan([[-17, -4.8], [-7.3, -2.2]]), 2);
    stroke(p, pan([[-8.3, -2.5], [-5.8, 0], [5.8, 0], [8.3, -2.5]]), 2.1);
    const foodX = 20 + 5.6 * arc(flip);
    const foodY = 14.2 - 6.7 * arc(flip) - 1.6 * jerk * (1 - arc(flip));
    p.ball(foodX, foodY, 1.25, 4.4 - 3.65 * abs(sin(flip * PI)), 1.03);
  }),

  toast: scene(2, (p, t) => {
    const clink = between(t, 0.1, 0.46) - between(t, 0.46, 0.8);
    for (const side of sides) {
      const angle = -side * 0.29 * clink;
      const x = 18 + side * (11 - 5.05 * clink);
      const glass = (points: Point[]) => turned(points, x, 16.9, angle);
      stroke(p, glass([[-2.8, -9.8], [-2.4, -5.9], [0, -4], [2.4, -5.9], [2.8, -9.8], [-2.8, -9.8]]), 1.25);
      stroke(p, glass([[0, -4], [0, 0]]), 1.25);
      stroke(p, glass([[-2.2, 0], [2.2, 0]]), 1.45);
      const fill = glass([[0, -6.75]])[0];
      if (side === -1) p.ball(...fill, 1.8, 1.3, 1);
      else p.dot(...fill, 1.8, 1, { scaleX: 1.3 });
    }
  }),

  cookie: scene(2.2, (p, t) => {
    const nibbles = [[0.14, 17.8, 8.5], [0.38, 16, 13.4], [0.62, 12.2, 17.1]];
    const wobble = nibbles.reduce((sum, [at]) => sum + beat(t, at, at + 0.12), 0);
    const x = 12 - 1.25 * wobble;
    p.ball(x, 12, 6);
    for (const [dx, dy] of [[-2.7, -2.1], [1.5, -3.2], [-2, 2.2], [1.8, 0.6]]) p.erase(x + dx, 12 + dy, 0.86);
    for (const [at, bx, by] of nibbles) {
      const bite = between(t, at, at + 0.065);
      if (bite > 0) p.erase(bx - 1.25 * wobble, by, 3.5 * bite);
      const v = linear(t, at, at + 0.31);
      p.dot(bx + 7 * v, mix(by, 18, v * v) - 1.8 * arc(v), 0.9 * arc(v), 1);
      p.dot(bx + 4.8 * v, mix(by, 17.5, v), 0.75 * arc(v));
    }
  }),

  burger: scene(3, (p, t) => {
    const stack = (at: number, target: number) => mix(6.6, target, linear(t, at, at + 0.13) ** 2) - 0.85 * beat(t, at + 0.13, at + 0.2);
    const squish = 0.95 * beat(t, 0.69, 0.84);
    const x = 14;
    p.bar(x, 17, 15, 2.9);
    const patty = between(t, 0.1, 0.18);
    p.ball(x, stack(0.11, 13.7) + squish, 1.5, 1 + 4.8 * patty, 1);
    const cheese = between(t, 0.3, 0.41);
    const y = stack(0.34, 11.6) + squish;
    p.shape([[6, y - 0.9], [22, y - 0.9], [22, y + 0.5], [18, y + 0.5], [15.5, y + 2.9], [12, y + 0.5], [6, y + 0.5]], 0, cheese);
    const bun = between(t, 0.5, 0.68);
    const base = 10.1 + squish - 0.8 * beat(t, 0.55, 0.69);
    p.shape(curve([x - 7.7, base], [x, base - 8.5 * bun], [x + 7.7, base]), 1, bun);
  }),

  chopsticks: scene(3, (p, t) => {
    const grip = between(t, 0.13, 0.39);
    const lift = between(t, 0.38, 0.83);
    const x = 14 + 8.5 * lift;
    const y = 12.4 - 3.8 * lift;
    p.ball(x, y, 2.15);
    p.shape(curve([5, 13.4], [14, 23], [23, 13.4]));
    p.bar(14, 17.8, 8, 1.4);
    for (const side of sides) {
      const tip = 5.3 - grip * 2.25;
      stroke(p, [[x + tip * side, y + 0.1], [x + 12 + side * 4.6, 6.4 + (side + 1) * 0.7]], 1.45);
    }
  }),

  chopping: scene(3, (p, t) => {
    const progress = 4 * linear(t, 0.1, 0.85);
    const down = sin(progress * PI) ** 2;
    const edge = 9.35 + 5.2 * down;
    ground(p, 3, 45, 18);
    for (let i = 0; i < 4; i++) {
      const feed = between(progress % 1, 0.58, 0.98);
      const slice = linear(progress, i + 0.5, i + 1.08);
      const x = 22 - i * 4 + 4 * min(i, floor(progress) + feed) + (18 - i * 4.75) * slice;
      const y = 15.5 - 4.5 * arc(slice);
      p.shape([[x - 2, y - 2.1], [x + 2, y - 2.1], [x + 2, y + 2.1], [x - 2, y + 2.1]], 1);
    }
    const knife = 20 + 1.4 * (1 - down);
    p.shape([[knife - 1, edge], [knife + 5, edge], [knife + 8.5, edge - 4], [knife - 1, edge - 4]]);
    stroke(p, [[knife + 7, edge - 2.9], [knife + 13.5, edge - 2.9]], 2);
    p.ball(knife + 13.5, edge - 2.9, 1.25);
  }),

  vacuum: scene(3, (p, t) => {
    const sweep = between(t, 0.1, 0.81);
    const x = 26 + 20 * sweep - 6 * between(t, 0.8, 0.97);
    const base = 8 + 14 * sweep;
    p.bar(base, 14.3, 10.6, 6);
    p.ball(base - 1.8, 16, 2.3);
    const elbow: Point = [x - 6, 7.3];
    stroke(p, curve([base + 4, 14.5], [x - 3, 19.8], elbow), 1.5);
    stroke(p, [elbow, [x, 16.3]], 1.5);
    p.bar(x, 17, 7.7, 2.6, 1);
    for (let i = 0; i < 4; i++) {
      const grit = 32 + 5 * i;
      const pull = between(x, grit - 8, grit - 3);
      const gone = max(pull, between(t, 0.76, 0.8));
      p.dot(mix(grit, x, pull), 17 - 2 * arc(pull), 1.35 * (1 - gone), 1);
    }
  }),

  scales: scene(2.8, (p, t) => {
    const swing = 0.135 * cos(4.5 * PI * t);
    const fulcrum = 20;
    stroke(p, [[fulcrum, 6.6], [fulcrum, 17.6]], 1.55);
    stroke(p, [[15, 17.6], [25, 17.6]], 1.8);
    const tips = turned([[-12, 0], [12, 0]], fulcrum, 8.6, swing);
    stroke(p, tips, 1.7);
    for (const [x, y] of tips) {
      stroke(p, [[x - 5, y + 6], [x, y], [x + 5, y + 6]], 1.05);
      p.shape(curve([x - 5.5, y + 5.7], [x, y + 10], [x + 5.5, y + 5.7]));
      if (x < fulcrum) p.ball(x, y + 4, 1.85);
      else p.bar(x, y + 4.7, 4.3, 2.6);
    }
  }),

  hammock: scene(3, (p, t) => {
    const drop = linear(t, 0.13, 0.32);
    const swing = sin(4 * PI * t) * (1 - 0.45 * t);
    const dip = 3.2 * drop ** 2 + 1.6 * beat(t, 0.32, 0.45);
    const x = 17 + 5 * swing;
    const y = 12.3 + dip - 2.5 * swing ** 2;
    for (const side of sides) {
      const post = 17 + 13 * side;
      stroke(p, [[post - 2 * side, 17.6], [post, 7.1]], 1.8);
    }
    const bed: Point[] = [...curve([4, 8.4], [x - 6, y], [x, y]), ...curve([x, y], [x + 6, y], [30, 8.4])];
    stroke(p, bed, 1.8);
    p.ball(x, mix(8.3, y - 2.8, drop ** 2), 2.4);
  }),

  wateringCan: scene(2.5, (p, t) => {
    const pour = between(t, 0.1, 0.34) - between(t, 0.65, 0.88);
    const can = (points: Point[]) => turned(points, 13, 12.85 - 0.75 * pour, 0.52 * pour);
    const mouth = can([[14, -4]])[0];
    const handle = can([[-4.7, -0.5]])[0];
    p.ring(...handle, 4, 3.25, 0, { width: 1.55 });
    p.shape(can([[-5, -3.4], [5, -3.4], [5, 4.4], [-5, 4.4]]));
    stroke(p, can([[4, 2.7], [14, -4]]), 2.4);
    stroke(p, can([[12.6, -5.8], [15.3, -2.35]]), 1.9);
    p.ball(...can([[0, 0.5]])[0], 2.6);
    for (let i = 0; i < 8; i++) {
      const v = linear(t, 0.29 + i * 0.047, 0.48 + i * 0.047);
      const x = mouth[0] + (i % 2 ? 8 : 5.5) * v;
      const y = mix(mouth[1], 17.6, v * v);
      p.dot(x, y, 0.95 * arc(v), 1, { scaleY: 1.3 });
    }
  }),

  snail: scene(3, (p, t) => {
    const crawl = between(t, 0.02, 0.91);
    const x = 9 + crawl * 12;
    const head = x + 7.6 + 0.9 * sin(t * PI * 6);
    const reach = 1.4 * beat(t, 0.55, 0.78);
    stroke(p, [[4, 17.6], [x, 17.6]], 1.15, 0, 0.6);
    stroke(p, [[x - 5, 16.3], [head - 2, 16.3], [head, 14 - reach]], 3);
    for (const side of sides) {
      const tip: Point = [head + 1 + side * 2.1, 10.1 - reach - 0.6 * side * cos(t * 15)];
      stroke(p, [[head, 14 - reach], tip], 1.05);
      p.dot(...tip, 1.15);
    }
    p.ball(x, 12.1, 4.65);
    p.erase(x, 12.1, 2.8);
    p.dot(x - 0.5, 12.1, 1.45, 1);
  }),

  inchworm: scene(3, (p, t) => {
    const stride = 3 * linear(t, 0.08, 0.87);
    const phase = stride % 1;
    const tail = 5 + 7 * (floor(stride) + between(phase, 0, 0.5));
    const head = 21 + 7 * (floor(stride) + between(phase, 0.5, 1));
    const arch = 1 - (head - tail - 9) / 7;
    const back = range(18, v => [mix(tail, head, v), 15 - (0.6 + arch * 6.8) * sin(v * PI) ** 2]);
    stroke(p, back, 3.3);
    stroke(p, [[head, 14], [head + 2.3, 10.5]], 1.15);
    p.ball(head, 13.8, 2.4);
    ground(p, 3, 45);
  }),

  crab: scene(2.4, (p, t) => {
    const x = 14 + 14 * beat(t, 0.09, 0.88);
    const y = 13.3 + 0.45 * cos(39 * t);
    for (const side of sides) {
      const snap = beat(t, 0.27, 0.42) + beat(t, 0.5, 0.65);
      const hand = x + side * 9;
      const h = 10.4 - 1.1 * snap;
      stroke(p, [[x, y], [hand, 13.6], [hand, h]], 1.35);
      for (const finger of sides) {
        stroke(p, [[hand, h], [hand + finger * 2, h - 1.3], [hand + finger * (2.1 - 1.7 * snap), h - 3.1]], 1.85);
      }
      for (let i = 0; i < 2; i++) {
        const knee = x + side * (3.4 + i * 3);
        const step = sin(33 * t + PI * i) * side;
        stroke(p, [[x + 2 * side, y], [knee, 14.5], [knee + side + step, 17.5 - max(0, step)]], 1.4);
      }
    }
    p.ball(x, y, 3.35, 1.48, 0.96);
  }),

  woodpecker: scene(2.25, (p, t) => {
    stroke(p, [[22, 6.4], [22, 17.6]], 2.5);
    const hits = linear(t, 0.13, 0.82) * 4;
    const peck = sin(PI * hits) ** 4;
    const x = 13.6 + 2.35 * peck;
    const y = 8.5 + 1.1 * peck;
    p.shape([[6, 18], [x - 1.3, y], [x + 2, y + 1], [16.4, 15.3], [11, 15.6]]);
    stroke(p, [[13, 14.2], [20.8, 15.8]], 1.2);
    p.shape([[x - 2.6, y - 0.4], [x - 4.3, y - 2.8], [x + 0.8, y - 1.6], [x + 5.2, y], [x, y + 1.5]]);
    p.ball(x, y, 2.55);
    const chip = hits % 1;
    p.dot(20 - 3.8 * chip, 10.6 + 6 * chip, 0.8 * arc(chip));
  }),

  spider: scene(2.25, (p, t) => {
    const fall = between(t, 0.04, 0.45) - between(t, 0.65, 0.91);
    const x = 13 + 3.2 * sin(3 * PI * t) * fall;
    const y = 9.9 + 4.1 * fall;
    stroke(p, [[13, 5.7], [x, y]], 1.05);
    for (const side of sides) {
      for (let i = 0; i < 4; i++) {
        const high = 0.42 * cos(25 * t + 2 * i) * side;
        const leg = i - 1.5;
        const reach = 9.2 - 2.1 * abs(leg);
        stroke(p, [[x, y], [x + side * (reach - 2), y + leg * 1.97 - 0.92], [x + side * reach, y + 2.38 * leg + high + 0.34]], 1.16);
      }
    }
    p.ball(x, y, 3.15);
  }),

  windsock: scene(2.4, (p, t) => {
    const wind = 0.75 * beat(t, 0.11, 0.59) + 0.94 * beat(t, 0.57, 0.93);
    const edge = (v: number, side: number): Point => [
      9 + (10 + 12 * wind) * v - 4.5 * (1 - wind) * v ** 2,
      9.6 + (5.9 - 6.3 * wind) * v + 1.15 * v * sin(29 * t - 7 * v) + side * (3.3 - 1.9 * v),
    ];
    stroke(p, [[6, 18], [6, 9.6]], 1.45);
    stroke(p, [edge(0, -1), [6, 9.6], edge(0, 1)], 1.1);
    for (let i = 0; i < 5; i++) {
      const a = i / 5;
      const b = (i + 1) / 5;
      p.shape([edge(a, -1), edge(b, -1), edge(b, 1), edge(a, 1)], i % 2, i % 2 ? 0.45 : 1);
    }
    p.ball(6, 9.6, 1.7);
  }),

  butterfly: scene(3, (p, t) => {
    const x = 11 + 19 * between(t, 0.09, 0.88);
    const y = 12.1 + 1.1 * sin(4 * PI * t);
    const wings = 0.15 + 0.85 * abs(cos(13 * t));
    for (const side of sides) {
      const span = 4.6 * side * wings;
      p.dot(x + span, y - 1.7, 3.5, 1, { scaleX: 1.19 * wings });
      p.dot(x + span * 0.74, y + 2.7, 2.55, 0, { scaleX: 1.2 * wings });
      stroke(p, [[x, y - 1.2], [x + 2.45 * side, y - 5.15]], 1.05);
    }
    p.ball(x, y, 1.12, 1, 3.4, 0);
  }),

  rainCloud: scene(3, (p, t) => {
    const x = 11 + 14 * between(t, 0.07, 0.93);
    const y = 10 + 0.4 * cos(11 * t);
    for (let i = 0; i < 12; i++) {
      const v = linear(t, 0.1 + 0.047 * i, 0.33 + 0.047 * i);
      const dx = x - 5 + (i * 3 % 4) * 3.6 - 4 * v;
      const dy = 11 + 5.2 * v;
      stroke(p, [[dx, dy], [dx - 1.4, dy + 1.8]], 1.5, 1, arc(v));
    }
    p.bar(x, y + 0.6, 18.5, 5.4);
    p.dot(x - 4, y - 0.3, 3.25);
    p.ball(x + 1.3, y - 1.2, 3.25, 1.26, 1, 0);
  }),

  volcano: scene(2.5, (p, t) => {
    const pressure = beat(t, 0.1, 0.43);
    const x = 17 + pressure * 0.65 * sin(89 * t);
    const y = 11.6 - pressure;
    const mountain: Point[] = [[3, 17.6], [x - 6, 14.8], [x - 2.8, y], [x + 2.8, y], [x + 6, 15], [31, 17.6]];
    p.shape(mountain);
    p.ball(x, y, 1.65, 1.6, 0.8 + pressure);
    for (let i = 0; i < 7; i++) {
      const v = linear(t, 0.32 + i * 0.044, 0.66 + i * 0.044);
      const dx = (i % 2 ? -1 : 1) * (16 - i * 1.3);
      const high = 6.5 - (i % 3) * 0.65;
      p.dot(x + dx * v, mix(y, 17.6, v) - high * arc(v), 1.25 * sin(PI * v), 1);
    }
  }),

  kite: scene(3, (p, t) => {
    const drift = sin(3 * PI * t);
    const x = 24 + 6 * drift;
    const y = 10.6 + 0.42 * cos(4 * PI * t);
    const kite = (points: Point[]) => turned(points, x, y, 0.28 + drift * 0.22);
    stroke(p, curve([4, 13.5], [x * 0.54, 14.5 + drift], [x, y]), 1.2);
    const tail = kite([[0, 6]])[0];
    const ribbon = (v: number): Point => [tail[0] - 11 * v, mix(tail[1], 16.4, v) + v * 1.1 * sin(8 * v - t * 19)];
    stroke(p, range(16, ribbon), 1.05, 1);
    for (const v of [0.35, 0.82]) {
      const [a, b] = ribbon(v);
      stroke(p, [[a - 0.5, b - 1], [a + 0.5, b + 1]], 1.1, 1);
    }
    p.shape(kite([[0, -5], [4.6, -1.3], [0, 6], [-4.6, -1.3]]), 1);
    p.shape(kite([[0, -5], [4.6, -1.3], [0, 6]]));
    p.ball(4, 13.5, 1.35);
  }),
};
