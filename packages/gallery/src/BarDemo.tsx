import { useState, type ReactNode } from "react";
import { ChatInputToolbar, ChatMessages, ChatPanel, type ChatBarEntry } from "@schlenkr/quassel";
import { research } from "./samples";
import "./bar.css";

type Setup = "one" | "several" | "overflow" | "attention";

const SETUPS: readonly Setup[] = ["one", "several", "overflow", "attention"];

const icon = (path: ReactNode) => (
  <svg fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} viewBox="0 0 24 24">{path}</svg>
);

const listIcon = icon(<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />);
const fileIcon = icon(<path d="M6 3h8l4 4v14H6zM14 3v4h4" />);
const botIcon = icon(<><rect height="8" rx="2" width="14" x="5" y="9" /><path d="M12 5v4M9 13h.01M15 13h.01" /></>);
const checkIcon = icon(<path d="m5 12 4 4 10-10" />);
const helpIcon = icon(<><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.2M12 17h.01" /></>);

const todos = [
  { text: "Read the change log", done: true },
  { text: "Draft the release notes", done: false },
  { text: "Check the links", done: false },
  { text: "Publish to the wiki", done: false },
] as const;

const Rows = ({ rows }: { rows: readonly (readonly [string, string])[] }) => (
  <ul className="bar-rows">
    {rows.map(([name, detail]) => <li key={name}><strong>{name}</strong><span>{detail}</span></li>)}
  </ul>
);

const todo: ChatBarEntry = {
  id: "todo",
  icon: listIcon,
  label: "To-do",
  count: `${todos.filter((item) => item.done).length}/${todos.length}`,
  summary: "Drafting the release notes",
  order: 10,
  content: (
    <ul className="bar-todo">
      {todos.map((item) => <li data-done={item.done} key={item.text}>{item.text}</li>)}
    </ul>
  ),
};

const changes: ChatBarEntry = {
  id: "changes",
  icon: fileIcon,
  label: "Changes",
  count: 3,
  summary: "docs/release-notes.md",
  order: 20,
  content: <Rows rows={[["docs/release-notes.md", "new"], ["docs/index.md", "edited"], ["CHANGELOG.md", "edited"]]} />,
};

const agents: ChatBarEntry = {
  id: "agents",
  icon: botIcon,
  label: "Agents",
  count: 2,
  summary: "2 running",
  order: 30,
  content: <Rows rows={[["writer", "0:42"], ["reviewer", "0:08"]]} />,
};

const checks: ChatBarEntry = {
  id: "checks",
  icon: checkIcon,
  label: "Checks",
  count: "4/6",
  summary: "Link check running",
  order: 40,
  content: <Rows rows={[["Spelling", "passed"], ["Links", "running"], ["Build", "waiting"]]} />,
};

const notes: ChatBarEntry = {
  id: "notes",
  icon: fileIcon,
  label: "Notes",
  count: 1,
  summary: "Keep the tone plain",
  order: 50,
  content: <Rows rows={[["Tone", "Keep it plain"]]} />,
};

function Question({ onAnswer }: { onAnswer: () => void }) {
  const [picked, setPicked] = useState<string>();
  return (
    <div className="bar-question">
      <strong>Which audience are the notes for?</strong>
      {["Developers", "End users"].map((option) => (
        <label data-picked={picked === option} key={option}>
          <input checked={picked === option} name="audience" onChange={() => setPicked(option)} type="radio" />
          {option}
        </label>
      ))}
      <button disabled={picked === undefined} onClick={onAnswer} type="button">Submit</button>
    </div>
  );
}

export function BarDemo() {
  const [setup, setSetup] = useState<Setup>("several");
  const [answered, setAnswered] = useState(false);
  const question: ChatBarEntry = {
    id: "question",
    icon: helpIcon,
    label: "Question",
    count: 1,
    summary: "Audience",
    attention: true,
    onDismiss: () => setAnswered(true),
    content: <Question onAnswer={() => setAnswered(true)} />,
  };
  const entries: Record<Setup, readonly ChatBarEntry[]> = {
    one: [todo],
    several: [todo, changes, agents],
    overflow: [todo, changes, agents, checks, notes],
    attention: answered ? [todo, changes] : [todo, changes, question],
  };
  return (
    <>
      <div className="stage-head">
        <div>
          <h2>Input bar</h2>
          <p>Entries sit on the composer. A click opens one, Escape closes it, an entry that waits for you opens itself. Narrow the window to see the overflow.</p>
        </div>
        <div className="toggles">
          {SETUPS.map((entry) => (
            <button aria-pressed={entry === setup} className="toggle" key={entry} onClick={() => { setSetup(entry); setAnswered(false); }} type="button">{entry}</button>
          ))}
        </div>
      </div>
      <div className="stage-body">
        <ChatPanel bar={entries[setup]} className="panel" composer={<ChatInputToolbar onSend={() => undefined} rows={1} />} maxWidth={760}>
          <ChatMessages messages={research} />
        </ChatPanel>
      </div>
    </>
  );
}
