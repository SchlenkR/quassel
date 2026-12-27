import { abs, between, fade, max, mix, PI, R, sin, X, Y, type ActivityScene, type Pen } from "./kit";
import { SECONDS } from "./stage";

/** Turns an endless motion into a scene. spread runs from 0 (a single dot) to 1 (the full figure). */
const motion = (draw: (pen: Pen, time: number, spread: number) => void): ActivityScene => ({
  seconds: SECONDS,
  draw: (pen, progress) => draw(pen, progress * SECONDS, fade(progress)),
});

export const motionScenes: Record<string, ActivityScene> = {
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
