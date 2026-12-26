import type { ActivityScene } from "./kit";
import { clamp, type Pen } from "./pen";

export interface Director {
  /** Returns the name of the scene drawn. */
  draw(pen: Pen, time: number): string;
}

/** Plays one random scene after another and holds each one back until half of the others have been shown. */
export function createDirector(start: number, getScenes: () => Record<string, ActivityScene>, random: () => number = Math.random): Director {
  let recent: string[] = [];
  const pick = () => {
    const scenes = getScenes();
    const names = Object.keys(scenes);
    const kept = Math.floor(names.length / 2);
    const held = kept > 0 ? recent.slice(-kept) : [];
    const available = names.filter((name) => !held.includes(name));
    const name = available[Math.floor(random() * available.length)];
    recent = [...held, name];
    return { name, ...scenes[name] };
  };
  let current = pick();
  let since = start;
  return {
    draw(pen, time) {
      if (time - since >= current.seconds) {
        current = pick();
        since = time;
      }
      current.draw(pen, clamp((time - since) / current.seconds));
      return current.name;
    },
  };
}
