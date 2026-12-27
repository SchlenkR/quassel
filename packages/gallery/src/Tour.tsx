import { useEffect, useReducer, useRef, useState } from "react";
import {
  activityScenes,
  applyEvent,
  ChatInputToolbar,
  ChatMessages,
  ChatPanel,
  DetailModeSwitch,
  channelMessages,
  QuasselProvider,
  type ChatEvent,
  type ChatInputHandle,
  type ChatMicrophone,
  type DetailMode,
  type Message,
  type QuasselButtonProps,
} from "@schlenkr/quassel";
import { Annotations, type Annotation } from "./Annotations";
import { agents, todo } from "./BarDemo";
import { LatencyChart } from "./LatencyChart";
import { VoiceStrip } from "./PillDemo";
import { channel } from "./samples";
import { englishTexts as texts } from "./texts";
import { describeTool } from "./ToolDemo";
import { describeWidget, renderWidget } from "./widgets";
import "./themes.css";
import "./tour.css";

const { muncher, orbit, paperPlane, wave, gear, tide } = activityScenes;
const playedScenes = { muncher, orbit, paperPlane, wave, gear, tide };
const VIEWS: readonly DetailMode[] = ["grouped", "icons", "full", "chips"];
const THEMES = ["theme-emerald", "theme-sunset", "terminal"] as const;
const QUESTION = "Is 2.4 ready? Check search speed too.";
const REPLY = [
  "### Release check",
  "",
  "**All 248 tests passed**, also on mobile.",
  "",
  "| Check | Result |",
  "| --- | --- |",
  "| Unit tests | 214 passed |",
  "| Mobile tests | 34 passed |",
  "| Open issues | 1, not blocking |",
  "",
  "- Search uses the new index",
  "- `SameSite` is set on the login cookie",
].join("\n");
const CHART = "\n\n```latency\n2.3,240\n2.4,120\n```";
const SAMPLE = [
  "Import `search` from the client:",
  "",
  "```ts",
  "import { search } from \"./client\";",
  "",
  "const hits = await search({",
  "  query: \"login\",",
  "  limit: 20,",
  "});",
  "```",
  "",
  "- `query` matches titles and text",
  "- `limit` defaults to **50**",
].join("\n");
const EARLIER: Message[] = [
  { key: "earlier", role: "user", text: "How do I call the new search?", closed: true },
  { key: "sample", role: "assistant", text: SAMPLE, closed: true },
];
const DAYS = [
  { name: "Tue 14", times: ["09:00", "13:30"] },
  { name: "Wed 15", times: ["10:00", "15:00"] },
  { name: "Thu 16", times: ["08:30", "11:00"] },
];

const SendIcon = <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m4 12 16-7-5 15-3.5-6.5z" /></svg>;

function LabelledButton({ children, title: _title, className, variant, size, ...rest }: QuasselButtonProps) {
  const send = rest["aria-label"] === texts.send;
  return (
    <button {...rest} className={`tour-button ${variant ?? "default"} ${send ? "tour-send" : className ?? ""}`} type="button">
      {send ? <>Send {SendIcon}</> : children}
    </button>
  );
}

function OwnControls({ web, onWeb }: { web: boolean; onWeb: () => void }) {
  return (
    <span className="tour-controls">
      <button type="button">Model: Fast<svg aria-hidden="true" viewBox="0 0 24 24"><path d="m7 10 5 5 5-5" /></svg></button>
      <button aria-pressed={web} className="tour-web" onClick={onWeb} type="button">
        <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" /></svg>Web search
      </button>
    </span>
  );
}

const SEND = `[data-chat=composer] :is([aria-label="${texts.send}"], [aria-label="${texts.sendIntoRun}"])`;

export function Tour() {
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<ChatInputHandle>(null);
  const [messages, dispatch] = useReducer(applyEvent, EARLIER);
  const [running, setRunning] = useState(false);
  const [mode, setMode] = useState<DetailMode>("grouped");
  const [theme, setTheme] = useState<(typeof THEMES)[number] | "">("");
  const [pill, setPill] = useState(true);
  const [voice, setVoice] = useState<ChatMicrophone["state"]>("idle");
  const [level, setLevel] = useState(0);
  const [controls, setControls] = useState(false);
  const [web, setWeb] = useState(false);
  const [bar, setBar] = useState(false);
  const [team, setTeam] = useState(false);
  const [notes, setNotes] = useState<Annotation[]>([]);
  const [pointer, setPointer] = useState({ x: 470, y: 380, pressed: false });

  useEffect(() => {
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const wait = (seconds: number) => new Promise<void>((resolve) => {
      const timer = setTimeout(() => { timers.delete(timer); resolve(); }, seconds * 1000);
      timers.add(timer);
    });
    const find = (selector: string) => root.current?.querySelector<HTMLElement>(selector) ?? undefined;
    const send = (event: ChatEvent) => dispatch(event.kind === "tool" ? { ...event, at: new Date().toISOString() } : event);
    const note = (...next: Annotation[]) => setNotes(next);
    const type = async (text: string) => {
      for (let end = 1; end <= text.length; end += 1) {
        input.current?.insert(text.slice(0, end));
        await wait(0.045);
      }
    };
    const point = async (selector: string, last = false) => {
      const target = (last ? [...root.current?.querySelectorAll(selector) ?? []].at(-1) : find(selector))?.getBoundingClientRect();
      const origin = root.current?.getBoundingClientRect();
      if (target && origin) setPointer({ x: target.x - origin.x + target.width / 2, y: target.y - origin.y + target.height / 2, pressed: false });
      await wait(0.7);
    };
    const park = () => setPointer({ x: 566, y: 652, pressed: false });
    const click = async (selector?: string) => {
      setPointer((current) => ({ ...current, pressed: true }));
      await wait(0.12);
      if (selector) find(selector)?.click();
      setPointer((current) => ({ ...current, pressed: false }));
      await wait(0.1);
    };
    const attach = () => {
      const files = new DataTransfer();
      files.items.add(new File(["- Search index\n".repeat(160)], "changes.md", { type: "text/markdown" }));
      const picker = root.current?.querySelector<HTMLInputElement>("input[type=file]");
      if (!picker) return;
      picker.files = files.files;
      picker.dispatchEvent(new Event("change", { bubbles: true }));
    };
    const reply = async (text: string, sequence: number) => {
      for (const delta of text.match(/\s*\S+/g) ?? []) {
        send({ kind: "text", delta, cursor: { conversationId: "tour", sequence, offset: 0 } });
        await wait(0.09);
      }
    };
    const speak = async () => {
      const button = "[data-chat=composer] button:last-of-type";
      await point(button, true);
      await click();
      setVoice("recording");
      note({ target: button, title: "Voice input", code: "microphone", ring: true, above: true });
      for (let tick = 0; tick < 30; tick += 1) {
        setLevel(0.15 + Math.abs(Math.sin(tick * 0.55) * Math.cos(tick * 0.21)) * 0.85);
        await wait(0.1);
      }
      await click();
      setVoice("transcribing");
      await wait(0.9);
      setVoice("idle");
      await wait(0.05);
      input.current?.insert(QUESTION);
      note({ target: "[data-chat=composer]", title: "Pill composer", code: "layout=\"pill\"", above: true });
      await wait(2.2);
      note();
      await click(SEND);
      park();
    };

    const play = async () => {
      await wait(1);
      await speak();
      setRunning(true);
      await wait(1);
      send({ kind: "tool", id: "issues", name: "search_issues", arguments: '{ "milestone": "2.4" }' });
      await wait(0.3);
      note({ target: "[data-chat-block=working] canvas", title: "Activity scenes", code: "activityScenes" });
      await wait(3.4);
      send({ kind: "tool-result", id: "issues", result: '{ "open": 1 }' });
      send({ kind: "tool", id: "file", name: "read_file", arguments: '{ "path": "benchmarks.json" }' });
      await wait(2.4);
      send({ kind: "tool-result", id: "file", result: '{ "runs": 40 }' });
      send({ kind: "tool", id: "tests", name: "run_tests", arguments: '{ "suite": "all" }' });
      note();
      setPill(false);
      await wait(0.6);
      note({ target: ".tour-views", title: "Views for steps", code: "detailMode", ring: true, above: true });
      await point(".tour-views button");
      await wait(0.6);
      for (let index = 1; index < VIEWS.length; index += 1) {
        await click(".tour-views button");
        await wait(1.8);
      }
      park();
      note({ target: "[data-step=chip]", title: "Tool labels, icons", code: "describeTool" });
      await wait(3);
      note();
      await type("Include the mobile tests.");
      attach();
      await wait(0.3);
      note({ target: "[data-chat=composer] li", title: "Attachments", code: "attachments" });
      await wait(2.4);
      note();
      await point(SEND);
      await click(SEND);
      park();
      dispatch({ kind: "steered", inputId: "Include the mobile tests." });
      await wait(0.3);
      note({ target: "[data-chat=steered]", title: "Input during a run", code: "onSend" });
      await wait(2.8);
      note();
      send({ kind: "tool-result", id: "tests", result: "248 passed" });
      await wait(0.4);
      await reply(REPLY.slice(0, 80), 1);
      note({ target: "table", title: "Streaming Markdown", code: "ChatMessages" });
      await reply(REPLY.slice(80), 1);
      await wait(2.4);
      note();
      await reply(CHART, 1);
      dispatch({ kind: "turn-done" });
      setRunning(false);
      await wait(0.4);
      note({ target: ".showcase-chart", title: "Custom code block", code: "codeBlockOptions" });
      await wait(3.4);
      note();
      send({ kind: "action", actionId: "date", owner: "schedule", text: "When should the rollout start?", payload: { days: DAYS } });
      await wait(0.4);
      note({ target: ".widget-days", title: "Custom widget", code: "renderAction" });
      await wait(3);
      await point(".widget-days > div:nth-child(2) button");
      note();
      await click(".widget-days > div:nth-child(2) button");
      await wait(1.4);
      setControls(true);
      await wait(0.3);
      note({ target: ".tour-controls", title: "Custom controls", code: "toolbarLeft", ring: true, above: true });
      await wait(0.8);
      await point(".tour-web");
      await click(".tour-web");
      await wait(2);
      note({ target: ".tour-send", title: "Custom buttons", code: "QuasselProvider", ring: true, above: true });
      park();
      await wait(2.8);
      setBar(true);
      await wait(0.3);
      note({ target: "[data-chat=bar]", title: "Custom input bar", code: "bar" });
      await wait(2.8);
      note({ target: ".showcase-chart", title: "Themes", code: "--qsl-*" });
      await wait(0.6);
      for (const next of THEMES) {
        setTheme(next);
        await wait(2.2);
      }
      setTheme("");
      setBar(false);
      setControls(false);
      setTeam(true);
      note();
      await wait(0.4);
      note({ target: "[data-chat=thread-summary]", title: "Team chat", code: "layout=\"multi-party\"" });
      await wait(4.4);
      note();
      await wait(0.4);
      root.current?.setAttribute("data-tour-done", "");
    };
    void play();
    return () => timers.forEach(clearTimeout);
  }, []);

  const idle = () => {};
  const views = <span className="tour-views"><DetailModeSwitch mode={mode} modes={VIEWS} onChange={setMode} texts={texts} /></span>;
  return (
    <div className="tour" ref={root}>
      <div className={`showcase-frame tour-chat ${theme}`} data-tour-title>
        <QuasselProvider components={controls ? { Button: LabelledButton } : {}}>
        <ChatPanel
          bar={bar ? [todo, agents] : undefined}
          className="showcase-panel"
          composer={
            <ChatInputToolbar
              handleRef={input}
              key={pill ? "pill" : "card"}
              layout={pill ? "pill" : "card"}
              microphone={pill ? { state: voice, level, onPressStart: idle, onPressEnd: idle, onCancel: idle } : undefined}
              onSend={(text, files) => dispatch({
                kind: "user", text, inputId: text, at: new Date().toISOString(),
                attachments: files?.map(({ data, ...file }) => ({ ...file, size: atob(data).length, url: `data:${file.mediaType};base64,${data}` })),
              })}
              onStop={() => setRunning(false)}
              rows={1}
              running={running}
              texts={texts}
              replaceInput={voice === "recording" || voice === "transcribing" ? <VoiceStrip level={level} pending={voice === "transcribing"} /> : undefined}
              toolbarLeft={pill ? undefined : <>{views}{controls && <OwnControls onWeb={() => setWeb(!web)} web={web} />}</>}
            />
          }
        >
          {team ? <ChatMessages
            currentUserId="support"
            layout="multi-party"
            messages={channelMessages(channel)}
            onOpenThread={() => {}}
            unreadFromKey="ready"
          /> : <ChatMessages
            activityScenes={playedScenes}
            codeBlockOptions={{ renderers: { latency: ({ text }) => <LatencyChart text={text} /> } }}
            describeAction={describeWidget}
            describeTool={describeTool}
            detailMode={mode}
            messages={messages}
            renderAction={(action, text) => renderWidget({
              action,
              text,
              onResolve: (result) => dispatch({ kind: "action-resolved", actionId: action.actionId, status: "approved", result }),
              onDismiss: () => {},
            })}
            running={running}
            texts={{ ...texts, steered: "Sent during the run" }}
          />}
        </ChatPanel>
        </QuasselProvider>
      </div>
      <Annotations notes={notes} root={root} />
      <svg aria-hidden="true" className="tour-pointer" data-pressed={pointer.pressed} style={{ transform: `translate(${pointer.x}px, ${pointer.y}px)` }} viewBox="0 0 24 24">
        <path d="M3 2v17l4.6-4.2 3 6.6 3.2-1.4-3-6.5H17z" />
      </svg>
    </div>
  );
}
