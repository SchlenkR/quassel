export type DemoKind = "Built in" | "Built in, extendable" | "Extension point";

export interface Demo {
  id: string;
  title: string;
  kind: DemoKind;
  text: string;
  api: readonly string[];
  guide: string;
}

export const DEMO_GROUPS = [
  { title: "Messages", demos: [
    {
      id: "activity", title: "Activity", kind: "Built in",
      text: "People see what the agent is doing. Steps between two replies form a group. Open a group to see the steps, open a step to see its input and result. With waiting, no step is active and only the animation shows that the agent works.",
      api: ["messages", "running", "detailMode"], guide: "transcript-modes-and-steps",
    },
    {
      id: "views", title: "Views and limits", kind: "Built in",
      text: "Your app decides how much people see and what they can change. Offer all seven views, only a few, or fix one. Step details, copying and attachments can be turned off.",
      api: ["detailMode", "DetailModeSwitch modes", "stepsExpandable", "groupsExpandable"], guide: "transcript-modes-and-steps",
    },
    {
      id: "scenes", title: "Activity scenes", kind: "Built in, extendable",
      text: "A small animation below the last message shows that the agent is working. 135 scenes are built in and play in random order. Pick the ones you like or draw your own.",
      api: ["activityScenes", "ActivityScene"], guide: "activity-scenes",
    },
    {
      id: "markdown", title: "Markdown", kind: "Built in",
      text: "Replies are Markdown. Headings, lists, tables, quotes and code are formatted while they stream in. A table that is too wide scrolls on its own.",
      api: ["ChatMessages", "maxWidth"], guide: "chatmessages",
    },
    {
      id: "layout", title: "Layout", kind: "Built in",
      text: "Set how wide user messages are and where times appear. Below a message, the newest times stay visible and the others appear on hover.",
      api: ["bubbleOptions", "timestampOptions"], guide: "message-actions-and-timestamps",
    },
    {
      id: "read", title: "Read only", kind: "Built in",
      text: "The transcript works without an input, for example for a log or a shared chat. All labels come in English and German, and you can replace each of them.",
      api: ["ChatMessages", "texts"], guide: "chatmessages",
    },
    {
      id: "team", title: "Team chat", kind: "Built in, extendable",
      text: "The same message list for conversations between people, with authors, threads, reactions, mentions and an unread line. The service card and the approval are components of this demo. Open a thread to see the approval.",
      api: ["layout=\"multi-party\"", "renderCard", "renderMessageDecorations"], guide: "multi-party-chats",
    },
  ] },
  { title: "Input", demos: [
    {
      id: "input", title: "Input card", kind: "Built in",
      text: "The standard input. While the agent works, people can send another message or stop the run. The three buttons on the left switch between all and only the latest replies, the view of the steps, and the times.",
      api: ["ChatInputToolbar", "onSend", "onStop", "suggestions"], guide: "chatinputtoolbar",
    },
    {
      id: "pill", title: "Pill composer", kind: "Built in",
      text: "A compact input with one button for microphone, send and stop. Your app records and transcribes. Here both are simulated.",
      api: ["layout=\"pill\"", "microphone", "replaceInput"], guide: "pill-composer",
    },
    {
      id: "pill-details", title: "Standalone pill", kind: "Built in",
      text: "Previews of attached files can sit anywhere on your page. Attach a file to see it below the pill.",
      api: ["detailsContainer"], guide: "pill-composer",
    },
    {
      id: "files", title: "Files without text", kind: "Built in",
      text: "For apps with their own file picker. As soon as a file is chosen, people can send it without writing anything.",
      api: ["allowEmptySend", "attachments"], guide: "chatinputtoolbar",
    },
  ] },
  { title: "Extension points", demos: [
    {
      id: "tools", title: "Tool labels", kind: "Extension point",
      text: "Agents call tools with names like read_file. Your app gives each tool a readable label and an icon. It can also replace the group of steps with a summary of its own.",
      api: ["describeTool", "renderTurnSummary", "renderTool"], guide: "tool-labels-and-icons",
    },
    {
      id: "widgets", title: "Your own widgets", kind: "Extension point",
      text: "An agent can ask for more than text. Your app shows its own component above the input and returns the result to the chat. The date picker, the slider and the approval belong to this demo. Send a message to see the default card.",
      api: ["renderAction", "describeAction", "onDismissAction"], guide: "actions",
    },
    {
      id: "bar", title: "Input bar", kind: "Extension point",
      text: "A row on top of the input for things that belong to the run, such as tasks, changed files or other agents. Your app supplies the entries. An entry that needs an answer opens itself.",
      api: ["bar", "ChatBarEntry"], guide: "chatpanel",
    },
    {
      id: "fences", title: "Custom code blocks", kind: "Extension point",
      text: "Your app can show a code block of one language as a component. Here a progress block becomes a progress bar. Until the block is complete, people see a placeholder.",
      api: ["codeBlockOptions.renderers"], guide: "custom-code-blocks",
    },
    {
      id: "slots", title: "Custom buttons", kind: "Extension point",
      text: "Does your app have its own buttons, cards or popovers? Pass them once and quassel uses them everywhere. The square buttons here come from the demo.",
      api: ["QuasselProvider"], guide: "slots-custom-primitives",
    },
    {
      id: "themes", title: "Themes", kind: "Extension point",
      text: "Colors, corners, fonts and sizes are CSS variables. A theme is one class that sets some of them. Switch to dark at the bottom of the menu to see both versions.",
      api: ["--qsl-*", "data-theme"], guide: "theming",
    },
  ] },
  { title: "Embedding", demos: [
    {
      id: "plain", title: "Without React", kind: "Built in",
      text: "This frame is an HTML page without React and without a build step. One import and one call show the chat. The date form is made of plain DOM elements.",
      api: ["mountChat", "<quassel-chat>"], guide: "without-react",
    },
  ] },
] as const satisfies readonly { title: string; demos: readonly Demo[] }[];

export type DemoId = (typeof DEMO_GROUPS)[number]["demos"][number]["id"];

export const DEMOS: readonly (Demo & { id: DemoId })[] = DEMO_GROUPS.flatMap(({ demos }): readonly (Demo & { id: DemoId })[] => demos);
