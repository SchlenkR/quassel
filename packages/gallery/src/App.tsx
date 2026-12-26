import { useEffect, useReducer, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import {
  applyEvent,
  ChatInputToolbar,
  ChatMessages,
  ChatPanel,
  DetailModeSwitch,
  englishTexts,
  germanTexts,
  QuasselProvider,
  TimestampSwitch,
  TranscriptModeSwitch,
  type TranscriptMode,
  type DetailMode,
  type Message,
  type QuasselButtonProps,
} from "@schlenkr/quassel";
import { BarDemo } from "./BarDemo";
import { useFakeAgent } from "./fakeAgent";
import { activity, report, research, steps, widgetActions } from "./samples";
import { PillDemo } from "./PillDemo";
import { ScenesDemo } from "./ScenesDemo";
import { TeamChat } from "./TeamDemo";
import { ToolDemo } from "./ToolDemo";
import { describeWidget, renderWidget } from "./widgets";

const DEMOS = [
  { id: "read", title: "Read only", note: "Transcript without a composer" },
  { id: "activity", title: "Activity", note: "Step groups, waiting and system messages" },
  { id: "scenes", title: "Activity scenes", note: "What the dot plays while the agent works" },
  { id: "markdown", title: "Markdown", note: "Report with lists, tables and a quote" },
  { id: "layout", title: "Layout", note: "Message backgrounds and timestamps" },
  { id: "tools", title: "Tool labels", note: "Host labels, icons and turn summaries" },
  { id: "input", title: "Input card", note: "Stop, interjecting, attachments" },
  { id: "pill", title: "Pill composer", note: "One button: speak, send, stop" },
  { id: "fences", title: "Custom code blocks", note: "Render a progress meter from Markdown" },
  { id: "files", title: "Files without text", note: "Send a file from an external picker" },
  { id: "pill-details", title: "Standalone pill", note: "Show previews outside the input" },
  { id: "widgets", title: "Your own widgets", note: "Host components above the input" },
  { id: "bar", title: "Input bar", note: "Entries on the composer" },
  { id: "team", title: "Team chat", note: "Authors, threads, reactions, mentions" },
  { id: "themes", title: "Themes", note: "Only --qsl-* overridden" },
  { id: "slots", title: "Slots", note: "Custom buttons through QuasselProvider" },
  { id: "plain", title: "Without React", note: "mountChat on a plain HTML page" },
] as const;

type DemoId = (typeof DEMOS)[number]["id"];

const MODES: DetailMode[] = ["off", "current", "icons", "chips", "grouped", "compact", "full"];
const SUGGESTIONS = ["What are the next steps?", "Can you give an example?", "Summarize the main points."];

function Toggles<T extends string>({ values, value, onChange }: { values: readonly T[]; value: T; onChange: (value: T) => void }) {
  return (
    <div className="toggles">
      {values.map((entry) => (
        <button aria-pressed={entry === value} className="toggle" key={entry} onClick={() => onChange(entry)} type="button">{entry}</button>
      ))}
    </div>
  );
}

function Stage({ title, note, head, children }: { title: string; note: string; head?: ReactNode; children: ReactNode }) {
  return (
    <>
      <div className="stage-head">
        <div>
          <h2>{title}</h2>
          <p>{note}</p>
        </div>
        {head}
      </div>
      <div className="stage-body">{children}</div>
    </>
  );
}

function subscribeHash(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

const demoOfHash = (): DemoId => DEMOS.find(({ id }) => `#${id}` === window.location.hash)?.id ?? "tools";

export function App() {
  const demo = useSyncExternalStore(subscribeHash, demoOfHash);
  const menu = useRef<HTMLElement>(null);
  useEffect(() => {
    menu.current?.querySelector("[aria-current]")?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [demo]);
  return (
    <div className="shell">
      <aside className="menu" ref={menu}>
        <h1><a href="https://github.com/SchlenkR/quassel">quassel</a></h1>
        {DEMOS.map((entry) => (
          <a aria-current={entry.id === demo ? "page" : undefined} className="menu-item" href={`#${entry.id}`} key={entry.id}>
            <span className="menu-title">{entry.title}</span>
            <span className="menu-note">{entry.note}</span>
          </a>
        ))}
      </aside>
      <main className="stage">
        {demo === "read" && <ReadDemo />}
        {demo === "activity" && <ActivityDemo />}
        {demo === "scenes" && (
          <Stage title="Activity scenes" note="activityScenes on ChatMessages chooses the scenes. Click one to add or remove it.">
            <ScenesDemo />
          </Stage>
        )}
        {demo === "markdown" && (
          <Stage title="Markdown" note="Resize the chat to compare wrapping and horizontal scrolling inside the second table.">
            <ChatMessages messages={report} maxWidth={660} />
          </Stage>
        )}
        {demo === "layout" && <LayoutDemo />}
        {demo === "tools" && <ToolLabelDemo />}
        {demo === "input" && <InputDemo />}
        {demo === "pill" && <div className="stage-body stage-body-full"><PillDemo /></div>}
        {demo === "fences" && <CodeBlockDemo />}
        {demo === "files" && <ExternalFileDemo />}
        {demo === "pill-details" && <PillDetailsDemo />}
        {demo === "widgets" && <WidgetDemo />}
        {demo === "bar" && <BarDemo />}
        {demo === "team" && <TeamDemo />}
        {demo === "themes" && <ThemeDemo />}
        {demo === "slots" && <SlotDemo />}
        {demo === "plain" && (
          <Stage title="Without React" note="An HTML page of its own: mountChat shows the chat, the date form is made of plain DOM nodes.">
            <iframe className="plain-page" src="./plain.html" title="quassel without React" />
          </Stage>
        )}
      </main>
    </div>
  );
}

function ReadDemo() {
  const [language, setLanguage] = useState<"de" | "en">("en");
  const texts = language === "de" ? germanTexts : englishTexts;
  const [detailMode, setDetailMode] = useState<DetailMode>("grouped");
  return (
    <Stage head={<><Toggles onChange={setLanguage} value={language} values={["de", "en"]} /><Toggles onChange={setDetailMode} value={detailMode} values={MODES} /></>} note="ChatMessages without a composer, step detail level switchable." title="Read only">
      <ChatMessages texts={texts} detailMode={detailMode} messages={[...research, ...steps]} showTimestamps timestampOptions={{ timeZone: "UTC" }} />
    </Stage>
  );
}

function ActivityDemo() {
  const [state, setState] = useState<"running" | "waiting">("running");
  const [messages] = useState(() => activity(Date.now()));
  return (
    <Stage title="Activity" note="Expand any group to inspect the steps. Switch to waiting to see the status row."
      head={<Toggles onChange={setState} value={state} values={["running", "waiting"]} />}>
      <ChatMessages messages={messages[state]} detailMode="grouped" showTimestamps running />
    </Stage>
  );
}

const layoutMessages = [...research, ...steps.map((message) => ({
  ...message, at: message.at?.replace("2026-09-26", "2026-09-27"),
}))];

function LayoutDemo() {
  const [userWidth, setUserWidth] = useState<"content" | "80%" | "full">("80%");
  const [position, setPosition] = useState<"below" | "above" | "aside">("below");
  const [align, setAlign] = useState<"start" | "end" | "message">("end");
  const [show, setShow] = useState<"turns" | "all">("turns");
  const [gap, setGap] = useState(4);
  const [indent, setIndent] = useState(0);
  return (
    <Stage title="Layout" note="Times sit below the newest prompt and answer, others appear on hover. Above and aside show them at turn starts, after pauses and on new days." head={
      <div className="layout-controls">
        <label>User background<select value={userWidth} onChange={(event) => setUserWidth(event.target.value as typeof userWidth)}>
          <option value="content">Fits the text</option><option value="80%">80% of the row</option><option value="full">Full row</option>
        </select></label>
        <label>Timestamps<select disabled={position === "below"} value={show} onChange={(event) => setShow(event.target.value as typeof show)}>
          <option value="turns">Turn starts and pauses</option><option value="all">Every block</option>
        </select></label>
        <label>Position<select value={position} onChange={(event) => setPosition(event.target.value as typeof position)}>
          <option value="below">Below</option><option value="above">Above</option><option value="aside">Aside</option>
        </select></label>
        <label>Align<select disabled={position === "aside"} value={align} onChange={(event) => setAlign(event.target.value as typeof align)}>
          <option value="start">Left</option><option value="end">Right</option><option value="message">Message side</option>
        </select></label>
        <label>Gap<input type="range" min={0} max={24} value={gap} onChange={(event) => setGap(Number(event.target.value))} />{gap} px</label>
        <label>Indent<input type="range" min={0} max={48} value={indent} onChange={(event) => setIndent(Number(event.target.value))} />{indent} px</label>
      </div>
    }>
      <ChatMessages messages={layoutMessages} detailMode="grouped" showTimestamps bubbleOptions={{ userBackgroundFullWidth: userWidth === "80%" ? userWidth : userWidth === "full" }}
        timestampOptions={{ position, align, show, gap, indent, timeZone: "UTC", showDaySeparators: true }} />
    </Stage>
  );
}

function ToolLabelDemo() {
  const [detailMode, setDetailMode] = useState<DetailMode>("grouped");
  const [summaries, setSummaries] = useState(true);
  return (
    <Stage title="Tool labels" note="describeTool gives every tool a label and an icon in all detail modes and in the popover; in grouped mode renderTurnSummary shows one host summary per turn instead of the step groups." head={
      <div className="layout-controls">
        <label><input type="checkbox" checked={summaries} onChange={(event) => setSummaries(event.target.checked)} />Summary per turn</label>
        <Toggles onChange={setDetailMode} value={detailMode} values={MODES} />
      </div>
    }>
      <ToolDemo detailMode={detailMode} summaries={summaries} />
    </Stage>
  );
}

function InputDemo() {
  const [language, setLanguage] = useState<"de" | "en">("en");
  const texts = language === "de" ? germanTexts : englishTexts;
  const { messages, running, agent } = useFakeAgent();
  const [detailMode, setDetailMode] = useState<DetailMode>("grouped");
  const [transcriptMode, setTranscriptMode] = useState<TranscriptMode>("latest");
  const [showTimestamps, setShowTimestamps] = useState(false);
  const [suggestionCount, setSuggestionCount] = useState(SUGGESTIONS.length);
  return (
    <Stage head={<div className="layout-controls">
      <label>Suggestions<select value={suggestionCount} onChange={(event) => setSuggestionCount(Number(event.target.value))}>
        {[0, 1, 2, 3].map((count) => <option key={count} value={count}>{count}</option>)}
      </select></label>
      <Toggles onChange={setLanguage} value={language} values={["de", "en"]} />
    </div>} note="Keep your inputs and only the latest reply between them, or show intermediate replies too. Try interjecting while the simulated agent works." title="Input card">
      <ChatPanel
        className="panel"
        composer={
          <ChatInputToolbar
            texts={texts}
            maxRows={6}
            onSend={(text) => agent.send(text)}
            onStop={() => agent.stop()}
            rows={1}
            running={running}
            suggestions={SUGGESTIONS.slice(0, suggestionCount)}
            toolbarLeft={<>
              <TranscriptModeSwitch texts={texts} mode={transcriptMode} onChange={setTranscriptMode} />
              <DetailModeSwitch texts={texts} mode={detailMode} onChange={setDetailMode} />
              <TimestampSwitch texts={texts} onChange={setShowTimestamps} showTimestamps={showTimestamps} />
            </>}
          />
        }
        maxWidth={760}
        scrollOnSend
      >
        <ChatMessages
          texts={texts}
          codeBlockOptions={{ showCopyButton: true }}
          detailMode={detailMode}
          transcriptMode={transcriptMode}
          emptyState={<div className="empty">Ask a question and feel free to interject while the agent is running.{suggestionCount > 0 && " Use Up and Down to browse suggestions and Tab to edit one."}</div>}
          messages={messages}
          running={running}
          showTimestamps={showTimestamps}
        />
      </ChatPanel>
    </Stage>
  );
}

function CodeBlockDemo() {
  const [closed, setClosed] = useState(true);
  const text = ["Upload progress", "", "```text", "Three of four files received.", "```", "", "```progress", "75"].join("\n");
  return (
    <Stage title="Custom code blocks" note="Open the progress fence to see what the reader sees while the value is streaming." head={
      <button className="toggle" onClick={() => setClosed(!closed)} type="button">{closed ? "Open fence" : "Close fence"}</button>
    }>
      <ChatMessages messages={[{ key: "progress", role: "assistant", text: closed ? text + "\n```" : text }]} running
        codeBlockOptions={{ showCopyButton: true, renderers: {
          progress: ({ text, complete }) => complete
            ? <label>Upload progress <progress max={100} value={Number(text)} /> {text}%</label>
            : <span role="status">Receiving progress...</span>,
        } }} />
    </Stage>
  );
}

function ExternalFileDemo() {
  const [file, setFile] = useState<File>();
  const [sent, setSent] = useState("");
  return (
    <Stage title="Files without text" note="Choose a file, then click Send or press Enter with the draft empty.">
      <div className="composer-example">
        <label>Choose a file <input type="file" onChange={(event) => {
          setFile(event.target.files?.[0]);
          event.target.value = "";
        }} /></label>
        {file && <span>Attached: {file.name}</span>}
        <ChatInputToolbar allowEmptySend={!!file} attachments={false} rows={1} onSend={(text) => {
          setSent([file?.name, text].filter(Boolean).join(" - "));
          setFile(undefined);
        }} />
        {sent && <p role="status">Sent: {sent}</p>}
      </div>
    </Stage>
  );
}

function PillDetailsDemo() {
  const [details, setDetails] = useState<HTMLDivElement | null>(null);
  const [sent, setSent] = useState("");
  return (
    <Stage title="Standalone pill" note="Attach a file to preview it below the pill.">
      <div className="composer-example">
        <ChatInputToolbar detailsContainer={details} layout="pill" onSend={(text, files) => {
          setSent([text, ...(files ?? []).map((file) => file.name)].filter(Boolean).join(" - "));
        }} />
        <div ref={setDetails} />
        {sent && <p role="status">Sent: {sent}</p>}
      </div>
    </Stage>
  );
}

function WidgetDemo() {
  const [messages, dispatch] = useReducer(applyEvent, widgetActions);
  const resolve = (actionId: string, status: "approved" | "dismissed", result: unknown) =>
    dispatch({ kind: "action-resolved", actionId, status, result });
  const ask = (text: string) => {
    const at = new Date().toISOString();
    dispatch({ kind: "user", text, at });
    dispatch({ kind: "action", actionId: crypto.randomUUID(), owner: null, text: `Apply "${text}" as is?`, payload: {}, at });
  };
  return (
    <Stage note="renderAction puts any component above the input. A date picker, a slider and an approval are open here; the results stay in the transcript. Send a message to add the default card." title="Your own widgets">
      <ChatPanel className="panel" composer={<ChatInputToolbar onSend={ask} rows={1} />} maxWidth={760}>
        <ChatMessages
          messages={messages}
          describeAction={describeWidget}
          onDismissAction={(actionId) => resolve(actionId, "dismissed", null)}
          renderAction={(action, text) => renderWidget({
            action,
            text,
            onResolve: (result) => resolve(action.actionId, "approved", result),
            onDismiss: () => resolve(action.actionId, "dismissed", null),
          })}
        />
      </ChatPanel>
    </Stage>
  );
}

function TeamDemo() {
  const [language, setLanguage] = useState<"de" | "en">("en");
  return (
    <Stage head={<Toggles onChange={setLanguage} value={language} values={["de", "en"]} />} note="layout=&quot;multi-party&quot;: header per author, reply summary with an approval chip from renderMessageDecorations, cards through renderCard, reactions, the unread divider and a highlighted question. Open a thread and reply." title="Team chat">
      <TeamChat key={language} texts={language === "de" ? germanTexts : englishTexts} />
    </Stage>
  );
}

const THEMES = ["default", "theme-sunset", "theme-emerald"] as const;
const SCHEMES = ["light", "dark"] as const;

function ThemeDemo() {
  const [theme, setTheme] = useState<(typeof THEMES)[number]>("theme-sunset");
  const [scheme, setScheme] = useState<(typeof SCHEMES)[number]>("light");
  return (
    <Stage
      head={<div className="toggles"><Toggles onChange={setTheme} value={theme} values={THEMES} /><Toggles onChange={setScheme} value={scheme} values={SCHEMES} /></div>}
      note="No component code: a wrapper sets --qsl-* (themes.css) and data-theme."
      title="Themes"
    >
      <div className={`theme-canvas ${theme}`} data-theme={scheme}>
        <ChatPanel className="panel" composer={<ChatInputToolbar onSend={() => undefined} rows={1} />}>
          <ChatMessages detailMode="chips" messages={steps as Message[]} />
        </ChatPanel>
      </div>
    </Stage>
  );
}

function PlainButton({ children, title: _title, className, variant, size, ...rest }: QuasselButtonProps) {
  return (
    <button {...rest} className={`plain-button ${variant ?? "default"} ${size?.startsWith("icon") ? "icon" : ""} ${className ?? ""}`} type="button">
      {children}
    </button>
  );
}

function SlotDemo() {
  const { messages, running, agent } = useFakeAgent();
  return (
    <Stage note="QuasselProvider replaces the button with one of the host; quassel's layout classes stay in effect." title="Slots">
      <QuasselProvider components={{ Button: PlainButton }}>
        <ChatPanel className="panel" composer={<ChatInputToolbar onSend={(text) => agent.send(text)} onStop={() => agent.stop()} rows={1} running={running} />}>
          <ChatMessages messages={messages.length ? messages : research} running={running} />
        </ChatPanel>
      </QuasselProvider>
    </Stage>
  );
}
