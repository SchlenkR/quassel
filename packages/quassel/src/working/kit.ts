import { clamp, DOT_RADIUS, mix, type Pen, type Point } from "./pen";

export { clamp, mix, type Pen, type Point };
export const { abs, cos, floor, max, min, PI, sin } = Math;
export const X = 8;
export const Y = 12;
export const R = DOT_RADIUS;

/** progress runs from 0 to 1, both ends show the single dot at X, Y with radius R and tint 0. */
export interface ActivityScene {
  seconds: number;
  draw: (pen: Pen, progress: number) => void;
}

/** Smoothstep, clamped to 0..1. */
export const ease = (value: number) => {
  const v = clamp(value);
  return v * v * (3 - 2 * v);
};
/** Eased 0..1 while value moves from from to to. */
export const between = (value: number, from: number, to: number) => ease((value - from) / (to - from));
/** Linear 0..1 while value moves from from to to. */
export const linear = (value: number, from: number, to: number) => clamp((value - from) / (to - from));
/** 0 to 1 at the start, back to 0 at the end. */
export const fade = (progress: number, rise = 0.15, fall = 0.15) => ease(progress / rise) * (1 - ease((progress - 1 + fall) / fall));
/** A quadratic curve as points. */
export const curve = (from: Point, control: Point, to: Point): Point[] => Array.from({ length: 17 }, (_, index) => {
  const v = index / 16;
  return [
    mix(mix(from[0], control[0], v), mix(control[0], to[0], v), v),
    mix(mix(from[1], control[1], v), mix(control[1], to[1], v), v),
  ];
});
/** Rotates and scales points around the origin, then moves them to x, y. */
export const turned = (points: readonly Point[], x: number, y: number, angle: number, scale = 1): Point[] => points.map(([px, py]) => [
  x + (px * cos(angle) - py * sin(angle)) * scale,
  y + (px * sin(angle) + py * cos(angle)) * scale,
]);
