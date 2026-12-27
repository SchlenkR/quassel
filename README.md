# quassel

quassel is a customizable chat library for AI agents and team chats.

- **Customizable:** [views](#agents-at-work), [buttons](#your-own-controls), [labels](docs/guide.md#texts), [layout](https://schlenkr.github.io/quassel/#layout)
- **Themeable:** [70+ CSS variables](#your-own-style), light and dark
- **Extensible:** [widgets](#your-own-widgets), [tool renderers, cards, code blocks](#your-own-controls), [animations](#animated-activity-indicator)
- **Lockable:** [views, step details, copy, attachments](https://schlenkr.github.io/quassel/#views)
- **Streaming:** [Markdown](#markdown-reports), [thinking, tool calls](#agents-at-work)
- **Backend-agnostic:** [typed events](docs/guide.md#connect-a-backend) over SSE or WebSocket
- **React or custom element:** [plain HTML, Vue, Svelte, Angular](#without-react)

**[Open the playground](https://schlenkr.github.io/quassel/)**

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/release-dark.webp">
    <img src="docs/images/release.webp" width="544" alt="The agent checks issues and tests. A chart shows median search time falling from 240 to 120 ms. The next message has a template attached.">
  </picture>
</p>

## Agents at work

Give each tool a [label and an icon](docs/guide.md#tool-labels-and-icons). Set [`detailMode`](docs/guide.md#transcript-modes-and-steps) to show one step, a group or every call.
`renderTurnSummary` replaces the group with a [turn summary](docs/guide.md#turn-summaries).

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/checks-dark.webp">
    <img src="docs/images/checks.webp" width="544" alt="One thinking step and three tools shown as an expanded group, chips, icons and a custom summary.">
  </picture>
</p>

`modes` sets the views in the switch. Without the switch, the view is locked.

```tsx
<DetailModeSwitch mode={view} modes={["grouped", "full"]} onChange={setView} />
<ChatMessages detailMode={view} messages={messages} stepsExpandable={false} />
```

[Try it](https://schlenkr.github.io/quassel/#tools) | [Views and limits](https://schlenkr.github.io/quassel/#views) | [Step groups](https://schlenkr.github.io/quassel/#activity) | [Timestamps](https://schlenkr.github.io/quassel/#layout)

## Animated activity indicator

While the agent works, the dot below the last message plays one scene at a time.
Pick any of the 135 built-in scenes or [draw your own](docs/guide.md#activity-scenes).

<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="docs/images/activity-still-dark.webp">
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/images/activity-still.webp">
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/activity-dark.webp">
    <img src="docs/images/activity.webp" width="544" alt="Twelve activity scenes, among them a basketball, ducks, a train, a hamster wheel and a rocket.">
  </picture>
</p>

```tsx
const { ducks, train, basketball } = activityScenes;

<ChatMessages messages={messages} running activityScenes={{ ducks, train, basketball }} />
```

[Try it](https://schlenkr.github.io/quassel/#scenes)

## Pill composer

With `layout="pill"`, one button switches between microphone, send and stop.
Recording and transcription come from the host via `microphone`. `detailsContainer` moves file previews out of the pill.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/composers-dark.webp">
    <img src="docs/images/composers.webp" width="544" alt="The pill is idle, recording, ready to send a file and showing the stop button during a run.">
  </picture>
</p>

[Try it](https://schlenkr.github.io/quassel/#pill) | [Standalone pill with file previews](https://schlenkr.github.io/quassel/#pill-details)

## Steer or stop a run

Send another instruction while the agent works. With `onStop`, the empty input shows Stop.
Use [`messageActions.retry`](docs/guide.md#message-actions-and-timestamps) to let readers retry a reply.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/steering-dark.webp">
    <img src="docs/images/steering.webp" width="544" alt="The user adds mobile tests during a run. The group shows the active step and the elapsed time. A small train moves below the group. The input has a Stop button.">
  </picture>
</p>

[Try it](https://schlenkr.github.io/quassel/#input) | [Send a file without text](https://schlenkr.github.io/quassel/#files)

## Your own style

Over 70 [`--qsl-*` variables](docs/guide.md#theming) control colors, radii, fonts, sizes and spacing.
Use plain CSS and data attributes for other changes. No Tailwind setup is needed.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/styles-dark.webp">
    <img src="docs/images/styles.webp" width="544" alt="The same chat in blue with a system font, green with a serif font and violet with a monospace font.">
  </picture>
</p>

For the third theme, put `className="terminal"` on the chat wrapper.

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

[Try it](https://schlenkr.github.io/quassel/#themes) | [Dark mode](docs/guide.md#dark-mode)

## Your own controls

Put React components in replies and steps. Here the app renders a Markdown `progress` block
as a meter. The `bar` prop on `ChatPanel` adds two [input bar entries](https://schlenkr.github.io/quassel/#bar).
The pause button comes from `toolbarLeft` on `ChatInputToolbar`.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/controls-dark.webp">
    <img src="docs/images/controls.webp" width="544" alt="The rollout is at 75%. The input bar shows regions and health checks. The toolbar has a Pause rollout button.">
  </picture>
</p>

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

Use `renderTool`, `renderCard` and `renderAttachment` for tools, team cards and files.
[`QuasselProvider`](docs/guide.md#slots-custom-primitives) lets you replace buttons and popovers.
The [Stop button](#steer-or-stop-a-run) is one example.

[Try it](https://schlenkr.github.io/quassel/#fences) | [Custom buttons](https://schlenkr.github.io/quassel/#slots)

## Your own widgets

`renderAction` renders any React component above the input, for example a date picker, a slider
or an approval. These three are examples.
quassel does not contain them.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/widgets-dark.webp">
    <img src="docs/images/widgets.webp" width="544" alt="Three chats with a widget above the input: a date picker, a slider for the share of users and an approval with two buttons.">
  </picture>
</p>

Send an `action` event with an `owner` and your own data. [`renderAction`](docs/guide.md#actions) picks the component.
An `action-resolved` event puts the result into the transcript.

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

[Try it](https://schlenkr.github.io/quassel/#widgets) | [Source of the examples](packages/gallery/src/widgets.tsx)

## Team chats

Use [`layout="multi-party"`](docs/guide.md#multi-party-chats) for authors, reactions, mentions and unread messages.
The channel and its threads use the same message list.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/channel-dark.webp">
    <img src="docs/images/channel.webp" width="544" alt="A file has a reaction and two replies. An unread message mentions Support.">
  </picture>
</p>

[Try it](https://schlenkr.github.io/quassel/#team)

## Markdown reports

Replies can stream in with headings, lists, tables and code blocks.
Use `ChatMessages` on its own for a read-only transcript.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/report-dark.webp">
    <img src="docs/images/report.webp" width="544" alt="A search latency report compares two releases in a table and includes a command with a copy button.">
  </picture>
</p>

[Try it](https://schlenkr.github.io/quassel/#markdown) | [Read-only transcript](https://schlenkr.github.io/quassel/#read)

## Install and try it

Use React 18 or 19. The package includes the stylesheet.

```sh
npm install @schlenkr/quassel
```

This example keeps messages in local state. Press Enter to add a reply.
The host provides the [backend connection](docs/guide.md#connect-a-backend).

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

Your page does not need React or a build step. Import one file and mount the chat in any element.
The file contains React and the styles. It is about 350 KB compressed.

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

Pass each event of your agent to `chat.dispatch`. Most options have the same names as in React.
Your own widgets are plain DOM nodes or text.

There is also a custom element for Vue, Svelte, Angular or server-rendered pages:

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

[Try it](https://schlenkr.github.io/quassel/#plain) | [All options](docs/guide.md#without-react)

[Playground](https://schlenkr.github.io/quassel/) | [Guide](docs/guide.md) | [Gallery source](packages/gallery) | [Upgrade notes](docs/guide.md#upgrading) | [MIT](LICENSE)
