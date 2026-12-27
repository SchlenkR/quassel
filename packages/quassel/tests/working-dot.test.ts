import assert from "node:assert/strict";
import { test } from "node:test";
import { createDirector } from "../src/working/director";
import { createPen, DOT_RADIUS, WIDTH, type Pen } from "../src/working/pen";
import { activityScenes as scenes, defaultActivityScenes } from "../src/working/scenes";

const TOLERANCE = 0.5;
const TOP = 5;
const BOTTOM = 19;

/** Records the extent of everything painted, a stand-in for the canvas. */
function createRecorder() {
  let path: number[][] = [];
  let painted: number[][] = [];
  const include = (margin: number) => { painted = [...painted, ...path.flatMap(([x, y]) => [[x - margin, y - margin], [x + margin, y + margin]])]; };
  const context = {
    globalAlpha: 1,
    globalCompositeOperation: "source-over",
    lineWidth: 1,
    save() {},
    restore() { context.globalCompositeOperation = "source-over"; },
    beginPath() { path = []; },
    closePath() {},
    moveTo(x: number, y: number) { path.push([x, y]); },
    lineTo(x: number, y: number) { path.push([x, y]); },
    ellipse(x: number, y: number, radiusX: number, radiusY: number) { path.push([x - radiusX, y - radiusY], [x + radiusX, y + radiusY]); },
    roundRect(x: number, y: number, width: number, height: number) { path.push([x, y], [x + width, y + height]); },
    fill() { if (context.globalAlpha > 0.05 && context.globalCompositeOperation === "source-over") include(0); },
    stroke() { if (context.globalAlpha > 0.05) include(context.lineWidth / 2); },
  };
  const pen = createPen(context as unknown as CanvasRenderingContext2D, [100, 100, 100], [0, 0, 255]);
  const extent = (draw: (pen: Pen) => void) => {
    painted = [];
    draw(pen);
    const xs = painted.map(([x]) => x);
    const ys = painted.map(([, y]) => y);
    return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
  };
  return { pen, extent };
}

const single = { left: 8 - DOT_RADIUS, right: 8 + DOT_RADIUS, top: 12 - DOT_RADIUS, bottom: 12 + DOT_RADIUS };
const { pen, extent } = createRecorder();

function assertSingle(name: string, draw: (pen: Pen) => void) {
  const actual = extent(draw);
  for (const side of ["left", "right", "top", "bottom"] as const) {
    assert.ok(Math.abs(actual[side] - single[side]) <= TOLERANCE, `${name} ${side}: ${actual[side]}`);
  }
}

function assertInside(name: string, position: number, draw: (pen: Pen) => void) {
  const { left, right, top, bottom } = extent(draw);
  assert.ok(left >= 0 && right <= WIDTH && top >= TOP && bottom <= BOTTOM, `${name} at ${position}: ${[left, top, right, bottom]}`);
}

test("every scene grows out of the single dot, stays within its height and returns to it", () => {
  for (const [name, { draw, seconds }] of Object.entries(scenes)) {
    assert.ok(seconds >= 5 && seconds <= 7, `${name}: ${seconds}`);
    assertSingle(`${name} start`, (target) => draw(target, 0));
    assertSingle(`${name} end`, (target) => draw(target, 1));
    for (let step = 0; step <= 400; step++) assertInside(name, step / 400, (target) => draw(target, step / 400));
  }
});

test("the default is a selection, the other scenes stay available", () => {
  const names = Object.keys(defaultActivityScenes);
  assert.equal(names.length, 67);
  assert.ok(Object.keys(scenes).length > names.length);
  names.forEach((name) => assert.equal(scenes[name], defaultActivityScenes[name]));
});

test("the director plays without a pause and repeats a scene only after half of the others", () => {
  const values = [0.1, 0.8, 0.4, 0.99, 0, 0.6];
  const names = Object.keys(scenes);
  let index = 0;
  const director = createDirector(0, () => scenes, () => values[index++ % values.length]);
  let played: string[] = [];
  for (let time = 0; time < 1000; time += 0.1) {
    const name = director.draw(pen, time);
    if (played.at(-1) !== name) played = [...played, name];
  }
  assert.ok(played.length > 150);
  played.forEach((name, position) => assert.ok(!played.slice(Math.max(0, position - Math.floor(names.length / 2)), position).includes(name), name));
});

test("a host can play its own scenes and add or remove them while the indicator runs", () => {
  const own = { seconds: 1, draw: (target: Pen, progress: number) => target.dot(8 + progress, 12) };
  let current: Record<string, typeof own> = { own };
  const director = createDirector(0, () => current);
  assert.equal(director.draw(pen, 0.5), "own");
  assert.equal(director.draw(pen, 1.5), "own");
  current = { other: own };
  assert.equal(director.draw(pen, 2.6), "other");
});
