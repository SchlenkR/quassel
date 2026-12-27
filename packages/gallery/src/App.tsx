import { useContext, useLayoutEffect, useReducer, useState, useSyncExternalStore } from "react";
import {
  applyEvent,
  ChatInputToolbar,
  ChatMessages,
  ChatPanel,
  DETAIL_MODES,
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
import { DEMO_GROUPS, DEMOS, type DemoId } from "./demos";
import { useFakeAgent } from "./fakeAgent";
import { activity, report, research, steps, widgetActions } from "./samples";
import { PillDemo } from "./PillDemo";
import { ScenesDemo } from "./ScenesDemo";
import { Check, SchemeContext, Stage, Toggles, type Scheme } from "./Stage";
import { TeamChat } from "./TeamDemo";
import { ToolDemo } from "./ToolDemo";
import { ViewsDemo } from "./ViewsDemo";
import { describeWidget, renderWidget } from "./widgets";

const SUGGESTIONS = ["What are the next steps?", "Can you give an example?", "Summarize the main points."];

function subscribeHash(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

const demoOfHash = (): DemoId => DEMOS.find(({ id }) => `#${id}` === window.location.hash)?.id ?? DEMOS[0].id;

const SCHEMES: readonly Scheme[] = ["light", "dark"];

export function App() {
  const demo = useSyncExternalStore(subscribeHash, demoOfHash);
  const [scheme, setScheme] = useState<Scheme>(() => window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = scheme;
  }, [scheme]);
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
    document.title = `${DEMOS.find(({ id }) => id === demo)!.title} - quassel playground`;
  }, [demo]);
  return (
    <SchemeContext value={scheme}>
      <div className="shell">
        <aside className="menu">
          <h1>quassel</h1>
          <p className="menu-intro">Chat for React and plain HTML</p>
          <select aria-label="Demo" className="menu-select" onChange={(event) => { window.location.hash = event.target.value; }} value={demo}>
            {DEMO_GROUPS.map(({ title, demos }) => (
              <optgroup key={title} label={title}>{demos.map((entry) => <option key={entry.id} value={entry.id}>{entry.title}</option>)}</optgroup>
            ))}
          </select>
          <nav aria-label="Demos">
            {DEMO_GROUPS.map(({ title, demos }) => (
              <section key={title}>
                <h2>{title}</h2>
                {demos.map((entry) => <a aria-current={entry.id === demo ? "page" : undefined} href={`#${entry.id}`} key={entry.id}>{entry.title}</a>)}
              </section>
            ))}
          </nav>
          <footer>
            <Toggles label="Colors" onChange={setScheme} value={scheme} values={SCHEMES} />
            <div className="menu-links">
              <a href="https://github.com/SchlenkR/quassel">GitHub</a>
              <a href="https://www.npmjs.com/package/@schlenkr/quassel">npm</a>
              <a href="https://github.com/SchlenkR/quassel/blob/main/docs/guide.md">Guide</a>
            </div>
          </footer>
        </aside>
        <main className="stage" data-flow={demo === "scenes" || demo === "pill" ? "" : undefined}>
          {demo === "read" && <ReadDemo />}
          {demo === "activity" && <ActivityDemo />}
          {demo === "views" && <ViewsDemo />}
          {demo === "scenes" && <Stage demo="scenes" plain><ScenesDemo /></Stage>}
          {demo === "markdown" && <Stage demo="markdown"><ChatMessages messages={report} /></Stage>}
          {demo === "layout" && <LayoutDemo />}
          {demo === "tools" && <ToolLabelDemo />}
          {demo === "input" && <InputDemo />}
          {demo === "pill" && <Stage demo="pill" plain><PillDemo /></Stage>}
          {demo === "fences" && <CodeBlockDemo />}
          {demo === "files" && <ExternalFileDemo />}
          {demo === "pill-details" && <PillDetailsDemo />}
          {demo === "widgets" && <WidgetDemo />}
          {demo === "bar" && <BarDemo />}
          {demo === "team" && <TeamDemo />}
          {demo === "themes" && <ThemeDemo />}
          {demo === "slots" && <SlotDemo />}
          {demo === "plain" && <Stage demo="plain"><iframe className="plain-page" key={scheme} src={`./plain.html?theme=${scheme}`} title="quassel without React" /></Stage>}
        </main>
      </div>
    </SchemeContext>
  );
}

const LANGUAGES = ["en", "de"] as const;
type Language = (typeof LANGUAGES)[number];

function ReadDemo() {
  const [language, setLanguage] = useState<Language>("en");
  const texts = language === "de" ? germanTexts : englishTexts;
  const [detailMode, setDetailMode] = useState<DetailMode>("grouped");
  return (
    <Stage demo="read" controls={<><Toggles label="Labels" onChange={setLanguage} value={language} values={LANGUAGES} /><Toggles label="View" onChange={setDetailMode} value={detailMode} values={DETAIL_MODES} /></>}>
      <ChatMessages texts={texts} detailMode={detailMode} messages={[...research, ...steps]} showTimestamps timestampOptions={{ timeZone: "UTC" }} />
    </Stage>
  );
}

function ActivityDemo() {
  const [state, setState] = useState<"running" | "waiting">("running");
  const [messages] = useState(() => activity(Date.now()));
  return (
    <Stage demo="activity" controls={<Toggles label="Agent" onChange={setState} value={state} values={["running", "waiting"]} />}>
      <ChatMessages messages={messages[state]} detailMode="grouped" showTimestamps running />
    </Stage>
  );
}

const layoutMessages = [...research, ...steps.map((message) => ({
  ...message, at: message.at?.replace("2026-09-26", "2026-09-27"),
}))];

function LayoutDemo() {
  const [width, setWidth] = useState<"full" | "600">("full");
  const [userWidth, setUserWidth] = useState<"content" | "80%" | "full">("80%");
  const [position, setPosition] = useState<"below" | "above" | "aside">("below");
  const [align, setAlign] = useState<"start" | "end" | "message">("end");
  const [show, setShow] = useState<"turns" | "all">("turns");
  const [gap, setGap] = useState(4);
  const [indent, setIndent] = useState(0);
  return (
    <Stage demo="layout" controls={<>
        <Toggles label="Width" onChange={setWidth} value={width} values={["full", "600"]} />
        <label className="control">User background<select value={userWidth} onChange={(event) => setUserWidth(event.target.value as typeof userWidth)}>
          <option value="content">Fits the text</option><option value="80%">80% of the row</option><option value="full">Full row</option>
        </select></label>
        <label className="control">Timestamps<select disabled={position === "below"} value={show} onChange={(event) => setShow(event.target.value as typeof show)}>
          <option value="turns">Turn starts and pauses</option><option value="all">Every block</option>
        </select></label>
        <label className="control">Position<select value={position} onChange={(event) => setPosition(event.target.value as typeof position)}>
          <option value="below">Below</option><option value="above">Above</option><option value="aside">Aside</option>
        </select></label>
        <label className="control">Align<select disabled={position === "aside"} value={align} onChange={(event) => setAlign(event.target.value as typeof align)}>
          <option value="start">Left</option><option value="end">Right</option><option value="message">Message side</option>
        </select></label>
        <label className="control">Gap<input type="range" min={0} max={24} value={gap} onChange={(event) => setGap(Number(event.target.value))} />{gap} px</label>
        <label className="control">Indent<input type="range" min={0} max={48} value={indent} onChange={(event) => setIndent(Number(event.target.value))} />{indent} px</label>
    </>}>
      <ChatMessages messages={layoutMessages} maxWidth={width === "full" ? undefined : Number(width)} detailMode="grouped" showTimestamps bubbleOptions={{ userBackgroundFullWidth: userWidth === "80%" ? userWidth : userWidth === "full" }}
        timestampOptions={{ position, align, show, gap, indent, timeZone: "UTC", showDaySeparators: true }} />
    </Stage>
  );
}

function ToolLabelDemo() {
  const [detailMode, setDetailMode] = useState<DetailMode>("grouped");
  const [summaries, setSummaries] = useState(true);
  return (
    <Stage demo="tools" controls={<>
      <Toggles label="View" onChange={setDetailMode} value={detailMode} values={DETAIL_MODES} />
      <Check checked={summaries} label="Custom summary per turn" onChange={setSummaries} />
    </>}>
      <ToolDemo detailMode={detailMode} summaries={summaries} />
    </Stage>
  );
}

function InputDemo() {
  const [language, setLanguage] = useState<Language>("en");
  const texts = language === "de" ? germanTexts : englishTexts;
  const { messages, running, agent } = useFakeAgent();
  const [detailMode, setDetailMode] = useState<DetailMode>("grouped");
  const [transcriptMode, setTranscriptMode] = useState<TranscriptMode>("latest");
  const [showTimestamps, setShowTimestamps] = useState(false);
  const [suggestionCount, setSuggestionCount] = useState(SUGGESTIONS.length);
  return (
    <Stage demo="input" controls={<>
      <label className="control">Suggestions<select value={suggestionCount} onChange={(event) => setSuggestionCount(Number(event.target.value))}>
        {[0, 1, 2, 3].map((count) => <option key={count} value={count}>{count}</option>)}
      </select></label>
      <Toggles label="Labels" onChange={setLanguage} value={language} values={LANGUAGES} />
    </>}>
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
        scrollOnSend
      >
        <ChatMessages
          texts={texts}
          codeBlockOptions={{ showCopyButton: true }}
          detailMode={detailMode}
          transcriptMode={transcriptMode}
          emptyState={<div className="empty">No messages.{suggestionCount > 0 && " Suggestions: Up and Down select, Tab edits."}</div>}
          messages={messages}
          running={running}
          showTimestamps={showTimestamps}
        />
      </ChatPanel>
    </Stage>
  );
}

function CodeBlockDemo() {
  const [block, setBlock] = useState<"complete" | "streaming">("complete");
  const text = ["Three of four files have arrived:", "", "```progress", "75"].join("\n");
  return (
    <Stage compact demo="fences" controls={<Toggles label="Block" onChange={setBlock} value={block} values={["complete", "streaming"]} />}>
      <ChatMessages key={block} messages={[{ key: "progress", role: "assistant", text: block === "complete" ? text + "\n```" : text }]} running
        codeBlockOptions={{ renderers: {
          progress: ({ text, complete }) => complete
            ? <div aria-label="Upload" aria-valuemax={100} aria-valuenow={Number(text)} className="meter" role="progressbar"><span style={{ width: `${text}%` }} /><b>{text}%</b></div>
            : <span role="status">Receiving progress ...</span>,
        } }} />
    </Stage>
  );
}

function ExternalFileDemo() {
  const [file, setFile] = useState<File>();
  const [sent, setSent] = useState("");
  return (
    <Stage compact demo="files">
      <div className="composer-example">
        <label className="file-picker">File<input type="file" onChange={(event) => {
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
    <Stage compact demo="pill-details">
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
    <Stage demo="widgets">
      <ChatPanel className="panel" composer={<ChatInputToolbar onSend={ask} rows={1} />}>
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
  const [language, setLanguage] = useState<Language>("en");
  return (
    <Stage demo="team" controls={<Toggles label="Labels" onChange={setLanguage} value={language} values={LANGUAGES} />}>
      <TeamChat key={language} texts={language === "de" ? germanTexts : englishTexts} />
    </Stage>
  );
}

const THEMES = { quassel: "", sunset: "theme-sunset", emerald: "theme-emerald", blue: "theme-host" } as const;
type Theme = keyof typeof THEMES;

function ThemeDemo() {
  const [theme, setTheme] = useState<Theme>("sunset");
  const scheme = useContext(SchemeContext);
  return (
    <Stage demo="themes" controls={<Toggles label="Theme" onChange={setTheme} value={theme} values={Object.keys(THEMES) as Theme[]} />}>
      <div className={`theme-canvas ${THEMES[theme]}`} data-theme={scheme}>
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
    <Stage demo="slots">
      <QuasselProvider components={{ Button: PlainButton }}>
        <ChatPanel className="panel" composer={<ChatInputToolbar onSend={(text) => agent.send(text)} onStop={() => agent.stop()} rows={1} running={running} />}>
          <ChatMessages messages={messages.length ? messages : research} running={running} />
        </ChatPanel>
      </QuasselProvider>
    </Stage>
  );
}
