# quassel - Build guide

quassel supplies React components for a transcript, a message box and pending actions.
Pages without React use the same chat through [`@schlenkr/quassel/embed`](#without-react).
Your app owns the messages, the connection and the callbacks for sending, stopping and
dismissing actions. You can pass a list of messages directly or use the event contract
on the client and server.

## Before you start

Before building the chat, clarify any open questions about input, data and appearance
with the people who will use it.

- A [transcript](#chatmessages) can stand alone. Add a [composer](#chatinputtoolbar) for
  input and a [panel](#chatpanel) to put pending actions above it.
- Decide how the app will [receive events](#connect-a-backend) and send requests.
  The gallery uses a simulated connection.
- Choose an input layout, file support and any extra buttons. Set a default level of
  [detail for steps](#transcript-modes-and-steps). Add `DetailModeSwitch` to let readers change it.
- Choose [labels](#texts), [theme variables](#theming), [dark mode](#dark-mode) and any
  [custom components](#slots-custom-primitives). Use your own classes in `className`.
  The library prefixes its utilities with `qsl:`.
- Check [how to include the stylesheet](#css) with or without Tailwind.
  The [gallery](#gallery-and-showcase) has runnable examples with sample data.

## Setup

Use React and React DOM 18 or 19 for the UI. The `embed` entry brings its own React.

```sh
npm install @schlenkr/quassel
```

| Import | Contents |
|---|---|
| `@schlenkr/quassel` | React building blocks, `QuasselProvider`, types, texts, `announce`, `markdownPlainText` |
| `@schlenkr/quassel/events` | Event contract, `applyEvent`, attachment limits and validation, without React - for the backend too |
| `@schlenkr/quassel/embed` | `mountChat` and `defineChatElement` for pages [without React](#without-react), with React and the styles inside |
| `@schlenkr/quassel/chat.css` | Compiled stylesheet: theme variables, scoped reset, all utilities in use |

Runtime dependencies: `@base-ui/react`, `class-variance-authority`, `cn`, `lucide-react`,
`streamdown`. In the repo `@schlenkr/quassel` is a source package (`packages/quassel`, TypeScript without a
build step, `chat.css` from `build/`); the gallery includes it through `workspace:*`.

### Connect a backend

The example below expects a `subscribe` function that returns an unsubscribe function.
Keep `subscribe` stable between renders. Your app can use server-sent events, a WebSocket
or another transport. Have the server send back a `user` event for each accepted input.
That way each input appears once. A `status` event updates the controls separately.

```tsx
import { useEffect, useReducer, useState } from "react";
import {
  applyEvent, ChatInputToolbar, ChatMessages, ChatPanel,
  type ChatAttachmentInput, type ChatEvent,
} from "@schlenkr/quassel";
import "@schlenkr/quassel/chat.css";

type Connection = {
  subscribe: (receive: (event: ChatEvent) => void) => () => void;
  send: (text: string, files?: ChatAttachmentInput[]) => Promise<void>;
  stop: () => void;
};

export function Chat({ subscribe, send, stop }: Connection) {
  const [messages, dispatch] = useReducer(applyEvent, []);
  const [running, setRunning] = useState(false);

  useEffect(() => subscribe((event) => {
    if (event.kind === "status") setRunning(event.running);
    else dispatch(event);
  }), [subscribe]);

  return (
    <ChatPanel composer={<ChatInputToolbar onSend={send} onStop={stop} running={running} rows={1} />}>
      <ChatMessages messages={messages} running={running} detailMode="grouped" />
    </ChatPanel>
  );
}
```

## quassel/events - the contract

```ts
type ChatEvent =
  | { kind: "reset"; reason?: "conversation-reset"; conversationId: string | null }
  | { kind: "replay-end"; conversationId: string | null }      // transcript replayed, live from now on
  | { kind: "user"; text: string; inputId?: string; at?: string; attachments?: ChatAttachment[] }
  | { kind: "steered"; inputId: string }                          // input went into the running turn
  | { kind: "text"; delta: string; at?: string; cursor: ChatTextCursor }
  | { kind: "thinking"; delta: string; at?: string }
  | { kind: "tool"; id: string; name: string; arguments: string; label?: string; at?: string }
  | { kind: "tool-result"; id: string; result: string; isError?: boolean }
  | { kind: "action"; actionId: string; owner: string | null; text: string; payload: unknown; at?: string }
  | { kind: "action-resolved"; actionId: string; status: "approved" | "dismissed"; result: unknown }
  | { kind: "system"; text: string; tone?: "neutral" | "warning" | "error"; at?: string }
  | { kind: "status"; running: boolean; startup?: ChatStartupStatus }  // transient
  | { kind: "turn-done" }                                          // closes the open block
  | { kind: "plugin"; pluginId: string; type: string; payload?: unknown; at?: string; journal?: ChatJournalCursor };

applyEvent(messages: Message[], event: ChatEvent): Message[]   // pure reducer
type Role = "user" | "assistant" | "thinking" | "tool" | "system" | "action";
interface ChatTextCursor { conversationId: string; sequence: number; offset: number }
```

- `text` deltas with the same `cursor.conversationId` and `cursor.sequence` merge into the
  open answer. `thinking` deltas merge into an open thinking block. A new block, a tool call,
  an action, a system message or `turn-done` closes the open block. A `user` event leaves it
  open for steering. `offset` counts non-whitespace UTF-16 units in the turn.
- `applyEvent` passes the optional system event `tone` through to `Message.tone`.
  The producer chooses the level. Message text never determines it.
- `at` on the `tool` event is the start time of the call; `ChatMessages` computes the elapsed
  time of running tools from it. Without `at` quassel shows no elapsed time.
- `status`, `replay-end` and `plugin` do not change the transcript; the host reads
  `status.running` itself and passes it on as `running`.
- `Message.bubble` (`{ color, side, label? }`) turns an answer into a colored speech bubble,
  `Message.sender` is the sender identifier for `owner` and labels.
- Further exports: `prettyJson`, `compactToolLine`, `MAX_CHAT_ATTACHMENTS` (8),
  `MAX_CHAT_ATTACHMENT_BYTES` (20 MiB), `MAX_CHAT_REQUEST_BYTES`, `chatAttachmentMediaType`,
  `parseChatAttachments` (validates attachments on the server: count, name, MIME type, Base64, size).

### Multi-party data on Message

Team chats carry who wrote what, threads, reactions and mentions on the message itself. These
fields are plain data; the host maps its own backend onto them (they are not produced by `applyEvent`).

```ts
interface Message {
  // ... the fields above
  author?: ChatAuthor;        // { id, name, avatarUrl?, initials? }
  parentId?: string;          // key of the thread parent: this message is a reply
  thread?: ChatThread;        // on a parent: { count, participants: ChatAuthor[], lastReplyAt? }
  reactions?: ChatReaction[]; // { key, count, mine?, userIds? }
  mentions?: ChatMention[];   // { id, name }: every "@name" in text is highlighted
  cards?: ChatCard[];         // { kind, key?, data? }: host content, rendered by renderCard
  badges?: ChatBadge[];       // { label, tone?: "neutral" | "accent" | "success" | "warning" | "danger" }
  highlighted?: boolean;      // addressed to the reader
  edited?: boolean;
}
```

Pure helpers, also usable on the server: `channelMessages(messages)` (top-level messages only,
parents without `thread` get one computed from their replies), `threadMessages(messages, parentKey)`
(the parent, then its replies), `summarizeThread(replies)` and `mentionMarkdown(text, mentions)`
(turns `@name` into the mention markup quassel renders; longest name first, case-insensitive,
never inside code).

A custom backend is quassel-compatible as soon as it delivers this event stream. Attachments
come in as `ChatAttachmentInput` (`{ name, mediaType, data }`, Base64) through `onSend` and are
then attached to the `user` event as `ChatAttachment` (`{ name, mediaType, size, url }`).
The transcript shows image attachments as a preview; a click opens them large in a dialog with
download and close, Escape or a click beside the image closes it.

## quassel - the components

Always import once: `import "@schlenkr/quassel/chat.css"`.

### ChatPanel

Frame around transcript and composer: the composer lies over the transcript, the frame measures
it itself (`--qsl-composer-height`) and gives the transcript the footer space it needs.

With `composer` the frame carries the input bar directly above the composer
(`data-chat="bar"`): one card with rounded top corners, inset 8 px from both sides, joined to
the composer's top edge. It exists only while it has entries; without `composer` there is no
bar. Entries come from two places: the host passes them as `bar`, and `ChatMessages` adds every
open action as an attention entry (see actions). The bar counts as part of the measured
composer, so the transcript keeps its footer space above it and stays at the end when the bar
appears, grows or disappears.

A single entry fills one 32 px row: icon, bold label, count, muted summary with an ellipsis and
a chevron on the right. Several entries share the row with equal widths, separated by a thin
line; an entry never moves when its text changes. What does not fit (an entry needs about
128 px) goes into a last entry "+ N" that opens a list of the hidden entries.

A click on an entry opens its content above the row inside the same frame; a click on the open
entry, the chevron or Escape closes it. At most one entry is open. The open content grows up
to half the frame height (`--qsl-panel-height`) and scrolls within itself. An entry with
`attention` (it waits for the user) comes first, shows icon and label in the accent color,
colors the frame border and opens itself when it appears; it opens again only when the same id
has left the bar and returned. Closed content stays mounted, so local state such as a draft
survives. Inside the content `useChatBarEntry()` returns `{ open }`, for example to react to
keys only while the entry is shown.

```ts
interface ChatBarEntry {
  id: string;                           // stable while the entry exists
  icon?: ReactNode;
  label: string;
  count?: number | string;              // tabular figures, e.g. 3 or "2/5"
  summary?: string;                     // one line after the label; moves to the head while open
  summaryInHead?: boolean;              // default true; false keeps it out of the head while open
  attention?: boolean;                  // waits for the user: first, accent, opens itself
  order?: number;                       // ascending, default 0; attention entries come first
  onDismiss?: () => void;               // X in the head of the open content
  dismissLabel?: string;                // accessible name of the X, default texts.dismissAction
  content: ReactNode;
}
```

```ts
{
  children: ReactNode;                  // usually ChatMessages
  composer?: ReactNode;                 // usually ChatInputToolbar
  className?: string;
  nodeRef?: Ref<HTMLDivElement>;
  maxWidth?: CSSProperties["maxWidth"];            // content width for transcript and composer
  horizontalPadding?: CSSProperties["paddingInline"]; // 16px, 12px below 360px
  appearance?: ChatAppearance;
  scrollOnSend?: boolean;               // default false; true jumps to the end after a successful send
  bar?: readonly ChatBarEntry[];        // entries of the input bar, see above
  texts?: Partial<ChatTexts>;           // labels of the bar; pass the same set as to ChatMessages
}
```

### ChatMessages

```ts
{
  messages: Message[];
  owner?: string | null;                // contributions with this sender without a speech bubble
  detailMode?: DetailMode;              // default "current"
  transcriptMode?: TranscriptMode;      // "all" (default) or "latest"
  running?: boolean;                    // working indicator, aria-busy
  working?: ReactNode;                  // custom indicator shown whenever running
  activityScenes?: Record<string, ActivityScene>; // scenes of the default indicator
  stepsExpandable?: boolean;            // default true: clicking a step opens the detail popover
  groupsExpandable?: boolean;           // default true: in grouped mode the header expands to the steps
  texts?: Partial<ChatTexts>;
  toolArgumentsText?: (tool: ToolInfo) => string;
  renderTool?: (tool: ToolInfo) => ReactNode | undefined;          // custom rendering per tool
  describeTool?: (tool: ToolInfo) => ToolDescription | undefined;  // label and icon of a tool in every step view
  renderTurnSummary?: (turn: ChatTurn) => ReactNode | undefined;   // grouped: host summary per turn instead of the step groups
  renderSystemIcon?: (message: Message) => ReactNode | undefined; // neutral system messages only
  renderAction?: (action: PendingAction, text: string) => ReactNode | undefined; // custom action card
  describeAction?: (action: PendingAction, text: string) => ActionDescription | undefined; // entry of an open action in the input bar
  onDismissAction?: (actionId: string) => void;                    // X in the head of the open entry
  onLinkClick?: (href: string, label: string) => boolean;          // true = handled
  emptyState?: ReactNode;
  className?: string;                   // on the outer frame
  scrollerClassName?: string;           // on the scroll container (data-quassel-transcript)
  showTimestamps?: boolean;             // default false
  announce?: false | ((announcement: ChatAnnouncement) => string | undefined);
  scrollerRef?: (element: HTMLDivElement | null) => void;
  maxWidth?; horizontalPadding?; appearance?;
  jumpToEndThreshold?: number;          // default 120px; tolerance for following and the jump button
  timestampOptions?: TimestampOptions;
  codeBlockOptions?: CodeBlockOptions;  // wrap, maxHeight, showCopyButton, renderers
  bubbleOptions?: BubbleOptions;        // userBackgroundFullWidth, variant, maxWidth, sides, showSender, senderLabel
  messageActions?: MessageActionsOptions; // copy, copyFormatted, edit, retry, custom
  toolElapsedThreshold?: number | false;  // default 3000 ms until running tools show their elapsed time, false = never
  // multi-party, see "Multi-party chats" below
  layout?: "assistant" | "multi-party"; // default "assistant"
  currentUserId?: string;
  isHighlighted?: (message: Message) => boolean;
  unreadFromKey?: string;
  threadParentKey?: string;
  activeThreadKey?: string;
  groupWithin?: number | false;         // default 5 minutes
  before?: ReactNode;
  onOpenThread?: (message: Message) => void;
  onToggleReaction?: (message: Message, key: string) => void;
  reactionChoices?: readonly string[];
  renderReaction?: (key: string) => ReactNode | undefined;
  renderCard?: (card: ChatCard, message: Message) => ReactNode | undefined;
  renderAttachment?: (attachment: ChatAttachment, message: Message) => ReactNode | undefined;
  renderAvatar?: (author: ChatAuthor, message: Message) => ReactNode | undefined;
  renderThreadSummary?: (message: Message, thread: ChatThread) => ReactNode | undefined;
  renderMessageDecorations?: (message: Message, place: "header" | "thread") => ReactNode;
}
```

Its own scroll container: follows the end while you are within `jumpToEndThreshold` pixels
of the bottom. Scrolling beyond that tolerance pauses following and immediately shows the
jump-to-end button. An upward wheel, key, or touch gesture pauses at once, also within the
tolerance and while content keeps growing before its scroll event arrives. Scrolling back down
within the tolerance resumes following and hides the button. Scrollbar and native scrolling
use the same boundary; content growth does not pause following. It carries the stable
attribute `data-quassel-transcript`; it gets custom classes through `scrollerClassName`, and
`scrollerRef` delivers the element itself.

#### Custom code blocks

quassel uses Streamdown for Markdown. Use `codeBlockOptions.showCopyButton` to add a copy
button to standard code blocks. Set `wrap` or `maxHeight` to control long lines and blocks.

`codeBlockOptions.renderers` accepts a
`Readonly<Record<string, (block: { language: string; text: string; complete: boolean }) => ReactNode>>`.
Keys match the fence language. The renderer replaces the whole block, including its copy
button. Other languages keep the standard block and its copy settings. The text preserves
indentation and blank lines. An open fence in a streaming assistant message has
`complete: false`. Closing the fence sets `complete` to true even if the rest of the answer
is still streaming. Closing the message or ending the run also completes the block.
User and system messages are complete. This works in both transcript modes and the
multi-party layout. For standalone `Markdown`,
pass the same options through `MarkdownCodeBlocks` and set `streaming` on `Markdown`.

```tsx
<ChatMessages messages={messages} running={running} codeBlockOptions={{ renderers: {
  progress: ({ text, complete }) => <progress max={100} value={complete ? Number(text) : undefined} />,
  note: ({ text, complete }) => complete ? <aside>{text}</aside> : <span>Receiving note...</span>,
} }} />
```

#### Message actions and timestamps

`messageActions.copy` and `copyFormatted` take a boolean or a predicate on the message.
By default, users can copy user and assistant text. Assistant replies also support copying
with formatting. Pass `edit` for user messages or `retry` for assistant replies. These
callbacks receive the message and can return a promise. Use `custom` for additional actions.

With `showTimestamps`, a row with the message actions and the time sits below each user message
and below the last answer of a turn. Each sender of a turn has their own last answer. The rows of the newest user message and the newest answer
stay visible. All others keep their space and appear on hover or focus, so the layout never moves.
While a turn runs, its trailing answer only reserves the row. Earlier answers of a turn have no row.

With `position: "above"` or `"aside"`, the transcript shows the first valid `Message.at` of each turn, the
first time on a new day and the first time after a pause of at least five minutes between
consecutive dated entries. Each valid date resets the pause timer, even when the entry
has no visible timestamp. Only visible times get a `time` element.
A user message starts a turn. A transcript can also start without a prompt, and a system
message following an answer or action starts an automatic turn.
Missing or invalid times reserve no space. Multi-party messages keep their own header time.

Configure these defaults through `timestampOptions`.

- `position` defaults to `"below"`. `show` and `pauseAfter` apply to the other positions only.
- `show` defaults to `"turns"`. Set `pauseAfter` in milliseconds (default `300000`).
  Use `show: "all"` for one visible time per block, including grouped steps and answers.
- `position: "above"` places the time above the block. `align` can be `"end"` (default),
  `"start"` or `"message"` for the message side. With `position: "aside"` the column
  always stays at the start and ignores `align`.
- `gap` sets the vertical distance to the block or the horizontal distance in the side
  column. `indent` moves the time in from its edge. Numbers are pixels and strings are CSS
  lengths. Explicit options override `--qsl-timestamp-gap` (4px) and `--qsl-timestamp-indent` (0px).
- `format` accepts `"time"`, `"date-time"` or `"relative"`. `locale` and `timeZone` control
  formatting. Day changes use the same time zone. `showDaySeparators` adds a centered date
  between two lines even when times are off. The divider uses the turn gap before it (16px)
  and the message gap after it (12px). Use `dayLabel(date)` to customize the label.

For the previous side column use `{ position: "aside", show: "all", gap: 8 }`.
For the previous placement above messages use `{ position: "above", align: "message", show: "all" }`.

Assistant texts that follow each other without a visible step between them read as one answer
with one actions row below the last part. Copy takes all parts joined by a blank line.
The parts sit in `data-chat="answer-part"` inside the answer. `--qsl-chat-answer-part-gap`
(default `8px`) sets the space between them. A visible step, a user message, a day separator
or, above and aside, a new timestamp after a pause in `"turns"` mode starts a new answer.

#### Message bubbles

Use `Message.bubble` to give different speakers a color, side and label. For example,
`bubble: { label: "Reviewer", side: "end", color: "#14634a" }` labels an answer on the right.
Set `bubbleOptions={{ variant: "bubbles" }}` for bubbles on both sides.

`bubbleOptions.userBackgroundFullWidth` defaults to `"80%"`. Every user message gets a box of
that width of the message row: it stays on its side, the text starts at its left edge and wraps
inside, and narrow surfaces keep the same share. Any other CSS width works too, and
`bubbleOptions.maxWidth` still limits it. Set it to `false` for a box that fits the text.
Set it to `true` for a background across the available message row. The content then
keeps its normal width, `bubbleOptions.maxWidth`, alignment and sender label. `variant: "plain"` and contributions made plain through `owner` stay plain.
Assistant bubbles and custom bubble colors retain their existing behavior. A full background
uses `data-chat="bubble-background"`, its content `data-chat="bubble-content"`; the message
row carries `data-background-width="full"`, `"fixed"` or `"content"` when rendered as a bubble.

#### Transcript modes and steps

`all` (the default) shows every message. `latest` keeps every user input and shows at most
one non-empty assistant message between two user messages: the last one. The same rule applies
after the last user message and before the first one. Every user message is a boundary, including
steering, regardless of `Message.steered`. Earlier inputs and their last replies stay visible.

A new assistant block replaces the previous one only within the same interval, as soon as it
has text or attachments. The previous text stays visible during tool calls and empty streaming
deltas. Steering preserves the text before it even when a new reply starts after it. Message
order is preserved; an existing text block can keep streaming in its original position while
steering arrives. Source messages are never modified; `all` restores all intermediate replies.

Thinking and tool steps still follow `detailMode` independently. Removing intermediate replies
makes adjacent steps join into the existing groups in `grouped` mode or rows in `chips`/`icons`
mode. User inputs and the retained answer separate groups. The gallery starts with `grouped`
to demonstrate this; `current` shows just the running step, and `off` hides steps. System messages
and actions remain available. Hidden answers are not announced to screen readers.

Set `transcriptMode` directly from host state; no button is required. Optionally place
`<TranscriptModeSwitch mode={transcriptMode} onChange={setTranscriptMode} />` in the input
toolbar. The gallery's Input card starts in `latest` mode and lets you switch during streaming.

Detail levels: `current` = only the step running right now; `off` = answers only; `icons` =
steps as icons; `chips` = icon plus short text with wrapping; `grouped` = consecutive steps
behind a header line ("12 steps"), from 11 steps on collapsible at the bottom too; `compact` =
single line; `full` = with arguments and result. `stepState(message)` returns
`running | thinking | done | error`, chips carry it as `data-state`.

Group headers start at the answer edge with a 12px step icon. The count and optional error
count precede the active step label and duration. The arrow follows the text and turns down
when expanded. With `groupsExpandable={false}` the arrow disappears. Expanded rows follow
a vertical guide under the icon. Headers and rows are at least 24px high.

While `running`, the active step has a moving highlight on its label. In an open group the
highlight moves to the step row. In `icons` mode only the active icon pulses. A streaming
answer has a narrow caret.

#### Activity scenes

The status row below the last message holds a small animated dot for the whole run, so the
transcript never moves when the signal changes place. The dot plays one short scene after
another in random order, for example a cradle, a putt or a paper plane, and never rests. A scene
comes back only after half of the others. The scenes use `--qsl-muted-foreground` and
`--qsl-primary`. While neither a step nor text
carries the signal, the row is a `status` that reads `texts.working` ("Working ...") to screen readers.

`activityScenes` on `ChatMessages` chooses what the dot plays. Pass a selection of the built-in
scenes, your own ones or both:

```tsx
import { activityScenes, ChatMessages, type ActivityScene } from "@schlenkr/quassel";

const bounce: ActivityScene = {
  seconds: 3,
  draw(pen, progress) {
    pen.dot(8, 12 - Math.abs(Math.sin(progress * Math.PI * 3)) * 4);
  },
};
const { cradle, basketball, ducks } = activityScenes;

<ChatMessages activityScenes={{ cradle, basketball, ducks, bounce }} messages={messages} running />
```

A scene draws one frame for a `progress` from 0 to 1 on an area of 60 by 24 pixels. The
`ActivityPen` offers `dot`, `line`, `ring`, `bar`, `shape` and `erase`. `tint` runs from 0
(`--qsl-muted-foreground`) to 1 (`--qsl-primary`). Start and end with the single dot
`pen.dot(8, 12)`, so scenes flow into each other. `<ActivityIndicator scenes={...} />` shows the
same dot outside the chat, for example in a list of runs.

Reduced motion and forced colors keep the indicators static. Set `--qsl-wave-base`,
`--qsl-wave-highlight` and `--qsl-wave-duration` (default `1.4s`) to adjust the wave.

A custom `working` node still appears whenever `running` is true, including during steps and
streaming. Pass `working={false}` to suppress the status row. Host renderers for visible tools and turn summaries own the
activity display inside their content.

#### Tool labels and icons

By default a tool step shows a wrench and the raw tool name (`ToolInfo.name`, in rows and
`full` the compact call line). `describeTool(tool)` lets the host name its tools once for every
place that shows a step: chips and icons, the rows of `compact` and of an expanded `grouped`
group, the running step on the group header, the `current` chip and the line in `full`, and the
title and icon of the detail popover. The popover body keeps the raw call line, arguments and result.

```ts
interface ToolDescription {
  label?: string;    // replaces the tool name; in rows and full it replaces the call line
  icon?: ReactNode;  // replaces the wrench
}
```

Return `undefined`, or leave a field out, to keep the default for that tool. quassel sizes the
icon to the step (11, 12 or 14 px; an `svg` inside fills the box, icon fonts get the size as
font size) and gives it the destructive color when `ToolInfo.isError` is set, so a host icon
built on `currentColor` turns red with the wrench's rules. The wrapper carries `data-step-icon`.
Thinking steps keep the sparkles. With a label the `current` chip shows it even when
`stepsExpandable` is false, where it would otherwise show `texts.currentTool`.

```tsx
const tools: Record<string, ToolDescription> = {
  search_issues: { label: "Search issues", icon: <SearchIcon /> },
  read_file: { label: "Read a file", icon: <FileTextIcon /> },
};
<ChatMessages messages={messages} detailMode="chips" describeTool={(tool) => tools[tool.name]} />
```

#### Turn summaries

A turn is a user message with everything up to the next user message; messages before the
first user message form a turn without `prompt`. In `grouped` mode `renderTurnSummary(turn)`
replaces the step groups of each turn with one host rendering, e.g. the host's own account of
what the agent did. quassel places it in front of the turn's newest answer (the last assistant
message with text or attachments), so intermediate answers stay above it; a turn without an
answer gets it at its end. A running turn keeps it in front of the streaming answer, so it does
not move when the answer arrives.

```ts
interface ChatTurn {
  prompt?: Message;            // the user message that opens the turn
  messages: readonly Message[]; // every message after the prompt, as passed to ChatMessages
  steps: readonly Message[];   // the thinking and tool steps the summary stands for
  running: boolean;            // last turn while running
}
```

It is called for every turn, also for a running turn without steps yet. Return `undefined` to
get quassel's default group with all steps of the turn at that place, `null` to show nothing.
Tools that `renderTool` renders itself stay at their place and are not part of `steps`. The
summary sits in `data-chat="turn-summary"` with the usual block spacing; with timestamps it
takes the time of its first step. It works with both transcript modes; other detail modes
ignore it, and without it `grouped` keeps grouping consecutive steps.

```tsx
<ChatMessages messages={messages} running={running} detailMode="grouped"
  renderTurnSummary={(turn) => turn.steps.length === 0 && !turn.running ? null : <WorkSummary turn={turn} />} />
```

Thinking and tool detail popovers stay within the available viewport space, up to 70 percent
of the viewport height or 620 px. Long content scrolls inside the body; the title and close
button remain visible, including when an open popup's viewport is resized.

Group headers show the total number of steps and, when nonzero, the number of failed tool
calls: "3 steps, 1 error" or "3 Schritte, 1 Fehler". Errors are part of the total, counted from
`ToolInfo.isError`; successful retries do not erase earlier failed calls. The count is visible
with collapsed, expanded or non-expandable groups. `stepGroupErrorOne` and `stepGroupErrorMany`
override the singular and plural labels; both are optional for existing `ChatTexts` objects.

Single-line steps reserve up to 60% of the label for a filename of at most 48 characters.
URLs and labels with spaces in the last path segment truncate at the end. The detail popover
shows the full label. A failed row ends with `texts.stepError` (default "Error").

The active step shows its elapsed time since `Message.at` once `toolElapsedThreshold`
(default 3 s) has passed. Below one minute the format comes from `texts.toolElapsedSeconds`
("12 s"), then the display switches to "1:40" and from an hour on "1:02:03". The time appears
on single-line and full steps, text chips and collapsed group headers. The element carries
`data-step="elapsed"` and is hidden from screen readers. A shared timer runs while a display
is mounted. Only the time display re-renders when its second changes. Server rendering
shows no elapsed time.

#### System messages

System messages start at the answer edge with a 12px icon. The text supports Markdown and
attachments. Set `tone` on either the event or the message.

| Tone | Icon | Text and icon color |
|---|---|---|
| `"neutral"` (default) | circular arrows | `--qsl-muted-foreground` |
| `"warning"` | warning triangle | `--qsl-warning` |
| `"error"` | circle with an exclamation mark | `--qsl-destructive` |

`renderSystemIcon(message)` only runs for neutral messages. Return an icon to replace the
default, `undefined` to keep it or `null` to omit the icon and the gap. The neutral icon is
decorative. Screen readers get `texts.systemWarning` ("Warning") or `texts.systemError`
("Error") on the other icons. These labels do not trigger a live announcement.

```ts
const started = applyEvent(messages, { kind: "system", text: "Scheduled export started.", at });
const failed = applyEvent(started, { kind: "system", tone: "error", text: "The template is missing." });
```

#### Actions

With `role: "action"`, `renderAction(action, text)` can supply a form based on the action's
`owner` and `payload`. Returning `undefined` selects `PendingActionCard`, the default.
See `packages/gallery/src/widgets.tsx` for a date picker, a slider, a question and an approval.

The generic action has no outer frame or shadow. An open action shows the question above
`texts.pendingAction`. When `onDismissAction(actionId)` is available, the X in the head of its
bar entry dismisses it; the generic card has no button of its own. The host sends an
`action-resolved` event to finish the action. The question then appears in muted text with
the outcome on the next line.

- Approved actions show a check mark and the result. Without a result the fallback is
  `texts.actionApproved` ("approved"), also available as `approvedLabel` on `PendingActionCard`.
- Dismissed actions show a cross and the reason supplied as a string result or as
  `result.reason`. Without a textual reason the fallback is `texts.actionDismissed` ("dismissed").

With a composer, every open action is an entry of the input bar (see ChatPanel), in
chronological order, always with `attention`. It inherits the transcript's font size and
has no timestamp column. The transcript leaves the open action out; without a composer it stays
inline. Resolved actions return to their original place in the transcript. The panel renders
the content, so local component state and focus are lost when the action resolves.

`describeAction(action, text)` shapes the entry: `label` (default `texts.actionEntry`,
"Action"), `icon` (default a bell), `count`, `summary` (default the action text, shown in the
row only; a given summary also shows in the head of the open entry) and `order`.
Return `undefined` for the defaults. Entries of the host (`ChatPanel` `bar`) and open actions
share one bar and one sort order.

#### Multi-party chats

`layout="multi-party"` renders user and assistant messages as rows for a team chat: avatar,
a header with name, time (`timestampOptions`), "edited" and badges, then the text, attachments,
host cards, reactions and the reply summary. Thinking, tool steps, actions and system messages
keep their usual rendering, so an assistant can work inside a team chat. The default
`"assistant"` layout is unchanged.

Built in, the same for every multi-user chat:

- **Author header.** `Message.author`; without `avatarUrl` the avatar shows `initials` or the first
  letters of the name. Consecutive messages of one author within `groupWithin` (default 5 minutes,
  `false` = never) share one header. Each row carries `data-message="party"`, `data-message-key`
  (to scroll to a message), `data-grouped` and `data-highlighted`.
- **Threads.** A reply has `parentId`. The channel view shows the parents with a reply summary
  (participants without the parent's author, "3 replies", "last 09:15"); with `onOpenThread` the
  summary is a button, `activeThreadKey` marks the open one. A thread view is the same list:
  `messages={threadMessages(all, key)}` and `threadParentKey={key}` put a reply count divider after
  the parent and hide its summary.
- **Reactions.** `Message.reactions` are shown as chips; own ones (`mine`, or `userIds` containing
  `currentUserId`) are marked. With `onToggleReaction` the chips are buttons and `reactionChoices`
  offers the unused keys behind an add button. The host updates the data. `renderReaction(key)`
  maps a key to an icon; without it the key is shown as text, so emoji keys need nothing.
- **Mentions and highlighting.** Every `@name` from `Message.mentions` is highlighted in the text,
  mentions of `currentUserId` more strongly (`data-self`). A message is highlighted when
  `isHighlighted(message)` says so, otherwise when `Message.highlighted` is set or it mentions
  `currentUserId` and was written by someone else.
- **Unread divider.** `unreadFromKey` puts a divider ("New", `texts.unread`) before that message.
  With `timestampOptions.showDaySeparators`, day separators become lines with the date in the middle;
  `timestampOptions.dayLabel(date)` words them, e.g. "Today, Saturday 31 October".
- `before` renders above the first message, e.g. a "load older messages" button.

Extension hooks, the host renders its domain:

- `renderCard(card, message)` renders `Message.cards` by `kind`; `undefined` hides a card.
- `renderAttachment(attachment, message)` replaces the default thumbnail or file tile.
- `renderMessageDecorations(message, "header" | "thread")` adds inline content to the header or to
  the reply summary, e.g. a state chip such as "approval pending".
- `renderThreadSummary(message, thread)` replaces the whole reply summary.
- `renderAvatar(author, message)` replaces the avatar, also in the reply summary.
- `renderTool`, `renderAction` and `messageActions` work as before; in rows the message actions
  appear on hover at the top right.

```tsx
const [thread, setThread] = useState<string>();
<ChatMessages
  layout="multi-party"
  messages={thread ? threadMessages(all, thread) : channelMessages(all)}
  threadParentKey={thread}
  activeThreadKey={thread}
  currentUserId={me.id}
  unreadFromKey={firstUnread}
  onOpenThread={(message) => setThread(message.key)}
  onToggleReaction={(message, key) => toggleReaction(message.key, key)}
  reactionChoices={["Approved", "Seen"]}
  renderCard={(card) => card.kind === "order" ? <OrderCard order={card.data as Order} /> : undefined}
  renderMessageDecorations={(message, place) => place === "thread" && waitsForApproval(message) ? <Chip>approval pending</Chip> : null}
  timestampOptions={{ showDaySeparators: true }}
/>
```

The gallery's "Team chat" demo (`packages/gallery/src/TeamDemo.tsx`) shows all of it with a
fictional workshop team.

#### Screen readers

The transcript carries `aria-busy` while `running`. It is not a live region. Steps, timestamps
and partial replies do not trigger announcements. The elapsed time has `aria-hidden`.
The default status row uses `texts.working` while waiting for a visible step or reply.

quassel announces each new open action and finished text reply once as plain text
(`markdownPlainText`). A reply is finished when `closed` is true or it is the last message
and the run has ended. The initial transcript and batches of more than two announcements
stay silent.

- `announce` omitted: the text of the answer or action.
- `announce={(a) => ...}`: custom text per `ChatAnnouncement` (`{ kind: "reply" | "action", message }`),
  e.g. with a prefix or translated; `undefined` stays silent.
- `announce={false}` disables reply and action announcements. Set `working={false}` separately
  to remove the default status row.

The sink `announce(text)` is exported so that the host can announce its own states such as
errors or cancellation through the same region: one shared, hidden `role="status"` region,
400 ms interval, at most five queued announcements, paused while the tab is hidden.

### ChatInputToolbar

```ts
{
  onSend: (text: string, attachments?: ChatAttachmentInput[]) => void | Promise<void>;
  onStop?: () => void;
  running?: boolean;
  disabled?: boolean; sendDisabled?: boolean;
  allowEmptySend?: boolean;             // default false
  layout?: "card" | "toolbar" | "inline" | "pill";  // default "card"
  detailsContainer?: HTMLElement | null;   // portal for toolbar details or pill previews and errors
  rows?: number;
  maxRows?: number;
  actions?: ToolbarAction[];            // { icon?, label?, title?, disabled?, active?, onClick }; active makes a toggle
  toolbarLeft?: ReactNode; toolbarRight?: ReactNode;
  microphone?: ChatMicrophone;          // pill only: host-controlled voice input
  replaceInput?: ReactNode;             // pill only: replaces the textarea area, preserving the draft
  texts?: Partial<ChatTexts>;
  handleRef?: Ref<ChatInputHandle>;     // insert(text), focus(), reset(), submit(onSubmit?, { allowEmpty })
  attachments?: boolean;                // default true; false = no attaching, dropping or pasting of files
  attachmentCapabilities?: { input: readonly string[]; model: string };  // what the model accepts: "image", "video", "file"
  attachmentCapabilitiesError?: string;
  onAttachmentsChange?: (hasAttachments: boolean) => void;
  initialValue?: string; onDraftChange?: (text: string) => void;
  suggestions?: readonly string[];
  onErrorChange?: (error: string | undefined) => void;
  inputAriaControls?: string;
  sendShortcut?: "enter" | "mod-enter"; // default "enter"; Shift+Enter always inserts a line break
  autoFocus?: boolean; onAutoFocusSettled?: () => void;
}
```

The card starts with `rows` lines (default 3). Set `maxRows` to let it grow. The inline and
pill layouts start with one line and default to a maximum of 1 and 6 lines respectively.
The toolbar stays on one line.

While `running`, a draft can still be sent through `onSend`. Route it to the active turn
and return a `steered` event with the matching `inputId`. When there is nothing to send,
`onStop` lets the user interrupt the run.

Attach up to 8 files totaling 20 MiB with the button, drag and drop or paste.
`texts.attachFilesHint` supplies the button's `aria-description` with the file limits.
A failed `onSend` restores the draft or offers it for insertion. Below a width of 480px,
actions with an icon collapse their label. `ToolbarAction.title` supplies the accessible
name when `label` is absent and has no visible effect.

For host-managed files, use `attachments={false} allowEmptySend={files.length > 0}`.
The send button and configured keyboard shortcut call `onSend("")` for an empty or
whitespace-only draft. Read the files from host state. The same send guards apply, so
`sendDisabled={uploading}` can block submission while files are being prepared.
`handle.submit()` also uses the prop by default. Its `allowEmpty` option overrides it for one call.

```tsx
<ChatInputToolbar attachments={false} allowEmptySend={files.length > 0}
  onSend={(text) => sendWithFiles(text, files)} />
```

#### Reply suggestions

Pass one-sentence prompts in `suggestions`. Every layout shows the first four nonblank entries,
one at a time, as the empty textarea's placeholder. Up and Down cycle through them in either
direction, wrapping at both ends. Tab copies the active prompt into the draft with the caret
at the end. Enter keeps its usual send behavior and Shift+Tab moves focus back.

Typing hides the suggestion. Clearing the draft shows the same suggestion again, and changing
the list resets it to the first prompt. An empty list restores the usual placeholder, including
the steering placeholder during a run. Override `texts.suggestionHint` to change the screen
reader instructions. Its `{suggestion}` placeholder contains the active prompt.

#### Card composer

`layout="card"` (the default) is one frame with 12px corners (`--qsl-input-card-radius`): attachment chips
on top, the text, and one row of controls without a separator line. The text has 11px side padding;
the row has 5px padding and 2px between controls on the left, 6px on the right. Controls are 26px squares with 6px corners
(`--qsl-input-control-radius`) and 16px icons, the send button is the filled primary one with an
up arrow. During a run, the stop button replaces it when `onStop` is set and there is
nothing to send. Each 24px attachment chip shows a thumbnail or file icon, the name and a
remove button. It also shows pending reads and errors. Controls passed through `toolbarLeft` and
`toolbarRight` keep their own size.

#### Pill composer

`layout="pill"` renders a single rounded row: `actions` and `toolbarLeft`, the textarea (or
`replaceInput`), `toolbarRight`, the attachment button, and one primary action at the far right.
The row starts at 64px with a 48px round action; the input text uses the host base.
It starts with one text row and grows to `maxRows` (default 6), then scrolls inside the textarea.
The 32px corners stay rounded as the row grows. By default, attachment previews, errors and
failed-draft recovery controls sit above the pill. Pass a DOM element as `detailsContainer`
to render those details there, or pass `null` to omit them and use `onErrorChange` for host
feedback. In either case the composer contains just the pill and, when attachments are
enabled, the hidden file picker. Suggestion and file-preparation announcements live inside the row.
The other layouts keep their existing size, structure and behavior; voice props apply only to pill.

```tsx
<ChatInputToolbar
  layout="pill"
  maxRows={5}
  running={running}
  onSend={send}
  onStop={stop}
  microphone={microphone}
  replaceInput={microphone.state === "recording" ? <LiveWaveform /> : undefined}
  toolbarLeft={<ConversationControls />}
/>
```

```tsx
<ChatInputToolbar layout="pill" detailsContainer={null} attachments={false} onErrorChange={setError} onSend={send} />
```

| Condition, in priority order | Primary action | Behavior |
|---|---|---|
| `microphone.state === "preparing"` | Spinner | Connecting; an existing press can still end or cancel |
| `microphone.state === "recording"` | Live microphone | Recording color, indicator and level-driven aura; host handles finishing |
| `microphone.state === "transcribing"` | Spinner, disabled | Busy until the host changes state |
| Text, attachments or `allowEmptySend` | Send | `onSend`; also while running, for steering |
| Running, empty | Stop | `onStop`; disabled when no stop handler exists |
| Empty, idle, `microphone` provided | Microphone | Host press callbacks |
| Empty, no microphone (or send pending) | Send, disabled | No empty send or accidental recording |

`disabled` blocks the textarea, attachment button and primary action. `sendDisabled` blocks
sending without blocking microphone or stop. Hosts control their own slot buttons' disabled
state. During voice preparation, recording and transcription the draft is preserved and
cannot be submitted. `replaceInput` hides the textarea without discarding it and blocks sending
until removed. Use it for a waveform, elapsed recording time or transcription status.

The package exports `ChatMicrophone` and `MicrophonePress`:

```ts
interface MicrophonePress {
  source: "pointer" | "keyboard" | "virtual";
  timeStamp: number;
}

interface ChatMicrophone {
  state: "idle" | "preparing" | "recording" | "transcribing";
  level?: number;
  onPressStart: (press: MicrophonePress) => void;
  onPressEnd: (press: MicrophonePress) => void;
  onCancel: () => void;
  label?: string;
}
```

The host requests microphone permission, captures audio, computes `level` and transcribes.
Quassel never opens the microphone. The level is clamped to 0-1; non-finite values become 0.
`label` overrides the idle microphone name. `englishTexts` and `germanTexts` include
`microphone`, `microphonePreparing`, `microphoneRecording` and `microphoneTranscribing`.
`texts.microphoneHint` supplies the idle button's `aria-description`. Both this hint
and `texts.attachFilesHint` are available to screen readers and have no visible effect.

Primary pointer presses use pointer capture; Space and Enter emit equivalent start/end pairs
and ignore repeats. `timeStamp` is the event timestamp in milliseconds, so the host can measure
a hold. A screen reader's virtual activation emits a start/end pair with the same timestamp.
There is no duplicate callback from the click after a pointer or keyboard press. Start and end
remain paired across changes from idle to preparing to recording; the end uses the callbacks
that received the start.

For press-and-hold, start capture on `onPressStart`, then finish on `onPressEnd`. For
click-to-latch, keep recording after a short pair, finish after a long pair or a subsequent
pair that began while recording, and treat virtual pairs as short clicks. The gallery's
`PillDemo.tsx` demonstrates both with a 250ms threshold. On finishing, set `state` to
`"transcribing"`, then to `"idle"`; insert the transcript with `ChatInputHandle.insert(text)`
or send it through the host. A host can use the same API while an agent is running.

Escape (also with focus elsewhere), pointer cancellation, lost pointer capture, keyboard
focus loss during a press, window blur, a hidden document, disabling and unmounting cancel
active voice input through `onCancel`. The host should release audio resources and set its
state back to idle. Preparing ignores new presses; transcribing is disabled and `aria-busy`.

Enter sends, Shift+Enter inserts a line break, and `sendShortcut="mod-enter"` requires Ctrl
or Cmd. IME composition never sends. Buttons have accessible names and focus outlines.
Icons crossfade and rotate on the same button; reduced motion disables these transitions and
the spinner rotation and keeps the recording aura at a fixed size.

The primary action uses a native button for pointer capture and keyboard handling. Theme it
through the pill variables; `QuasselProvider.components.Button` still supplies attachment and
declarative action buttons.

The aura is a pointer-transparent portal in the button's document body, positioned against the
button each animation frame so scrolling and resizing keep it aligned. It escapes clipping
and transformed ancestors of the composer. Its colors are read from the button's host theme;
`--qsl-pill-aura-z-index` controls its stacking order (default 1000).

### Further building blocks

- `DetailModeSwitch` (`mode`, `onChange`, `modes?`, `texts?`, `className?`): icon button with one icon per mode,
  cycles the detail level; `DETAIL_MODES`, `detailModeLabel(mode, texts)`.
- `TranscriptModeSwitch` (`mode`, `onChange`, `texts?`, `className?`): optional toggle between `all` and `latest`.
- `TimestampSwitch` (`showTimestamps`, `onChange`, `texts?`, `className?`): icon button, clock on or faded.
- `Avatar` (`author`, `size?`): the initials or image avatar of the multi-party layout.
- `Markdown` (`text`, `streaming?`), plus `MarkdownLinks` (`onLinkClick`), `MarkdownMentions` (`currentUserId`) and
  `MarkdownCodeBlocks` (`options`, `texts`) as contexts; `markdownPlainText(text)`.
- `PendingActionCard`, `StepPopover` (with `description?` for a `ToolDescription`), `MessageActions`, `WorkingScenes` (`label?`, `compact?`, `scenes?`): the activity indicator with its own screen
  reader label, for status fields outside the transcript.
- Helpers: `stepState`, `applyEvent`, `fillText`, `formatAttachmentSize`, `encodeAttachment`,
  `validateAttachmentSelection`, `attachmentCapabilityError`, `timestampLabel`, `useChatAction`,
  `copyChatText`, `copyChatHtml`, `createChatScroll`, `ChatSendContext`, `formatElapsed(ms, texts)` and
  `useElapsed(startMs)` (elapsed time on the shared tick, e.g. for custom `renderTool` renderings).

### Without React

`@schlenkr/quassel/embed` shows the whole chat on any page. The host does not see React:
it passes data and DOM nodes. Do not use this entry in a React app; it brings a second React.

```ts
import { mountChat } from "@schlenkr/quassel/embed";

const chat = mountChat(document.querySelector("#chat")!, {
  messages: [{ key: "1", role: "assistant", text: "Hello." }],
  detailMode: "chips",
  composer: { layout: "pill", rows: 1 },
  onSend: (text, files) => connection.send(text, files),
  onStop: () => connection.stop(),
});

connection.subscribe((event) => chat.dispatch(event));
```

The target needs a height. The chat fills it and scrolls inside. Without a bundler, import
`https://cdn.jsdelivr.net/npm/@schlenkr/quassel@0.21/embed/index.js`.

`mountChat(target, options)` returns:

| Member | Meaning |
|---|---|
| `messages` | the current messages |
| `dispatch(event)` | applies one [event](#quasselevents---the-contract) with `applyEvent`; `status` also sets `running` |
| `update(options)` | changes the given options and keeps the others |
| `insert(text)`, `focus()` | replace the draft, focus the input |
| `unmount()` | removes the chat from the page |

The options of `ChatPanel` and `ChatMessages` keep their names. The settings of
`ChatInputToolbar` are in `composer`. Without `onSend` the chat has no input. `portalContainer`
is an option too.

**Own content.** Where a React component returns elements, the host returns a DOM node, text or
`undefined` for quassel's default. This applies to `renderAction`, `renderTool`, `renderCard`,
`renderAttachment`, `renderAvatar`, the other `render...` options, `bar`, `toolbarLeft`,
`toolbarRight`, `replaceInput`, `working`, `emptyState`, icons and the code block renderers.

```ts
mountChat(target, {
  renderAction: (action, question) => {
    if (action.status) return undefined;
    const button = document.createElement("button");
    button.textContent = `${question} Confirm`;
    button.onclick = () => connection.resolve(action.actionId);
    return button;
  },
});
```

A render function runs once per item and again when the item changes. The node stays the same
in between, so a half-filled form keeps its state. Declare the render functions once: a new
function in `update` builds the nodes again. A node can only be in one place. quassel copies
icons, so listeners on icon nodes do not work.

**Custom element.** `defineChatElement()` registers `<quassel-chat>`. Pass another name if you
need one. The element has the properties `options`, `messages` and `running` and the methods
`update`, `dispatch` and `insert`. It sends `quassel-send` with `detail.text` and
`detail.attachments`, and `quassel-stop`. An `onSend` or `onStop` in `options` replaces the event.
Set a height in CSS.

**Styles.** The entry adds a `<style data-quassel-styles>` element at the start of `<head>`, once
per page. Set `injectStyles: false` when the page loads `chat.css` itself, for example because of
a strict Content Security Policy. [Variables](#variables) and [dark mode](#dark-mode) work as in React.

### Texts

All labels live in `ChatTexts`. The package exports complete `englishTexts` and `germanTexts`
sets; `defaultTexts` remains the English set for backwards compatibility. Pass the chosen set
to each component's `texts` prop, including toolbar switches. Switching the set at runtime
changes the UI language without changing messages or the transcript mode.

```tsx
const texts = language === "de" ? germanTexts : englishTexts;
<ChatMessages messages={messages} texts={texts} />
<ChatInputToolbar onSend={send} texts={texts}
  toolbarLeft={<TranscriptModeSwitch mode={mode} onChange={setMode} texts={texts} />} />
```

Override individual labels with `{ ...germanTexts, placeholder: "Frage stellen ..." }`.
quassel fills placeholders such as `{count}`, `{name}`, `{size}`, `{kind}`, `{model}`, `{seconds}`
itself. Model output, tool names and results are content supplied by the host and are not
translated. The gallery's input and read-only demos offer `de` / `en` controls.

The input bar reads its labels (`bar`, `barExpand`, `barCollapse`, `barMore`, `barMoreLabel`,
`actionEntry`, `dismissAction`) from the `texts` of `ChatPanel`, while open actions get theirs
from the `texts` of `ChatMessages`. Pass the same set to both.

## Theming

### Variables

quassel reads its look from variables. They apply from the element they are set on: on `:root`
for the whole page or on a wrapper for one chat.

| Variable | Meaning | light / dark |
|---|---|---|
| `--qsl-background` | surface of composer, popover, cards | `#f3f2f7` / `#292735` |
| `--qsl-foreground` | text | `#34303d` / `#e9e2ed` |
| `--qsl-card` | card surface | `#e7eaf2` / `#2b303e` |
| `--qsl-primary` | accent: send, links, focus, running steps | `#79638d` / `#bda6cf` |
| `--qsl-primary-foreground` | text on accent | `#ffffff` / `#2d2235` |
| `--qsl-secondary` | own messages, code, hover | `#e1ddeb` / `#373247` |
| `--qsl-muted-foreground` | secondary text, timestamps, steps | `#62586e` / `#b6a9bd` |
| `--qsl-inline-code-background` | inline code tint | unset: 70% `--qsl-secondary`, 30% transparent |
| `--qsl-inline-code-foreground` | inline code text | unset: inherited text color |
| `--qsl-inline-code-edge` | inline code outline | unset: transparent |
| `--qsl-code-background` | Markdown code block surface | unset: `--qsl-secondary` |
| `--qsl-code-border` | Markdown code block border | unset: `--qsl-border` |
| `--qsl-heading-accent` | Markdown h2 text | `--qsl-primary` |
| `--qsl-blockquote-background` | blockquote background | transparent |
| `--qsl-destructive` | errors, stop | `#a94360` / `#ffa2b0` |
| `--qsl-success` | check marks | `#3b705f` / `#8dceae` |
| `--qsl-warning` | warning badges | `#8a5a0b` / `#f0c36a` |
| `--qsl-highlight-background` | message addressed to the reader | unset: 10% `--qsl-primary` |
| `--qsl-mention-background`, `--qsl-mention-foreground` | `@name` in text | unset: 14% `--qsl-primary`; `--qsl-primary` |
| `--qsl-mention-self-background`, `--qsl-mention-self-foreground` | mention of the reader | unset: 24% `--qsl-primary`; inherited |
| `--qsl-reaction-background`, `--qsl-reaction-shadow` | reaction chip | unset: `--qsl-background`; 1px `--qsl-border-soft` ring |
| `--qsl-reaction-mine-background`, `--qsl-reaction-mine-foreground` | own reaction | unset: 14% `--qsl-primary`; `--qsl-primary` |
| `--qsl-thread-summary-foreground` | reply count | unset: `--qsl-primary` |
| `--qsl-thread-summary-hover`, `--qsl-thread-summary-active`, `--qsl-thread-summary-radius` | reply summary | unset: `--qsl-secondary`; 12% `--qsl-primary`; `8px` |
| `--qsl-unread-color` | unread divider | unset: `--qsl-primary` |
| `--qsl-avatar-background`, `--qsl-avatar-foreground`, `--qsl-avatar-radius`, `--qsl-avatar-size` | initials avatar | unset: `--qsl-secondary`; `--qsl-muted-foreground`; `50%`; `32px` |
| `--qsl-party-row-inset`, `--qsl-party-row-padding`, `--qsl-party-row-radius` | multi-party row | unset: `12px`; `8px`; `10px` |
| `--qsl-border`, `--qsl-border-soft`, `--qsl-border-strong` | lines | |
| `--qsl-glass-edge` | edge in the `material` tone | |
| `--qsl-bar-shadow`, `--qsl-pop-shadow`, `--qsl-card-shadow` | shadows | |
| `--qsl-radius` | base radius, all radii derive from it | `0.5rem` |
| `--qsl-radius-sm`, `-md`, `-lg`, `-xl`, `-2xl` | single steps, otherwise from `--qsl-radius` | not set: `* 0.6`, `* 0.8`, `* 1`, `* 1.4`, `* 1.8` |
| `--qsl-radius-panel` | cards, e.g. the action card | `17px` |
| `--qsl-input-card-radius` | input card | `12px` |
| `--qsl-input-control-radius` | buttons and chips of the input card | `6px` |
| `--qsl-bar-radius` | top corners of the input bar | `12px` |
| `--qsl-pill-background` | pill surface | `--qsl-background` |
| `--qsl-pill-border` | pill edge | `--qsl-border` |
| `--qsl-pill-shadow` | pill elevation | `--qsl-bar-shadow` |
| `--qsl-pill-primary-background` | round action background | `--qsl-primary` |
| `--qsl-pill-primary-foreground` | round action icon | `--qsl-primary-foreground` |
| `--qsl-pill-primary-shadow` | round action elevation | soft accent shadow |
| `--qsl-pill-recording-background` | recording action background | `--qsl-destructive` |
| `--qsl-pill-recording-foreground` | recording icon and indicator | `--qsl-background` |
| `--qsl-pill-aura-color` | voice aura glow | `--qsl-destructive` |
| `--qsl-pill-aura-ring-color` | voice aura ring | aura color |
| `--qsl-pill-aura-z-index` | portal stacking order | `1000` |
| `--qsl-bubble-radius` | corner radius of the default user bubble | `10px` (`material` tone: `9px`) |
| `--qsl-bubble-padding-x`, `--qsl-bubble-padding-y` | horizontal and vertical padding inside a bubble | `12px`, `6px` |
| `--qsl-font-size` | text size of the quassel root, see [Text size](#text-size) | `13px`; `1em` follows the host |
| `--qsl-font`, `--qsl-mono` | fonts | system font, `ui-monospace` |
| `--qsl-color-scheme` | `color-scheme` of the quassel elements | `light` / `dark` |

### Transcript spacing and activity

The chat shares a left edge for answers, steps, notices, actions and turn summaries.
`ChatPanel` and `ChatMessages` accept the same `appearance` fields. Set them on the panel
to include the composer and the input bar. Explicit options override inherited variables. Numbers
are pixels and strings are CSS lengths. The composer and messages share the same side
insets. The scrollbar sits in the right inset.

| CSS variable | Option or use | Default |
|---|---|---|
| `--qsl-chat-message-gap` | `appearance.messageGap` between blocks and after day dividers | 12px |
| `--qsl-chat-dense-message-gap` | `appearance.denseMessageGap` between step blocks | 4px |
| `--qsl-chat-result-gap` | `appearance.resultGap` from steps or a turn summary to the answer | `--qsl-chat-message-gap` |
| `--qsl-chat-turn-gap` | `appearance.turnGap` before a new user prompt or day divider | 16px |
| `--qsl-chat-answer-part-gap` | `appearance.answerPartGap` within one answer | 8px |
| `--qsl-tool-group-gap` | `appearance.toolGroupGap` within an expanded group | 4px |
| `--qsl-tool-row-padding` | `appearance.toolRowPadding` inside a step row | 1px |
| `--qsl-chat-content-max-width` | `maxWidth` | none |
| `--qsl-chat-horizontal-padding` | `horizontalPadding` | 16px, 12px below 360px of chat width |
| `--qsl-timestamp-gap` | `timestampOptions.gap` | 4px |
| `--qsl-timestamp-indent` | `timestampOptions.indent` | 0px |
| `--qsl-line-height` | plain text and controls | 1.4 |
| `--qsl-markdown-line-height` | Markdown body text | 1.5 |
| `--qsl-small-scale` | secondary text relative to the base | 1 |
| `--qsl-timestamp-scale` | times relative to the base | 0.85 |
| `--qsl-wave-base` | running text | 90% `--qsl-muted-foreground`, 10% `--qsl-background` |
| `--qsl-wave-highlight` | moving highlight | 35% `--qsl-foreground`, 65% `CanvasText` |
| `--qsl-wave-duration` | time per pass | 1.4s |

The first block has no preceding gap. A visible time belongs to its block, so the block gap
comes before the time and only `timestampOptions.gap` separates it from the content.
Below 360px the narrower inset recovers 8px of reading width. Explicit padding
applies at all widths. Other controls use the compact `--qsl-spacing` unit (0.235rem).

Every variable takes effect from the element it is set on, the radii too: "not set" means
quassel defines them nowhere itself and computes with the default at the place of use. A wrapper
that sets `--qsl-radius-md` or `--qsl-bubble-radius` therefore reaches into every quassel
element. Small buttons cap `--qsl-radius-md` at 10 or 12px.

A host with a minimum font size should allow for timestamps at 85% of the base size.
Popovers live in `document.body` by default and only inherit the wrapper's color and font-family
variables with `portalContainer` (see slots); the base size is passed to them automatically.

```css
.my-chat {
    --qsl-primary: #11855c;
    --qsl-secondary: #dcefe5;
    --qsl-radius: 0.9rem;
    --qsl-font: Georgia, serif;
}
```

A host with its own design system simply binds its tokens: `--qsl-primary: var(--brand);`.
Examples: `packages/gallery/src/themes.css`.

### Text size

Use `--qsl-font` for the UI font, `--qsl-mono` for monospace and `--qsl-font-size` for
the base size (default 13px). Any CSS length works. Set `1em` to inherit the surrounding font size.

```css
.my-chat {
    --qsl-font-size: 1em;
}
```

Set `--qsl-line-height` for plain text and controls, `--qsl-markdown-line-height` for
Markdown body text and `--qsl-small-scale` for the size of secondary text.
The defaults are shown below.

| Content | Size relative to base | Line height |
|---|---|---|
| Plain text, composer, action cards, options, text buttons | 1 | 1.4 |
| Timestamps | 0.85 | 1.4 |
| Steps, chips, tool arguments and results, labels, badges, notices | 1 | 1.4 |
| Markdown body text | 1 | 1.5 |
| Markdown h1 | 1.65 | 1.35 |
| Markdown h2 | 1.35 | 1.35 |
| Markdown h3 | 1.15 | 1.35 |
| Markdown h4-h6 and table cells | 1 | 1.35 |
| Inline monospace and Markdown code blocks | 0.9 of surrounding text | inherited |

Code inside a code block inherits the block's size, so the 0.9 factor applies only once.
Tool rows use the UI font. Arguments and results use the monospace font at the secondary size.

`--qsl-base` is internal: a registered `<length>` property (`@property`, initial value `13px`).
The outer quassel root resolves the selected size into an absolute length, which descendants
inherit unchanged. Small text therefore never shrinks again inside another small element.
Set `--qsl-font-size` on the outer root or an ancestor, and never set `--qsl-base` yourself.

`Markdown` carries its own styling scope and reset. Import the same stylesheet and use it
outside a transcript to render a document with exactly the same Markdown typography:

```tsx
import { Markdown } from "@schlenkr/quassel";
import "@schlenkr/quassel/chat.css";

<div className="my-chat">
  <Markdown text={documentText} />
</div>
```

Second-level headings use `--qsl-heading-accent`, which defaults to `--qsl-primary`.
Set `--qsl-heading-accent: currentColor` for neutral headings. Quotes have a neutral edge
and a transparent background. Set `--qsl-blockquote-background` to tint them.
Headings in colored bubbles inherit the text color. Only an explicit Markdown divider draws
a horizontal rule. At the default size, paragraphs and other blocks are 8px apart.
Lists following a paragraph and nested lists start 6px below the preceding text.
List items are 6px apart, or 8px when either item contains multiple paragraphs.
These distances scale with the base size.

Tables use the available width and scroll horizontally within their own block if needed.
Markdown column alignment takes precedence. Columns with only numeric body cells align
to the right, including their headings. During streaming, automatic alignment waits for the
table to finish so that partial numbers do not move the column back and forth.

A tool detail popover renders in `document.body` (or `portalContainer`), outside the chat.
quassel passes it the absolute base of the chat that opened it. A custom `PopoverContent` must
apply the `style` prop it receives to its popup for the same effect. Spacing remains based on
`--qsl-spacing` in `rem`.

`@property` registrations are ignored inside shadow trees. A host that mounts quassel in a
shadow root includes `@schlenkr/quassel/chat.css` in the document as well, so the absolute base
registration is available there too.

### Dark mode

Set `data-theme` on an ancestor such as `<html>`.

- `data-theme="dark"`: dark values.
- `data-theme="light"` or no attribute: light values.
- `data-theme="system"`: follows `prefers-color-scheme`.

The attribute may also sit on a wrapper, e.g. to show only the chat in dark; the nearest
ancestor wins. The host sets its own colors for dark with
`[data-theme="dark"] .my-chat { ... }`. Limitation: a very few hover shades of the buttons
(Tailwind variant `dark:`) follow any dark ancestor, even when a light `data-theme` sits in
between.

### Slots: custom primitives

`QuasselProvider` replaces the primitives from which quassel builds its buttons, cards and
popovers. Those not given stay the built-in ones (Base UI plus Tailwind), providers can be
nested.

```tsx
import { QuasselProvider, type QuasselButtonProps } from "@schlenkr/quassel";

function HostButton({ variant, size, className, children, ...rest }: QuasselButtonProps) {
  return <button {...rest} className={`host-button host-button--${variant ?? "default"} ${className ?? ""}`} type="button">{children}</button>;
}

<QuasselProvider components={{ Button: HostButton }} allowUrl={(url) => url.startsWith("app:")}>
  <App />
</QuasselProvider>
```

`portalContainer` sets where quassel renders its popovers (default: `document.body`). Allowed
are an element, a ref or a function that returns the element (`QuasselPortalContainer`); it is
resolved on opening. When the container sits in the host's theme wrapper, its `--qsl-*`
variables and `data-theme` apply in the popover too:

```tsx
const popovers = useRef<HTMLDivElement>(null);

<div className="my-chat">
  <QuasselProvider portalContainer={popovers}>
    <ChatPanel ...>...</ChatPanel>
  </QuasselProvider>
  <div ref={popovers} />
</div>
```

The container should sit outside the scroll container and not clip through `overflow`;
positioning is absolute. `useQuasselPortalContainer()` returns the resolved element for the
host's own popovers. The built-in popover carries `data-quassel-popover` (plus
`data-slot="popover-content"` as before); from it a host can tell that a quassel popover is open.

| Slot | Props (`Quassel...Props`) |
|---|---|
| `Button` | `variant` (default, outline, secondary, ghost, destructive, link), `size` (default, xs, sm, lg, icon, icon-xs, icon-sm, icon-lg), `className`, `disabled`, `aria-label`, `aria-description`, `aria-pressed`, `onClick`, `children` |
| `Toggle` | `variant`, `size`, `className`, `disabled`, `aria-label`, `pressed`, `onPressedChange`, `children` |
| `Card` | `size` (default, sm), `className`, `children` |
| `StopButton` | `label`, `busy`, `size`, `className`, `disabled`, `onClick` |
| `Popover` | `open`, `onOpenChange`, `children` |
| `PopoverContent` | `anchor` (virtual element with `getBoundingClientRect`), `align`, `side`, `sideOffset`, `collisionPadding`, `className`, `style` (carries `--qsl-base`), `aria-label`, `portalContainer` (resolved target or `undefined` for `document.body`), `children` |

Quassel renders no tooltips. The `Button`, `Toggle` and `StopButton` slot types still accept
`title` for compatibility. Quassel never passes it to slots, and the built-in controls ignore
it. Forward `aria-label` and `aria-description` to the underlying control when provided.

`className` contains quassel's own layout classes (e.g. the position of a button); a slot should
keep them. A custom `PopoverContent` should pass `portalContainer` to its portal, apply `style` to
its popup (text size, see [Text size](#text-size)) and, if the host wants to detect open
popovers, set `data-quassel-popover` itself. `defaultComponents` returns the
built-in primitives for wrapping, `useQuasselComponents()` the currently effective ones, e.g. for
a custom action card.

`allowUrl` extends the link policy of the Markdown: the defaults are http, https, mailto, tel,
ftp, irc, xmpp and relative addresses; everything else is dropped unless `allowUrl` allows it.

`resolveUrl` maps every link and image address of the Markdown before that policy applies, for
example relative paths of a document onto the host's file route; the policy then checks the
result. An inner provider's `resolveUrl` replaces the outer one, so a document view can resolve
against its own folder inside a chat that resolves against something else:

```tsx
<QuasselProvider resolveUrl={(url) => url.startsWith("docs/") ? `/files/${url}` : url}>
  <Markdown text={report} />
</QuasselProvider>
```

## CSS

### Hosts without Tailwind

`@schlenkr/quassel/chat.css` is precompiled and needs nothing else. It does not change the host page:

- All utilities carry the `qsl:` prefix (in CSS `.qsl\:flex`), the theme variables `--qsl-*`,
  its own keyframes `qsl-*`.
- There is no global reset. The Tailwind preflight applies only to elements with `data-quassel`
  (the roots of panel, transcript, composer, Markdown, popover and primitives) and their descendants,
  with zero specificity. The scoped reset also hides WebKit scrollbars. Wide tables and code
  blocks keep a thin one in the colors of the theme.
- The rules live in the cascade layers `theme`, `base`, `components` and `utilities`. Unlayered rules of the
  host therefore always win - good for custom classes through `className`, but global element
  rules of the host (`button { ... }`, `a { ... }`) reach into quassel too. Such rules belong in
  a layer of their own or on classes of their own.
- The only global things are Tailwind's `@property` registrations for `--tw-*`, quassel's
  `@property --qsl-base` and the keyframes `enter` and `exit` from tw-animate-css.

### Hosts with Tailwind

A Tailwind host also simply includes `@schlenkr/quassel/chat.css`; thanks to the prefix nothing collides
with its own utilities, and the layer names fit in with its own. For adjustments through
`className` it uses its own classes and sets variables as an arbitrary property:
`className="[--qsl-input-card-radius:var(--radius-lg)]"`.

Order, as soon as the host passes its own primitives as slots: include `@schlenkr/quassel/chat.css` AFTER
the host's utilities. Only then do quassel's layout classes win against the base classes of the
host primitives (the host's `cn` does not know `qsl:` classes and does not resolve the conflict).
A host class that should then win against a quassel class needs `!`, e.g.
`className="min-h-16!"`. Hover and focus states of the host primitives are kept because their
selectors are more specific.

Developing on quassel and the host at the same time: include quassel in the host through
`"@schlenkr/quassel": "link:../quassel/packages/quassel"` (the host's bundler compiles the TypeScript
sources along) and run `pnpm --filter @schlenkr/quassel dev` in quassel. That keeps
`packages/quassel/build/chat.css` up to date through Tailwind watch; the host's dev server
reloads the file on every change.

## Upgrading

### Upgrading from 0.21.0

A custom code block that is still streaming below other text now reports `complete: false`. Before,
it could report `true` too early. The scrollbar of wide tables and code blocks is thin and has no
track. `ActivityIndicator` stays sharp when CSS makes it larger than 60 by 24 pixels.

### Upgrading from 0.20

`@schlenkr/quassel/embed` is new and changes nothing for React hosts. The text field in the pill
composer no longer draws a focus ring of its own; the border of the pill shows the focus.

### Upgrading from 0.19

The status row no longer displays `texts.working` as visible text. It shows an animated dot
throughout the run. Screen readers still get the label when no visible step or streaming
reply signals activity. Pass your own `working` node to keep a visible label, for example
`working={<span>Working ...</span>}`.

User messages take 80% of the row and have more inner padding. Pass
`bubbleOptions={{ userBackgroundFullWidth: false }}` for boxes that fit the text and set
`--qsl-bubble-padding-x: 10px` and `--qsl-bubble-padding-y: 3px` for the previous padding.

Messages addressed to the reader have a tint of `--qsl-primary` and no colored edge.
`--qsl-highlight-edge` is gone.

`WorkingScenes` plays the new scenes instead of emoji. With `compact` it follows the
surrounding font size.

### Upgrading from 0.17

The input bar replaces the action dock. The package and the stylesheet are updated together.

- `data-chat="actions"` is gone. Styles and tests that targeted the dock use `data-chat="bar"`;
  an open action is a button of the bar (`[data-bar="entry"]`) and its content sits in
  `[data-bar="body"]`.
- With a composer, an open action no longer renders in the transcript or in a dock but as an
  attention entry of the bar. The generic card loses its own Dismiss button: `onDismissAction`
  now sets the X in the head of the entry (`texts.dismissAction` is its accessible name).
- The panel renders the action content, so it sits outside any React context that the host
  provides only around `ChatMessages`. Provide such contexts above `ChatPanel`.
- `ChatPanel` takes `texts`. A host with its own language set passes the same set there as to
  `ChatMessages`; otherwise the bar keeps its English labels.
- Without a composer nothing changes: open actions stay inline.
- The card composer has 12px corners, no separator line above its controls, 26px controls with 6px
  corners and an up arrow on the send button. Attachments show as 24px chips instead of cards with a
  preview: the video preview is gone, and the thumbnail has an empty `alt` because the name is the
  chip's text. A host that set `--qsl-input-card-radius` to get rounder or squarer corners now sees
  its value; one that set it to match the old default can drop it.
- The floating copy actions of an answer have no background any more and sit in the gap between messages.
- New: `ChatPanel` `bar`, `ChatBarEntry`, `useChatBarEntry`, `ChatMessages` `describeAction`
  (`ActionDescription`), and the texts `actionEntry`, `bar`, `barExpand`, `barCollapse`,
  `barMore`, `barMoreLabel`. No exported name was removed.

### Upgrading from 0.16

- The chat has a 16px side inset. Use `horizontalPadding={8}` for the previous spacing.

### Upgrading from 0.15

- Times moved below the messages. Use `timestampOptions={{ position: "above" }}` for the previous placement.
- Use `horizontalPadding={12}` and `appearance={{ messageGap: 8, resultGap: 4 }}` for the previous spacing.

### Upgrading from 0.13

The new defaults apply as soon as the package and stylesheet are updated together.

- Restore smaller secondary text with `--qsl-small-scale: 0.85`. The shared line height is
  now 1.4. Set `--qsl-line-height: 1.5` for a looser rhythm across both sizes.
- Use `horizontalPadding={24}` for the old inset and
  `appearance={{ messageGap: 10, denseMessageGap: 3, answerPartGap: "0.75em" }}`
  for the previous general, step and answer part gaps.
- Enable `showTimestamps` and pass `timestampOptions={{ position: "aside", show: "all", gap: 8 }}`
  for a time beside every block. Use `{ position: "above", align: "message", show: "all" }`
  for the previous above layout. Missing times no longer reserve a column.
- The status row is animated by default. See [Upgrading from 0.19](#upgrading-from-019).
- The red system edge has been removed. Set `tone: "error"` on failures, including replayed
  messages. Untagged messages appear neutral. The generic action no longer uses the `Card`
  slot. Use `renderAction` for a custom frame.
- Headings, tables and quotes use the new Markdown styles. Set `--qsl-heading-accent: currentColor`
  for neutral H2 text and `--qsl-blockquote-background` for a quote tint.

### Migration to 0.6

Delete overrides of `--qsl-chat-font-size`, `--qsl-chat-line-height`, `--qsl-timestamp-font-size`,
`--qsl-tool-font-scale` and all `--qsl-text-*` variables (including `--qsl-text-sm`,
`--qsl-text-trace`, `--qsl-text-label`, `--qsl-text-meta`, `--qsl-text-xs`, `--qsl-text-lg`,
`--qsl-text-xl`, `--qsl-text-base`, `--qsl-text-small` and their `--line-height` companions).
Replace the host's running text size with a single `--qsl-font-size` value, or use `1em` to
follow the surrounding text. Remove `appearance.fontSize`, `appearance.lineHeight`,
`appearance.toolFontScale` and `timestampOptions.fontScale`; they are no longer accepted.
Delete duplicated host Markdown typography rules and render documents with `Markdown`.
Colors, radii, shadows and spacing options keep their existing contract.

### Upgrading from 0.4.9 or earlier

The package was published as `quassel` through 0.4.9. Starting with 0.5.0, install
`@schlenkr/quassel` and change the import paths. The scope change kept the same API.

## Gallery and showcase

```sh
pnpm install
pnpm dev        # stylesheet in watch mode plus the gallery on port 3210
pnpm check      # type check of package and gallery
pnpm test       # package tests (node:test, happy-dom, fake timers)
pnpm build      # build stylesheet and gallery
```

The gallery is also the public playground: https://schlenkr.github.io/quassel/. Every push to
`main` publishes it (`.github/workflows/playground.yml`). Each demo has its own address, for
example `#scenes`, `#pill` or `#themes`. The menu, the descriptions and the marks "Built in" and
"Extension point" come from `packages/gallery/src/demos.ts`.

In Activity, expand groups to inspect steps and errors, compare all three system tones and
switch between a running step and the waiting state. Layout includes day dividers and controls
for timestamp position, side, spacing and frequency. Markdown shows a report with narrow and
wide tables. Views and limits turns single views, step details, copying, attachments and writing
on and off. Activity scenes shows the code for the scenes you pick. Your own widgets shows a date picker, a slider and an approval of the host above the
input, and resolved actions in the transcript. Without React shows `plain.html`, a page that uses
`mountChat` and builds its date form from DOM nodes.
Input bar shows one entry, several entries, overflow behind "+ N" and an entry that waits for
the user.
Other demos cover read-only chats, tool labels and summaries, input with a simulated agent,
team chats, themes and slots.

Open `showcase.html?scene=release` on the gallery server for the first README image.
The other scenes are `checks`, `composers`, `steering`, `styles`, `controls`, `widgets`,
`channel`, `report` and `local`. Append `&theme=dark` for the dark version.
The examples use a base size of 18px, or 15px in the step comparison.

To reproduce the pictures, attach `template.md` in `release`, expand the group in `checks`
and attach `release-notes.md` to the third pill in `composers`.
Send `Friday at **10:00**.` in `local`. The animation shows twelve built-in scenes side by side.
A single indicator plays one scene at a time. The picture of the page without React is
`plain.html` (`?theme=dark` for the dark version) after one message.

The showcase also includes `agent` (a tool call running for 1:40 when the scene opens),
`details`, `party`, `team` and `themes`. In `questions` (also named `actions`), resolved actions
appear in the transcript and two open actions share the input bar. The `host` scene compares
the default with 15px text, custom radii and a bubble shape set on a wrapper. It uses
`portalContainer` to keep popovers inside that wrapper.

The Pill composer demo includes an interactive fake agent, simulated press-and-hold and
click-to-latch recording, waveform and transcription, plus every primary state in light and
dark. `showcase.html?scene=pill&theme=light` (or `dark`) shows a compact state sheet including
idle, text, running, steering, preparing, recording, transcribing, disabled and no microphone.

## Publishing

```sh
pnpm release --dry-run   # builds packages/quassel/dist and shows the contents of the package
pnpm release             # publishes to npm
pnpm --dir packages/quassel pack --pack-destination ../../quassel-preview
```

The version counts up by itself: the release takes the patch after the latest version on npm and
writes it to `packages/quassel/package.json`; a minor or major step is set there by hand beforehand.
In VS Code, `Tasks: Run Build Task` offers `quassel: release` (token from `npm_key`) and the dry run.
The script (`scripts/publish.mjs`) checks the types, bundles `index` and `events` with esbuild
(dependencies stay external), bundles `embed` with all dependencies and the stylesheet, generates the declarations with tsc, builds `chat.css` with the
Tailwind CLI and writes its own `package.json` with the built paths. It copies the root
README and rewrites image and link paths to point to `main`. Make sure the referenced
files are on that branch before releasing. The script takes the token from
`NPM_TOKEN`, otherwise the user's `.npmrc` applies.

`pnpm pack` in `packages/quassel` runs the same type check, bundling, declaration and CSS build
through `prepack` (`scripts/publish.mjs --build-only`) and packs `dist` at the declared version.
It does not query npm, change versions, write credentials or publish. Use the tarball to test
a host before releasing. `publishConfig.linkDirectory=false` keeps the gallery linked to source.

## Recipes

- **Transcript viewer**: `ChatMessages` with ready-made `Message[]`, no composer.
- **Chat with a custom backend**: receive events via SSE or WebSocket, reduce them with
  `useReducer(applyEvent, [])`, pass `status.running` on as `running`, wire `onSend` and
  `onStop` to your own endpoints (model for the flow: `packages/gallery/src/fakeAgent.ts`).
- **Server**: use `applyEvent` and `parseChatAttachments` from `@schlenkr/quassel/events` in the backend
  to keep the same transcript and to validate attachments.
- **Custom look**: wrapper with `--qsl-*`, see `themes.css`; design system buttons through
  `QuasselProvider`.
