import { createContext, type ReactNode } from "react";
import { DEMOS, type DemoId } from "./demos";

const GUIDE = "https://github.com/SchlenkR/quassel/blob/main/docs/guide.md";

export type Scheme = "light" | "dark";
export const SchemeContext = createContext<Scheme>("light");

export function Toggles<T extends string>({ label, values, value, onChange }: { label: string; values: readonly T[]; value: T; onChange: (value: T) => void }) {
  return (
    <div aria-label={label} className="control" role="group">
      <span>{label}</span>
      <div className="toggles">
        {values.map((entry) => (
          <button aria-pressed={entry === value} key={entry} onClick={() => onChange(entry)} type="button">{entry}</button>
        ))}
      </div>
    </div>
  );
}

export function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return <label className="control"><input checked={checked} onChange={(event) => onChange(event.target.checked)} type="checkbox" />{label}</label>;
}

export function Stage({ demo, controls, plain = false, compact = false, children }: { demo: DemoId; controls?: ReactNode; plain?: boolean; compact?: boolean; children: ReactNode }) {
  const { title, kind, text, api, guide } = DEMOS.find(({ id }) => id === demo)!;
  return (
    <>
      <header className="stage-head">
        <div className="stage-title">
          <h2>{title}</h2>
          <span className="kind" data-extension={kind === "Built in" ? undefined : ""}>{kind}</span>
        </div>
        <p>{text}</p>
        <div className="stage-api">
          {api.map((name) => <code key={name}>{name}</code>)}
          <a href={`${GUIDE}#${guide}`}>Guide</a>
        </div>
      </header>
      {controls && <div className="controls">{controls}</div>}
      {plain ? children : <div className="stage-body" data-compact={compact ? "" : undefined}>{children}</div>}
    </>
  );
}
