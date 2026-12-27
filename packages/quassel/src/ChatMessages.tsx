import { cn } from "./ui/cn";
import { type CSSProperties, ReactNode, type RefObject, useCallback, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { createChatScroll, defaultJumpToEndThreshold } from "./chat-scroll";
import { ChatAnnouncement, ChatAttachment, ChatAuthor, ChatCard, ChatThread, ChatTurn, DetailMode, Message, PendingAction, prettyJson, stepState, ToolInfo, TranscriptMode } from "./types";
import { ChatTexts, defaultTexts, fillText } from "./texts";
import { Markdown, MarkdownCodeBlocks, MarkdownLinks, MarkdownMentions, markdownPlainText, MessageMarkdown, type LinkClickHandler } from "./Markdown";
import { authorOf, Divider, PartyMessage, type PartyHooks } from "./PartyMessage";
import { StepPopover, stepPopoverOrigin, type StepPopoverOrigin } from "./StepPopover";
import { PendingActionCard } from "./PendingActionCard";
import { attachmentDownloadUrl, formatAttachmentSize } from "./attachments";
import { BellIcon, CheckIcon, ChevronDownIcon, ChevronRightIcon, ChevronUpIcon, CircleAlertIcon, LayersIcon, RefreshCwIcon, TriangleAlertIcon } from "lucide-react";
import { appearanceStyle, timestampStyle, type ActionDescription, type ChatAppearance, type ChatBarEntry, type TimestampOptions, type CodeBlockOptions, type BubbleOptions, type MessageActionsOptions, type ToolDescription } from "./options";
import { StepIcon } from "./StepIcon";
import { ActivityIndicator } from "./working/ActivityIndicator";
import type { ActivityScene } from "./working/kit";
import { clockFormatter, createTimeline, messageDate, type Timestamp } from "./timestamps";
import { formatElapsed, useElapsed } from "./elapsed";
import { MessageActions, type FooterState, type MessageFooter } from "./MessageActions";
import { ChatSendContext } from "./ChatSendContext";
import { ChatBarContext } from "./ChatBarContext";
import { announce as announceText } from "./announce";
import { useQuasselComponents, useQuasselPortalContainer } from "./QuasselProvider";

type BlockKind = "user" | "step" | "answer" | "system" | "action" | "working" | "day" | "divider" | "party" | "continuation" | "before";

function blockSpacing(previous: BlockKind | undefined, current: BlockKind) {
  if (!previous || current === "continuation") return;
  if (current === "day" || (current === "user" && previous !== "day" && previous !== "divider" && previous !== "before")) return "qsl:mt-[var(--qsl-chat-turn-gap,16px)]";
  const step = current === "step" || current === "working";
  if (previous === "step" && step) return "qsl:mt-[var(--qsl-chat-dense-message-gap,4px)]";
  if (previous === "step" && current === "answer") return "qsl:mt-[var(--qsl-chat-result-gap,var(--qsl-chat-message-gap,12px))]";
  return "qsl:mt-[var(--qsl-chat-message-gap,12px)]";
}

const timeClasses = "qsl:flex-none qsl:text-timestamp qsl:tabular-nums qsl:text-muted-foreground";

const traceClasses = "qsl:flex qsl:min-h-[24px] qsl:w-full qsl:gap-[8px] qsl:py-[var(--qsl-tool-row-padding,1px)] qsl:text-left qsl:text-small qsl:tabular-nums qsl:text-muted-foreground";
const traceButtonClasses = "qsl:-ml-[4px] qsl:w-[calc(100%_+_4px)] qsl:cursor-pointer qsl:pl-[4px] qsl:rounded-md qsl:pr-2 qsl:transition-colors qsl:hover:bg-secondary qsl:hover:text-foreground qsl:focus-visible:bg-secondary qsl:focus-visible:text-foreground qsl:focus-visible:outline-none";
const traceIconClasses = "qsl:mt-0.5 qsl:flex-none qsl:opacity-60";
const traceErrorIconClasses = "qsl:mt-0.5 qsl:flex-none qsl:text-destructive qsl:opacity-100";
const traceLineClasses = "qsl:min-w-0 qsl:self-baseline qsl:[overflow-wrap:anywhere]";
const groupGap = "qsl:mt-[var(--qsl-tool-group-gap,4px)]";
// Single-line rows center icon and text; the multi-line detail keeps them on the first line.
const rowIconClasses = cn(traceIconClasses, "qsl:mt-0");
const rowErrorIconClasses = cn(traceErrorIconClasses, "qsl:mt-0");
const rowLineClasses = cn(traceLineClasses, "qsl:self-auto");

const chipClasses = cn(
  "qsl:inline-flex qsl:max-w-[220px] qsl:items-center qsl:gap-[5px] qsl:rounded-full qsl:border qsl:border-border-soft qsl:px-2.5 qsl:py-0.5",
  "qsl:text-small qsl:tabular-nums qsl:text-muted-foreground qsl:transition-colors",
  "qsl:data-[state=running]:border-[color-mix(in_srgb,var(--qsl-primary)_40%,var(--qsl-border-soft))]",
  "qsl:data-[state=thinking]:border-[color-mix(in_srgb,var(--qsl-primary)_40%,var(--qsl-border-soft))]",
  "qsl:data-[state=error]:border-[color-mix(in_srgb,var(--qsl-destructive)_45%,var(--qsl-border-soft))]",
  "qsl:data-[state=done]:opacity-85",
);
const chipInteractiveClasses = "qsl:cursor-pointer qsl:hover:border-border qsl:hover:bg-secondary qsl:hover:text-foreground qsl:focus-visible:border-border qsl:focus-visible:bg-secondary qsl:focus-visible:text-foreground qsl:focus-visible:outline-none qsl:data-[state=done]:hover:opacity-100 qsl:data-[state=done]:focus-visible:opacity-100";

const collapseAtBottomFrom = 11;

const maxAnnouncementsAtOnce = 2;

const noEntries: readonly ChatBarEntry[] = [];

const defaultGroupWithin = 5 * 60_000;

const bubbleBodyClasses = "qsl:relative qsl:max-w-[86%] qsl:px-[var(--qsl-bubble-padding-x,12px)] qsl:py-[var(--qsl-bubble-padding-y,6px)] qsl:text-body qsl:[overflow-wrap:anywhere] qsl:@max-[620px]/chat:max-w-full";

function isStep(message?: Message): boolean {
  return !!message && (message.role === "thinking" || message.role === "tool");
}

function currentActivity(messages: readonly Message[]): Message | undefined {
  // Steering leaves the output open, and parallel tools can finish out of order.
  for (let index = messages.length - 1; index >= 0; index--) {
    const message = messages[index];
    if (message.role === "user") continue;
    if (isStep(message)) {
      const state = stepState(message);
      if (state === "running" || state === "thinking") return message;
      if (message.role === "tool") continue;
    }
    return message.role === "assistant" && !message.closed && message.text.trim() ? message : undefined;
  }
}

function isEmpty(content: ReactNode) {
  return content == null || typeof content === "boolean" || content === "";
}

function isOpenAction(message: Message): message is Message & { action: PendingAction } {
  return message.role === "action" && message.action !== undefined && message.action.status === undefined;
}

function defaultArgumentsText(tool: ToolInfo): string {
  return prettyJson(tool.arguments);
}

type DescribeTool = (tool: ToolInfo) => ToolDescription | undefined;

const describeStep = (message: Message, describeTool: DescribeTool | undefined) => message.tool ? describeTool?.(message.tool) : undefined;

const isAnswer = (message: Message) => message.role === "assistant" && !message.tool && (message.text.trim() !== "" || !!message.attachments?.length);

/** The row below a user message and below the last answer of a turn; a running turn only reserves its space. */
function footerStates(messages: readonly Message[], running: boolean): Map<Message, FooterState> {
  const states = new Map<Message, FooterState>();
  let answer: Message | undefined;
  let previous: Message | undefined;
  for (const message of messages) {
    if (answer && (message.role === "user" || (message.role === "system" && previous === answer))) {
      states.set(answer, "hover");
      answer = undefined;
    }
    if (message.role === "user") states.set(message, "hover");
    else if (isAnswer(message)) {
      if (answer && answer.sender !== message.sender) states.set(answer, "hover");
      answer = message;
    }
    previous = message;
  }
  if (answer && !running) states.set(answer, "hover");
  const shown = [...states.keys()].reverse();
  for (const newest of [shown.find((message) => message.role === "user"), shown.find(isAnswer)]) {
    if (newest) states.set(newest, "pinned");
  }
  if (answer && running && answer === previous) states.set(answer, "reserved");
  return states;
}

/**
 * The transcript: its own scroll container with autoscroll while you are at the bottom, and a
 * jump-to-end button as soon as you are reading. Usable read-only without a composer.
 */
export function ChatMessages({
  messages,
  owner,
  detailMode = "current",
  transcriptMode = "all",
  running = false,
  working,
  activityScenes,
  stepsExpandable = true,
  groupsExpandable = true,
  texts,
  toolArgumentsText = defaultArgumentsText,
  renderTool,
  describeTool,
  renderTurnSummary,
  renderSystemIcon,
  renderAction,
  describeAction,
  onDismissAction,
  onLinkClick,
  emptyState,
  className,
  scrollerClassName,
  showTimestamps = false,
  announce,
  scrollerRef,
  maxWidth,
  horizontalPadding,
  jumpToEndThreshold = defaultJumpToEndThreshold,
  appearance,
  timestampOptions,
  codeBlockOptions,
  bubbleOptions,
  messageActions,
  toolElapsedThreshold = 3000,
  layout = "assistant",
  currentUserId,
  isHighlighted,
  unreadFromKey,
  threadParentKey,
  groupWithin = defaultGroupWithin,
  before,
  activeThreadKey,
  onOpenThread,
  onToggleReaction,
  reactionChoices,
  renderReaction,
  renderCard,
  renderAttachment,
  renderAvatar,
  renderThreadSummary,
  renderMessageDecorations,
}: {
  messages: Message[];
  /** Contributions with this Message.sender appear without a speech bubble; null keeps the message defaults. */
  owner?: string | null;
  detailMode?: DetailMode;
  transcriptMode?: TranscriptMode;
  running?: boolean;
  working?: ReactNode;
  /** Scenes the activity indicator plays, at least one; default: `defaultActivityScenes`. */
  activityScenes?: Record<string, ActivityScene>;
  /** false = thinking and tool steps cannot be expanded (no popover). */
  stepsExpandable?: boolean;
  /** false = step groups in grouped mode stay collapsed (header without toggle). */
  groupsExpandable?: boolean;
  texts?: Partial<ChatTexts>;
  toolArgumentsText?: (tool: ToolInfo) => string;
  /** Custom rendering for single tools; undefined = default rendering. */
  renderTool?: (tool: ToolInfo) => ReactNode | undefined;
  /** Label and icon of a tool in every step view; undefined = tool name and wrench. */
  describeTool?: DescribeTool;
  /** grouped: one host rendering per turn in place of its steps, in front of the turn's newest answer; undefined = one default group, null = nothing. */
  renderTurnSummary?: (turn: ChatTurn) => ReactNode | undefined;
  /** Neutral system icon. Return undefined for the default or null for no icon. */
  renderSystemIcon?: (message: Message) => ReactNode | undefined;
  /** Rendering of a pending action by its owner; undefined = generic card. */
  renderAction?: (action: PendingAction, text: string) => ReactNode | undefined;
  /** Label, icon, count and summary of an open action in the input bar; undefined = quassel's defaults. */
  describeAction?: (action: PendingAction, text: string) => ActionDescription | undefined;
  onDismissAction?: (actionId: string) => void;
  /** Intercepts clicks on Markdown links; true = handled, the browser does not follow. */
  onLinkClick?: LinkClickHandler;
  emptyState?: ReactNode;
  className?: string;
  /** Host classes for the scroll container (data-quassel-transcript). */
  scrollerClassName?: string;
  /** Show times from Message.at at turn starts, after pauses and on a new day. */
  showTimestamps?: boolean;
  /** Screen reader announcement of finished answers and new actions; false = the host announces itself. */
  announce?: false | ((announcement: ChatAnnouncement) => string | undefined);
  /** Exposes the scroll container so hosts can scroll without querying the DOM. */
  scrollerRef?: (element: HTMLDivElement | null) => void;
  maxWidth?: CSSProperties["maxWidth"];
  horizontalPadding?: CSSProperties["paddingInline"];
  jumpToEndThreshold?: number;
  appearance?: ChatAppearance;
  timestampOptions?: TimestampOptions;
  codeBlockOptions?: CodeBlockOptions;
  bubbleOptions?: BubbleOptions;
  messageActions?: MessageActionsOptions;
  /** Milliseconds before the active step shows its elapsed time from Message.at. */
  toolElapsedThreshold?: number | false;
  /** multi-party = user and assistant messages as rows with avatar, name, time, reactions and thread summary. */
  layout?: "assistant" | "multi-party";
  /** The reader: own reactions and mentions of this id are marked. */
  currentUserId?: string;
  /** Messages addressed to the reader; default: Message.highlighted or a mention of currentUserId. */
  isHighlighted?: (message: Message) => boolean;
  /** The unread divider stands before this message. */
  unreadFromKey?: string;
  /** Thread view: the parent with this key comes first, a reply count divider follows it, the parent shows no summary. */
  threadParentKey?: string;
  /** Multi-party: consecutive messages of one author within this many ms share one header; false = never. */
  groupWithin?: number | false;
  /** Content above the first message, e.g. a button that loads older messages. */
  before?: ReactNode;
  /** The thread summary of this parent is marked as open. */
  activeThreadKey?: string;
  onOpenThread?: (message: Message) => void;
  onToggleReaction?: (message: Message, key: string) => void;
  /** Reaction keys offered by the add button; without onToggleReaction reactions are display only. */
  reactionChoices?: readonly string[];
  /** Icon or emoji for a reaction key; undefined = the key as text. */
  renderReaction?: (key: string) => ReactNode | undefined;
  /** Host cards inside a message by Message.cards kind; undefined = not shown. */
  renderCard?: (card: ChatCard, message: Message) => ReactNode | undefined;
  /** Custom rendering for one attachment; undefined = default thumbnail or file tile. */
  renderAttachment?: (attachment: ChatAttachment, message: Message) => ReactNode | undefined;
  renderAvatar?: (author: ChatAuthor, message: Message) => ReactNode | undefined;
  /** Replaces the reply summary below a thread parent; undefined = default summary. */
  renderThreadSummary?: (message: Message, thread: ChatThread) => ReactNode | undefined;
  /** Extra inline content, e.g. a state chip, in the message header or in the reply summary. */
  renderMessageDecorations?: (message: Message, place: "header" | "thread") => ReactNode;
}) {
  const multiParty = layout === "multi-party";
  const hooks: PartyHooks = {
    currentUserId, activeThreadKey, onOpenThread, onToggleReaction, reactionChoices, renderReaction, renderCard, renderAttachment, renderAvatar,
    renderThreadSummary, renderMessageDecorations,
  };
  const highlighted = (message: Message) => isHighlighted
    ? isHighlighted(message)
    : message.highlighted ?? (currentUserId !== undefined && !!message.mentions?.some((mention) => mention.id === currentUserId) && message.author?.id !== currentUserId);
  const selected = useMemo(() => {
    if (transcriptMode === "all") return messages;
    const answers = new Set<Message>();
    let hasAnswer = false;
    for (let index = messages.length - 1; index >= 0; index--) {
      const message = messages[index];
      if (message.role === "user") {
        hasAnswer = false;
      } else if (message.role === "assistant" && !hasAnswer && (message.text.trim() !== "" || message.attachments?.length)) {
        answers.add(message);
        hasAnswer = true;
      }
    }
    const kept = messages.filter((message) => message.role !== "assistant" || answers.has(message));
    if (detailMode === "current" || detailMode === "off") return kept;
    const exchanges: Message[][] = [[]];
    for (const message of kept) {
      if (message.role === "user") exchanges.push([message], []);
      else exchanges[exchanges.length - 1].push(message);
    }
    return exchanges.flatMap((exchange) => {
      const at = exchange.findIndex((message) => answers.has(message));
      if (at < 0) return exchange;
      const after = exchange.slice(at + 1);
      return [...exchange.slice(0, at), ...after.filter(isStep), exchange[at], ...after.filter((message) => !isStep(message))];
    });
  }, [messages, transcriptMode, detailMode]);
  const allTexts = { ...defaultTexts, ...texts };
  const { Button } = useQuasselComponents();
  const scrollArea = useRef<HTMLDivElement>(null);
  const threadRef = useRef<HTMLDivElement>(null);
  const scrollbarDragging = useRef(false);
  const touchY = useRef<number | undefined>(undefined);
  const [showJumpToEnd, setShowJumpToEnd] = useState(false);
  const endThreshold = useRef(jumpToEndThreshold);
  useLayoutEffect(() => { endThreshold.current = jumpToEndThreshold; }, [jumpToEndThreshold]);
  const [scroll] = useState(() => createChatScroll((following) => setShowJumpToEnd(!following), () => endThreshold.current));
  const sendScope = useContext(ChatSendContext);
  const bar = useContext(ChatBarContext);
  const inBar = bar !== undefined;
  const barSource = useId();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!showTimestamps || timestampOptions?.format !== "relative") return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(timer);
  }, [showTimestamps, timestampOptions?.format]);

  // The transcript at mount time and whole batches (reset with replay) count as known, not as new.
  const announced = useRef<ReadonlySet<string>>(new Set(messages.map((message) => message.key)));
  useEffect(() => {
    const due = messages.filter((message, index) => !announced.current.has(message.key) && (
      message.role === "action"
        ? isOpenAction(message)
        : message.role === "assistant" && message.text.trim() !== "" && (message.closed === true || (!running && index === messages.length - 1))
    ));
    if (due.length === 0) {
      return;
    }
    announced.current = new Set([...announced.current, ...due.map((message) => message.key)]);
    if (announce === false || due.length > maxAnnouncementsAtOnce) {
      return;
    }
    due
      .filter((message) => selected.includes(message))
      .map((message) => announce
        ? announce({ kind: message.role === "action" ? "action" : "reply", message })
        : markdownPlainText(message.text))
      .forEach((text) => text && announceText(text));
  }, [messages, selected, running, announce]);
  useLayoutEffect(() => sendScope?.subscribe(() => {
    const viewport = scrollArea.current;
    if (!viewport) return;
    scroll.jump(viewport);
  }), [sendScope, scroll]);

  const pauseUp = (viewport: HTMLDivElement, target: EventTarget) => {
    let element = target instanceof Element ? target : null;
    while (element && element !== viewport) {
      if (element.scrollTop > 0 && /auto|scroll/.test(getComputedStyle(element).overflowY)) return;
      element = element.parentElement;
    }
    scroll.pause(viewport);
  };

  const checkEnd = useCallback(() => {
    const area = scrollArea.current;
    if (area) {
      scroll.scroll(area, scrollbarDragging.current);
    }
  }, [scroll]);

  useEffect(() => {
    const finishDrag = () => {
      if (scrollbarDragging.current && scrollArea.current) scroll.scroll(scrollArea.current, true);
      scrollbarDragging.current = false;
    };
    window.addEventListener("pointerup", finishDrag);
    window.addEventListener("pointercancel", finishDrag);
    return () => {
      window.removeEventListener("pointerup", finishDrag);
      window.removeEventListener("pointercancel", finishDrag);
    };
  }, [scroll]);

  // Content growth does not change the follow mode; lazily loaded media and the composer count too.
  useLayoutEffect(() => {
    const area = scrollArea.current;
    if (!area) return;
    const align = () => {
      scroll.layout(area, scrollbarDragging.current);
    };
    align();
    const observer = new ResizeObserver(align);
    observer.observe(area);
    if (threadRef.current) observer.observe(threadRef.current, { box: "border-box" });
    return () => observer.disconnect();
  });

  const active = running ? currentActivity(messages) : undefined;
  const visible = useMemo(
    () => selected.filter((message) => {
      if (inBar && isOpenAction(message)) {
        return false;
      }
      if (detailMode === "current" && isStep(message)) {
        return message === active;
      }
      if ((message.role === "thinking" || message.role === "assistant" || (!multiParty && message.role === "user"))
        && !message.text.trim() && !message.attachments?.length && !(multiParty && message.cards?.length)) {
        return false;
      }
      return detailMode !== "off" || !isStep(message);
    }),
    [selected, detailMode, active, inBar, multiParty],
  );
  const markdown = (content: ReactNode) => (
    <MarkdownMentions currentUserId={currentUserId}><MarkdownLinks onLinkClick={onLinkClick}><MarkdownCodeBlocks options={codeBlockOptions} texts={allTexts}>{content}</MarkdownCodeBlocks></MarkdownLinks></MarkdownMentions>
  );
  const openActions = useMemo(() => inBar ? messages.filter(isOpenAction) : [], [inBar, messages]);
  const barEntries = useMemo<readonly ChatBarEntry[]>(() => openActions.length === 0 ? noEntries : openActions.map((message) => {
    const description = describeAction?.(message.action, message.text);
    return {
      id: `action:${message.action.actionId}`,
      icon: description?.icon ?? <BellIcon />,
      label: description?.label ?? allTexts.actionEntry,
      count: description?.count,
      summary: description?.summary ?? message.text,
      summaryInHead: description?.summary !== undefined,
      attention: true,
      order: description?.order,
      onDismiss: onDismissAction ? () => onDismissAction(message.action.actionId) : undefined,
      dismissLabel: allTexts.dismissAction,
      content: markdown(<ActionContent action={message.action} renderAction={renderAction} text={message.text} texts={allTexts} />),
    };
  }), [openActions, describeAction, onDismissAction, renderAction, texts, onLinkClick, codeBlockOptions, currentUserId]);
  const registerBar = bar?.register;
  const unregisterBar = bar?.unregister;
  useLayoutEffect(() => registerBar?.(barSource, barEntries), [registerBar, barSource, barEntries]);
  useLayoutEffect(() => () => unregisterBar?.(barSource), [unregisterBar, barSource]);

  let showWaiting = !active || !visible.includes(active);
  const blocks: ReactNode[] = [];
  let previous: BlockKind | undefined;
  const position = timestampOptions?.position ?? "below";
  const below = showTimestamps && position === "below" && !multiParty;
  const nextTime = createTimeline(showTimestamps && !below, timestampOptions, now);
  const footers = below ? footerStates(visible, running) : undefined;
  const clock = below ? clockFormatter(timestampOptions ?? {}, now) : undefined;
  const footerOf = (message: Message): MessageFooter | undefined => {
    const state = footers?.get(message);
    if (!state) return undefined;
    const date = messageDate(message.at);
    const align = timestampOptions?.align ?? "end";
    return {
      state,
      time: date && clock ? { date, label: clock(date) } : undefined,
      timeSide: align === "message" ? messageSide(message, bubbleOptions) : align,
    };
  };
  const align = timestampOptions?.align ?? "end";
  const pushBlock = (kind: BlockKind, key: string, content: ReactNode, time?: Timestamp, side: "start" | "end" = "start") => {
    if (isEmpty(content)) return;
    const spacing = blockSpacing(previous, kind);
    previous = kind;
    const aside = position === "aside";
    const end = align === "end" || (align === "message" && side === "end");
    blocks.push(
      <div className={cn(spacing, time ? "qsl:flex qsl:gap-[var(--qsl-timestamp-gap,4px)]" : "qsl:flow-root",
        time && (aside ? "qsl:items-baseline" : "qsl:flex-col qsl:items-stretch"))}
        data-chat-block={kind} data-chat={time && "timestamped"}
        data-timestamp-position={time && position} key={key}>
        {time && (
          <time dateTime={time.date.toISOString()} data-timestamp="visible"
            className={cn(timeClasses,
              aside || !end ? "qsl:ms-[var(--qsl-timestamp-indent,0px)]" : "qsl:me-[var(--qsl-timestamp-indent,0px)]",
              !aside && (end ? "qsl:self-end" : "qsl:self-start"),
              aside && (timestampOptions?.format && timestampOptions.format !== "time" ? "qsl:w-[clamp(60px,20%,120px)]" : "qsl:min-w-[5ch] qsl:whitespace-nowrap"))}>
            {time.label}
          </time>
        )}
        <div className="qsl:min-w-0 qsl:flex-1">{content}</div>
      </div>,
    );
  };
  pushBlock("before", "before", before);

  // In the chip modes consecutive steps move together into one wrapping line, in grouped mode into one expandable line.
  const chipMode = detailMode === "current" || detailMode === "chips" || detailMode === "icons";
  const elapsedAfter = toolElapsedThreshold === false ? undefined : toolElapsedThreshold;
  const groupMode = detailMode === "grouped";
  const customRenderings = new Map(detailMode === "current" || !renderTool ? [] : visible.flatMap((message) => {
    const rendering = message.role === "tool" && message.tool ? renderTool(message.tool) : undefined;
    return rendering === undefined ? [] : [[message, rendering] as const];
  }));
  const segments = !groupMode || !renderTurnSummary ? [] : messages.reduce<Message[][]>((all, message) => {
    if (message.role === "user" || all.length === 0) all.push([]);
    all[all.length - 1].push(message);
    return all;
  }, []);
  const segmentOf = new Map(segments.flatMap((segment, index) => segment.map((message) => [message, index] as const)));
  const shownSegments = segments.map((): Message[] => []);
  visible.forEach((message) => shownSegments[segmentOf.get(message) ?? -1]?.push(message));
  const turns = segments.map((segment, index) => {
    const prompt = segment[0].role === "user" ? segment[0] : undefined;
    const shown = shownSegments[index];
    const turn: ChatTurn = {
      prompt,
      messages: prompt ? segment.slice(1) : segment,
      steps: shown.filter((message) => isStep(message) && !customRenderings.has(message)),
      running: running && index === segments.length - 1,
    };
    return { turn, before: [...shown].reverse().find(isAnswer) ?? shownSegments[index + 1]?.[0] };
  });
  const summarized = new Set(turns.flatMap(({ turn }) => turn.steps));
  const summaryBefore = new Map(turns.flatMap(({ turn, before }) => before ? [[before, turn] as const] : []));
  const trailingTurn = turns.find(({ before }) => !before)?.turn;
  const times = new Map<Message, Timestamp>();
  let group: Message[] = [];
  let answers: Message[] = [];
  const isAnswerPart = (message: Message) => message.role === "assistant" && !message.tool && !message.bubble
    && (bubbleOptions?.variant !== "bubbles" || (owner != null && message.sender === owner))
    && (message.text.trim() !== "" || !!message.attachments?.length);
  const pushBubble = (message: Message, parts: Message[]) => pushBlock(
    message.role === "thinking" || message.role === "tool" ? "step" : message.role === "assistant" ? "answer" : message.role,
    `message-${parts[0].key}`,
    <Bubble
      detailMode={detailMode}
      elapsedAfter={elapsedAfter}
      expandable={stepsExpandable}
      message={message}
      parts={parts}
      plain={owner != null && message.sender === owner}
      active={active}
      texts={allTexts}
      toolArgumentsText={toolArgumentsText}
      describeTool={describeTool}
      renderSystemIcon={renderSystemIcon}
      renderAction={renderAction}
      renderAttachment={renderAttachment}
      onDismissAction={onDismissAction}
      bubbleOptions={bubbleOptions}
      messageActions={messageActions}
      footer={footerOf(message)}
    />,
    times.get(parts[0]),
    messageSide(message, bubbleOptions),
  );
  const closeAnswers = () => {
    if (answers.length > 0) {
      pushBubble(answers[answers.length - 1], answers);
      answers = [];
    }
  };
  const closeSteps = () => {
    if (group.length > 0) {
      const runningStep = active && group.includes(active) ? active : undefined;
      pushBlock("step", `message-${group[0].key}`,
        groupMode ? (
          <StepGroup
            elapsedAfter={elapsedAfter}
            expandable={stepsExpandable}
            groupExpandable={groupsExpandable}
            runningStep={runningStep}
            messages={group}
            texts={allTexts}
            toolArgumentsText={toolArgumentsText}
            describeTool={describeTool}
          />
        ) : (
          <StepRow
            runningStep={runningStep}
            elapsedAfter={elapsedAfter}
            expandable={stepsExpandable}
            messages={group}
            withText={detailMode !== "icons"}
            texts={allTexts}
            toolArgumentsText={toolArgumentsText}
            describeTool={describeTool}
            toolLabel={detailMode === "current" && !stepsExpandable ? allTexts.currentTool : undefined}
          />
        ),
        times.get(group[0]),
      );
      group = [];
    }
  };
  const closeGroup = () => {
    closeSteps();
    closeAnswers();
  };
  let lastParty: Message | undefined;
  const startEntry = (message: Message) => {
    const afterReply = answers.length > 0 || (!group.length && (previous === "answer" || previous === "action"));
    const startsTurn = message.role === "user" || (message.role === "system" && afterReply);
    const { day, time } = nextTime(message.at, startsTurn);
    if (day || (time && timestampOptions?.show !== "all")) closeGroup();
    if (day) {
      pushBlock("day", `day-${message.key}`, <Divider kind="day" label={day.label} day={day.key} />);
      lastParty = undefined;
    }
    if (time) times.set(message, time);
    return time;
  };
  const pushSummary = (turn: ChatTurn) => {
    closeGroup();
    const summary = renderTurnSummary?.(turn);
    if (summary === undefined) {
      for (const step of turn.steps) {
        startEntry(step);
        group.push(step);
      }
      closeSteps();
    } else if (isEmpty(summary)) {
      if (active && turn.steps.includes(active)) showWaiting = true;
    } else {
      const key = `turn-${turn.prompt?.key ?? "start"}`;
      const time = turn.steps.length ? startEntry(turn.steps[0]) : undefined;
      pushBlock("step", key, <div data-chat="turn-summary">{summary}</div>, time);
    }
  };
  visible.forEach((message) => {
    if (summarized.has(message)) return;
    const turn = summaryBefore.get(message);
    if (turn) {
      pushSummary(turn);
      lastParty = undefined;
    }
    const customRendering = customRenderings.get(message);
    if (customRendering !== undefined && isEmpty(customRendering)) {
      if (message === active) showWaiting = true;
      return;
    }
    const time = startEntry(message);
    if (message.key === unreadFromKey) {
      closeGroup();
      pushBlock("divider", `unread-${message.key}`, <Divider kind="unread" label={allTexts.unread ?? defaultTexts.unread!} />);
      lastParty = undefined;
    }
    if (multiParty && (message.role === "user" || message.role === "assistant") && !message.tool) {
      closeGroup();
      const inThreadView = message.key === threadParentKey;
      const grouped = groupWithin !== false && lastParty !== undefined && !inThreadView && !lastParty.thread?.count
        && authorOf(lastParty).id === authorOf(message).id
        && (messageDate(message.at)?.getTime() ?? 0) - (messageDate(lastParty.at)?.getTime() ?? Number.NEGATIVE_INFINITY) <= groupWithin;
      pushBlock(grouped ? "continuation" : "party", `message-${message.key}`,
        <PartyMessage
          attachments={<MessageAttachments message={message} renderAttachment={renderAttachment} texts={allTexts} />}
          grouped={grouped}
          highlighted={highlighted(message)}
          hooks={hooks}
          inThreadView={inThreadView}
          message={message}
          messageActions={messageActions}
          running={message === active}
          texts={allTexts}
          timestampOptions={timestampOptions}
        />,
      );
      lastParty = message;
      if (inThreadView) {
        const replies = visible.filter((other) => other.parentId === message.key).length;
        pushBlock("divider", `thread-${message.key}`, <Divider kind="thread"
          label={replies === 1 ? allTexts.threadReplyOne ?? defaultTexts.threadReplyOne! : fillText(allTexts.threadReplyMany ?? defaultTexts.threadReplyMany!, { count: replies })} />);
        lastParty = undefined;
      }
      return;
    }
    lastParty = undefined;
    if (customRendering !== undefined) {
      closeGroup();
      pushBlock("step", `message-${message.key}`, customRendering, time);
      return;
    }
    if ((chipMode || groupMode) && isStep(message)) {
      closeAnswers();
      group.push(message);
      return;
    }
    if (isAnswerPart(message)) {
      closeSteps();
      answers.push(message);
      return;
    }
    closeGroup();
    pushBubble(message, [message]);
  });
  if (trailingTurn) pushSummary(trailingTurn);
  closeGroup();

  // A streaming reply takes the place of the row, so neither its start nor the end of the run leaves a gap.
  const writing = !showWaiting && active?.role === "assistant";
  if (running && (working ?? !writing)) {
    pushBlock("working", "working", working ?? (
      <div className="qsl:relative qsl:flex qsl:min-h-[18px] qsl:items-center" data-chat={showWaiting ? "working" : "working-dot"} role={showWaiting ? "status" : undefined}>
        <ActivityIndicator scenes={activityScenes} />
        {showWaiting && <span className="qsl:sr-only">{allTexts.working}</span>}
      </div>
    ));
  }

  const transcript = (
    <div className={cn("qsl:@container/chat qsl:relative qsl:flex qsl:min-h-0 qsl:flex-1 qsl:flex-col", className)} data-quassel="" style={{
      ...appearanceStyle(appearance),
      ...timestampStyle(timestampOptions),
      "--qsl-chat-content-max-width": typeof maxWidth === "number" ? `${maxWidth}px` : maxWidth,
      "--qsl-chat-horizontal-padding": typeof horizontalPadding === "number" ? `${horizontalPadding}px` : horizontalPadding,
    } as CSSProperties}>
      <div
        aria-label={allTexts.transcript}
        className={cn(
          "qsl:min-h-0 qsl:flex-1 qsl:cursor-default qsl:overflow-y-auto qsl:overscroll-contain qsl:text-body qsl:text-foreground",
          "qsl:[--qsl-fade-edge:calc(100%_-_var(--qsl-composer-height,0px))]",
          bar?.active && "qsl:[--qsl-fade-overlap:0px]",
          "qsl:[-webkit-mask-image:linear-gradient(to_bottom,#000_calc(var(--qsl-fade-edge)_-_40px),transparent_calc(var(--qsl-fade-edge)_+_var(--qsl-fade-overlap,16px)))]",
          "qsl:[mask-image:linear-gradient(to_bottom,#000_calc(var(--qsl-fade-edge)_-_40px),transparent_calc(var(--qsl-fade-edge)_+_var(--qsl-fade-overlap,16px)))]",
          "qsl:in-data-[tone=material]:p-0",
          scrollerClassName,
        )}
        data-quassel-transcript=""
        onScroll={checkEnd}
        onWheel={(event) => { if (!event.ctrlKey && event.deltaY < 0) pauseUp(event.currentTarget, event.target); }}
        onKeyDown={(event) => {
          const editable = event.target instanceof Element && event.target.closest("input, textarea, select, [contenteditable=true]");
          if (!editable && (["ArrowUp", "PageUp", "Home"].includes(event.key) || event.target === event.currentTarget && event.key === " " && event.shiftKey)) pauseUp(event.currentTarget, event.target);
        }}
        onPointerDown={(event) => {
          const viewport = event.currentTarget;
          scrollbarDragging.current = event.clientX >= viewport.getBoundingClientRect().right - Math.max(16, viewport.offsetWidth - viewport.clientWidth);
        }}
        onTouchStart={(event) => { touchY.current = event.touches[0]?.clientY; }}
        onTouchMove={(event) => {
          const next = event.touches[0]?.clientY;
          if (next !== undefined && touchY.current !== undefined && next > touchY.current) pauseUp(event.currentTarget, event.target);
          touchY.current = next;
        }}
        role="region"
        tabIndex={0}
        ref={(element) => {
          scrollArea.current = element;
          scrollerRef?.(element);
        }}
      >
        {visible.length === 0 && !running && before === undefined ? (
          emptyState ?? null
        ) : (
          <div
            aria-busy={running || undefined}
            className={cn(
              "qsl:chat-inset qsl:chat-column qsl:pt-2",
              "qsl:pb-[calc(var(--qsl-composer-height,0px)_+_max(3.25em,40px))]",
            )}
            ref={threadRef}
          >
            {blocks}
          </div>
        )}
      </div>
      {showJumpToEnd && (
        <div className="qsl:pointer-events-none qsl:absolute qsl:inset-x-0 qsl:bottom-[calc(var(--qsl-composer-height,0px)_+_12px)] qsl:z-10 qsl:flex qsl:justify-center">
          <Button aria-label={allTexts.jumpToEnd} className="qsl:pointer-events-auto qsl:rounded-full qsl:border qsl:border-primary-foreground/20 qsl:shadow-md" size="icon" variant="default" onClick={() => {
            if (scrollArea.current) {
              scroll.jump(scrollArea.current);
            }
          }}>
            <ChevronDownIcon />
          </Button>
        </div>
      )}
    </div>
  );

  return markdown(transcript);
}

/** Consecutive steps as chips side by side; the line wraps when space runs out. */
function StepRow({
  messages,
  runningStep,
  withText,
  expandable,
  elapsedAfter,
  texts,
  toolArgumentsText,
  describeTool,
  toolLabel,
}: {
  messages: Message[];
  runningStep: Message | undefined;
  withText: boolean;
  expandable: boolean;
  elapsedAfter: number | undefined;
  texts: ChatTexts;
  toolArgumentsText: (tool: ToolInfo) => string;
  describeTool: DescribeTool | undefined;
  toolLabel?: string;
}) {
  const [detail, setDetail] = useState<{ key: string; position: StepPopoverOrigin }>();
  const open = expandable && detail && messages.find((message) => message.key === detail.key);

  return (
    <div className="qsl:flex qsl:flex-wrap qsl:items-center qsl:gap-x-1.5 qsl:gap-y-[var(--qsl-chat-dense-message-gap,4px)]" data-step="row">
      {messages.map((message) => {
        const thinking = message.role === "thinking";
        const description = describeStep(message, describeTool);
        const state = stepState(message);
        const running = message === runningStep;
        const label = thinking ? texts.thinkingChip : description?.label ?? toolLabel ?? (message.tool?.name || message.text || texts.toolChip);
        const content = (
          <>
            <StepIcon description={description} errorClassName="qsl:text-destructive" message={message} size={11} />
            {withText && (
              <span className={cn("qsl:flex qsl:min-w-0 qsl:items-baseline", running && "qsl:text-wave")}>
                <span className="qsl:truncate">{label}</span>
                {running && <ToolElapsed after={elapsedAfter} message={message} texts={texts} />}
              </span>
            )}
            {withText && <span className="qsl:inline-flex qsl:w-2.5 qsl:flex-none qsl:items-center qsl:justify-center qsl:text-success">{state === "done" && <CheckIcon size={10} />}</span>}
          </>
        );
        const classes = cn(chipClasses, !withText && "qsl:p-1", !withText && running && "qsl:animate-fade-pulse qsl:motion-reduce:animate-none qsl:forced-colors:animate-none");
        if (!expandable) {
          return (
            <span aria-label={withText ? undefined : label} className={classes} data-kind={thinking ? "thinking" : "tool"}
              data-state={state} data-step="chip" key={message.key} role={withText ? undefined : "img"}>
              {content}
            </span>
          );
        }
        return (
          <button
            aria-haspopup="dialog"
            aria-label={withText ? undefined : label}
            className={cn(classes, chipInteractiveClasses)}
            data-kind={thinking ? "thinking" : "tool"}
            data-state={state}
            data-step="chip"
            key={message.key}
            onClick={(event) => setDetail({ key: message.key, position: stepPopoverOrigin(event) })}
            type="button"
          >
            {content}
          </button>
        );
      })}
      {open && detail && (
        <StepPopover
          description={describeStep(open, describeTool)}
          message={open}
          position={detail.position}
          texts={texts}
          toolArgumentsText={toolArgumentsText}
          onClose={() => setDetail(undefined)}
        />
      )}
    </div>
  );
}

const StepSeparator = () => <><span aria-hidden className="qsl:mx-2 qsl:inline-block qsl:size-[3px] qsl:flex-none qsl:self-center qsl:rounded-full qsl:bg-muted-foreground qsl:opacity-60" /><span className="qsl:sr-only">, </span></>;

/** Consecutive steps behind a header line; expanded, they stand below it as single-line rows. */

function StepGroup({
  messages,
  runningStep,
  elapsedAfter,
  expandable,
  groupExpandable,
  texts,
  toolArgumentsText,
  describeTool,
}: {
  messages: Message[];
  /** The step the collapsed header names while the chat runs; undefined = nothing running. */
  runningStep: Message | undefined;
  elapsedAfter: number | undefined;
  expandable: boolean;
  groupExpandable: boolean;
  texts: ChatTexts;
  toolArgumentsText: (tool: ToolInfo) => string;
  describeTool: DescribeTool | undefined;
}) {
  const [open, setOpen] = useState(false);
  const header = useRef<HTMLButtonElement>(null);
  const collapsedFromBottom = useRef(false);
  useLayoutEffect(() => {
    if (!open && collapsedFromBottom.current) {
      collapsedFromBottom.current = false;
      header.current?.scrollIntoView({ block: "nearest" });
    }
  }, [open]);
  const headerStep = groupExpandable && open ? undefined : runningStep;
  const errorCount = messages.filter((message) => message.tool?.isError).length;
  const errorLabel = errorCount === 1
    ? texts.stepGroupErrorOne ?? defaultTexts.stepGroupErrorOne
    : (texts.stepGroupErrorMany ?? defaultTexts.stepGroupErrorMany).replace("{count}", String(errorCount));
  const count = messages.length === 1 ? texts.stepGroupOne : texts.stepGroupMany.replace("{count}", String(messages.length));
  const runningLabel = headerStep && (headerStep.role === "thinking"
    ? texts.thinkingChip
    : describeStep(headerStep, describeTool)?.label ?? (headerStep.tool?.name || headerStep.text || texts.toolChip));
  const summary = (
    <>
      <LayersIcon className={errorCount > 0 ? rowErrorIconClasses : rowIconClasses} size={12} />
      <span className="qsl:flex qsl:min-w-0 qsl:items-baseline qsl:whitespace-nowrap">
        <span className="qsl:flex qsl:flex-none qsl:items-baseline">
          {count}
          {errorCount > 0 && <><StepSeparator /><span className="qsl:text-destructive" data-step="errors">{errorLabel}</span></>}
        </span>
        {headerStep && runningLabel && (
          <span className="qsl:flex qsl:min-w-0 qsl:items-baseline qsl:text-wave">
            <StepSeparator />
            <StepLabel label={runningLabel} />
            <span className="qsl:flex-none qsl:whitespace-pre"> ...</span>
            <ToolElapsed after={elapsedAfter} message={headerStep} texts={texts} />
          </span>
        )}
      </span>
    </>
  );

  if (!groupExpandable) {
    return (
      <div data-step="group">
        <div className={cn(traceClasses, "qsl:items-center qsl:pr-2")}>{summary}</div>
      </div>
    );
  }

  return (
    <div data-step="group">
      <button
        aria-expanded={open}
        className={cn(traceClasses, traceButtonClasses, "qsl:items-center")}
        onClick={() => setOpen((value) => !value)}
        ref={header}
        type="button"
      >
        {summary}
        <ChevronRightIcon className={cn("qsl:flex-none qsl:opacity-60 qsl:motion-safe:transition-transform qsl:forced-colors:transition-none", open && "qsl:rotate-90")} size={12} />
      </button>
      {open && (
        <div className={cn(groupGap, "qsl:ml-[6px] qsl:flex qsl:flex-col qsl:gap-[var(--qsl-tool-group-gap,4px)] qsl:border-l qsl:border-border-soft qsl:pl-[13px]")} data-step="children">
          {messages.map((message) => (
            <TraceLine active={message === runningStep} describeTool={describeTool} elapsedAfter={elapsedAfter} expandable={expandable} key={message.key} message={message} texts={texts} toolArgumentsText={toolArgumentsText} />
          ))}
        </div>
      )}
      {open && messages.length >= collapseAtBottomFrom && (
        <button
          className={cn(traceClasses, traceButtonClasses, groupGap, "qsl:items-center")}
          data-step="group-collapse"
          onClick={() => {
            collapsedFromBottom.current = true;
            setOpen(false);
          }}
          type="button"
        >
          <ChevronUpIcon className="qsl:flex-none qsl:opacity-60" size={12} />
          <span className={rowLineClasses}>{texts.stepGroupCollapse}</span>
        </button>
      )}
    </div>
  );
}

function StepLabel({ label }: { label: string }) {
  const filenameStart = Math.max(label.lastIndexOf("/"), label.lastIndexOf("\\")) + 1;
  const filename = label.slice(filenameStart);
  if (!filenameStart || !/^[\p{L}\p{N}_.+@-]{1,48}$/u.test(filename) || label.includes("://")) {
    return <span className="qsl:truncate">{label}</span>;
  }
  return (
    <span className="qsl:flex qsl:min-w-0 qsl:whitespace-nowrap qsl:last:grow">
      <span className="qsl:truncate">{label.slice(0, filenameStart)}</span>
      <span className="qsl:max-w-[60%] qsl:flex-none qsl:truncate" data-step="filename" dir="rtl"><bdi>{filename}</bdi></span>
    </span>
  );
}

/** One step as one line; when enabled, a click opens the details in the popover. */
function TraceLine({
  message,
  active,
  elapsedAfter,
  expandable,
  texts,
  toolArgumentsText,
  describeTool,
}: {
  message: Message;
  active: boolean;
  elapsedAfter: number | undefined;
  expandable: boolean;
  texts: ChatTexts;
  toolArgumentsText: (tool: ToolInfo) => string;
  describeTool: DescribeTool | undefined;
}) {
  const [detailPosition, setDetailPosition] = useState<StepPopoverOrigin>();
  const thinking = message.role === "thinking";
  const tool = message.tool;
  const description = describeStep(message, describeTool);
  const classes = cn(traceClasses, "qsl:items-center");
  const label = description?.label ?? (message.text || tool?.name || texts.toolChip);
  const content = (
    <>
      <StepIcon className={rowIconClasses} description={description} errorClassName={rowErrorIconClasses} message={message} size={12} />
      <span className={cn("qsl:flex qsl:min-w-0 qsl:flex-1 qsl:items-baseline", thinking && "qsl:italic", active && "qsl:text-wave")}>
        <StepLabel label={label} />
        {active && tool && <span className="qsl:flex-none qsl:whitespace-pre"> {texts.toolRunning}</span>}
        {active && <ToolElapsed after={elapsedAfter} className="qsl:ml-auto qsl:pl-1" message={message} texts={texts} />}
      </span>
      {tool?.isError && <> <span className="qsl:flex-none qsl:text-destructive" data-step="error">{texts.stepError ?? defaultTexts.stepError}</span></>}
    </>
  );
  const marks = { "data-compact": "true", "data-kind": thinking ? "thinking" : "tool", "data-step": "line" } as const;
  if (!expandable) {
    return <div className={classes} {...marks}>{content}</div>;
  }
  return (
    <>
      <button
        aria-expanded={detailPosition !== undefined}
        aria-haspopup="dialog"
        className={cn(classes, traceButtonClasses)}
        {...marks}
        onClick={(event) => setDetailPosition(stepPopoverOrigin(event))}
        type="button"
      >
        {content}
      </button>
      {detailPosition && (
        <StepPopover
          description={description}
          message={message}
          position={detailPosition}
          texts={texts}
          toolArgumentsText={toolArgumentsText}
          onClose={() => setDetailPosition(undefined)}
        />
      )}
    </>
  );
}

/** Only the elapsed time ticks, hidden from screen readers. */
function ToolElapsed({ message, after, texts, className = "" }: { message: Message; after: number | undefined; texts: ChatTexts; className?: string }) {
  const start = messageDate(message.at)?.getTime();
  return after === undefined || start === undefined ? null : <Elapsed after={after} className={className} start={start} texts={texts} />;
}

function Elapsed({ start, after, className, texts }: { start: number; after: number; className: string; texts: ChatTexts }) {
  const elapsed = useElapsed(start);
  if (elapsed === undefined || elapsed < after) return null;
  return <> <span aria-hidden="true" className={cn("qsl:ml-1 qsl:flex-none qsl:whitespace-nowrap qsl:tabular-nums", className)} data-step="elapsed">{formatElapsed(elapsed, texts)}</span></>;
}

const messageSide = (message: Message, bubbleOptions?: BubbleOptions): "start" | "end" =>
  (message.role === "user" ? bubbleOptions?.userSide : bubbleOptions?.assistantSide)
    ?? message.bubble?.side ?? (message.role === "user" ? "end" : "start");

const systemTones = {
  neutral: { Icon: RefreshCwIcon, color: "qsl:text-muted-foreground", label: undefined },
  warning: { Icon: TriangleAlertIcon, color: "qsl:text-warning", label: "systemWarning" },
  error: { Icon: CircleAlertIcon, color: "qsl:text-destructive", label: "systemError" },
} as const;

function Bubble({
  message,
  plain,
  active,
  detailMode,
  elapsedAfter,
  expandable,
  texts,
  toolArgumentsText,
  describeTool,
  renderSystemIcon,
  renderAction,
  renderAttachment,
  onDismissAction,
  bubbleOptions,
  messageActions,
  footer,
  parts = [message],
}: {
  message: Message;
  parts?: Message[];
  plain: boolean;
  active: Message | undefined;
  detailMode: DetailMode;
  elapsedAfter: number | undefined;
  expandable: boolean;
  texts: ChatTexts;
  toolArgumentsText: (tool: ToolInfo) => string;
  describeTool: DescribeTool | undefined;
  renderSystemIcon?: (message: Message) => ReactNode | undefined;
  renderAction?: (action: PendingAction, text: string) => ReactNode | undefined;
  renderAttachment?: (attachment: ChatAttachment, message: Message) => ReactNode | undefined;
  onDismissAction?: (actionId: string) => void;
  bubbleOptions?: BubbleOptions;
  messageActions?: MessageActionsOptions;
  footer?: MessageFooter;
}) {
  const textRef = useRef<HTMLDivElement>(null);
  const partsRef = useRef<HTMLDivElement>(null);

  if (message.role === "thinking" || (message.role === "tool" && message.tool)) {
    if (detailMode === "compact") {
      return <TraceLine active={message === active} describeTool={describeTool} elapsedAfter={elapsedAfter} expandable={expandable} message={message} texts={texts} toolArgumentsText={toolArgumentsText} />;
    }
    const thinking = message.role === "thinking";
    const tool = message.tool;
    const description = describeStep(message, describeTool);
    const icon = <StepIcon className={traceIconClasses} description={description} errorClassName={traceErrorIconClasses} message={message} size={12} />;
    const line = (
      <span className={message === active ? "qsl:text-wave" : undefined}>
        {description?.label ?? (message.text || tool?.name || texts.toolChip)}
        {message === active && tool && ` ${texts.toolRunning}`}
        {message === active && <ToolElapsed after={elapsedAfter} message={message} texts={texts} />}
      </span>
    );
    return (
      <div className={traceClasses} data-kind={thinking ? "thinking" : "tool"} data-step="detail">
        {icon}
        <div className="qsl:min-w-0 qsl:flex-1">
          <div className={cn(traceLineClasses, thinking && "qsl:italic qsl:whitespace-pre-wrap")}>{line}</div>
          {tool && (
            <div className="qsl:mt-0.5 qsl:border-l-2 qsl:border-border-soft qsl:pl-2">
              <pre className="qsl:mb-0.5 qsl:max-h-[208px] qsl:overflow-auto qsl:overscroll-contain qsl:font-mono qsl:text-small qsl:break-all qsl:whitespace-pre-wrap qsl:opacity-80">{toolArgumentsText(tool)}</pre>
              {tool.result !== undefined && (
                <pre className={cn("qsl:mb-0.5 qsl:max-h-[208px] qsl:overflow-auto qsl:overscroll-contain qsl:font-mono qsl:text-small qsl:break-all qsl:whitespace-pre-wrap qsl:opacity-80",
                  tool.isError && "qsl:text-destructive qsl:opacity-100")}>{prettyJson(tool.result)}</pre>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (message.role === "action" && message.action) {
    return <ActionContent action={message.action} onDismissAction={onDismissAction} renderAction={renderAction} text={message.text} texts={texts} />;
  }

  if (message.role === "system") {
    const tone = message.tone ?? "neutral";
    const { Icon, color, label } = systemTones[tone];
    const customIcon = tone === "neutral" ? renderSystemIcon?.(message) : undefined;
    return (
      <div className={cn("qsl:flex qsl:items-start qsl:gap-[8px] qsl:text-small", color)} data-message="system" data-tone={tone}>
        {customIcon !== null && (
          <span aria-hidden={label ? undefined : true} aria-label={label ? texts[label] ?? defaultTexts[label] : undefined} role={label ? "img" : undefined}
            className="qsl:flex qsl:h-[1lh] qsl:w-[12px] qsl:flex-none qsl:items-center qsl:justify-center qsl:[&_svg]:size-[12px]">
            {customIcon ?? <Icon size={12} />}
          </span>
        )}
        <div className="qsl:min-w-0 qsl:flex-1">
          <Markdown text={message.text} />
          <MessageAttachments message={message} renderAttachment={renderAttachment} texts={texts} />
        </div>
      </div>
    );
  }

  if (!message.text.trim() && !message.attachments?.length) return null;

  const variant = bubbleOptions?.variant ?? "default";
  const useBubble = !plain && variant !== "plain" && (variant === "bubbles" || message.role === "user" || !!message.bubble);
  const side = messageSide(message, bubbleOptions);
  const sender = bubbleOptions?.senderLabel?.(message) ?? message.bubble?.label ?? message.sender;
  const showSender = bubbleOptions?.showSender ?? (!!message.bubble?.label && !plain);
  const senderLabel = showSender && sender && <span className={cn("qsl:mb-[5px] qsl:table qsl:text-small qsl:font-semibold",
    useBubble && message.bubble && "qsl:rounded-full qsl:border qsl:border-white/30 qsl:bg-black/15 qsl:px-[7px] qsl:py-px qsl:tracking-[0.02em]")} data-chat="sender">{sender}</span>;
  const body = (part: Message, ref?: RefObject<HTMLDivElement | null>) => <>
    <div data-chat="message-text" ref={ref}><MessageMarkdown message={part} running={part === active} /></div>
    <MessageAttachments message={part} renderAttachment={renderAttachment} texts={texts} />
    {part.steered && <small className="qsl:mt-1 qsl:block qsl:text-small qsl:opacity-70" data-chat="steered">{texts.steered}</small>}
  </>;
  const content = <>
    {senderLabel}
    {body(message, textRef)}
  </>;
  const cursorOf = (part: Message) => part.role === "assistant" && part.textCursor ? JSON.stringify(part.textCursor) : undefined;
  const cursor = cursorOf(message);
  if (!useBubble && parts.length > 1) return (
    <div className="qsl:group/message qsl:relative qsl:w-full qsl:text-foreground" data-message="answer" data-parts={parts.length}>
      {senderLabel}
      <div className="qsl:flex qsl:flex-col qsl:gap-[var(--qsl-chat-answer-part-gap,8px)]" data-chat="answer-parts" ref={partsRef}>
        {parts.map((part) => (
          <div data-chat="answer-part" data-chat-text-cursor={cursorOf(part)} key={part.key}>
            {body(part)}
          </div>
        ))}
      </div>
      <MessageActions contentRef={partsRef} message={{ ...message, text: parts.map((part) => part.text.trim()).filter(Boolean).join("\n\n") }}
        options={messageActions} side={side} texts={texts} footer={footer} />
    </div>
  );
  if (!useBubble) return (
    <div data-chat-text-cursor={cursor} className="qsl:group/message qsl:relative qsl:w-full qsl:text-foreground" data-message="answer">
      {content}
      <MessageActions contentRef={textRef} message={message} options={messageActions} side={side} texts={texts} footer={footer} />
    </div>
  );
  const defaultWidth = message.bubble || variant !== "default" ? undefined : "80%";
  const userWidth = message.role === "user" ? bubbleOptions?.userBackgroundFullWidth ?? defaultWidth : undefined;
  const fullBackground = userWidth === true;
  const fixedWidth = typeof userWidth === "boolean" ? undefined : userWidth;
  const surfaceClasses = message.bubble
    ? "qsl:rounded-lg"
    : "qsl:rounded-[var(--qsl-bubble-radius,10px)] qsl:border qsl:border-border qsl:bg-secondary qsl:in-data-[tone=material]:rounded-[var(--qsl-bubble-radius,9px)] qsl:in-data-[tone=material]:border-glass-edge/20 qsl:in-data-[tone=material]:bg-primary/15";
  return <div className="qsl:group/message qsl:relative">
    <div data-chat-text-cursor={cursor} className={cn("qsl:relative qsl:flex", side === "end" ? "qsl:justify-end" : "qsl:justify-start")}
      data-message={message.role === "user" && !message.bubble && variant === "default" ? "user" : "bubble"} data-side={side} data-background-width={fullBackground ? "full" : fixedWidth === undefined ? "content" : "fixed"}>
      {fullBackground && <div aria-hidden="true" className={cn("qsl:pointer-events-none qsl:absolute qsl:inset-0", surfaceClasses)} data-chat="bubble-background" style={{ background: message.bubble?.color }} />}
      <div className={cn(bubbleBodyClasses, !fullBackground && surfaceClasses, fullBackground && !message.bubble && "qsl:border qsl:border-transparent", message.bubble
        ? "qsl:text-white qsl:[--qsl-scroll-cover:var(--qsl-primary)]"
        : "qsl:text-foreground qsl:[--qsl-scroll-cover:var(--qsl-secondary)]")}
        data-chat="bubble-content"
        data-tone={message.bubble ? "on-color" : undefined}
        style={{ background: fullBackground ? undefined : message.bubble?.color, width: fixedWidth, maxWidth: bubbleOptions?.maxWidth ?? (fixedWidth === undefined ? undefined : "100%") }}>
        {content}
      </div>
    </div>
    <MessageActions contentRef={textRef} message={message} options={messageActions} side={side} texts={texts} footer={footer} />
  </div>;
}

function ActionContent({
  action,
  text,
  texts,
  renderAction,
  onDismissAction,
}: {
  action: PendingAction;
  text: string;
  texts: ChatTexts;
  renderAction?: (action: PendingAction, text: string) => ReactNode | undefined;
  onDismissAction?: (actionId: string) => void;
}) {
  return renderAction?.(action, text) ?? (
    <PendingActionCard
      action={action}
      approvedLabel={texts.actionApproved}
      dismissedLabel={texts.actionDismissed}
      dismissLabel={texts.dismissAction}
      onDismiss={onDismissAction ? () => onDismissAction(action.actionId) : undefined}
      text={text}
      waitingLabel={texts.pendingAction}
    />
  );
}

function MessageAttachments({ message, texts, renderAttachment }: {
  message: Message;
  texts: ChatTexts;
  renderAttachment?: (attachment: ChatAttachment, message: Message) => ReactNode | undefined;
}) {
  const [enlarged, setEnlarged] = useState<ChatAttachment>();
  if (!message.attachments?.length) return null;
  return (
    <>
      <ul className="qsl:mt-2.5 qsl:flex qsl:flex-wrap qsl:gap-2" aria-label={texts.attachments}>
        {message.attachments.map((attachment, index) => {
          const custom = renderAttachment?.(attachment, message);
          if (custom !== undefined) return <li className="qsl:max-w-full qsl:min-w-0" data-chat="attachment-custom" key={`${attachment.url}-${index}`}>{custom}</li>;
          const isImage = attachment.mediaType.startsWith("image/");
          if (isImage)
            return (
              <li className="qsl:relative qsl:overflow-hidden qsl:rounded-lg qsl:border qsl:border-border" key={`${attachment.url}-${index}`}>
                <button
                  type="button"
                  className="qsl:block qsl:cursor-zoom-in qsl:bg-secondary"
                  aria-label={fillText(texts.enlargeImage ?? defaultTexts.enlargeImage, { name: attachment.name })}
                  onClick={() => setEnlarged(attachment)}
                  data-chat="attachment-image"
                >
                  <img className="qsl:block qsl:size-24 qsl:object-cover" src={attachment.url} alt={attachment.name} loading="lazy" />
                </button>
              </li>
            );
          return (
            <li className="qsl:relative qsl:flex qsl:w-[190px] qsl:max-w-full qsl:min-w-0 qsl:flex-col qsl:overflow-hidden qsl:rounded-lg qsl:border qsl:border-border qsl:text-small" key={`${attachment.url}-${index}`}>
              {attachment.mediaType.startsWith("video/") && <video className="qsl:block qsl:h-[112px] qsl:w-full qsl:bg-secondary qsl:object-contain" src={attachment.url} controls preload="metadata" aria-label={attachment.name} />}
              <div className="qsl:flex qsl:flex-col qsl:gap-1 qsl:p-2 qsl:[overflow-wrap:anywhere]">
                <a className="qsl:font-medium" href={attachmentDownloadUrl(attachment.url)} download={attachment.name}>{attachment.name}</a>
                <small className="qsl:opacity-70">{formatAttachmentSize(attachment.size)}</small>
              </div>
            </li>
          );
        })}
      </ul>
      <ImageViewer attachment={enlarged} onClose={() => setEnlarged(undefined)} texts={texts} />
    </>
  );
}

function ImageViewer({ attachment, onClose, texts }: { attachment?: ChatAttachment; onClose: () => void; texts: ChatTexts }) {
  const portalContainer = useQuasselPortalContainer();
  return (
    <Dialog.Root open={attachment !== undefined} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal container={portalContainer}>
        <Dialog.Backdrop className="qsl:fixed qsl:inset-0 qsl:z-[120] qsl:bg-black/75" data-quassel="" />
        <Dialog.Popup
          className="qsl:fixed qsl:top-1/2 qsl:left-1/2 qsl:z-[121] qsl:flex qsl:max-w-[94vw] qsl:-translate-x-1/2 qsl:-translate-y-1/2 qsl:flex-col qsl:items-center qsl:gap-2 qsl:outline-none"
          aria-label={attachment?.name}
          data-quassel=""
          data-chat="image-viewer"
        >
          {attachment && <>
            <img className="qsl:block qsl:max-h-[calc(100vh-6rem)] qsl:max-w-full qsl:rounded-md qsl:bg-background qsl:object-contain qsl:shadow-lg" src={attachment.url} alt={attachment.name} />
            <div className="qsl:flex qsl:items-center qsl:gap-4 qsl:text-small qsl:text-white">
              <span className="qsl:[overflow-wrap:anywhere]">{attachment.name}</span>
              <a className="qsl:underline" href={attachmentDownloadUrl(attachment.url)} download={attachment.name}>{texts.downloadAttachment ?? defaultTexts.downloadAttachment}</a>
              <Dialog.Close className="qsl:cursor-pointer qsl:underline">{texts.close}</Dialog.Close>
            </div>
          </>}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
