import { useEffect, useRef, type RefObject } from "react";

export interface Annotation {
  target: string;
  title: string;
  code: string;
  ring?: boolean;
  above?: boolean;
}

const HEAD = 13;
const LANE = 582;
const LABEL_TOP = 598;
const EDGE = 26;

const point = (x: number, y: number, angle: number): string => {
  const side = (turn: number) => `${x + Math.cos(angle + turn) * HEAD} ${y + Math.sin(angle + turn) * HEAD}`;
  return `M${side(0.5)}L${x} ${y}L${side(-0.5)}`;
};

function upwards(fromX: number, toX: number, toY: number) {
  return { line: `M${fromX} ${LABEL_TOP + 4}Q${fromX + 12} ${(LABEL_TOP + toY) / 2 + 4} ${toX} ${toY}`, head: point(toX, toY, Math.atan2(20, fromX + 12 - toX)) };
}

function around(fromX: number, toX: number, toY: number) {
  const startY = LABEL_TOP + 24;
  return {
    line: `M${fromX} ${startY}C${LANE} ${startY} ${LANE} ${startY - 20} ${LANE} ${startY - 60}L${LANE} ${toY + 46}C${LANE} ${toY + 6} ${LANE - 8} ${toY - 12} ${toX} ${toY}`,
    head: point(toX, toY, -0.14),
  };
}

function circle(x: number, y: number, width: number, height: number): string {
  const steps = 40;
  return Array.from({ length: steps + 1 }, (_, index) => {
    const turn = -2.2 + (index / steps) * Math.PI * 2.14;
    const drift = 1 + (index / steps) * 0.07;
    return `${index === 0 ? "M" : "L"}${(x + Math.cos(turn) * width * drift).toFixed(1)} ${(y + Math.sin(turn) * height * drift).toFixed(1)}`;
  }).join("");
}

function Note({ note, root }: { note: Annotation; root: RefObject<HTMLDivElement | null> }) {
  const label = useRef<HTMLDivElement>(null);
  const line = useRef<SVGPathElement>(null);
  const head = useRef<SVGPathElement>(null);
  const ring = useRef<SVGPathElement>(null);
  useEffect(() => {
    let request = 0;
    const follow = () => {
      const origin = root.current?.getBoundingClientRect();
      const target = [...root.current?.querySelectorAll(note.target) ?? []].at(-1)?.getBoundingClientRect();
      if (origin && target && label.current && line.current && head.current) {
        const x = target.x - origin.x;
        const y = target.y - origin.y;
        const width = label.current.offsetWidth;
        const center = Math.min(x + target.width / 2, origin.width - EDGE - 60);
        const left = note.above ? Math.max(EDGE, Math.min(origin.width - EDGE - width, center - width / 2)) : LANE - 70 - width;
        label.current.style.left = `${left}px`;
        const drawn = note.above
          ? upwards(Math.max(left + 20, Math.min(left + width - 20, center + 14)), center, y + target.height + (note.ring ? 13 : 5))
          : around(left + width + 10, x + target.width + 7, y + Math.min(target.height / 2, 60));
        ring.current?.setAttribute("d", circle(x + target.width / 2, y + target.height / 2, target.width / 2 + 10, target.height / 2 + 8));
        line.current.setAttribute("d", drawn.line);
        head.current.setAttribute("d", drawn.head);
      }
      request = requestAnimationFrame(follow);
    };
    follow();
    return () => cancelAnimationFrame(request);
  }, [note.ring, note.target, root]);
  return (
    <>
      <svg aria-hidden="true" className="tour-arrow"><path pathLength={1} ref={line} /><path ref={head} />{note.ring && <path className="tour-ring" pathLength={1} ref={ring} />}</svg>
      <div className="tour-note" ref={label}>
        {note.title}
        <code>{note.code}</code>
      </div>
    </>
  );
}

export function Annotations({ notes, root }: { notes: readonly Annotation[]; root: RefObject<HTMLDivElement | null> }) {
  return notes.map((note) => <Note key={note.title} note={note} root={root} />);
}
