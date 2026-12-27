import { useEffect, useRef, type RefObject } from "react";

export interface Annotation {
  target: string;
  title: string;
  code: string;
  ring?: boolean;
}

const COLUMN = 606;
const HEAD = 11;

function arrow(fromX: number, fromY: number, toX: number, toY: number): { line: string; head: string } {
  const bend = Math.min(34, Math.abs(fromX - toX) * 0.22);
  const controlX = (fromX + toX) / 2;
  const controlY = Math.min(fromY, toY) - bend;
  const angle = Math.atan2(controlY - toY, controlX - toX);
  const side = (turn: number) => `${toX + Math.cos(angle + turn) * HEAD} ${toY + Math.sin(angle + turn) * HEAD}`;
  return {
    line: `M${fromX} ${fromY}Q${controlX} ${controlY} ${toX} ${toY}`,
    head: `M${side(0.5)}L${toX} ${toY}L${side(-0.5)}`,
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
        const y = target.top - origin.top + Math.min(target.height / 2, 60);
        const top = Math.max(40, Math.min(origin.height - 70, y));
        label.current.style.top = `${top - 18}px`;
        const margin = note.ring ? 14 : 0;
        const drawn = arrow(COLUMN - 8, top, target.right - origin.left + 7 + margin, y);
        ring.current?.setAttribute("d", circle(target.x - origin.x + target.width / 2, target.y - origin.y + target.height / 2, target.width / 2 + 10, target.height / 2 + 8));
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
      <div className="tour-note" ref={label} style={{ left: COLUMN }}>
        {note.title}
        <code>{note.code}</code>
      </div>
    </>
  );
}

export function Annotations({ notes, root }: { notes: readonly Annotation[]; root: RefObject<HTMLDivElement | null> }) {
  return notes.map((note) => <Note key={note.title} note={note} root={root} />);
}
