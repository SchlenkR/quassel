import type { CSSProperties, ReactNode } from "react";
import type { Message } from "./types";

export interface ChatAppearance {
  messageGap?: CSSProperties["marginTop"];
  denseMessageGap?: CSSProperties["marginTop"];
  resultGap?: CSSProperties["marginTop"];
  turnGap?: CSSProperties["marginTop"];
  answerPartGap?: CSSProperties["rowGap"];
  toolGroupGap?: CSSProperties["rowGap"];
  toolRowPadding?: CSSProperties["paddingBlock"];
}

export interface TimestampOptions {
  /** Default "below": one row under each user message and under the last answer of a turn, shown for the newest ones and on hover. */
  position?: "below" | "above" | "aside";
  /** Below and above. The aside column always stays at the start. */
  align?: "start" | "end" | "message";
  gap?: number | string;
  indent?: number | string;
  /** Above and aside only. */
  show?: "all" | "turns";
  /** Above and aside only. Minimum pause between consecutive dated entries in milliseconds, default 5 minutes. */
  pauseAfter?: number;
  format?: "time" | "date-time" | "relative";
  locale?: string;
  timeZone?: string;
  showDaySeparators?: boolean;
  /** Label of a day separator, e.g. "Today, Saturday 31 October"; default: the long date. */
  dayLabel?: (date: Date) => string;
}

export interface CodeBlockOptions {
  wrap?: boolean;
  maxHeight?: CSSProperties["maxHeight"];
  showCopyButton?: boolean;
  renderers?: Readonly<Record<string, (block: { language: string; text: string; complete: boolean }) => ReactNode>>;
}

export interface BubbleOptions {
  /** `true` spans the message row; a width such as "80%" gives every user bubble that width of the row, `false` fits the text. Default: "80%". */
  userBackgroundFullWidth?: boolean | CSSProperties["width"];
  variant?: "default" | "plain" | "bubbles";
  maxWidth?: CSSProperties["maxWidth"];
  userSide?: "start" | "end";
  assistantSide?: "start" | "end";
  showSender?: boolean;
  senderLabel?: (message: Message) => string | undefined;
}

/** How a host presents one tool step; a missing field keeps quassel's default. */
export interface ToolDescription {
  /** Replaces the tool name in chips, rows, group headers and the detail popover title. */
  label?: string;
  /** Replaces the wrench; quassel sizes it to the step and colors it on errors. */
  icon?: ReactNode;
}

/** How a host presents one open action as an entry of the input bar; a missing field keeps quassel's default. */
export interface ActionDescription {
  /** Default: texts.actionEntry. */
  label?: string;
  /** Default: a bell. */
  icon?: ReactNode;
  count?: number | string;
  /** Default: the text of the action, in the row only; a given summary shows in the head of the open entry too. */
  summary?: string;
  /** Default 0, ascending; open actions are attention entries and always come first. */
  order?: number;
}

/** One entry of the bar on the composer; ChatPanel takes them through `bar`. */
export interface ChatBarEntry {
  /** Stable while the entry exists: it keeps the entry's open state and the state of its content. */
  id: string;
  icon?: ReactNode;
  label: string;
  /** A number or a short text such as "3/7", in tabular figures after the label. */
  count?: number | string;
  /** One line after the label, cut with an ellipsis; while the entry is open it moves to the head of the content. */
  summary?: string;
  /** Default true; false keeps the summary out of the head of the open content, for content that states it itself. */
  summaryInHead?: boolean;
  /** The entry waits for the user: it comes first, shows in the accent color, colors the frame and opens itself when it appears. */
  attention?: boolean;
  /** Ascending, default 0; attention entries come before all others. */
  order?: number;
  /** An X in the head of the open content; the host removes the entry itself. */
  onDismiss?: () => void;
  /** Accessible name of the X; default texts.dismissAction. */
  dismissLabel?: string;
  /** Stays mounted while the entry is closed, so local state survives. */
  content: ReactNode;
}

export interface MessageAction {
  id: string;
  label: string;
  icon?: ReactNode;
  disabled?: boolean;
  onClick: (message: Message) => void | Promise<void>;
}

export interface MessageActionsOptions {
  copy?: boolean | ((message: Message) => boolean);
  copyFormatted?: boolean | ((message: Message) => boolean);
  edit?: (message: Message) => void | Promise<void>;
  retry?: (message: Message) => void | Promise<void>;
  custom?: (message: Message) => readonly MessageAction[];
}

export type SendShortcut = "enter" | "mod-enter";

export interface MicrophonePress {
  source: "pointer" | "keyboard" | "virtual";
  timeStamp: number;
}

export interface ChatMicrophone {
  state: "idle" | "preparing" | "recording" | "transcribing";
  level?: number;
  onPressStart: (press: MicrophonePress) => void;
  onPressEnd: (press: MicrophonePress) => void;
  onCancel: () => void;
  label?: string;
}

const cssLength = (value: string | number | undefined) => typeof value === "number" ? `${value}px` : value;

export const timestampStyle = (options?: TimestampOptions): CSSProperties => ({
  "--qsl-timestamp-gap": cssLength(options?.gap),
  "--qsl-timestamp-indent": cssLength(options?.indent),
} as CSSProperties);

export const appearanceStyle = (appearance?: ChatAppearance): CSSProperties => ({
  "--qsl-chat-message-gap": cssLength(appearance?.messageGap),
  "--qsl-chat-dense-message-gap": cssLength(appearance?.denseMessageGap),
  "--qsl-chat-result-gap": cssLength(appearance?.resultGap),
  "--qsl-chat-turn-gap": cssLength(appearance?.turnGap),
  "--qsl-chat-answer-part-gap": cssLength(appearance?.answerPartGap),
  "--qsl-tool-group-gap": cssLength(appearance?.toolGroupGap),
  "--qsl-tool-row-padding": cssLength(appearance?.toolRowPadding),
} as CSSProperties);
