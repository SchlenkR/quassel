import { useEffect, useRef, useSyncExternalStore } from "react";
import { createDirector } from "./director";
import type { ActivityScene } from "./kit";
import { createPen, HEIGHT, TOP, WIDTH, type Rgb } from "./pen";
import { defaultActivityScenes } from "./scenes";

const STILL_QUERY = "(prefers-reduced-motion: reduce), (forced-colors: active)";
const COLOR_CHECK_SECONDS = 1;

function subscribeStill(onChange: () => void) {
  const query = window.matchMedia(STILL_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** Reads the color back from a pixel, so every CSS color notation of a theme works. */
function readRgb(color: string): Rgb {
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const context = canvas.getContext("2d")!;
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  const [red, green, blue] = context.getImageData(0, 0, 1, 1).data;
  return [red, green, blue];
}

function animate(canvas: HTMLCanvasElement, getScenes: () => Record<string, ActivityScene>): (() => void) | undefined {
  const context = canvas.getContext("2d");
  if (!context) return undefined;
  const director = createDirector(performance.now() / 1000, getScenes);
  const style = getComputedStyle(canvas);
  let colors = "";
  let checked = Number.NEGATIVE_INFINITY;
  let pen = createPen(context, [0, 0, 0], [0, 0, 0]);
  let enlarged = 1;
  let request = 0;
  const frame = (milliseconds: number) => {
    const time = milliseconds / 1000;
    if (time - checked >= COLOR_CHECK_SECONDS) {
      checked = time;
      enlarged = Math.max(1, canvas.clientWidth / WIDTH);
      const { color, caretColor } = style;
      if (colors !== color + caretColor) {
        colors = color + caretColor;
        pen = createPen(context, readRgb(color), readRgb(caretColor));
      }
    }
    const scale = Math.max(2, window.devicePixelRatio || 1) * enlarged;
    if (canvas.width !== Math.round(WIDTH * scale)) {
      canvas.width = Math.round(WIDTH * scale);
      canvas.height = Math.round(HEIGHT * scale);
    }
    context.setTransform(scale, 0, 0, scale, 0, -TOP * scale);
    context.clearRect(0, TOP, WIDTH, HEIGHT);
    canvas.dataset.scene = director.draw(pen, time);
    request = requestAnimationFrame(frame);
  };
  const observer = new IntersectionObserver((entries) => {
    cancelAnimationFrame(request);
    if (entries[entries.length - 1].isIntersecting) request = requestAnimationFrame(frame);
  });
  observer.observe(canvas);
  return () => {
    observer.disconnect();
    cancelAnimationFrame(request);
  };
}

export interface ActivityIndicatorProps {
  /** The scenes to play; default: `defaultActivityScenes`. */
  scenes?: Record<string, ActivityScene>;
}

/** The animated dot of a running chat, 60 by 18 pixels. Decorative: the host adds the text for screen readers. */
export function ActivityIndicator({ scenes = defaultActivityScenes }: ActivityIndicatorProps) {
  const latest = useRef(scenes);
  latest.current = scenes;
  const canvas = useRef<HTMLCanvasElement>(null);
  const reduced = useSyncExternalStore(subscribeStill, () => window.matchMedia(STILL_QUERY).matches, () => true);
  const still = reduced || Object.keys(scenes).length === 0;
  useEffect(() => still || !canvas.current ? undefined : animate(canvas.current, () => latest.current), [still]);
  if (still) return <span aria-hidden className="qsl:ml-[3px] qsl:size-[6px] qsl:rounded-full qsl:bg-muted-foreground qsl:forced-colors:bg-[CanvasText]" />;
  return <canvas aria-hidden className="qsl:-ml-[2px] qsl:block qsl:h-[18px] qsl:w-[60px] qsl:text-muted-foreground qsl:caret-primary" ref={canvas} />;
}
