# quassel

Chat building blocks for React: a streaming transcript with thinking and tool steps, pending
actions, an input card with attachments and steering, and a small event contract that works
on the server as well. quassel is the chat of [RAgents](https://github.com/SchlenkR/RAgents),
published as a library. It ships a compiled stylesheet, so hosts need no Tailwind, and every
color, radius, font and font size is a `--qsl-*` variable, with compact defaults for text and tool steps.

![An agent chat with grouped steps, timestamps, Markdown and the input card](docs/images/agent.png)

## What you can build

**Agent chats that show their work.** Thinking and tool calls appear as steps. Pick how much
of them the user sees - only the current step, icons, chips, a collapsible group, single lines
or everything - and let them switch at runtime. A tool call that runs longer than a few seconds
shows how long it has been running, on its row and on the collapsed group header, so a slow step
does not look like a hung one. `describeTool` gives each tool the host's own label and icon in
every detail mode, and in grouped mode `renderTurnSummary` puts the host's own summary of a turn
in place of its steps, in front of the answer. See [Tool labels and icons](docs/guide.md#tool-labels-and-icons).

![The same steps as icons, chips and single lines](docs/images/details.png)

**Pending actions.** Open actions sit in the input bar above the composer, together with
the host's own entries (`ChatPanel` `bar`). The default `PendingActionCard` places the question
above the waiting hint; an X in the bar dismisses it. After approval or dismissal, the question
appears in muted text above the result or reason in the transcript. Use `renderAction` to supply
a form for a particular owner and `describeAction` for the label and icon of its bar entry.

**System messages.** Set `tone` on a system event or message to `"neutral"` (default),
`"warning"` or `"error"`. The producer selects the tone. `renderSystemIcon(message)` on
`ChatMessages` can replace the neutral icon. Warning and error icons have accessible labels.

**Multi-party conversations.** Colored bubbles with labels for agents that talk to each other.

**Team chats.** `layout="multi-party"` turns the transcript into a team channel: avatar, name,
time and badges per message, threads with a reply summary and a thread view from the same list,
reactions, highlighted `@mentions` and messages addressed to the reader, and an unread divider.
The host renders its domain through hooks: `renderCard` for its own cards inside a message,
`renderMessageDecorations` for a state chip in the header or the reply summary, `renderAttachment`
and `renderAvatar`. See [Multi-party chats](docs/guide.md#multi-party-chats).

![A team channel with threads, reactions, a host card and a highlighted question](docs/images/team.png)

<p>
  <img src="docs/images/questions.png" alt="Pending actions: a host-rendered choice and the generic card" width="49%">
  <img src="docs/images/party.png" alt="Planner and reviewer as labeled bubbles" width="49%">
</p>

**Your look, not a fork.** Override `--qsl-*` variables on any wrapper, switch light and dark
with `data-theme`, or hand quassel your own Button, Toggle, Card and Popover components. With
`portalContainer` on `QuasselProvider`, popovers render inside your wrapper and pick up its
variables too.

![Default, sunset and emerald themes](docs/images/themes.png)

![The agent chat in dark mode](docs/images/agent-dark.png)

## Highlights

- Streaming-safe Markdown (tables, code with copy button, lists) via Streamdown.
- Steering: typing while a turn runs sends into it; stop, retry and failed-send recovery built in.
- Attachments by button, drag and drop or paste, with previews and size limits.
- Optional pill composer: one animated action for microphone, send, steering and stop, with host-controlled recording and transcription.
- Condensed conversation: all user inputs and the latest answer between them, independently of tool/thinking detail; with grouped step views all steps of a question form one group in front of that answer.
- Timestamps, day separators, message actions, configurable bubbles and appearance.
- Screen reader friendly: the transcript is not a live region; finished replies and new
  actions are announced once, with the host in control of the wording.
- Complete English and German UI labels through `englishTexts` / `germanTexts`; `texts` can override any label (English by default).
- Grouped steps show their error count even while collapsed.
- One base size, adjustable secondary text and shared Markdown typography.

## Install

```sh
npm install @schlenkr/quassel
```

Up to 0.4.9 the package was published without scope as `quassel`; from 0.5.0 on it is `@schlenkr/quassel` with the same API.

| Import | Contents |
|---|---|
| `@schlenkr/quassel` | React components, `QuasselProvider`, types, texts, `announce`, `markdownPlainText` |
| `@schlenkr/quassel/events` | The event contract, the pure reducer `applyEvent` and the attachment limits, without React |
| `@schlenkr/quassel/chat.css` | The compiled stylesheet: theme variables, scoped reset and all utilities quassel uses |

```tsx
import { useReducer, useState } from "react";
import { applyEvent, ChatInputToolbar, ChatMessages, ChatPanel, type Message } from "@schlenkr/quassel";
import "@schlenkr/quassel/chat.css";

export function Chat({ send, stop }: { send: (text: string) => Promise<void>; stop: () => void }) {
  const [messages, dispatch] = useReducer(applyEvent, [] as Message[]);
  const [running, setRunning] = useState(false);
  // feed your backend's ChatEvent stream into dispatch(event) and setRunning(event.running) on "status"
  return (
    <ChatPanel composer={<ChatInputToolbar onSend={send} onStop={stop} running={running} rows={1} />}>
      <ChatMessages messages={messages} running={running} detailMode="grouped" />
    </ChatPanel>
  );
}
```

```css
.my-chat {
    --qsl-primary: #11855c;
    --qsl-radius: 0.9rem;
}
```

Any backend that emits the `@schlenkr/quassel/events` stream works with the same components.

Pass up to four follow-up prompts to the input card with `suggestions`. When the draft is empty,
the first prompt appears as its placeholder. Use the Up and Down arrow keys to browse, then
press Tab to insert the prompt and edit it before sending.

When files live in host state, enable the regular send button and keyboard shortcut with
`allowEmptySend`. By default, sending requires text or a built-in attachment.

```tsx
<ChatInputToolbar attachments={false} allowEmptySend={files.length > 0}
  onSend={(text) => sendWithFiles(text, files)} />
```

## Custom code blocks

Register a renderer by fence language in `codeBlockOptions.renderers`. It receives the
language, code text and a `complete` flag. A closed fence can display its result while the
rest of the answer streams. Other languages keep the usual code block and copy settings.

```tsx
<ChatMessages messages={messages} running={running} codeBlockOptions={{ renderers: {
  note: ({ text, complete }) => complete ? <aside>{text}</aside> : <span>Receiving note...</span>,
} }} />
```

## Pill composer

Use `layout="pill"` for a larger, rounded composer with one 48px primary action. Host buttons
go into `toolbarLeft` and `toolbarRight`; attachments stay just before the primary action.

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

Empty input shows the microphone, text or attachments show send, and an empty running turn
shows stop. Typing while running sends into that turn. Without `microphone`, empty input shows
a disabled send button. The host owns audio, press-and-hold or click-to-latch behavior, and
transcription through the typed `ChatMicrophone` API. Recording has a live color and an aura
driven by `level` (0-1); preparing and transcribing show a spinner. The aura renders outside
clipping ancestors and animations respect reduced motion. Card, inline and toolbar keep their defaults.
See the [API, state table and microphone integration](docs/guide.md#pill-composer) and the gallery's Pill composer demo.

Previews and errors appear above the pill by default. Pass a DOM element as `detailsContainer`
to show them elsewhere, or use `detailsContainer={null}` when the host displays its own details.

```tsx
<ChatInputToolbar layout="pill" detailsContainer={null} attachments={false} onErrorChange={setError} onSend={send} />
```

## Text size

quassel defaults to 13px. Set `--qsl-font-size` on a wrapper, or `1em` to inherit the host's
font size. `--qsl-line-height` sets the line height for plain text, steps, timestamps and the
composer (default 1.4). `--qsl-small-scale` defaults to 1 and scales
secondary text relative to the base, `--qsl-timestamp-scale` (default 0.85) the times. `--qsl-font` and `--qsl-mono` select the font families.

`--qsl-markdown-line-height` sets the Markdown body line height (default 1.5). At the default
font size, blocks are 8px apart and list items are 6px apart. The gaps scale with the font
size. `Markdown` uses the same typography in answers and standalone documents.

```tsx
<Markdown text={documentText} />
```

User message backgrounds fit their text by default, with one uniform corner radius
(`--qsl-bubble-radius`) and a compact padding (`--qsl-bubble-padding-x`, `--qsl-bubble-padding-y`).
`bubbleOptions={{ userBackgroundFullWidth: true }}` fills the available row instead, and a width
such as `"80%"` gives short and long messages the same box.

### Transcript layout

`ChatPanel` and `ChatMessages` share a 16px horizontal inset, reduced to 12px below 360px
of chat width. Messages and composer share both edges; the scrollbar sits in the right inset.
Set `horizontalPadding` or `--qsl-chat-horizontal-padding` to override it.
For spacing, pass `appearance` or set the corresponding CSS variables on a wrapper.
Numbers are pixels and strings are CSS lengths.

| `ChatAppearance` | CSS variable | Default |
|---|---|---|
| `messageGap` | `--qsl-chat-message-gap` | 12px between blocks, also between steps and answers |
| `denseMessageGap` | `--qsl-chat-dense-message-gap` | 4px between steps |
| `resultGap` | `--qsl-chat-result-gap` | `messageGap`, from steps to the answer |
| `turnGap` | `--qsl-chat-turn-gap` | 16px before a user prompt or day divider |
| `answerPartGap` | `--qsl-chat-answer-part-gap` | 8px between parts of an answer |

A group starts with its icon and counts, then the active step and the disclosure arrow.
Open it to see the individual steps along a guide line. While `running`, the active step
shows a moving highlight, or the icon pulses in icon mode. A growing answer shows a caret.
Otherwise a status line displays `texts.working`. Set `--qsl-wave-base` (muted text mixed
with the background), `--qsl-wave-highlight` (foreground mixed with CanvasText) and
`--qsl-wave-duration` (1.4s) to adjust the highlight. Reduced motion keeps it static.

Timestamps are off by default. With `showTimestamps`, a row with the copy actions and the time
sits below each user message and below the last answer of a turn. The newest of both stays
visible. The others keep their space and appear on hover, so nothing moves.
Set `showDaySeparators: true` for centered dates between lines.

- `position: "above"` places the time above the block instead, at turn starts, on a new day and
  after a pause of at least five minutes (`pauseAfter: 300000`). Use `show: "all"` for every block.
- `align` accepts `"end"` (default), `"start"` or `"message"`. The `"aside"` column stays at the start regardless of `align`.
- `gap` sets the vertical or sideways distance to the block. `indent` sets the distance
  from the chosen edge. They override `--qsl-timestamp-gap` (4px) and `--qsl-timestamp-indent` (0px).

Markdown headings scale from 1.65 to 1 times the base. H2 uses `--qsl-heading-accent`
(default `--qsl-primary`). Horizontal rules require an explicit divider. Quotes have a neutral
edge and a transparent `--qsl-blockquote-background`. Compact tables scroll locally.
Numeric columns align right unless Markdown specifies an alignment.

### Upgrading from 0.16

- The chat has a 16px side inset. Use `horizontalPadding={8}` for the previous spacing.

### Upgrading from 0.15

- Times moved below the messages. Use `timestampOptions={{ position: "above" }}` for the previous placement.
- Use `horizontalPadding={12}` and `appearance={{ messageGap: 8, resultGap: 4 }}` for the previous spacing.

### Upgrading from 0.13

- Set `--qsl-small-scale: 0.85` for smaller secondary text and `horizontalPadding={24}` for the old inset.
- Use `timestampOptions={{ position: "aside", show: "all", gap: 8 }}` for the previous side column.
  Use `{ position: "above", align: "message", show: "all" }` for times above each block on the message side.
- Pass `working={<WorkingScenes />}` for animated scenes. Custom indicators appear throughout a run.
- The red system edge is gone. Producers must mark failures with `tone: "error"`.
  Generic actions now render without a surrounding Card. See the [migration guide](docs/guide.md#upgrading-from-013).

## Development

```sh
pnpm install
pnpm dev              # stylesheet in watch mode plus the gallery on http://localhost:3210
pnpm check            # type check package and gallery
pnpm test             # package tests (node:test with happy-dom)
pnpm build            # stylesheet and gallery build
pnpm release --dry-run
```

The full guide - every prop, the event contract, theming, slots, dark mode and publishing -
is in [docs/guide.md](docs/guide.md). It is written so that an AI assistant can build
an application with quassel from it.

## License

[MIT](LICENSE)
