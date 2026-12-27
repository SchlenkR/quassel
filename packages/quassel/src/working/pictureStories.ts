import { abs, between, clamp, cos, curve, floor, linear, max, min, mix, PI, R, sin, turned, type ActivityScene, type Point } from "./kit";
import { arc, beat, disc, each, ground, hold, range, sides, story, stroke, track } from "./stage";

const RACK = [[28, 12, 42, 12], [32.4, 9.7, 40, 7.4], [32.4, 14.3, 37, 16.6], [36.8, 7.4, 31, 7.3], [36.8, 12, 49, 7.2], [36.8, 16.6, 48, 16.8]] as const;
const PINS = [36, 40, 44, 48];
const HURDLES = [[19, 3], [31, 4.4], [43, 5.6]] as const;
const BUMPERS = [[29, 10, [1.25, 3.9]], [42, 14, [1.9, 2.45, 4.25]], [51, 9.8, [2.2, 2.7]]] as const;
const FACES: Point[][] = [[[0, 0]], [[-2, -2], [2, 2]], [[-2, -2], [0, 0], [2, 2]], [[-2, -2], [2, -2], [-2, 2], [2, 2]], [[-2, -2], [2, -2], [0, 0], [-2, 2], [2, 2]], [[-2, -2.2], [2, -2.2], [-2, 0], [2, 0], [-2, 2.2], [2, 2.2]]];
const SWAPS = [[1.3, 0, 1, 0.42], [1.8, 1, 2, 0.38], [2.25, 0, 1, 0.34], [2.65, 1, 2, 0.32], [3.02, 0, 1, 0.3], [3.36, 0, 1, 0.3]] as const;
const RAINDROPS = [1, 1.4, 1.7, 1.9, 2.05, 2.2, 2.32, 2.45, 2.57, 2.7, 2.82, 2.95, 3.1, 3.3, 3.55, 3.9, 4.35];
const LIGHTNING: Point[] = [[1.4, 0], [-2.4, 3.6], [-0.2, 3.6], [-1.4, 7], [2.6, 2.6], [0.4, 2.6]];

/** Scenes that show things. */
export const pictureStories: Record<string, ActivityScene> = {
  billiards: story(6, (p, t) => {
    const away = 1 - between(t, 4.2, 4.7);
    const potted = linear(t, 3.35, 3.8);
    const glow = beat(t, 3.7, 4.2);
    p.ring(55, 12, 3 + 0.6 * glow, 3 + 0.6 * glow, glow, { width: 1.3, opacity: away * between(t, 2.3, 2.7) });
    RACK.forEach(([x, y, restX, restY], index) => {
      const v = 1 - (1 - linear(t, 1.15, 2.1)) ** 2;
      const shot = index === 0 ? potted : 0;
      p.dot(mix(mix(x, restX, v), 55, shot), mix(y, restY, v), 2 * (1 - (index === 0 ? between(t, 3.75, 3.95) : 0)), index === 0 && t > 2.6 ? 0.9 : 0, { opacity: away });
    });
    const [x] = track(t, [[0.4, 8], [0.75, 6.4], [1.15, 23.6], [1.9, 17], [2.75, 17], [3, 15.6], [3.35, 38], [3.9, 40], [4.4, 40], [5.4, 8]]);
    p.ball(x, 12, 2.3);
  }),
  bowling: story(6.4, (p, t) => {
    ground(p, 4, 57, 17.8);
    const first = [0.7, 1.7];
    const second = [3.3, 4];
    PINS.forEach((x, index) => {
      const last = index === 3;
      const [from, to] = last ? second : first;
      const hit = mix(from, to, (x - 10) / 44);
      const wobble = last ? 0.16 * sin((t - 1.6) * 22) * hold(t, 1.58, 1.62, 1.7, 2.5) : 0;
      const swept = last ? 1 - between(t, 4.4, 4.8) : 1 - between(t, 2.1, 2.6);
      stroke(p, turned([[0, 0], [0, -6.8]], x, 16.5, 1.5 * between(t, hit, hit + 0.24) + wobble), 2.2, last && t > hit ? 1 : 0, swept);
    });
    const [x] = track(t, [[0.4, 8], [first[0], 8], [first[1], 54], [2, 54], [3, 8], [second[0], 8], [second[1], 54], [4.4, 54], [5.6, 8]], t < first[1] || (t > 3 && t < second[1]) ? false : true);
    const cheer = 4.6 * beat(t, 4, 4.4) + 2 * abs(sin(linear(t, 4.4, 5.6) * PI * 3)) * (1 - linear(t, 4.4, 5.6));
    p.ball(x, 15 - cheer, 2.4);
  }),
  hurdles: story(6.2, (p, t) => {
    ground(p, 4, 57, 17.8);
    const x = t < 3.9 ? track(t, [[0.4, 8], [3, 46], [3.4, 51]], t > 3)[0] : track(t, [[3.9, 51], [5.5, 8]])[0];
    const bounds = HURDLES.map(([post, height], index) => (index === 2 ? 3 : height + 2.2) * arc(linear(x, post - 6, post + 6)));
    HURDLES.forEach(([post, height], index) => {
      const fallen = index === 2 ? between(t, 2.72, 2.98) : 0;
      const shown = 1 - between(t, 4, 4.4);
      stroke(p, turned([[0, 0], [0, -height]], post, 17.2, fallen * 1.5), 1.8, fallen > 0 && t < 3.6 ? 1 : 0, shown);
    });
    const stumble = 4 * beat(t, 2.95, 3.25) + 1.8 * beat(t, 3.25, 3.45);
    p.ball(x, 14.9 - (t < 3 ? bounds.reduce((sum, height) => sum + height, 0) : stumble), 2.3);
  }),
  freestyle: story(6.2, (p, t) => {
    const v = linear(t, 0.4, 3.1);
    const phase = 5 * PI * v;
    const swimming = t < 3.1;
    const lift = swimming ? abs(sin(phase)) : 0;
    const [x] = track(t, [[0.4, 12], [3.1, 44], [3.5, 45], [5.1, 12]], t > 3.1);
    const under = hold(t, 3.1, 3.5, 4.8, 5.2);
    if (swimming) {
      const reach = 2 * (phase / PI - floor(phase / PI)) - 1;
      stroke(p, [[x - 3, 14.6], [x + 6 * reach - 5, 14.6 - 7 * lift], [x + 10 * reach, 14.6 - 4.1 * lift]], 2, 0, min(1, lift * 4));
      for (const index of each(2)) p.dot(x - 9 - index * 3, 13 - lift * (2 + index), 1.1 * lift);
    }
    for (const from of [3.4, 3.8, 4.2, 4.5]) {
      const rise = linear(t, from, from + 0.7);
      p.dot(track(from, [[3.1, 44], [3.5, 45], [5.1, 12]])[0] + 2, 17.4 - 3.4 * rise, 0.9 * arc(rise));
    }
    p.ball(x + 2.5, mix(12.1 - 1.1 * lift, 16.6, under), mix(2.4, 2, under));
    stroke(p, range(55, (at) => [3 + 54 * at, mix(15.8, 13.6, under) + (1.1 - 0.5 * under) * sin(10 * PI * at + t * 5)]), 1.4);
  }),
  domino: story(6, (p, t) => {
    ground(p, 4, 58, 17.9);
    for (const index of each(8)) {
      const down = 1.05 + index * 0.17;
      const up = 3.25 + (7 - index) * 0.13;
      const fall = (index === 7 ? 1.42 : 1.02) * (between(t, down, down + 0.3) - between(t, up, up + 0.25));
      const x = 16 + index * 4.4;
      stroke(p, [[x, 17], [x + sin(fall) * 8.4, 17 - cos(fall) * 8.4]], 1.9, fall > 0.05 && fall < 0.98 ? 1 : 0, 1 - between(t, 4.9, 5.4));
    }
    const [kicked] = track(t, [[2.45, 51], [2.8, 56.6], [3, 56.6], [3.3, 51]]);
    p.dot(kicked, 15.2, 2, 0.2, { opacity: 1 - between(t, 4.9, 5.4) });
    const [x] = track(t, [[0.4, 8], [1.1, 13.4], [1.5, 12], [4.4, 12], [4.9, 8]]);
    p.ball(x, 15 - 2.4 * beat(t, 4.2, 4.6), 2.3);
  }),
  pinball: story(6, (p, t) => {
    const [x, y] = track(t, [[0.3, 8, 12], [0.7, 12, 14], [0.9, 12, 14], [1.25, 25.2, 11.6], [1.6, 20, 15.4], [1.9, 37.6, 15], [2.2, 47, 11.8], [2.45, 43.4, 9.6], [2.7, 46.6, 8.4], [3.3, 13, 14], [3.5, 13, 14], [3.9, 31, 14.4], [4.25, 38, 12], [5.2, 8, 12]], false);
    for (const [bumperX, bumperY, hits] of BUMPERS) {
      const glow = max(...hits.map((hit) => clamp(1 - abs(t - hit) * 4)));
      p.ring(bumperX, bumperY, 2.8 + glow * 0.8, 2.8 + glow * 0.8, glow, { width: 1.5 });
    }
    const kick = hold(t, 0.86, 0.94, 1.1, 1.3) + hold(t, 3.44, 3.52, 3.7, 3.9);
    stroke(p, [[5, 16], [14.4, 17.6 - kick * 4.4]], 1.8);
    p.ball(x, y, 2);
  }),
  dice: story(6, (p, t) => {
    const side = 8.4;
    const rolled = 5 * (1 - (1 - linear(t, 0.45, 2.9)) ** 2 - between(t, 3.9, 5.4));
    const step = floor(rolled);
    const angle = (rolled - step) * PI / 2;
    const [[x, y]] = turned([[-side / 2, -side / 2]], 8 + (step + 0.5) * side, 12 + side / 2, angle);
    const center = y + 1.2 - 2.2 * beat(t, 3.05, 3.35);
    const half = side / 2 - 0.6;
    stroke(p, turned([[-half, -half], [half, -half], [half, half], [-half, half], [-half, -half]], x, center, angle), 1.3);
    const face = FACES[Math.round(rolled)];
    turned(face, x, center, angle).forEach(([pipX, pipY], index) => {
      const radius = [1.6, 1.1, 1.1, 1.1, 1.1, 0.85][face.length - 1];
      if (index === 0) p.ball(pipX, pipY, radius);
      else p.dot(pipX, pipY, radius, 1);
    });
  }),
  shellGame: story(6.6, (p, t) => {
    const cups = each(3).map((cup) => SWAPS.reduce<{ x: number; slot: number; depth: number }>((state, [start, a, b, length]) => {
      if (t < start || (state.slot !== a && state.slot !== b)) return state;
      const v = between(t, start, start + length);
      const goal = state.slot === a ? b : a;
      return { x: mix(state.slot, goal, v), slot: goal, depth: sin(v * PI) * (state.slot === a ? 1 : -1) };
    }, { x: cup, slot: cup, depth: 0 }));
    const shown = 1 - between(t, 0.8, 1.2);
    const solved = between(t, 4.8, 5.1);
    const visible = t < 1.2 || t > 4.8;
    if (visible) p.ball(mix(10 + cups[0].x * 13, 8, between(t, 5.5, 6.1)), 16, 2);
    else p.ball(10, 16, 0);
    [0, 1, 2].sort((a, b) => cups[a].depth - cups[b].depth).forEach((cup) => {
      const wrong = cups[cup].slot === 0 ? hold(t, 3.95, 4.15, 4.4, 4.6) : 0;
      const lift = max(shown, solved, wrong);
      const x = 10 + cups[cup].x * 13;
      const y = 17.2 + cups[cup].depth * 0.8 - lift * 4.6;
      p.shape([[x - 4, y], [x - 2.4, y - 7 + lift], [x + 2.4, y - 7 + lift], [x + 4, y]], cups[cup].depth > 0 ? 0.35 : 0, 1 - between(t, 5.4, 5.8));
    });
  }),
  whackAMole: story(6.2, (p, t) => {
    const holes = [11, 26, 41];
    const pops = [[1, 0.5, 1.1, 1], [2, 1.5, 2.05, 1], [0, 2.35, 2.85, 0.5], [1, 3.1, 5.3, 1]];
    const [hole, from, to, height] = [...pops].reverse().find(([, start]) => t >= start) ?? pops[0];
    const hit = t > 3.55;
    const flat = hold(t, 3.52, 3.6, 3.9, 4.3);
    const up = height * hold(t, from, from + 0.12, to - 0.12, to) * (1 - 0.55 * flat);
    const x = holes[hole];
    if (up > 0.05) p.shape(disc(x, 17.4 - up * 5, 2.7 + 0.9 * flat, 2.7 - 1.2 * flat, 17), 1);
    p.ball(x, 17, 0);
    for (const spot of holes) p.ring(spot, 17.2, 4.2, 1.1, 0, { width: 1.1 });
    if (hit) for (const index of each(3)) {
      const angle = t * 5 + index / 3 * 2 * PI;
      p.dot(x + cos(angle) * 5, 8.4 + sin(angle) * 1.3, 0.9, 1, { opacity: hold(t, 3.7, 3.9, 4.9, 5.2) });
    }
    const [at] = track(t, [[0.4, 26], [1.3, 26], [1.7, 41], [2.2, 41], [2.7, 11], [2.9, 11], [3.3, 26]]);
    const swing = max(hold(t, 1.06, 1.14, 1.2, 1.4), hold(t, 2.02, 2.1, 2.16, 2.3), hold(t, 2.8, 2.88, 2.92, 3.05), hold(t, 3.46, 3.54, 3.6, 3.9));
    const place = (points: Point[]) => turned(points, at + 10, 15.4, mix(0.95, 0, swing));
    const away = hold(t, 0.4, 0.6, 4.1, 4.5);
    p.line(place([[0, 0], [-7, -1.4]]), 0, { width: 1.2, opacity: away });
    p.line(place([[-8, -3], [-8, 0.6]]), 0, { width: 2.6, opacity: away });
  }),
  slinky: story(5.8, (p, t) => {
    const flips = [[0.5, 0.85], [1.45, 0.75], [2.25, 0.65], [2.95, 0.6], [3.55, 0.6]];
    for (const index of [0, 1, 2, 3, 4, 5, 6]) {
      const moved = flips.reduce((state, [start, length], flip) => {
        const v = between(t, start + index * 0.045, start + index * 0.045 + length * 0.7);
        const next = flip % 2 ? 6 - index : index;
        return { x: state.x + v * 9, level: mix(state.level, next, v), rise: state.rise + sin(v * PI) * 5.4 };
      }, { x: 10, level: 6 - index, rise: 0 });
      const y = 17.3 - moved.level * (0.75 + 0.35 * beat(t, 4.3, 4.8)) - moved.rise;
      p.ring(moved.x, y, 3, 0.9, 1, { width: 1 });
    }
    p.ball(10 + 45 * between(t, 0.5, 4.2), 15, 0);
  }),
  rebound: story(5.8, (p, t) => {
    const swing = sin((t - 3.55) * 16) * Math.exp((3.55 - t) * 3.4) * (t > 3.55 ? 3 : 0);
    const push = 3 * beat(t, 1.1, 1.55) + 11 * beat(t, 3.02, 3.55);
    const bend = push - swing - 0.8 * beat(t, 1.55, 1.8);
    for (const index of [-1, 0, 1]) {
      const x = 38 + index * 2.8;
      stroke(p, curve([x, 6.2], [x + 1.7 * bend, 12], [x, 17.8]), 1.2);
    }
    for (const index of sides) stroke(p, [[35 + bend * 0.68, 12 + index * 2.9], [41 + bend * 0.68, 12 + index * 2.9]], 1);
    const [x] = track(t, [[0.4, 8], [1.1, 32.4], [1.55, 32.4], [2.1, 20], [2.4, 20], [2.8, 7], [3.02, 32.4], [3.55, 32.4], [3.85, 6], [4.15, 13], [4.5, 8]], t < 2.4 || t > 3.02);
    const squeeze = max(push / 11, hold(t, 3.8, 3.85, 3.88, 3.98));
    p.ball(x + push * 0.8, 12, 2.4, 1 - 0.25 * squeeze, 1 + 0.2 * squeeze);
  }),
  ducks: story(6.2, (p, t) => {
    stroke(p, range(27, (v) => [3 + 54 * v, 17.4 + sin(v * 36 + t * 5) * 0.4]), 1, 0, 0.6);
    const mother = 27 + (t - 0.3) * 3.6;
    const duck = (x: number, scale: number, phase: number, tempo = 6.5) => {
      const y = 16 - scale * 1.4 + sin(t * tempo + phase) * 0.5;
      const place = (points: Point[]) => turned(points, x, y, sin(t * tempo + phase) * 0.06, scale);
      p.shape(place([[-4.6, -1.8], [-2, -0.6], [2.4, -0.6], [3.4, 1], [1.6, 2], [-2.4, 2]]), 1);
      const [head, beak, tip] = place([[2.8, -2.8], [4, -2.6], [5.8, -2.4]]);
      p.dot(head[0], head[1], 1.6 * scale, 1);
      p.line([beak, tip], 0, { width: 1.1 * scale });
    };
    duck(mother, 1, 0);
    duck(mother - 10, 0.52, 1);
    duck(mother - 16.4, 0.52, 2.3);
    const late = t < 4.3 ? track(t, [[0.3, 4.2], [2.6, 5.2], [4.3, 27 + 4 * 3.6 - 22.8]])[0] : mother - 22.8;
    duck(late, 0.52, 3.6, t > 2.6 && t < 4.3 ? 19 : 6.5);
    p.ball(mother, 14.6, 1.6);
  }),
  frog: story(6, (p, t) => {
    const fly = (at: number): Point => [40 + sin(at * 6.1) * 6 - 5 * between(at, 2.2, 2.9), 10.4 + cos(at * 8.3) * 2.4];
    const missed: Point = [fly(1.45)[0], fly(1.45)[1] + (fly(1.45)[1] > 10.4 ? -4 : 4)];
    const caught = fly(3.2);
    const first = hold(t, 1.4, 1.52, 1.58, 1.8);
    const second = hold(t, 3.08, 3.2, 3.26, 3.55);
    const gulp = beat(t, 3.6, 4) + 0.6 * beat(t, 4, 4.25);
    const jump = 4.4 * beat(t, 4.5, 5.1);
    const mouth: Point = [12, 14.6 - jump];
    const aim = t < 2.4 ? missed : caught;
    const reach = max(first, second);
    const tip: Point = [mix(mouth[0], aim[0], reach), mix(mouth[1], aim[1], reach)];
    p.ring(10, 17.6, 7, 0.8, 0, { width: 1.1 });
    if (reach > 0.02) stroke(p, [mouth, tip], 1.4, 1);
    if (t < 3.2) p.dot(...fly(t), 0.95 * between(t, 0.4, 0.7));
    else if (second > 0.05) p.dot(...tip, 0.95);
    for (const side of [-1.7, 1.9]) p.dot(9 + side, 12.4 - gulp * 0.5 - jump, 1.4, 1);
    p.ball(9, 14.8 - jump, 2.9, 1.3 + gulp * 0.25 - jump * 0.05, 0.88 + jump * 0.05);
    const blink = beat(t, 2, 2.2);
    if (blink < 0.4) for (const side of [-1.7, 1.9]) p.erase(9.3 + side, 12.2 - gulp * 0.5 - jump, 0.55);
  }),
  sheep: story(6.2, (p, t) => {
    for (const x of [26, 31]) stroke(p, [[x, 18.2], [x, 13.6]], 1.5);
    stroke(p, [[24.6, 15], [32.4, 15]], 1.2);
    const flock = [
      track(t, [[0.35, 6], [2, 52]], false)[0],
      track(t, [[1.35, 6], [3, 52]], false)[0],
      track(t, [[2.3, 6], [3.1, 19], [3.8, 19], [4.1, 13], [4.25, 13], [5.5, 52]])[0],
    ];
    flock.forEach((x, index) => {
      const shown = clamp((x - 6) / 5) * clamp((52 - x) / 5);
      if (shown < 0.05) return;
      const jump = arc(linear(x, 17, 40));
      const y = 14.7 - jump * (index === 2 ? 6.5 : 5.8) - (index === 2 ? 1.2 * beat(t, 3.3, 3.6) : 0);
      for (const leg of [-1.6, 1.4]) stroke(p, [[x + leg, y + 1.2], [x + leg - jump * 0.8, y + 3.4 - jump * 0.6]], 1, 0, shown);
      for (const [dx, dy] of [[-1.8, 0], [0, -0.6], [1.6, 0], [0, 0.6]]) p.dot(x + dx, y + dy, 1.8, 1, { opacity: shown });
      p.dot(x + 3.8, y - 0.4, 1.2, 0, { opacity: shown });
    });
    p.ball(8, 12, 0);
  }),
  snail: story(6.2, (p, t) => {
    const [x] = track(t, [[0.3, 9], [1.9, 19], [3.6, 19], [5.6, 31]]);
    const [out] = track(t, [[1.95, 1], [2.1, 0.12], [2.8, 0.12], [3.15, 0.5], [3.4, 0.5], [3.7, 1]]);
    const falling = linear(t, 1.55, 1.95);
    ground(p, 4, 52, 18);
    const head = x + 3 + 4.6 * out + 0.7 * sin(t * 5) * out;
    stroke(p, [[x - 5 * mix(0.6, 1, out), 16.5], [head - 1.5, 16.5], [head, mix(16, 13.8, out)]], 3);
    for (const side of sides) {
      const tip: Point = [head + 1 + side * 2.1 * out, mix(15, 10, out) - 0.5 * side * cos(t * 4)];
      stroke(p, [[head, mix(16, 14, out)], tip], 1.05, 0, out);
      p.dot(...tip, 1.15 * out);
    }
    if (falling > 0 && falling < 1) p.dot(27.4, 6.7 + 4.3 * falling ** 2, 1.2, 1, { scaleY: 1.3 });
    for (const side of sides) p.dot(27.4 + side * 5 * linear(t, 1.95, 2.3), 11 + 3 * linear(t, 1.95, 2.3) ** 2, 0.8 * arc(linear(t, 1.95, 2.3)), 1);
    p.ball(x, 12.4 + 0.4 * hold(t, 2.05, 2.15, 3.3, 3.6), 4.65);
    p.erase(x, 12.4 + 0.4 * hold(t, 2.05, 2.15, 3.3, 3.6), 2.8);
    p.dot(x - 0.5, 12.4, 1.45, 1);
  }),
  inchworm: story(6, (p, t) => {
    const [tail] = track(t, [[0.4, 5], [0.8, 12], [1.5, 12], [1.9, 19], [4.1, 19], [4.5, 26]]);
    const [front] = track(t, [[0.85, 21], [1.25, 28], [1.95, 28], [2.3, 35], [4.55, 35], [4.95, 42]]);
    const lift = 4.2 * hold(t, 2.4, 2.8, 3.6, 4);
    const head = front - 0.5 * lift + 2.6 * sin((t - 2.8) * 6) * hold(t, 2.7, 2.9, 3.4, 3.6);
    const arch = 1 - (front - tail - 9) / 7;
    ground(p, 3, 52);
    stroke(p, range(18, (v) => [mix(tail, mix(front, head, v ** 3), v), 15 - (0.6 + arch * 6.4) * sin(v * PI) ** 2 - lift * v ** 3]), 3.3);
    stroke(p, [[head, 14 - lift], [head + 2.3, 10.6 - lift]], 1.15);
    p.ball(head, 13.8 - lift, 2.4);
  }),
  crab: story(6, (p, t) => {
    const [x] = track(t, [[0.4, 14], [1.5, 34], [2.5, 34], [3.5, 19], [4.4, 19], [5.4, 27]]);
    const y = 13.4 + 0.4 * cos(x * 1.7);
    for (const side of sides) {
      const snap = side > 0 ? beat(t, 1.6, 1.85) + beat(t, 1.95, 2.2) + beat(t, 3.95, 4.3) : beat(t, 3.6, 3.85) + beat(t, 3.95, 4.3);
      const hand = x + side * 9;
      const top = 10.6 - 1.1 * snap;
      stroke(p, [[x, y], [hand, 13.6], [hand, top]], 1.35);
      for (const finger of sides) stroke(p, [[hand, top], [hand + finger * 2, top - 1.3], [hand + finger * (2.1 - 1.7 * snap), top - 3.1]], 1.85);
      for (const index of each(2)) {
        const knee = x + side * (3.4 + index * 3);
        const step = sin(x * 1.7 + PI * index) * side;
        stroke(p, [[x + 2 * side, y], [knee, 14.6], [knee + side + step, 17.6 - max(0, step)]], 1.4);
      }
    }
    p.ball(x, y, 3.35, 1.48, 0.96);
  }),
  rocket: story(6.2, (p, t) => {
    [0.9, 1.3, 1.7].forEach((gone, index) => p.dot(42 - index * 5, 12, 1.3 * hold(t, 0.35, 0.6, gone, gone + 0.12), 1));
    const launch = linear(t, 2.3, 3.4);
    const x = 15 + 0.5 * sin(t * 60) * hold(t, 1.7, 1.9, 2.3, 2.4) + 36 * launch ** 2;
    const shown = 1 - between(launch, 0.82, 0.98);
    const landing = t > 3.5;
    const flame = (4 + 1.4 * sin(t * 28)) * between(t, 1.6, 2) * (landing ? 0 : 1);
    if (!landing) {
      for (const side of sides) p.shape([[x - 3, 12 + side * 2], [x - 8.4, 12 + side * 5.4], [x - 7, 12 + side * 2]], 0, shown);
      p.shape([[x - 7.6, 10.5], [x - 7.6 - flame, 12], [x - 7.6, 13.5]], 1, shown);
      p.shape([[x - 7, 9.4], [x + 2, 9.4], [x + 5.4, 10.4], [x + 8, 12], [x + 5.4, 13.6], [x + 2, 14.6], [x - 7, 14.6]], 0, shown);
    }
    for (const index of each(6)) {
      const v = linear(t, 1.9 + index * 0.22, 2.8 + index * 0.25);
      p.dot(max(3, x * 0.2 + 4 + index * 5.4), 12 + (index % 2 ? 2.4 : -2.4) * v, 1.7 * arc(v), 0, { opacity: 1 - v });
    }
    if (!landing) p.ball(x + 1.4, 12, 1.7 * shown);
    else {
      const down = linear(t, 3.6, 5.4);
      const drift = 26 - 16 * down + 2.4 * sin(down * 7) * (1 - down);
      const y = 11.3 + 4.7 * down;
      const open = hold(t, 3.5, 3.8, 5.3, 5.6);
      p.line(curve([drift - 4.4, y - 2.6], [drift, y - 8.2], [drift + 4.4, y - 2.6]), 0, { width: 1.6, opacity: open });
      for (const side of sides) stroke(p, [[drift + side * 4.4, y - 2.6], [drift, y]], 0.8, 0, open);
      p.ball(drift, y, 2 * between(t, 3.5, 3.7));
    }
  }),
  helicopter: story(6.2, (p, t) => {
    const [x, y] = track(t, [[1.3, 14.5, 14], [1.9, 15.5, 11.8], [3.7, 41, 11.9], [4.1, 43, 11.8], [4.9, 43, 14]]);
    const [turn] = track(t, [[0, 0], [1.2, 9], [4.8, 118], [5.4, 128], [6.2, 132]], false);
    const lean = 0.12 * hold(t, 1.9, 2.3, 3.2, 3.8);
    const place = (points: Point[]) => turned(points, x, y, lean);
    const [tail, fin] = place([[-11, -2], [-12.5, -4.2]]);
    stroke(p, [[x, y], tail, fin], 1.7);
    stroke(p, place([[0, -5], [0, 4]]), 1.3);
    stroke(p, place([[-4, 4], [4.5, 4], [6, 3.1]]), 1.2);
    p.bar(x + 1, y, 11, 5.9);
    p.ball(...place([[3.4, -0.3]])[0], 2);
    const reach = 2 + 7 * abs(cos(turn));
    stroke(p, place([[-reach, -5], [reach, -5]]), 1.4, 1);
    stroke(p, turned([[-1.8, 0], [1.8, 0]], ...tail, turn), 1.2);
    ground(p, 4, 54, 18.4);
  }),
  burger: story(6, (p, t) => {
    const land = (from: number, target: number) => mix(6.6, target, linear(t, from, from + 0.4) ** 2) - 0.85 * beat(t, from + 0.4, from + 0.6);
    const squish = 0.95 * beat(t, 2.95, 3.3);
    const x = 14;
    p.bar(x, 17, 15, 2.9);
    p.ball(x, land(0.5, 13.7) + squish, 1.5, 1 + 4.8 * between(t, 0.5, 0.75), 1);
    const y = land(1.3, 11.6) + squish;
    p.shape([[6, y - 0.9], [22, y - 0.9], [22, y + 0.5], [18, y + 0.5], [15.5, y + 2.9], [12, y + 0.5], [6, y + 0.5]], 0, between(t, 1.25, 1.5));
    const bun = between(t, 2.1, 2.6);
    const base = 10.1 + squish - 0.8 * beat(t, 2.3, 2.7);
    p.shape(curve([x - 7.7, base], [x, base - 8.4 * bun], [x + 7.7, base]), 1, bun);
    for (const [at, bites] of [[3.7, [[23, 9], [23.4, 13.4], [23, 17.6]]], [4.45, [[17.4, 7.6], [17.8, 12], [17.4, 17]]]] as const) {
      const bite = between(t, at, at + 0.1);
      for (const [biteX, biteY] of bites) if (bite > 0) p.erase(biteX, biteY, 3.7 * bite);
      for (const index of each(3)) {
        const v = linear(t, at, at + 0.7);
        p.dot(bites[1][0] - 2 + v * (4 + index * 3.4), 11 + index + 6 * v * v - 3 * arc(v) * 0.5, 0.9 * arc(v), index % 2);
      }
    }
  }),
  cookie: story(6, (p, t) => {
    const bites = [[0.7, 18, 8.4], [1.45, 17.4, 14.6], [2.15, 12.8, 18.2], [2.8, 13.6, 5.8], [3.4, 6, 16.8]];
    const wobble = 1.2 * bites.reduce((sum, [at]) => sum + beat(t, at, at + 0.28), 0);
    const last = between(t, 4.3, 4.6);
    const x = 12 - wobble;
    p.ball(x, 12 - 0.9 * beat(t, 4, 4.35), mix(6, R, last));
    for (const [dx, dy] of [[-2.7, -2.1], [1.5, -3.2], [-2, 2.2], [1.8, 0.6]]) p.erase(x + dx, 12 + dy, 0.86 * (1 - last));
    for (const [at, biteX, biteY] of bites) {
      const bite = between(t, at, at + 0.14) * (1 - last);
      if (bite > 0) p.erase(biteX - wobble, biteY, 3.7 * bite);
      const v = linear(t, at, at + 0.7);
      p.dot(biteX + 7 * v, mix(biteY, 17.8, v * v) - 1.6 * arc(v) * (biteY > 8 ? 1 : 0), 0.95 * arc(v), 1);
      p.dot(biteX + 4.4 * v, mix(biteY, 17.6, v), 0.75 * arc(v));
    }
  }),
  toast: story(6, (p, t) => {
    const clink = between(t, 0.5, 1.15) - between(t, 1.9, 2.5);
    const drink = hold(t, 2.8, 3.3, 4.2, 4.7);
    const empty = between(t, 3.2, 4.2);
    for (const side of sides) {
      const place = (points: Point[]) => turned(points, 22 + side * (11 - 5.05 * clink), 16.8, side * (0.72 * drink - 0.29 * clink));
      stroke(p, place([[-2.8, -9.8], [-2.4, -5.9], [0, -4], [2.4, -5.9], [2.8, -9.8], [-2.8, -9.8]]), 1.25);
      stroke(p, place([[0, -4], [0, 0]]), 1.25);
      stroke(p, place([[-2.2, 0], [2.2, 0]]), 1.45);
      const [fill] = place([[0, -6.75]]);
      const radius = 1.8 * (1 - empty);
      if (side === -1) p.ball(...fill, radius, 1.3, 1);
      else p.dot(...fill, radius, 1, { scaleX: 1.3 });
    }
    for (const index of [-1, 0, 1]) {
      const v = linear(t, 1.12, 1.75);
      p.dot(22 + index * 5 * v, 7.2 - (index === 0 ? 1.4 : 0.6) * arc(v) + 3 * v * v, 1 * arc(v), 1);
    }
  }),
  chopping: story(6.2, (p, t) => {
    const [cut] = track(t, [[0.5, 0], [1.35, 1], [2.05, 2], [2.6, 3], [3.05, 4]], false);
    const edge = 9.35 + 5.2 * sin(cut * PI) ** 2;
    ground(p, 3, 46, 18);
    const bowl = hold(t, 2.9, 3.3, 5.3, 5.7);
    stroke(p, curve([47, 12.6], [51.6, 22.8], [56.2, 12.6]), 1.5, 0, bowl);
    for (const index of each(4)) {
      const slice = linear(cut, index + 0.5, index + 1.08);
      const feed = between(cut % 1, 0.58, 0.98);
      const toss = linear(t, 3.5 + index * 0.3, 3.9 + index * 0.3);
      const x = mix(22 - index * 4 + 4 * min(index, floor(cut) + feed) + (18 - index * 4.75) * slice, 51.6, toss);
      const y = mix(15.5 - 4.5 * arc(slice), 15, toss) - 5.6 * arc(toss);
      const size = 2.1 * (1 - 0.75 * between(toss, 0.7, 1));
      p.shape([[x - size, y - size], [x + size, y - size], [x + size, y + size], [x - size, y + size]], 1, 1 - between(t, 5.3, 5.7));
    }
    const knife = 20 + 1.4 * cos(cut * PI) ** 2 - 12 * between(t, 3.2, 3.6);
    p.shape([[knife - 1, edge], [knife + 5, edge], [knife + 8.5, edge - 4], [knife - 1, edge - 4]]);
    stroke(p, [[knife + 7, edge - 2.9], [knife + 13.5, edge - 2.9]], 2);
    p.ball(knife + 13.5, edge - 2.9, 1.25);
  }),
  bubbleGum: story(5.8, (p, t) => {
    const x = 14;
    const [size] = track(t, [[0.4, 2.7], [1, 4.6], [1.3, 4.6], [1.6, 2.7], [1.9, 2.7], [2.6, 5], [2.8, 4.8], [3.5, 6.3], [3.8, 6.5]]);
    const popped = t > 3.85;
    const thin = popped ? 0 : between(size, 2.8, 4.6);
    if (thin > 0) {
      const tremble = sin(t * 38) * 0.18 * between(t, 3.3, 3.7);
      p.dot(x, 12, size + tremble - 0.6, 1, { opacity: 0.3 * thin });
      p.ring(x, 12, size + tremble - 0.6, size + tremble - 0.6, 1, { width: 1.2, opacity: thin });
      p.ring(x, 12, size - 2.2, size - 2.2, 1, { width: 1.1, opacity: thin, from: -2.5, to: -1.8 });
    }
    const burst = linear(t, 3.85, 4.2);
    if (burst > 0 && burst < 1) for (const index of each(8)) {
      p.line(turned([[4.4 + burst * 1.4, 0], [5.4 + burst * 1.1, 0]], x, 12, index / 8 * 2 * PI + 0.3), 1, { width: 1.4, opacity: 1 - burst });
    }
    const splat = popped ? 1 - between(t, 4.5, 4.9) : 0;
    p.ball(x, 12 + 1.4 * splat, R * (1 - thin * 0.999), 1 + 0.9 * splat, 1 - 0.4 * splat);
  }),
  drum: story(5.8, (p, t) => {
    const [count] = track(t, [[0.5, 0], [1.7, 2], [2.5, 4], [3.2, 7], [3.9, 12]], false);
    const final = between(t, 3.9, 4.2) * (1 - between(t, 4.32, 4.42));
    const lift = (side: number) => t > 3.9 ? final : abs(sin((count + (side > 0 ? 1 : 0)) * PI / 2)) ** 0.6 * between(t, 0.35, 0.7);
    const boom = clamp((t - 4.42) * 30) * (1 - between(t, 4.45, 5));
    const y = 13 + (t < 3.9 ? (1 - min(lift(-1), lift(1))) * 0.4 : boom * 0.8 * sin(t * 40));
    p.ring(22, y, 7 + boom * 0.6, 1.7, boom, { width: 1.2 });
    stroke(p, [[15, 13], [15.6, 17.7], [28.4, 17.7], [29, 13]], 1.2);
    stroke(p, [[15.4, 14.4], [19, 17], [22, 14.9], [25, 17], [28.6, 14.4]], 0.8, 0, 0.6);
    for (const side of sides) {
      const tip: Point = [22 + side * 2.4, 12.4 - lift(side) * 5];
      stroke(p, [tip, [22 + side * 10, 7.4 + lift(side) * 0.6]], 1.1);
      if (side < 0) p.ball(...tip, 1.4);
      else p.dot(...tip, 1.4, 1);
      for (const index of each(2)) stroke(p, turned([[10 + 2.6 * (1 - boom), 0], [12.6 + 2.6 * (1 - boom), 0]], 22, 14.4, side > 0 ? -0.3 + index * 0.42 : PI + 0.3 - index * 0.42), 1.3, 1, boom);
    }
  }),
  camera: story(6, (p, t) => {
    const [lens] = track(t, [[0.5, 2.4], [0.9, 3.4], [1.3, 3.4], [1.6, 2.1], [1.9, 2.8]]);
    const click = beat(t, 2.3, 2.55);
    const y = 12.9 + click * 0.7;
    const [slide] = track(t, [[2.8, 17], [3.6, 29]]);
    const right = slide + 5;
    if (right > 23) {
      const left = max(22.6, slide - 5);
      stroke(p, [[left, 7.6], [right, 7.6], [right, 17.2], [left, 17.2], [left, 7.6]], 1.2);
      const developed = between(t, 3.6, 4.6);
      p.shape([[25.6, 14.6], [28, 11.6], [29.6, 13.2], [31, 12], [32.6, 14.6]], 0.6, developed);
      p.dot(31.2, 10, 1, 1, { opacity: developed });
    }
    stroke(p, [[5, y - 4.3], [9, y - 4.3], [10, y - 6.3], [15, y - 6.3], [16, y - 4.3], [21, y - 4.3], [21, y + 4.3], [5, y + 4.3], [5, y - 4.3]], 1.55);
    p.bar(6.5, y - 5.6 + click, 3.2, 1.3);
    p.ball(13, y, lens - 1.7 * click);
    p.dot(18.5, y - 2, 0.85);
    for (const angle of [-0.67, 0, 0.67]) stroke(p, turned([[2, 0], [2 + 4 * click, 0]], 21.8, 10.1, angle), 1.3, 1, click);
  }),
  zipper: story(6.2, (p, t) => {
    const [pulled] = track(t, [[0.4, 0], [1.3, 19], [2.1, 19], [2.9, 42], [3.5, 42], [5.3, 0]]);
    const slide = pulled + (sin(t * 34) * 0.9 - 0.6) * hold(t, 1.35, 1.45, 1.95, 2.1);
    for (const index of each(17)) {
      const x = 1 + index * 2.6;
      const open = clamp((x - slide) / 14);
      const gap = open * open * 3.6 + open * 0.6;
      const side = index % 2 === 0 ? -1 : 1;
      stroke(p, [[8 + x, 12 + side * (gap + 1.7)], [8 + x, 12 + side * (gap - 0.5)]], 1.5);
    }
    p.ball(8 + slide, 12, R);
    stroke(p, [[8 + slide, 12], [max(2, 3 + slide), 13.4 + 0.8 * sin(t * 6)]], 1.5, 1);
  }),
  stamp: story(6.2, (p, t) => {
    const marks = [[0.95, 11, 5], [1.75, 23, 7], [2.65, 36, 9]];
    const [x, lift] = track(t, [[0.4, 11, 0], [1.05, 11, 0], [1.45, 23, 0], [1.85, 23, 0], [2.2, 36, 0], [2.4, 36, 1.2], [2.6, 36, 1.2], [2.8, 36, 0], [3.2, 36, 0], [3.7, 30, 0]]);
    const press = max(...marks.map(([at]) => clamp(1 - abs(t - at) / 0.13)));
    const y = mix(10.8 - lift, 15.4, press);
    const away = 1 - between(t, 3.5, 3.9);
    ground(p, 4, 56, 18.2);
    for (const [at, center, width] of marks) if (t > at) p.bar(center, 17, width, 1.6, 1);
    p.shape([[x - 3.6, y + 0.8], [x - 3.6, y - 0.8], [x + 3.6, y - 0.8], [x + 3.6, y + 0.8]], 0, away);
    stroke(p, [[x, y - 0.8], [x, y - 3]], 1.6, 0, away);
    p.ball(x, y - 2.8, 1.8 * away);
    p.line([[46, 11.6], [48.8, 14.4], [54, 7.6]], 1, { width: 2, part: between(t, 3.9, 4.4) });
  }),
  magnifier: story(6.2, (p, t) => {
    const [lens, height] = track(t, [[0.4, 8, 0], [2, 40, 0], [2.4, 34, 0], [2.7, 35, 0], [3, 35, -0.6], [3.7, 35, 0.4], [4, 35, 0], [5.4, 8, 0]]);
    const found = between(t, 2.5, 2.9);
    for (const index of each(8)) {
      const x = 8 + index * 5.4;
      const near = clamp(1 - abs(x - lens) / 5.2);
      const target = index === 5 ? found : 0;
      const radius = mix(1.1, 3, near * near * (3 - 2 * near)) + 0.5 * target * beat(t, 2.8, 3.9);
      if (index === 0) p.ball(x, 12, radius, 1, 1, near);
      else p.dot(x, 12, radius, max(near, target));
    }
    p.ring(lens, 11.4 + height, 5, 5, 0, { width: 1.3 });
    stroke(p, [[lens + 3.7, 15.1 + height], [lens + 6.2, 17.5 + height]], 1.9);
  }),
  clock: story(5.8, (p, t) => {
    const minutes = 6 * PI * between(t, 0.4, 3) + 0.12 * (between(t, 4.4, 4.5) + between(t, 4.8, 4.9));
    const ring = hold(t, 3, 3.1, 3.9, 4.1);
    const x = 14 + 0.5 * sin(t * 48) * ring;
    p.ring(x, 12, 6.1, 6.1, 0, { width: 1.3 });
    stroke(p, turned([[0, 0], [0, -4.4]], x, 12, minutes), 1.2, 1);
    stroke(p, turned([[0, 0], [0, -2.8]], x, 12, minutes / 12 + PI / 2), 1.5, 1);
    for (const side of sides) for (const index of each(2)) {
      const reach = 8.6 + index * 2.4 + 0.6 * sin(t * 24);
      p.ring(x, 12, reach, reach * 0.53, 1, { width: 1.3, opacity: ring * (1 - index * 0.35), from: (side > 0 ? 0 : PI) - 0.5, to: (side > 0 ? 0 : PI) + 0.5 });
    }
    p.ball(x, 12, 1);
  }),
  sunrise: story(6, (p, t) => {
    const [height] = track(t, [[0.1, 20.5], [1.6, 13.2], [3.9, 13.2], [5.4, 21]]);
    stroke(p, [[7, 17.2], [35, 17.2]], 1.2);
    if (height < 20.8) p.shape(disc(21, height, 4.4, 4.4, 16.6), 1);
    for (const index of each(5)) {
      const rays = hold(t, 1.4 + index * 0.12, 1.8 + index * 0.12, 3.7, 4.1);
      p.line(turned([[5.9, 0], [5.8 + 1.7 * rays, 0]], 21, 13.2, PI + (index + 0.5) / 5 * PI), 1, { width: 1.2, opacity: rays });
    }
    const [cloud] = track(t, [[2, 50], [5, 8]], false);
    const shown = hold(t, 2, 2.5, 4.5, 5);
    for (const [dx, dy, radius] of [[-3.4, 0.4, 1.7], [0, -0.5, 2.3], [3.4, 0.4, 1.8]]) p.dot(cloud + dx, 10.4 + dy, radius, 0, { opacity: shown });
    p.ball(21, 17, 0);
  }),
  planet: story(6, (p, t) => {
    const x = 18;
    const angle = 0.6 + 3 * PI * (0.6 * linear(t, 0.2, 5.8) + 0.4 * between(t, 0.2, 5.8));
    const half = (front: boolean) => {
      p.ring(x, 12, 9.4, 2.7, 0.2, { rotation: -0.36, from: front ? 0 : PI, to: front ? PI : 2 * PI });
      if (sin(angle) > 0 !== front) return;
      const [[moonX, moonY]] = turned([[cos(angle) * 9.4, sin(angle) * 2.7]], x, 12, -0.36);
      p.dot(moonX, moonY, 1.6 + 0.3 * sin(angle));
    };
    const flown = linear(t, 2.3, 3.5);
    const tail = linear(t, 2.6, 3.8);
    if (tail < 1 && flown > 0) stroke(p, [[56 - 26 * flown, 6.4 + 9 * flown], [56 - 26 * tail, 6.4 + 9 * tail]], 1.3, 1, 1 - tail);
    if (flown > 0 && flown < 1) p.dot(56 - 26 * flown, 6.4 + 9 * flown, 1.4, 1, { opacity: 1 - flown ** 3 });
    half(false);
    p.ball(x, 12, 4);
    half(true);
  }),
  rainCloud: story(6.4, (p, t) => {
    const cloud = (time: number) => 13 + 24 * between(time, 0.4, 5.8);
    const x = cloud(t);
    const y = 10 + 0.4 * cos(t * 2.4);
    RAINDROPS.forEach((from, index) => {
      const v = linear(t, from, from + 0.75);
      if (v === 0 || v === 1) return;
      const dropX = cloud(from) - 5.4 + (index * 3 % 4) * 3.6 - 1.6 * v;
      stroke(p, [[dropX, 12 + 4.6 * v], [dropX - 0.7, 13.6 + 4.6 * v]], 1.4, 1, min(1, arc(v) * 1.5));
    });
    const flash = hold(t, 2.85, 2.9, 2.96, 3.02) + hold(t, 3.08, 3.12, 3.3, 3.5);
    if (flash > 0.02) p.shape(turned(LIGHTNING, x + 2, 11.6, 0), 1, flash);
    p.bar(x, y + 0.6, 18.5, 5.4);
    p.dot(x - 4, y - 0.3, 3.25);
    p.ball(x + 1.3, y - 1.2, 3.25, 1.26, 1, 0);
  }),
  lighthouse: story(6.2, (p, t) => {
    const sweep = cos(linear(t, 0.5, 5.4) * PI * 3);
    const reach = 42 * sweep;
    if (reach > 1) p.shape([[12, 8.4], [12 + reach, 8.4 - 2.6 * sweep], [12 + reach, 8.4 + 5.4 * sweep]], 1, 0.3);
    const boat = mix(53, 33, linear(t, 0.4, 5.6));
    const lit = clamp((reach - boat + 14) / 6);
    const bob = 0.4 * sin(t * 3.4);
    p.shape([[boat - 4, 15.4 + bob], [boat + 4, 15.4 + bob], [boat + 2.6, 17.4 + bob], [boat - 2.8, 17.4 + bob]], lit);
    p.shape([[boat - 0.2, 14.8 + bob], [boat - 0.2, 10.2 + bob], [boat - 3.4, 14.8 + bob]], lit);
    stroke(p, range(30, (v) => [4 + 52 * v, 18 + 0.3 * sin(v * 40 + t * 3)]), 1);
    p.shape([[10.4, 10], [13.6, 10], [14.8, 17.8], [9.2, 17.8]]);
    p.ball(12, 8.4, 1.7 + max(0, sweep) * 0.8, 1, 1, 0.35 + 0.65 * abs(sweep));
  }),
  sprout: story(6.6, (p, t) => {
    const grow = between(t, 0.5, 1.6) * (1 - between(t, 5.4, 6));
    const leaf = between(t, 1.1, 1.7) * grow;
    const bloom = between(t, 1.8, 2.4);
    const wind = sin((t - 2.6) * 5) * hold(t, 2.6, 3, 4.2, 5);
    const x = 16;
    const top: Point = [x + 1.8 * wind, 17.4 - grow * 8.1];
    stroke(p, [[8, 17.9], [24, 17.9]], 1.2);
    if (grow > 0.05) stroke(p, curve([x, 17.8], [x + 1.4, 14.6], top), 1.3);
    for (const side of sides) stroke(p, curve([x + 0.6, 16.4], [x + side * 2, 13.2 + 0.6 * wind], [x + side * 4.4 * leaf, 14.6 + 0.8 * side * wind]), 1.3, 0, leaf);
    for (const index of each(5)) {
      const angle = index / 5 * 2 * PI - PI / 2;
      const v = linear(t, 3.4 + index * 0.3, 4.6 + index * 0.3);
      const from: Point = [top[0] + cos(angle) * 2.7 * bloom, top[1] + sin(angle) * 2.7 * bloom];
      p.dot(mix(from[0], x + 12 + index * 5, v) + sin(v * 9) * 1.4 * (1 - v), mix(from[1], 17, v * v), 1.5 * bloom, 1, { opacity: 1 - between(v, 0.75, 1) });
    }
    p.ball(...top, 1.6);
  }),
  fish: story(6.2, (p, t) => {
    const [x] = track(t, [[0.4, 10], [1.8, 24], [2.5, 26], [2.95, 41], [3.5, 42], [5.6, 10]]);
    const facing = mix(1, -1, between(t, 3.5, 3.85));
    const eaten = 2.92;
    const y = 12 + sin(t * 3.6) * 1.4 * (1 - hold(t, 2.4, 2.6, 3, 3.3));
    const flap = sin(t * (t > 2.4 && t < 3 ? 30 : 11)) * 1.6;
    const full = 1 + 0.12 * beat(t, eaten, 3.4);
    const back = (distance: number) => x - facing * distance;
    p.shape([[back(3.4), y], [back(7.2), y - 2.6 + flap * 0.4], [back(6), y + flap * 0.3], [back(7.2), y + 2.6 + flap * 0.4]], 1);
    p.ball(x, y, 2.9, (0.35 + 1.3 * abs(facing)) * full, 1.1 * full);
    p.erase(x + facing * 2.6, y - 0.6, 0.6 * abs(facing));
    if (t < eaten) p.dot(46.4, mix(5.9, 12, linear(t, 1.3, eaten)), 1.1 * between(t, 1.2, 1.4));
    for (const [from, center] of [[0.9, 21], [1.5, 28], [4, 36], [4.6, 27]]) {
      const v = linear(t, from, from + 0.9);
      if (v > 0 && v < 1) p.ring(center + sin(v * 9), 12 - v * 5, 0.9, 0.9, 0, { width: 0.7, opacity: 1 - v });
    }
  }),
  muncher: story(6, (p, t) => {
    const x = track(t, [[0.4, 9], [2.7, 45], [3.4, 45], [5, 9]], false)[0];
    const back = between(t, 3, 3.3);
    const big = hold(t, 2.7, 2.95, 4.7, 5.1);
    const radius = 4.4 + 1.5 * big;
    const moving = (t > 0.4 && t < 2.7) || (t > 3.4 && t < 5);
    const bite = moving ? abs(sin(t * 8.4)) * 0.75 : 0.18 + 0.5 * beat(t, 2.7, 3);
    for (const index of each(5)) {
      const pellet = 17 + index * 6.4;
      if (t < 2.7 && pellet > x + 2) p.dot(pellet, 12, 1.1);
    }
    if (t < 2.7) p.dot(50, 12, 2 + 0.4 * sin(t * 9), 1);
    const [ghost] = track(t, [[3.3, 27], [4.4, 16]], false);
    const caught = between(t, 4.12, 4.25);
    if (t > 3.2 && caught < 1) {
      const shown = between(t, 3.2, 3.5) * (1 - caught);
      p.shape([...disc(ghost, 11.4, 2.7, 3.4, 11.4), [ghost + 2.7, 15], [ghost + 1.4, 13.8], [ghost, 15], [ghost - 1.4, 13.8], [ghost - 2.7, 15]].filter(([, y]) => y < 11.4 || y > 11.5) as Point[], 0, shown);
    }
    const direction = PI * back;
    p.shape([[x, 12], ...range(32, (v) => {
      const angle = direction + mix(bite, 2 * PI - bite, v);
      return [x + cos(angle) * radius, 12 + sin(angle) * radius];
    })], 1);
    p.ball(x, 12, 0);
  }),
  ufo: story(6.4, (p, t) => {
    const [x] = track(t, [[0.4, 48], [1.4, 13], [2.7, 13], [3.7, 42], [4.3, 42], [5.1, 51]]);
    const ship = 8 + sin(t * 6) * 0.4;
    const shown = hold(t, 0.35, 0.8, 4.5, 5);
    const beam = hold(t, 1.5, 1.7, 2.4, 2.6);
    const lifted = between(t, 1.7, 2.4);
    const drop = linear(t, 3.9, 4.25);
    if (beam > 0) p.shape([[x - 1.4, ship + 1], [x + 1.4, ship + 1], [x + 4.8, 18.2], [x - 4.8, 18.2]], 1, beam * 0.28);
    if (drop === 0) p.ball(mix(8, 13, between(t, 0.4, 0.9)), mix(mix(12, 16, between(t, 0.4, 0.9)), ship + 1, lifted), 2.3 * (1 - between(lifted, 0.6, 1)));
    else p.ball(mix(42, 8, between(t, 4.5, 5.9)), mix(ship + 1, 16, drop * drop) - 3.4 * beat(t, 4.25, 4.55) - 1.4 * beat(t, 4.55, 4.8), 2.3 * between(drop, 0, 0.3));
    p.shape(disc(x, ship - 0.2, 2.4, 2.4, ship), 1, shown * 0.8);
    p.dot(x, ship + 0.4, 1.5, 0, { scaleX: 4, opacity: shown });
    for (const index of [-1, 0, 1]) p.dot(x + index * 3, ship + 0.5, 0.55, 1, { opacity: shown * (0.4 + 0.6 * abs(sin(t * 5 + index))) });
  }),
};
