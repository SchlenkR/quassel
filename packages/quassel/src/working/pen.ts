export type Point = readonly [x: number, y: number];
export type Rgb = readonly [red: number, green: number, blue: number];

export const WIDTH = 60;
/** One line of text; scenes draw around y = 12. */
export const HEIGHT = 18;
export const TOP = 3;
export const DOT_RADIUS = 2.7;

interface DotOptions {
  scaleX?: number;
  scaleY?: number;
  opacity?: number;
}

interface LineOptions {
  width?: number;
  part?: number;
  opacity?: number;
}

interface RingOptions {
  width?: number;
  opacity?: number;
  rotation?: number;
  from?: number;
  to?: number;
}

export interface Pen {
  dot(x: number, y: number, radius?: number, tint?: number, options?: DotOptions): void;
  erase(x: number, y: number, radius: number): void;
  line(points: readonly Point[], tint?: number, options?: LineOptions): Point;
  ring(x: number, y: number, radiusX: number, radiusY: number, tint?: number, options?: RingOptions): void;
  bar(x: number, y: number, width: number, height: number, tint?: number): void;
  shape(points: readonly Point[], tint?: number, opacity?: number): void;
}

export const mix = (from: number, to: number, amount: number) => from + (to - from) * amount;
export const clamp = (value: number) => Math.max(0, Math.min(1, value));

export function createPen(context: CanvasRenderingContext2D, muted: Rgb, accent: Rgb): Pen {
  const color = (tint: number) => `rgb(${muted.map((channel, index) => Math.round(mix(channel, accent[index], clamp(tint)))).join(", ")})`;
  const paint = (opacity: number, draw: () => void) => {
    context.save();
    context.globalAlpha = clamp(opacity);
    context.beginPath();
    draw();
    context.restore();
  };
  return {
    dot(x, y, radius = DOT_RADIUS, tint = 0, { scaleX = 1, scaleY = 1, opacity = 1 } = {}) {
      if (radius <= 0.02) return;
      paint(opacity, () => {
        context.fillStyle = color(tint);
        context.ellipse(x, y, radius * scaleX, radius * scaleY, 0, 0, 2 * Math.PI);
        context.fill();
      });
    },
    erase(x, y, radius) {
      paint(1, () => {
        context.globalCompositeOperation = "destination-out";
        context.ellipse(x, y, radius, radius, 0, 0, 2 * Math.PI);
        context.fill();
      });
    },
    line(points, tint = 0, { width = 1.8, part = 1, opacity = 1 } = {}) {
      const lengths = points.slice(1).map((point, index) => Math.hypot(point[0] - points[index][0], point[1] - points[index][1]));
      let rest = lengths.reduce((sum, length) => sum + length, 0) * part;
      let end = points[0];
      if (rest <= 0.05) return end;
      paint(opacity, () => {
        context.strokeStyle = color(tint);
        context.lineWidth = width;
        context.lineCap = "round";
        context.lineJoin = "round";
        context.moveTo(end[0], end[1]);
        lengths.forEach((length, index) => {
          if (rest <= 0 || length === 0) return;
          const reached = Math.min(1, rest / length);
          end = [mix(points[index][0], points[index + 1][0], reached), mix(points[index][1], points[index + 1][1], reached)];
          context.lineTo(end[0], end[1]);
          rest -= length;
        });
        context.stroke();
      });
      return end;
    },
    ring(x, y, radiusX, radiusY, tint = 0, { width = 1.4, opacity = 1, rotation = 0, from = 0, to = 2 * Math.PI } = {}) {
      paint(opacity, () => {
        context.strokeStyle = color(tint);
        context.lineWidth = width;
        context.lineCap = "round";
        context.ellipse(x, y, Math.max(0.1, radiusX), Math.max(0.1, radiusY), rotation, from, to);
        context.stroke();
      });
    },
    bar(x, y, width, height, tint = 0) {
      paint(1, () => {
        context.fillStyle = color(tint);
        context.roundRect(x - width / 2, y - height / 2, width, height, Math.min(width, height) / 2);
        context.fill();
      });
    },
    shape(points, tint = 0, opacity = 1) {
      paint(opacity, () => {
        context.fillStyle = color(tint);
        points.forEach(([x, y]) => context.lineTo(x, y));
        context.closePath();
        context.fill();
      });
    },
  };
}
