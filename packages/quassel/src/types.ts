import type { Message } from "./events";

export type {
  Role, ToolInfo, PendingAction, Message, ChatEvent, ChatTextCursor, ChatJournalCursor, ChatAttachment, ChatAttachmentInput, ChatAttachmentCapabilities, ChatStartupStatus,
  ChatAuthor, ChatMention, ChatReaction, ChatThread, ChatCard, ChatBadge,
} from "./events";
export { applyEvent, prettyJson, compactToolLine, channelMessages, threadMessages, summarizeThread, mentionMarkdown } from "./events";

export type TranscriptMode = "all" | "latest";

/**
 * current = only the running step, off = answers only, icons = steps as plain icons side by side,
 * chips = steps as icon + short text side by side (wrapping),
 * grouped = consecutive steps as one expandable line, single line each inside,
 * compact = thinking and tools on a single line, full = everything expanded.
 */
export type DetailMode = "off" | "current" | "icons" | "chips" | "grouped" | "compact" | "full";

/** running = call still open, thinking = thought block still open, done = finished, error = failed. */
export type StepState = "running" | "thinking" | "done" | "error";

/** The single derivation of a step state, so chips, hosts and tests read the same signal. */
export function stepState(message: Message): StepState {
  if (message.tool?.isError) {
    return "error";
  }
  if (message.role === "thinking") {
    return message.closed ? "done" : "thinking";
  }
  return message.tool !== undefined && message.tool.result === undefined ? "running" : "done";
}

/** One question and everything up to the next one, for ChatMessages.renderTurnSummary. */
export interface ChatTurn {
  /** The user message that opens the turn; undefined for messages before the first one. */
  prompt?: Message;
  /** Every message after the prompt up to the next user message, as passed to ChatMessages. */
  messages: readonly Message[];
  /** The thinking and tool steps the summary stands for, in transcript order. */
  steps: readonly Message[];
  /** The turn is the last one and the chat is running. */
  running: boolean;
}

/** A moment worth one screen reader announcement: a finished reply or a new pending action. */
export type ChatAnnouncement =
  | { kind: "reply"; message: Message }
  | { kind: "action"; message: Message };
