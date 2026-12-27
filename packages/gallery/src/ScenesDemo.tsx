import { useState } from "react";
import { ActivityIndicator, activityScenes, ChatMessages, type ActivityScene, type Message } from "@schlenkr/quassel";
import { sceneGroups } from "./sceneGroups";

const COUNT = Object.keys(activityScenes).length;
const pick = (names: readonly string[]): Record<string, ActivityScene> => Object.fromEntries(names.map((name) => [name, activityScenes[name]]));
const SINGLE = new Map(Object.keys(activityScenes).map((name) => [name, pick([name])]));

const messages: Message[] = [
  { key: "request", role: "user", text: "Compare the last two exports.", closed: true },
  { key: "read", role: "tool", text: "", tool: { id: "read", name: "Comparing rows", arguments: "{}" } },
];

const label = (name: string) => name.replace(/([A-Z])/g, " $1").toLowerCase();

const codeOf = (picked: readonly string[]) => picked.length === 0
  ? "<ChatMessages messages={messages} running />"
  : `const { ${picked.join(", ")} } = activityScenes;\n\n<ChatMessages activityScenes={{ ${picked.join(", ")} }} messages={messages} running />`;

export function ScenesDemo() {
  const [picked, setPicked] = useState<readonly string[]>([]);
  const toggle = (name: string) => setPicked((all) => all.includes(name) ? all.filter((entry) => entry !== name) : [...all, name]);
  return (
    <>
      <div className="scenes-preview">
        <div>
          <ChatMessages activityScenes={picked.length === 0 ? activityScenes : pick(picked)} key={picked.at(-1)} messages={messages} running />
        </div>
        <div>
          <ChatMessages
            codeBlockOptions={{ showCopyButton: true, wrap: true }}
            messageActions={{ copy: false, copyFormatted: false }}
            messages={[{ key: "code", role: "assistant", text: `\`\`\`tsx\n${codeOf(picked)}\n\`\`\``, closed: true }]}
          />
        </div>
        <div className="scenes-status">
          <span role="status">{picked.length === 0 ? `All ${COUNT} scenes play. Click some to play only those.` : `${picked.length} of ${COUNT} scenes play.`}</span>
          {picked.length > 0 && <button className="toggle" onClick={() => setPicked([])} type="button">Play all</button>}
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
