# quassel

quassel is a customizable chat library for AI agents and team chats.

- **Customizable:** [views](#steps-and-tool-calls), [buttons](#custom-rendering), [labels](docs/guide.md#texts), [layout](https://schlenkr.github.io/quassel/#layout)
- **Themeable:** [70+ CSS variables](#theming), light and dark
- **Extensible:** [widgets](#widgets), [tool renderers, cards, code blocks](#custom-rendering), [animations](#activity-indicator)
- **Lockable:** [views, step details, copy, attachments](https://schlenkr.github.io/quassel/#views)
- **Streaming:** [Markdown](#markdown), [thinking, tool calls](#steps-and-tool-calls)
- **Backend-agnostic:** [typed events](docs/guide.md#connect-a-backend) over SSE or WebSocket
- **React or custom element:** [plain HTML, Vue, Svelte, Angular](#without-react)

**[Playground](https://schlenkr.github.io/quassel/)**

<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="docs/images/tour-still-dark.webp">
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/images/tour-still.webp">
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/tour-dark.webp">
    <img src="docs/images/tour.webp" width="840" alt="A chat with notes at the side: voice input in the pill composer, activity scenes, views for steps, tool labels, attachments, input during a run, streaming Markdown, a custom code block, a widget, custom controls and buttons, the input bar, themes and the team chat.">
  </picture>
</p>

## Steps and tool calls

[`detailMode`](docs/guide.md#transcript-modes-and-steps) sets the view: `off`, `current`, `icons`, `chips`, `grouped`, `compact` or `full`.
[`describeTool`](docs/guide.md#tool-labels-and-icons) sets label and icon per tool.
[`renderTurnSummary`](docs/guide.md#turn-summaries) replaces the step group of a turn.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/checks-dark.webp">
    <img src="docs/images/checks.webp" width="544" alt="One thinking step and three tools shown as an expanded group, chips, icons and a custom summary.">
  </picture>
</p>

`modes` limits the views in the switch. Without `DetailModeSwitch`, the view is locked.
`stepsExpandable={false}` disables the step details.

```tsx
<DetailModeSwitch mode={view} modes={["grouped", "full"]} onChange={setView} />
<ChatMessages detailMode={view} messages={messages} stepsExpandable={false} />
```

Demos: [tool labels](https://schlenkr.github.io/quassel/#tools), [views and locking](https://schlenkr.github.io/quassel/#views), [step groups](https://schlenkr.github.io/quassel/#activity), [timestamps](https://schlenkr.github.io/quassel/#layout)

## Activity indicator

The indicator below the last message is visible while `running` is set, except while reply text
streams. It is one line high. Each scene runs once for five to seven seconds, then the next one
starts. 67 of the 141 built-in scenes play by default. `activityScenes` takes another selection,
[custom scenes](docs/guide.md#activity-scenes) or both.

<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="docs/images/activity-still-dark.webp">
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/images/activity-still.webp">
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/activity-dark.webp">
    <img src="docs/images/activity.webp" width="544" alt="A run in the chat. Below the active step a paper plane, two orbiting dots and a muncher play one after another. The reply takes their place.">
  </picture>
</p>

```tsx
const { tide, orbit, line } = activityScenes;

<ChatMessages messages={messages} running activityScenes={{ tide, orbit, line }} />
```

Demo: [activity scenes](https://schlenkr.github.io/quassel/#scenes)

## Pill composer

`layout="pill"` shows one button for microphone, send and stop. Recording and transcription
come from the host via `microphone`. `detailsContainer` moves file previews out of the pill.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/composers-dark.webp">
    <img src="docs/images/composers.webp" width="544" alt="The pill is idle, recording, ready to send a file and showing the stop button during a run.">
  </picture>
</p>

Demos: [pill composer](https://schlenkr.github.io/quassel/#pill), [external file previews](https://schlenkr.github.io/quassel/#pill-details)

## Steering and stop

`onSend` also fires during a run. `onStop` adds a stop button, shown while the input is empty.
[`messageActions.retry`](docs/guide.md#message-actions-and-timestamps) adds a retry button to replies.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/steering-dark.webp">
    <img src="docs/images/steering.webp" width="544" alt="The user adds mobile tests during a run. The group shows the active step and the elapsed time. A wave runs through a row of dots below the group. The input has a Stop button.">
  </picture>
</p>

Demos: [input card](https://schlenkr.github.io/quassel/#input), [files without text](https://schlenkr.github.io/quassel/#files)

## Theming

70+ [`--qsl-*` variables](docs/guide.md#theming) for colors, radii, fonts, sizes and spacing.
`data-theme` sets light, dark or system. Tailwind is not required.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/styles-dark.webp">
    <img src="docs/images/styles.webp" width="544" alt="The same chat in blue with a system font, green with a serif font and violet with a monospace font.">
  </picture>
</p>

The third theme in the picture:

```css
.terminal {
  --qsl-font: Menlo, monospace;
  --qsl-font-size: 18px;
  --qsl-bubble-radius: 2px;
  --qsl-secondary: #443282;
  --qsl-border: #443282;
  --qsl-foreground: #f5f3ff;
  --qsl-background: #181732;
  background: var(--qsl-background);
}
```

Demo: [themes](https://schlenkr.github.io/quassel/#themes). Guide: [dark mode](docs/guide.md#dark-mode)

## Custom rendering

| Prop | Replaces or adds |
|---|---|
| `renderTool` | a tool step |
| `renderCard` | a card in a message |
| `renderAttachment` | an attachment |
| `codeBlockOptions.renderers` | code blocks of one language |
| `bar` on `ChatPanel` | [entries above the input](https://schlenkr.github.io/quassel/#bar) |
| `toolbarLeft`, `toolbarRight` on `ChatInputToolbar` | buttons in the input |
| [`QuasselProvider`](docs/guide.md#slots-custom-primitives) | buttons, cards, popovers |

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/controls-dark.webp">
    <img src="docs/images/controls.webp" width="544" alt="The rollout is at 75%. The input bar shows regions and health checks. The toolbar has a Pause rollout button.">
  </picture>
</p>

The meter in the picture is a Markdown code block with the language `progress`:

```tsx
<ChatMessages
  messages={messages}
  codeBlockOptions={{
    renderers: {
      progress: ({ text }) => <Rollout text={text} />,
    },
  }}
/>
```

Demos: [code blocks](https://schlenkr.github.io/quassel/#fences), [custom buttons](https://schlenkr.github.io/quassel/#slots)

## Widgets

[`renderAction`](docs/guide.md#actions) renders a component above the input for an `action` event. `owner`
identifies the widget, `payload` holds its data. An `action-resolved` event writes the result to
the transcript.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/widgets-dark.webp">
    <img src="docs/images/widgets.webp" width="544" alt="Three chats with a widget above the input: a date picker, a slider for the share of users and an approval with two buttons.">
  </picture>
</p>

```tsx
<ChatMessages
  messages={messages}
  renderAction={(action, text) => {
    if (action.status) return;
    if (action.owner === "schedule") return <DatePicker question={text} days={action.payload} />;
    if (action.owner === "share") return <ShareSlider question={text} />;
  }}
/>
```

The widgets in the picture are [part of the demo](packages/gallery/src/widgets.tsx), not of the package.

Demo: [widgets](https://schlenkr.github.io/quassel/#widgets)

## Multi-party layout

[`layout="multi-party"`](docs/guide.md#multi-party-chats) adds authors, threads, reactions, mentions and an unread divider.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/channel-dark.webp">
    <img src="docs/images/channel.webp" width="544" alt="A file has a reaction and two replies. An unread message mentions Support.">
  </picture>
</p>

Demo: [team chat](https://schlenkr.github.io/quassel/#team)

## Markdown

Headings, lists, tables, quotes and code blocks, rendered while streaming.
`ChatMessages` without a composer is a read-only transcript.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/report-dark.webp">
    <img src="docs/images/report.webp" width="544" alt="A search latency report compares two releases in a table and includes a command with a copy button.">
  </picture>
</p>

Demos: [Markdown](https://schlenkr.github.io/quassel/#markdown), [read-only transcript](https://schlenkr.github.io/quassel/#read)

## Installation

Peer dependencies: React and React DOM 18 or 19.

```sh
npm install @schlenkr/quassel
```

Example with local state, without a [backend](docs/guide.md#connect-a-backend):

```tsx
import { useReducer } from "react";
import {
  applyEvent,
  ChatInputToolbar,
  ChatMessages,
  ChatPanel,
} from "@schlenkr/quassel";
import "@schlenkr/quassel/chat.css";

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

export default LocalChat;
```

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/local-dark.webp">
    <img src="docs/images/local.webp" width="544" alt="The local chat shows the reply Friday at 10:00, with the time in bold.">
  </picture>
</p>

## Without React

`@schlenkr/quassel/embed` is one file with React and the stylesheet, about 350 KB gzipped.
No build step.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/plain-dark.webp">
    <img src="docs/images/plain.webp" width="544" alt="A plain HTML page shows a chat. The agent asks for a day and the page adds a date field and a Choose button above the input.">
  </picture>
</p>

```html
<div id="chat" style="height: 480px"></div>

<script type="module">
  import { mountChat } from "https://cdn.jsdelivr.net/npm/@schlenkr/quassel@0.21/embed/index.js";

  const chat = mountChat(document.querySelector("#chat"), {
    onSend: (text) => chat.dispatch({ kind: "user", text }),
  });
</script>
```

`chat.dispatch` takes the [events](docs/guide.md#quasselevents---the-contract) of the agent. Most options have the same names as in React.
Widgets are DOM nodes or text.

Custom element for Vue, Svelte, Angular and server-rendered pages:

```html
<quassel-chat style="height: 480px"></quassel-chat>

<script type="module">
  import { defineChatElement } from "https://cdn.jsdelivr.net/npm/@schlenkr/quassel@0.21/embed/index.js";

  defineChatElement();
  const chat = document.querySelector("quassel-chat");
  chat.addEventListener("quassel-send", (event) => {
    chat.dispatch({ kind: "user", text: event.detail.text });
  });
</script>
```

Demo: [without React](https://schlenkr.github.io/quassel/#plain). Guide: [all options](docs/guide.md#without-react)

## Links

[Guide](docs/guide.md), [upgrade notes](docs/guide.md#upgrading), [gallery source](packages/gallery), [MIT license](LICENSE)
