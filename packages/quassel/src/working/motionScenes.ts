import { abs, between, cos, ease, fade, floor, max, mix, PI, R, sin, X, Y, type Pen, type ActivityScene } from "./kit";

const SECONDS = 4;

/** Turns an endless motion into a scene. spread runs from 0 (a single dot) to 1 (the full figure). */
const motion = (draw: (pen: Pen, time: number, spread: number) => void): ActivityScene => ({
  seconds: SECONDS,
  draw: (pen, progress) => draw(pen, progress * SECONDS, fade(progress)),
});

export const motionScenes: Record<string, ActivityScene> = {
  orbit: motion((pen, time, spread) => {
    const angle = time * 2.2;
    const bodies = [
      { x: cos(angle), depth: sin(angle), tint: 0.9 * spread },
      { x: -cos(angle), depth: -sin(angle), tint: 0 },
    ].sort((a, b) => a.depth - b.depth);
    for (const { x, depth, tint } of bodies) {
      pen.dot(X + (4 + x * 7) * spread, Y + depth * 1.5 * spread, R + depth * 0.7 * spread, tint, { opacity: mix(1, 0.72 + 0.14 * (depth + 1), spread) });
    }
  }),
  wave: motion((pen, time, spread) => {
    for (let index = 0; index < 4; index++) {
      const height = sin(time * 2.4 - index * 0.85);
      pen.dot(X + index * 8 * spread, Y + height * 2.6 * spread, mix(R, 2.3, spread), -height * spread);
    }
  }),
  tide: motion((pen, time, spread) => {
    for (let index = 0; index < 6; index++) {
      const size = (1 + sin(time * 1.9 - index * 0.7)) / 2;
      pen.dot(X + index * 6.4 * spread, Y, mix(R, 1 + size * 1.7, spread), size * spread);
    }
  }),
  cradle: motion((pen, time, spread) => {
    const swing = sin(time * 3.5);
    for (let index = 0; index < 4; index++) {
      const lift = index === 0 ? max(0, -swing) : index === 3 ? max(0, swing) : 0;
      const angle = lift * 0.9 * spread;
      pen.dot(
        X + (6 + index * 5.4) * spread + (index ? 1 : -1) * sin(angle) * 9,
        Y + (2 - (1 - cos(angle)) * 14) * spread,
        mix(R, 2.4, spread),
        lift > 0.02 ? spread : 0,
      );
    }
  }),
  leapfrog: motion((pen, time, spread) => {
    const round = floor(time / 1.25);
    const leap = ease((time % 1.25) / 0.7);
    const gap = 9 * spread;
    const radius = R - 0.2 * spread;
    for (const index of [1, 2]) {
      pen.dot(X + (index - leap) * gap, Y + spread, radius, (round % 3) + index === 3 ? spread : 0);
    }
    pen.dot(X + 2 * leap * gap, Y + spread - sin(leap * PI) * 5.4 * spread, radius, round % 3 === 0 ? spread : 0);
  }),
  juggle: motion((pen, time, spread) => {
    for (let index = 0; index < 3; index++) {
      const throws = time * 0.62 + index / 3;
      const phase = throws % 1;
      const flying = phase < 0.72;
      const v = flying ? phase / 0.72 : (phase - 0.72) / 0.28;
      const direction = floor(throws) % 2 ? 1 : -1;
      const x = flying ? mix(-direction * 5.5, direction * 5.5, v) : direction * (5.5 - sin(v * PI) * 1.2);
      const y = flying ? 4.4 - sin(v * PI) * 9 : 4.4 + sin(v * PI) * 0.4;
      pen.dot(X + (8 + x) * spread, Y + y * spread, mix(R, 2.1, spread), index ? 0 : spread);
    }
  }),
  tableTennis: motion((pen, time, spread) => {
    const phase = time * 0.8 % 2;
    const v = phase < 1 ? phase : 2 - phase;
    const opacity = between(spread, 0.3, 1);
    pen.dot(mix(X, X + 4 + v * 28, spread), Y + (3.5 - abs(sin(v * PI * 2)) * 8) * spread, mix(R, 2.2, spread), spread);
    if (opacity < 0.05) return;
    const left = X - 0.5 + max(0, 1 - v * 9) * 1.6;
    const right = X + 36.5 - max(0, 1 - (1 - v) * 9) * 1.6;
    pen.line([[X + 18, Y + 6], [X + 18, Y + 3]], 0, { width: 1.3, opacity });
    pen.line([[left, Y - 4], [left, Y + 3]], 0, { width: 2, opacity });
    pen.line([[right, Y - 4], [right, Y + 3]], 0, { width: 2, opacity });
  }),
};
