import { useEffect, useReducer, useRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import {
  activityScenes,
  applyEvent,
  channelMessages,
  threadMessages,
  ChatInputToolbar,
  ChatMessages,
  ChatPanel,
  DetailModeSwitch,
  QuasselProvider,
  TimestampSwitch,
  type QuasselStopButtonProps,
  type DetailMode,
  type ToolInfo,
  type Message,
} from "@schlenkr/quassel";
import "@schlenkr/quassel/chat.css";
import "./themes.css";
import "./showcase.css";
import { ChoiceCard } from "./ChoiceCard";
import { actions, activityRun, channel, checks, party, performanceReport, release, research, rollout, steering, steps, tokens, widgetActions } from "./samples";
import { englishTexts as texts } from "./texts";
import { PillStates } from "./PillDemo";
import { TeamChat } from "./TeamDemo";
import { describeTool } from "./ToolDemo";
import { describeWidget, renderWidget } from "./widgets";

function Frame({ caption, small, className, children }: { caption?: string; small?: boolean; className?: string; children: ReactNode }) {
  return (
    <div className={["showcase-frame", small && "showcase-frame--small", className].filter(Boolean).join(" ")}>
      {caption && <div className="showcase-caption">{caption}</div>}
      {children}
    </div>
  );
}

const runningFor = (messages: Message[], ms: number): Message[] => {
  const start = Date.parse([...messages].reverse().find((message) => message.tool && message.tool.result === undefined)?.at ?? "");
  const shift = Number.isNaN(start) ? 0 : Date.now() - ms - start;
  return messages.map((message) => message.at ? { ...message, at: new Date(Date.parse(message.at) + shift).toISOString() } : message);
};

const noop = () => undefined;

const labels: Record<string, string> = { search_issues: "Issues", run_tests: "Tests", read_file: "Benchmarks" };

function describeCheck(tool: ToolInfo) {
  return { ...describeTool(tool), label: labels[tool.name] };
}

function LatencyChart({ text }: { text: string }) {
  const values = text.trim().split("\n").map((row) => {
    const [version, ms] = row.split(",");
    return { version, ms: Number(ms) };
  });
  const [before, after] = values;
  if (!after || !before.ms || !Number.isFinite(after.ms)) return null;
  return (
    <figure className="showcase-chart">
      <figcaption>
        Median search time
        <span>{Math.round(100 * (after.ms / before.ms - 1))}%</span>
      </figcaption>
      {values.map(({ version, ms }) => (
        <div className="showcase-measure" key={version}>
          <span>v{version}</span>
          <div><div style={{ width: (100 * ms / before.ms) + "%" }} /></div>
          <strong>{ms} ms</strong>
        </div>
      ))}
    </figure>
  );
}

function AgentScene({ sample, running = false }: { sample: Message[]; running?: boolean }) {
  const [messages] = useState(() => running ? runningFor(sample, 100_000) : sample);
  const [detailMode, setDetailMode] = useState<DetailMode>(running ? "grouped" : "chips");
  const [showTimestamps, setShowTimestamps] = useState(true);
  return (
    <Frame className={running ? undefined : "showcase-example"}>
      <ChatPanel
        className="showcase-panel"
        composer={
          <ChatInputToolbar
            initialValue={running ? "" : "Draft the release notes."}
            maxRows={4}
            onSend={() => undefined}
            onStop={() => undefined}
            rows={1}
            running={running}
            texts={texts}
            toolbarLeft={<>
              <DetailModeSwitch mode={detailMode} onChange={setDetailMode} texts={texts} />
              <TimestampSwitch onChange={setShowTimestamps} showTimestamps={showTimestamps} texts={texts} />
            </>}
          />
        }
      >
        <ChatMessages
          codeBlockOptions={{
            showCopyButton: true,
            renderers: { latency: ({ text }) => <LatencyChart text={text} /> },
          }}
          describeTool={running ? undefined : describeCheck}
          detailMode={detailMode}
          messages={messages}
          messageActions={running ? undefined : { retry: noop }}
          running={running}
          showTimestamps={showTimestamps}
          texts={texts}
          timestampOptions={{ timeZone: "UTC", locale: "en-GB" }}
        />
      </ChatPanel>
    </Frame>
  );
}

function ChannelScene() {
  const [thread, setThread] = useState<string>();
  return (
    <Frame className="showcase-example">
      {thread && <button className="showcase-button" onClick={() => setThread(undefined)}>Back to channel</button>}
      <ChatMessages
        currentUserId="support"
        layout="multi-party"
        messages={thread ? threadMessages(channel, thread) : channelMessages(channel)}
        activeThreadKey={thread}
        onOpenThread={(message) => setThread(message.key)}
        renderAttachment={(file) => (
          <a className="showcase-file" href={file.url} download={file.name}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M5 2h10l4 4v16H5zM9 11h6m-6 4h6" /></svg>
            {file.name}
          </a>
        )}
        renderReaction={(key) => key === "Approved" ? (
          <svg aria-label={key} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinejoin="round" strokeWidth="2">
            <path d="M3 10h4v11H3zM7 10l5-8q4 0 2 7h6q2 0 1 4l-2 8H7z" />
          </svg>
        ) : undefined}
        timestampOptions={{ timeZone: "UTC", locale: "en-GB" }}
        unreadFromKey={thread ? undefined : "ready"}
      />
    </Frame>
  );
}

function StepScene() {
  const views = [
    { mode: "grouped", label: "Group" },
    { mode: "chips", label: "Chips" },
    { mode: "icons", label: "Icons" },
    { mode: "grouped", label: "Turn summary" },
  ] as const;
  return (
    <div className="showcase-steps">
      {views.map(({ mode, label }) => (
        <Frame key={label} className="showcase-example" caption={label}>
          <ChatMessages
            messages={checks}
            detailMode={mode}
            describeTool={describeCheck}
            renderTurnSummary={label === "Turn summary" ? (turn) => (
              <span className="showcase-summary">
                {turn.steps.map((step) => step.tool && <span key={step.key}>{describeTool(step.tool)?.icon}</span>)}
                {turn.steps.filter((step) => step.tool).length} calls
              </span>
            ) : undefined}
          />
        </Frame>
      ))}
    </div>
  );
}

function ComposerScene() {
  const [previews, setPreviews] = useState<HTMLDivElement | null>(null);
  const rows = [
    { id: "idle", placeholder: "Ask about the release" },
    { id: "recording", placeholder: "Recording" },
    { id: "send", placeholder: "Write a message" },
    { id: "running", placeholder: "Add instructions" },
  ];
  return (
    <div className="showcase-inputs">
      {rows.map(({ id, placeholder }) => (
        <div key={id} data-state={id}>
          {id === "send" && <div ref={setPreviews} className="showcase-previews" />}
          <ChatInputToolbar
            layout="pill"
            microphone={{ state: id === "recording" ? "recording" : "idle", level: 0.6, onPressStart: noop, onPressEnd: noop, onCancel: noop }}
            onSend={noop}
            onStop={noop}
            running={id === "running"}
            initialValue={id === "send" ? "Review the release notes." : ""}
            detailsContainer={id === "send" ? previews : undefined}
            texts={{ ...texts, placeholder, steeringPlaceholder: placeholder }}
            replaceInput={id === "recording" ? (
              <div className="pill-voice">
                Recording
                <span className="pill-wave" aria-hidden="true">
                  {Array.from({ length: 38 }, (_, i) => <span key={i} style={{ height: 4 + Math.abs(Math.sin(i * 1.3) * Math.cos(i * 0.27)) * 24 }} />)}
                </span>
              </div>
            ) : undefined}
          />
        </div>
      ))}
    </div>
  );
}

function StyleScene() {
  const messages: Message[] = [
    { key: "question", role: "user", text: "When can we ship 2.4?" },
    { key: "answer", role: "assistant", text: "All checks passed. **Friday** works.", closed: true },
  ];
  return (
    <>
      {["", "theme-emerald", "terminal"].map((theme) => (
        <Frame key={theme} className={`showcase-example ${theme}`}>
          <ChatMessages messages={messages} />
        </Frame>
      ))}
    </>
  );
}

function Rollout({ text }: { text: string }) {
  const value = Number(text);
  return (
    <label className="showcase-progress">
      <strong>Rollout</strong>
      <strong>{value}%</strong>
      <progress max={100} value={value} />
    </label>
  );
}

function ControlScene() {
  const [paused, setPaused] = useState(false);
  return (
    <Frame className="showcase-example">
      <ChatPanel
        bar={[
          { id: "regions", label: "Regions", count: "3/4", content: "The last region is waiting for its health check." },
          { id: "checks", label: "Health checks", count: 12, content: "All 12 services are healthy." },
        ]}
        composer={
          <ChatInputToolbar
            rows={1}
            onSend={noop}
            initialValue="Notify me when it finishes."
            toolbarLeft={
              <button className="showcase-button" type="button" onClick={() => setPaused(!paused)}>
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <path fill="currentColor" d={paused ? "M4 2v12l9-6z" : "M3 2h3v12H3zm7 0h3v12h-3z"} />
                </svg>
                {paused ? "Resume" : "Pause"} rollout
              </button>
            }
          />
        }
      >
        <ChatMessages
          messages={rollout}
          codeBlockOptions={{
            renderers: { progress: ({ text }) => <Rollout text={text} /> },
          }}
        />
      </ChatPanel>
    </Frame>
  );
}

function SteeringScene() {
  const [running, setRunning] = useState(true);
  const [messages, dispatch] = useReducer(applyEvent, steering, (sample) => runningFor(sample, 36_000));
  return (
    <Frame className="showcase-example">
      <QuasselProvider components={{ StopButton: Stop }}>
        <ChatPanel composer={
          <ChatInputToolbar
            onSend={(text) => {
              const inputId = crypto.randomUUID();
              dispatch({ kind: "user", text, inputId });
              if (running) dispatch({ kind: "steered", inputId });
            }}
            onStop={() => {
              setRunning(false);
              dispatch({ kind: "system", text: "Stopped." });
            }}
            rows={1}
            running={running}
            texts={{ ...texts, steeringPlaceholder: "Add another instruction" }}
          />
        }>
          <ChatMessages
            messages={messages}
            detailMode="grouped"
            describeTool={describeTool}
            running={running}
            texts={{ ...texts, steered: "Sent during the run" }}
            activityScenes={{ train: activityScenes.train }}
          />
        </ChatPanel>
      </QuasselProvider>
    </Frame>
  );
}

const { basketball, ducks, train, hamsterWheel, rocket, popcorn, helicopter, burger, golf, frog, pancake, volcano } = activityScenes;
const playedScenes = { basketball, ducks, train, hamsterWheel, rocket, popcorn, helicopter, burger, golf, frog, pancake, volcano };

function ActivityRunScene() {
  const [running, setRunning] = useState(true);
  const [messages, dispatch] = useReducer(applyEvent, [{ key: "request", role: "user", text: "Is 2.4 ready for release?" }]);
  useEffect(() => {
    const timers = activityRun.map(({ seconds, event }) => setTimeout(() => {
      if (event.kind === "status") setRunning(event.running);
      else dispatch(event.kind === "tool" ? { ...event, at: new Date().toISOString() } : event);
    }, seconds * 1000));
    return () => timers.forEach(clearTimeout);
  }, []);
  return (
    <Frame className="showcase-example showcase-activity">
      <ChatPanel
        className="showcase-panel"
        composer={<ChatInputToolbar onSend={noop} onStop={() => setRunning(false)} rows={1} running={running} texts={texts} />}
      >
        <ChatMessages
          activityScenes={playedScenes}
          describeTool={describeTool}
          detailMode="grouped"
          messages={messages}
          running={running}
          texts={texts}
        />
      </ChatPanel>
    </Frame>
  );
}

function Stop({ onClick, label }: QuasselStopButtonProps) {
  return (
    <button className="showcase-stop" type="button" aria-label={label} onClick={onClick}>
      <svg viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="2" width="12" height="12" rx="2" fill="currentColor" /></svg>
    </button>
  );
}

function WidgetScene() {
  const [messages, dispatch] = useReducer(applyEvent, widgetActions);
  const [prompt] = messages;
  const open = messages.filter(({ action }) => action && !action.status);
  return (
    <>
      {open.map((message, index) => (
        <Frame className={`showcase-example showcase-widget-${message.action?.owner}`} key={message.key}>
          <ChatPanel className="showcase-panel" composer={<ChatInputToolbar attachments={false} onSend={noop} rows={1} />}>
            <ChatMessages
              messages={index === 0 ? [prompt, message] : [message]}
              describeAction={describeWidget}
              renderAction={(action, text) => renderWidget({
                action,
                text,
                onResolve: (result) => dispatch({ kind: "action-resolved", actionId: action.actionId, status: "approved", result }),
                onDismiss: () => dispatch({ kind: "action-resolved", actionId: action.actionId, status: "dismissed", result: null }),
              })}
            />
          </ChatPanel>
        </Frame>
      ))}
    </>
  );
}

function LocalChat() {
  const [chat, dispatch] = useReducer(applyEvent, [
    { key: "1", role: "assistant", text: "When did we publish?" },
  ]);

  const send = (text: string) => dispatch({ kind: "user", text });
  const composer = <ChatInputToolbar rows={1} attachments={false} onSend={send} />;

  return (
    <ChatPanel composer={composer}>
      <ChatMessages messages={chat} />
    </ChatPanel>
  );
}

function DetailScene() {
  const modes: { mode: DetailMode; caption: string }[] = [
    { mode: "icons", caption: "icons" },
    { mode: "chips", caption: "chips" },
    { mode: "compact", caption: "one line" },
  ];
  return (
    <>
      {modes.map(({ mode, caption }) => (
        <Frame caption={caption} className="showcase-frame--short" key={mode} small>
          <ChatMessages detailMode={mode} messages={steps} texts={texts} />
        </Frame>
      ))}
    </>
  );
}

function ActionScene() {
  const [messages, dispatch] = useReducer(applyEvent, actions);
  return (
    <Frame className="showcase-frame--tall" small>
      <ChatPanel className="showcase-panel" composer={<ChatInputToolbar onSend={noop} rows={1} texts={texts} />}>
        <ChatMessages
          messages={messages}
          describeAction={(action) => action.owner === "choice" ? { label: "Question" } : undefined}
          onDismissAction={(actionId) => dispatch({ kind: "action-resolved", actionId, status: "dismissed", result: null })}
          renderAction={(action, text) => action.owner === "choice" && !action.status
            ? <ChoiceCard action={action} onChoose={(option) => dispatch({ kind: "action-resolved", actionId: action.actionId, status: "approved", result: option })} text={text} />
            : undefined}
          texts={texts}
        />
      </ChatPanel>
    </Frame>
  );
}

function PartyScene() {
  return (
    <Frame small>
      <ChatMessages bubbleOptions={{ variant: "bubbles" }} messages={party} texts={texts} />
    </Frame>
  );
}

function ThemeScene() {
  const themes = [
    { className: "", caption: "default" },
    { className: "theme-sunset", caption: "sunset" },
    { className: "theme-emerald", caption: "emerald" },
  ];
  return (
    <>
      {themes.map(({ className, caption }) => (
        <Frame caption={caption} className={`showcase-frame--short ${className}`} key={caption} small>
          <ChatMessages detailMode="chips" messages={steps} texts={texts} />
          <div className="showcase-composer">
            <ChatInputToolbar onSend={() => undefined} rows={1} texts={texts} />
          </div>
        </Frame>
      ))}
    </>
  );
}

function TokenChat() {
  return (
    <>
      <ChatMessages detailMode="chips" messages={tokens} showTimestamps texts={texts} timestampOptions={{ timeZone: "UTC", locale: "en" }} />
      <div className="showcase-composer">
        <ChatInputToolbar onSend={() => undefined} rows={1} texts={texts} />
      </div>
    </>
  );
}

function HostScene() {
  const popovers = useRef<HTMLDivElement>(null);
  return (
    <>
      <Frame caption="default" className="showcase-frame--short" small>
        <TokenChat />
      </Frame>
      <div className="theme-host" data-host-wrapper>
        <QuasselProvider portalContainer={popovers}>
          <Frame caption="host tokens, popovers inside the wrapper" className="showcase-frame--short" small>
            <TokenChat />
          </Frame>
        </QuasselProvider>
        <div ref={popovers} />
      </div>
    </>
  );
}

const tour = {
  activity: ActivityRunScene,
  checks: StepScene,
  styles: StyleScene,
  controls: ControlScene,
  report: () => <Frame className="showcase-example"><ChatMessages messages={performanceReport} codeBlockOptions={{ showCopyButton: true }} /></Frame>,
  release: () => <AgentScene sample={release} />,
  widgets: WidgetScene,
  steering: SteeringScene,
  channel: ChannelScene,
  composers: ComposerScene,
  local: () => <Frame className="showcase-example"><LocalChat /></Frame>,
};

const scenes: Record<string, () => ReactNode> = {
  ...tour,
  agent: () => <AgentScene sample={research} running />,
  details: DetailScene,
  actions: () => <ActionScene />,
  questions: () => <ActionScene />,
  party: PartyScene,
  team: () => <Frame className="showcase-frame--team"><TeamChat texts={texts} /></Frame>,
  themes: ThemeScene,
  host: HostScene,
  pill: () => <div className="pill-showcase pill-palette">
    <h1>Pill composer</h1>
    <p>ChatInputToolbar / Microphone, send, stop / Light and dark</p>
    <PillStates />
  </div>,
};

const params = new URLSearchParams(location.search);
document.documentElement.dataset.theme = params.get("theme") === "dark" ? "dark" : "light";
const scene = params.get("scene") ?? "agent";
const Scene = scenes[scene] ?? scenes.agent;

createRoot(document.getElementById("root")!).render(
  <div className={scene in tour ? "showcase showcase-tour" : "showcase"} data-shot>
    <Scene />
  </div>,
);
