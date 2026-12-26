import { useState } from "react";
import { ActivityIndicator, activityScenes, ChatMessages, type ActivityScene, type Message } from "@schlenkr/quassel";

const NAMES = Object.keys(activityScenes);
const SINGLE: Record<string, Record<string, ActivityScene>> = Object.fromEntries(NAMES.map((name) => [name, { [name]: activityScenes[name] }]));
const messages: Message[] = [
  { key: "request", role: "user", text: "Compare the last two exports." },
  { key: "read", role: "tool", text: "", tool: { id: "read", name: "Comparing rows", arguments: "{}" } },
];

const label = (name: string) => name.replace(/([A-Z])/g, " $1").toLowerCase();

export function ScenesDemo() {
  const [chosen, setChosen] = useState<readonly string[]>(NAMES);
  const toggle = (name: string) => setChosen((all) => all.includes(name) ? all.filter((entry) => entry !== name) : [...all, name]);
  return (
    <div className="scenes">
      <div className="scenes-chat">
        <ChatMessages activityScenes={Object.fromEntries(chosen.map((name) => [name, activityScenes[name]]))} messages={messages} running />
      </div>
      <div className="scenes-head">
        <span>{chosen.length} of {NAMES.length}</span>
        <button className="toggle" onClick={() => setChosen(NAMES)} type="button">All</button>
        <button className="toggle" onClick={() => setChosen([])} type="button">None</button>
      </div>
      <div className="scenes-grid" data-quassel="">
        {NAMES.map((name) => (
          <button aria-pressed={chosen.includes(name)} className="scene" key={name} onClick={() => toggle(name)} type="button">
            <ActivityIndicator scenes={SINGLE[name]} />
            <span>{label(name)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
