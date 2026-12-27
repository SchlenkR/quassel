import { between, clamp, cos, fade, linear, max, min, mix, PI, R, sin, X, Y, type ActivityScene, type Pen, type Point } from "./kit";

export type Stage = Pen & {
  ball(x: number, y: number, radius?: number, scaleX?: number, scaleY?: number, tint?: number): void;
};
type Key = readonly [at: number, ...values: number[]];

/** The length of a scene whose drawing runs on progress alone. */
export const SECONDS = 5;

/** Grows the picture out of the single dot and back into it; the ball is what remains of the dot. */
export const stage = (seconds: number, paint: (stage: Stage, progress: number) => void): ActivityScene => ({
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

/** A stage whose time runs in seconds. */
export const story = (seconds: number, paint: (stage: Stage, time: number) => void): ActivityScene =>
  stage(seconds, (p, progress) => paint(p, progress * seconds));

export const track = (time: number, keys: readonly Key[], smooth = true): number[] => {
  const index = max(0, keys.filter(([at]) => at <= time).length - 1);
  const from = keys[index];
  const to = keys[min(keys.length - 1, index + 1)];
  const v = from === to ? 0 : (smooth ? between : linear)(time, from[0], to[0]);
  return from.slice(1).map((value, position) => mix(value, to[position + 1], v));
};
export const stroke = (p: Pen, points: readonly Point[], width = 1.4, tint = 0, opacity = 1) => p.line(points, tint, { width, opacity });
export const arc = (v: number) => 4 * v * (1 - v);
export const beat = (time: number, from: number, to: number) => arc(linear(time, from, to));
export const hold = (time: number, from: number, to: number, until: number, gone: number) => between(time, from, to) * (1 - between(time, until, gone));
export const each = (count: number) => Array.from({ length: count }, (_, index) => index);
export const range = (count: number, point: (v: number) => Point): Point[] => each(count + 1).map((index) => point(index / count));
export const ground = (p: Pen, left: number, right: number, y = 17.5) => stroke(p, [[left, y], [right, y]], 1.1, 0, 0.6);
export const wheel = (p: Pen, x: number, y: number, r: number) => p.ring(x, y, r, r, 0, { width: 1.5 });
export const sides = [-1, 1];
/** An ellipse cut off below lowest. */
export const disc = (x: number, y: number, rx: number, ry: number, lowest = Infinity): Point[] => each(40).map((index) => {
  const angle = index / 40 * 2 * PI;
  return [x + cos(angle) * rx, min(lowest, y + sin(angle) * ry)];
});
export const outline = (radius: number, shape: (angle: number) => number): Point[] => each(72).map((index) => {
  const angle = index / 72 * 2 * PI;
  return [cos(angle) * radius * shape(angle), sin(angle) * radius * shape(angle)];
});
export const polygon = (corners: number, angle: number) => {
  const step = 2 * PI / corners;
  return cos(PI / corners) / cos((((angle % step) + step) % step) - step / 2);
};
export const teeth = (radius: number, count: number) => outline(radius, (angle) => 1 + 0.17 * (2 * clamp(0.5 + sin(angle * count) * 1.2) - 1));
