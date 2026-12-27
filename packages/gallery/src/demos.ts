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
  { title: "Agent runs", demos: [
    {
      id: "scenes", title: "Activity scenes", kind: "Built in, extendable",
      text: "Animation below the last message while the agent works, hidden while reply text streams. Each scene runs once for five to seven seconds. 67 of the 141 built-in scenes play by default, in random order. Other selections and custom scenes are possible.",
      api: ["activityScenes", "defaultActivityScenes", "ActivityScene"], guide: "activity-scenes",
    },
    {
      id: "views", title: "Views and limits", kind: "Built in",
      text: "Seven views for the steps of the agent. The switch in the input offers all of them, a selection or none. Opening steps and groups, copying, attachments and writing can be locked.",
      api: ["detailMode", "DetailModeSwitch modes", "stepsExpandable", "groupsExpandable"], guide: "transcript-modes-and-steps",
    },
    {
      id: "tools", title: "Tool labels", kind: "Extension point",
      text: "Custom labels and icons for tools, and a custom summary per turn in place of the step group.",
      api: ["describeTool", "renderTurnSummary", "renderTool"], guide: "tool-labels-and-icons",
    },
    {
      id: "activity", title: "Activity", kind: "Built in",
      text: "Steps between two replies are grouped. A click on a group shows its steps, a click on a step its input and result. The waiting state is a run without an active step.",
      api: ["messages", "running", "detailMode"], guide: "transcript-modes-and-steps",
    },
  ] },
  { title: "Extension points", demos: [
    {
      id: "widgets", title: "Widgets", kind: "Extension point",
      text: "Custom components above the input for questions from the agent. The date picker, the slider and the approval belong to this demo. Sending a message shows the default card.",
      api: ["renderAction", "describeAction", "onDismissAction"], guide: "actions",
    },
    {
      id: "themes", title: "Themes", kind: "Extension point",
      text: "Colors, corners, fonts and sizes are CSS variables. Each theme here is one CSS class.",
      api: ["--qsl-*", "data-theme"], guide: "theming",
    },
    {
      id: "bar", title: "Input bar", kind: "Extension point",
      text: "Custom entries on top of the input, for example tasks, changed files or other agents. An entry that needs an answer opens itself.",
      api: ["bar", "ChatBarEntry"], guide: "chatpanel",
    },
    {
      id: "fences", title: "Custom code blocks", kind: "Extension point",
      text: "Custom component for code blocks of one language. Here a progress block becomes a progress bar, with a placeholder until the block is complete.",
      api: ["codeBlockOptions.renderers"], guide: "custom-code-blocks",
    },
    {
      id: "slots", title: "Custom buttons", kind: "Extension point",
      text: "Custom buttons, cards and popovers in place of the built-in ones. The square buttons belong to this demo.",
      api: ["QuasselProvider"], guide: "slots-custom-primitives",
    },
  ] },
  { title: "Input", demos: [
    {
      id: "pill", title: "Pill composer", kind: "Built in",
      text: "Compact input with one button for microphone, send and stop. Recording and transcription come from the app and are simulated here.",
      api: ["layout=\"pill\"", "microphone", "replaceInput"], guide: "pill-composer",
    },
    {
      id: "input", title: "Input card", kind: "Built in",
      text: "Standard input with attachments, suggestions and stop. Messages can also be sent during a run. The buttons on the left switch between all and latest replies, the step view and the times.",
      api: ["ChatInputToolbar", "onSend", "onStop", "suggestions"], guide: "chatinputtoolbar",
    },
    {
      id: "pill-details", title: "Standalone pill", kind: "Built in",
      text: "Pill composer with file previews outside the input. The preview appears after a file is attached.",
      api: ["detailsContainer"], guide: "pill-composer",
    },
    {
      id: "files", title: "Files without text", kind: "Built in",
      text: "Input for apps with a separate file picker. A selected file can be sent without text.",
      api: ["allowEmptySend", "attachments"], guide: "chatinputtoolbar",
    },
  ] },
  { title: "Messages", demos: [
    {
      id: "team", title: "Team chat", kind: "Built in, extendable",
      text: "Message list for several people, with authors, threads, reactions, mentions and an unread line. The service card and the approval are custom components of this demo.",
      api: ["layout=\"multi-party\"", "renderCard", "renderMessageDecorations"], guide: "multi-party-chats",
    },
    {
      id: "markdown", title: "Markdown", kind: "Built in",
      text: "Replies are Markdown with headings, lists, tables, quotes and code, formatted while they stream in. Wide tables scroll on their own.",
      api: ["ChatMessages"], guide: "chatmessages",
    },
    {
      id: "layout", title: "Layout", kind: "Built in",
      text: "Width of the chat and of user messages, position of the times. Below a message, the newest times stay visible and the others appear on hover.",
      api: ["maxWidth", "bubbleOptions", "timestampOptions"], guide: "message-actions-and-timestamps",
    },
    {
      id: "read", title: "Read only", kind: "Built in",
      text: "Transcript without an input, for logs or shared chats. Labels are included in English and German and can be replaced.",
      api: ["ChatMessages", "texts"], guide: "chatmessages",
    },
  ] },
  { title: "Embedding", demos: [
    {
      id: "plain", title: "Without React", kind: "Built in",
      text: "HTML page without React and without a build step. The date form is made of plain DOM elements.",
      api: ["mountChat", "<quassel-chat>"], guide: "without-react",
    },
  ] },
] as const satisfies readonly { title: string; demos: readonly Demo[] }[];

export type DemoId = (typeof DEMO_GROUPS)[number]["demos"][number]["id"];

export const DEMOS: readonly (Demo & { id: DemoId })[] = DEMO_GROUPS.flatMap(({ demos }): readonly (Demo & { id: DemoId })[] => demos);
