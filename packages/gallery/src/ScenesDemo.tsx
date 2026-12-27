import { useState } from "react";
import { ActivityIndicator, activityScenes, ChatMessages, defaultActivityScenes, type ActivityScene, type Message } from "@schlenkr/quassel";
import { sceneGroups } from "./sceneGroups";

const ALL = Object.keys(activityScenes);
const DEFAULT = Object.keys(defaultActivityScenes);
const pick = (names: readonly string[]): Record<string, ActivityScene> => Object.fromEntries(names.map((name) => [name, activityScenes[name]]));
const SINGLE = new Map(ALL.map((name) => [name, pick([name])]));

const messages: Message[] = [
  { key: "request", role: "user", text: "Compare the last two exports.", closed: true },
  { key: "read", role: "tool", text: "", tool: { id: "read", name: "Comparing rows", arguments: "{}" } },
];

const label = (name: string) => name.replace(/([A-Z])/g, " $1").toLowerCase();

const codeOf = (picked: readonly string[]) => {
  const removed = DEFAULT.filter((name) => !picked.includes(name));
  const added = picked.filter((name) => !DEFAULT.includes(name));
  if (removed.length + added.length === 0) return "<ChatMessages messages={messages} running />";
  if (picked.length === ALL.length) return "<ChatMessages activityScenes={activityScenes} messages={messages} running />";
  if (picked.length <= removed.length + added.length) {
    return `const { ${picked.join(", ")} } = activityScenes;\n\n<ChatMessages activityScenes={{ ${picked.join(", ")} }} messages={messages} running />`;
  }
  const lines = [
    removed.length > 0 && `const { ${removed.join(", ")}, ...scenes } = defaultActivityScenes;`,
    added.length > 0 && `const { ${added.join(", ")} } = activityScenes;`,
  ].filter(Boolean);
  const scenes = [removed.length > 0 ? "...scenes" : "...defaultActivityScenes", ...added].join(", ");
  return `${lines.join("\n")}\n\n<ChatMessages activityScenes={{ ${scenes} }} messages={messages} running />`;
};

export function ScenesDemo() {
  const [picked, setPicked] = useState<readonly string[]>(DEFAULT);
  const toggle = (name: string) => setPicked((all) => all.includes(name) ? all.filter((entry) => entry !== name) : [...all, name]);
  return (
    <>
      <div className="scenes-preview">
        <div>
          <ChatMessages activityScenes={pick(picked)} key={picked.at(-1)} messages={messages} running />
        </div>
        <div>
          <ChatMessages
            codeBlockOptions={{ showCopyButton: true, wrap: true }}
            messageActions={{ copy: false, copyFormatted: false }}
            messages={[{ key: "code", role: "assistant", text: `\`\`\`tsx\n${codeOf(picked)}\n\`\`\``, closed: true }]}
          />
        </div>
        <div className="scenes-status">
          <span role="status">{`${picked.length} of ${ALL.length} scenes play.`}</span>
          <button className="toggle" onClick={() => setPicked(DEFAULT)} type="button">Default</button>
          <button className="toggle" onClick={() => setPicked(ALL)} type="button">All</button>
          <button className="toggle" onClick={() => setPicked([])} type="button">None</button>
        </div>
      </div>
      <div className="scenes" data-quassel="">
        {sceneGroups.map(({ title, names }) => (
          <section key={title}>
            <h3>{title}</h3>
            <div className="scenes-grid">
              {names.map((name) => (
                <button aria-pressed={picked.includes(name)} className="scene" key={name} onClick={() => toggle(name)} type="button">
                  <ActivityIndicator scenes={SINGLE.get(name)} />
                  <span>{label(name)}</span>
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
