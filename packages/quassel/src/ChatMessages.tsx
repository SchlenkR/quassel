import { cn } from "./ui/cn";
import { type CSSProperties, ReactNode, type RefObject, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Dialog } from "@base-ui/react/dialog";
import { createChatScroll, defaultJumpToEndThreshold } from "./chat-scroll";
import { ChatAnnouncement, ChatAttachment, ChatAuthor, ChatCard, ChatThread, ChatTurn, DetailMode, Message, PendingAction, prettyJson, stepState, ToolInfo, TranscriptMode } from "./types";
import { ChatTexts, defaultTexts, fillText } from "./texts";
import { Markdown, MarkdownCodeBlocks, MarkdownLinks, MarkdownMentions, markdownPlainText, MessageMarkdown, type LinkClickHandler } from "./Markdown";
import { authorOf, Divider, PartyMessage, type PartyHooks } from "./PartyMessage";
import { StepPopover, stepPopoverOrigin, type StepPopoverOrigin } from "./StepPopover";
import { PendingActionCard } from "./PendingActionCard";
import { WorkingScenes } from "./WorkingScenes";
import { attachmentDownloadUrl, formatAttachmentSize } from "./attachments";
import { CheckIcon, ChevronDownIcon, ChevronRightIcon, ChevronUpIcon, LayersIcon } from "lucide-react";
import { appearanceStyle, type ChatAppearance, type TimestampOptions, type CodeBlockOptions, type BubbleOptions, type MessageActionsOptions, type ToolDescription } from "./options";
import { StepIcon } from "./StepIcon";
import { messageDate, timestampDay, timestampLabel } from "./timestamps";
import { formatElapsed, useElapsed } from "./elapsed";
import { MessageActions } from "./MessageActions";
import { ChatSendContext } from "./ChatSendContext";
import { ChatActionDock } from "./ChatActionDock";
import { announce as announceText } from "./announce";
import { useQuasselComponents, useQuasselPortalContainer } from "./QuasselProvider";

const stepClasses = "qsl:mt-[var(--qsl-chat-message-gap,10px)]";
const denseStepClasses = "qsl:mt-[var(--qsl-chat-dense-message-gap,3px)]";

const traceClasses = "qsl:flex qsl:w-full qsl:gap-2 qsl:py-[var(--qsl-tool-row-padding,1px)] qsl:pl-6 qsl:text-left qsl:text-small qsl:text-muted-foreground";
const traceButtonClasses = "qsl:cursor-pointer qsl:rounded-md qsl:pr-2 qsl:transition-colors qsl:hover:bg-secondary qsl:hover:text-foreground qsl:focus-visible:bg-secondary qsl:focus-visible:text-foreground qsl:focus-visible:outline-none";
const traceIconClasses = "qsl:mt-0.5 qsl:flex-none qsl:opacity-60";
const traceErrorIconClasses = "qsl:mt-0.5 qsl:flex-none qsl:text-destructive qsl:opacity-100";
const traceLineClasses = "qsl:min-w-0 qsl:self-baseline qsl:[overflow-wrap:anywhere]";
const traceRunningClasses = "qsl:ml-1.5 qsl:opacity-60";
// Single-line rows center icon and text; the multi-line detail keeps them on the first line.
const rowIconClasses = cn(traceIconClasses, "qsl:mt-0");
const rowErrorIconClasses = cn(traceErrorIconClasses, "qsl:mt-0");
const rowLineClasses = cn(traceLineClasses, "qsl:self-auto");

const chipClasses = cn(
  "qsl:inline-flex qsl:max-w-[220px] qsl:items-center qsl:gap-[5px] qsl:rounded-full qsl:border qsl:border-border-soft qsl:px-2.5 qsl:py-0.5",
  "qsl:text-small qsl:text-muted-foreground qsl:transition-colors",
  "qsl:data-[state=running]:border-[color-mix(in_srgb,var(--qsl-primary)_40%,var(--qsl-border-soft))]",
  "qsl:data-[state=thinking]:border-[color-mix(in_srgb,var(--qsl-primary)_40%,var(--qsl-border-soft))]",
  "qsl:data-[state=error]:border-[color-mix(in_srgb,var(--qsl-destructive)_45%,var(--qsl-border-soft))]",
  "qsl:data-[state=done]:opacity-85",
);
const chipInteractiveClasses = "qsl:cursor-pointer qsl:hover:border-border qsl:hover:bg-secondary qsl:hover:text-foreground qsl:focus-visible:border-border qsl:focus-visible:bg-secondary qsl:focus-visible:text-foreground qsl:focus-visible:outline-none qsl:data-[state=done]:hover:opacity-100 qsl:data-[state=done]:focus-visible:opacity-100";

const collapseAtBottomFrom = 11;

const maxAnnouncementsAtOnce = 2;

const defaultGroupWithin = 5 * 60_000;

const bubbleBodyClasses = "qsl:relative qsl:max-w-[86%] qsl:px-[var(--qsl-bubble-padding-x,10px)] qsl:py-[var(--qsl-bubble-padding-y,3px)] qsl:text-body qsl:[overflow-wrap:anywhere] qsl:@max-[620px]/chat:max-w-full";

function isStep(message?: Message): boolean {
  return !!message && (message.role === "thinking" || message.role === "tool");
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
  stepsExpandable = true,
  groupsExpandable = true,
  texts,
  toolArgumentsText = defaultArgumentsText,
  renderTool,
  describeTool,
  renderTurnSummary,
  renderAction,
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
  /** Rendering of a pending action by its owner; undefined = generic card. */
  renderAction?: (action: PendingAction, text: string) => ReactNode | undefined;
  onDismissAction?: (actionId: string) => void;
  /** Intercepts clicks on Markdown links; true = handled, the browser does not follow. */
  onLinkClick?: LinkClickHandler;
  emptyState?: ReactNode;
  className?: string;
  /** Host classes for the scroll container (data-quassel-transcript). */
  scrollerClassName?: string;
  /** true = subtle HH:MM column to the left of each block (Message.at). */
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
  /** Milliseconds before a running tool call shows its elapsed time (from Message.at) while running; false = never. */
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
  const dock = useContext(ChatActionDock);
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

  const visible = useMemo(
    () => {
      // Your own inputs after the running step do not end it; any other message does.
      const lastNonUser = selected.reduce((last, message, index) => message.role === "user" ? last : index, -1);
      return selected.filter((message, index) => {
        if (dock !== undefined && isOpenAction(message)) {
          return false;
        }
        if (detailMode === "current" && isStep(message)) {
          return running && index === lastNonUser
            && (message.role === "thinking" ? !message.closed : stepState(message) === "running");
        }
        if ((message.role === "thinking" || message.role === "assistant") && message.text.trim() === "" && !message.attachments?.length && !message.cards?.length) {
          return false;
        }
        if (message.role === "thinking" || message.role === "tool") {
          return detailMode !== "off";
        }
        return true;
      });
    },
    [selected, detailMode, running, dock],
  );
  const openActions = dock ? messages.filter(isOpenAction) : [];

  const withTime = (content: ReactNode, key: string, at: string | undefined, dense = false, side: "start" | "end" = "start"): ReactNode =>
    showTimestamps
      ? (
        <div className={cn("qsl:flex", timestampOptions?.position === "above" ? "qsl:flex-col qsl:items-stretch qsl:gap-1" : "qsl:items-baseline qsl:gap-2", dense ? denseStepClasses : stepClasses)}
          data-chat="timestamped" data-timestamp-position={timestampOptions?.position ?? "aside"} key={`time-${key}`}>
          <time dateTime={messageDate(at)?.toISOString()} className={cn("qsl:flex-none qsl:text-small qsl:tabular-nums qsl:text-muted-foreground qsl:opacity-85",
            timestampOptions?.position === "above" ? (side === "end" ? "qsl:self-end" : "qsl:self-start") : timestampOptions?.format && timestampOptions.format !== "time" ? "qsl:w-[clamp(60px,20%,120px)]" : "qsl:min-w-[5ch] qsl:whitespace-nowrap")}>
            {messageDate(at) ? timestampLabel(messageDate(at)!, timestampOptions, now) : ""}
          </time>
          <div className="qsl:min-w-0 qsl:flex-1 qsl:[&>*:first-child]:mt-0">{content}</div>
        </div>
      )
      : content;

  // In the chip modes consecutive steps move together into one wrapping line, in grouped mode into one expandable line.
  const chipMode = detailMode === "current" || detailMode === "chips" || detailMode === "icons";
  const elapsedAfter = running && toolElapsedThreshold !== false ? toolElapsedThreshold : undefined;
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
  const blocks: ReactNode[] = [];
  let lastDay: string | undefined;
  let group: Message[] = [];
  let answers: Message[] = [];
  const isAnswerPart = (message: Message) => message.role === "assistant" && !message.tool && !message.bubble
    && (bubbleOptions?.variant !== "bubbles" || (owner != null && message.sender === owner))
    && (message.text.trim() !== "" || !!message.attachments?.length);
  const pushBubble = (message: Message, parts: Message[], dense: boolean) => blocks.push(withTime(
    <Bubble
      detailMode={detailMode}
      dense={dense}
      elapsedAfter={elapsedAfter}
      expandable={stepsExpandable}
      key={parts[0]?.key ?? message.key}
      message={message}
      parts={parts}
      plain={owner != null && message.sender === owner}
      running={running}
      texts={allTexts}
      toolArgumentsText={toolArgumentsText}
      describeTool={describeTool}
      renderAction={renderAction}
      renderAttachment={renderAttachment}
      onDismissAction={onDismissAction}
      bubbleOptions={bubbleOptions}
      messageActions={messageActions}
    />,
    parts[0]?.key ?? message.key,
    parts[0]?.at ?? message.at,
    dense,
    messageSide(message, bubbleOptions),
  ));
  const closeAnswers = () => {
    if (answers.length > 0) {
      pushBubble(answers[answers.length - 1], answers, false);
      answers = [];
    }
  };
  const closeSteps = () => {
    if (group.length > 0) {
      const runningStep = running ? [...group].reverse().find((message) => ["running", "thinking"].includes(stepState(message))) : undefined;
      blocks.push(withTime(
        groupMode ? (
          <StepGroup
            elapsedAfter={elapsedAfter}
            expandable={stepsExpandable}
            groupExpandable={groupsExpandable}
            runningStep={runningStep}
            key={group[0].key}
            messages={group}
            texts={allTexts}
            toolArgumentsText={toolArgumentsText}
            describeTool={describeTool}
          />
        ) : (
          <StepRow
            elapsedAfter={elapsedAfter}
            expandable={stepsExpandable}
            key={group[0].key}
            messages={group}
            withText={detailMode !== "icons"}
            texts={allTexts}
            toolArgumentsText={toolArgumentsText}
            describeTool={describeTool}
            toolLabel={detailMode === "current" && !stepsExpandable ? allTexts.currentTool : undefined}
          />
        ),
        group[0].key,
        group[0].at,
      ));
      group = [];
    }
  };
  const closeGroup = () => {
    closeSteps();
    closeAnswers();
  };
  const pushSummary = (turn: ChatTurn) => {
    closeGroup();
    const summary = renderTurnSummary?.(turn);
    if (summary === undefined) {
      group = [...turn.steps];
      closeSteps();
    } else if (summary !== null && summary !== false) {
      const key = `turn-${turn.prompt?.key ?? "start"}`;
      blocks.push(withTime(<div className={stepClasses} data-chat="turn-summary" key={key}>{summary}</div>, key, turn.steps[0]?.at));
    }
  };
  let lastParty: Message | undefined;
  visible.forEach((message, index) => {
    if (summarized.has(message)) return;
    const turn = summaryBefore.get(message);
    if (turn) {
      pushSummary(turn);
      lastParty = undefined;
    }
    const date = timestampOptions?.showDaySeparators ? messageDate(message.at) : undefined;
    if (date) {
      const day = timestampDay(date, timestampOptions);
      if (day.key !== lastDay) {
        closeGroup();
        blocks.push(multiParty
          ? <Divider key={`day-${message.key}`} kind="day" label={day.label} />
          : <div className={cn(stepClasses, "qsl:text-center qsl:text-small qsl:text-muted-foreground")} data-chat="day-separator" data-day={day.key} key={`day-${message.key}`}>{day.label}</div>);
        lastDay = day.key;
        lastParty = undefined;
      }
    }
    if (message.key === unreadFromKey) {
      closeGroup();
      blocks.push(<Divider key={`unread-${message.key}`} kind="unread" label={allTexts.unread ?? defaultTexts.unread!} />);
      lastParty = undefined;
    }
    if (multiParty && (message.role === "user" || message.role === "assistant") && !message.tool) {
      closeGroup();
      const inThreadView = message.key === threadParentKey;
      const grouped = groupWithin !== false && lastParty !== undefined && !inThreadView && !lastParty.thread?.count
        && authorOf(lastParty).id === authorOf(message).id
        && (messageDate(message.at)?.getTime() ?? 0) - (messageDate(lastParty.at)?.getTime() ?? Number.NEGATIVE_INFINITY) <= groupWithin;
      blocks.push(
        <PartyMessage
          attachments={<MessageAttachments message={message} renderAttachment={renderAttachment} texts={allTexts} />}
          grouped={grouped}
          highlighted={highlighted(message)}
          hooks={hooks}
          inThreadView={inThreadView}
          key={message.key}
          message={message}
          messageActions={messageActions}
          running={running}
          texts={allTexts}
          timestampOptions={timestampOptions}
        />,
      );
      lastParty = message;
      if (inThreadView) {
        const replies = visible.filter((other) => other.parentId === message.key).length;
        blocks.push(<Divider key={`thread-${message.key}`} kind="thread"
          label={replies === 1 ? allTexts.threadReplyOne ?? defaultTexts.threadReplyOne! : fillText(allTexts.threadReplyMany ?? defaultTexts.threadReplyMany!, { count: replies })} />);
        lastParty = undefined;
      }
      return;
    }
    lastParty = undefined;
    const customRendering = customRenderings.get(message);
    if (customRendering !== undefined) {
      closeGroup();
      blocks.push(withTime(
        <div className={stepClasses} key={message.key}>
          {customRendering}
        </div>,
        message.key,
        message.at,
      ));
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
    pushBubble(message, [message], isStep(message) && isStep(visible[index - 1]));
  });
  if (trailingTurn) pushSummary(trailingTurn);
  closeGroup();

  const transcript = (
    <div className={cn("qsl:@container/chat qsl:relative qsl:flex qsl:min-h-0 qsl:flex-1 qsl:flex-col", className)} data-quassel="" style={{
      ...appearanceStyle(appearance),
      "--qsl-chat-content-max-width": typeof maxWidth === "number" ? `${maxWidth}px` : maxWidth,
      "--qsl-chat-horizontal-padding": typeof horizontalPadding === "number" ? `${horizontalPadding}px` : horizontalPadding,
    } as CSSProperties}>
      <div
        aria-label={allTexts.transcript}
        className={cn(
          "qsl:min-h-0 qsl:flex-1 qsl:cursor-default qsl:overflow-y-auto qsl:overscroll-contain qsl:text-body qsl:text-foreground",
          "qsl:[--qsl-fade-edge:calc(100%_-_var(--qsl-composer-height,0px))]",
          "qsl:[-webkit-mask-image:linear-gradient(to_bottom,#000_calc(var(--qsl-fade-edge)_-_40px),transparent_calc(var(--qsl-fade-edge)_+_16px))]",
          "qsl:[mask-image:linear-gradient(to_bottom,#000_calc(var(--qsl-fade-edge)_-_40px),transparent_calc(var(--qsl-fade-edge)_+_16px))]",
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
              "qsl:mx-auto qsl:w-[calc(100%_-_2_*_var(--qsl-chat-horizontal-padding,24px))] qsl:max-w-[var(--qsl-chat-content-max-width,none)] qsl:pt-2",
              "qsl:pb-[calc(var(--qsl-composer-height,0px)_+_max(3.25em,40px))]",
              "qsl:in-data-[tone=material]:[&>*:first-child]:mt-0",
            )}
            ref={threadRef}
          >
            {before}
            {blocks}
            {running && (working ?? <WorkingScenes label={allTexts.working} />)}
          </div>
        )}
      </div>
      {showJumpToEnd && (
        <div className="qsl:pointer-events-none qsl:absolute qsl:inset-x-0 qsl:bottom-[calc(var(--qsl-composer-height,0px)_+_12px)] qsl:z-10 qsl:flex qsl:justify-center">
          <Button aria-label={allTexts.jumpToEnd} className="qsl:pointer-events-auto qsl:rounded-full qsl:border qsl:border-primary-foreground/20 qsl:shadow-md" size="icon" title={allTexts.jumpToEnd} variant="default" onClick={() => {
            if (scrollArea.current) {
              scroll.jump(scrollArea.current);
            }
          }}>
            <ChevronDownIcon />
          </Button>
        </div>
      )}
      {dock && openActions.length > 0 && createPortal(
        <div className="qsl:flex qsl:flex-col qsl:gap-[var(--qsl-chat-dense-message-gap,3px)] qsl:text-body qsl:text-foreground" style={appearanceStyle(appearance)}>
          {openActions.map((message) => (
            <div key={message.key}>
              <ActionContent action={message.action} onDismissAction={onDismissAction} renderAction={renderAction} text={message.text} texts={allTexts} />
            </div>
          ))}
        </div>,
        dock,
      )}
    </div>
  );

  return <MarkdownMentions currentUserId={currentUserId}><MarkdownLinks onLinkClick={onLinkClick}><MarkdownCodeBlocks options={codeBlockOptions} texts={allTexts}>{transcript}</MarkdownCodeBlocks></MarkdownLinks></MarkdownMentions>;
}

/** Consecutive steps as chips side by side; the line wraps when space runs out. */
function StepRow({
  messages,
  withText,
  expandable,
  elapsedAfter,
  texts,
  toolArgumentsText,
  describeTool,
  toolLabel,
}: {
  messages: Message[];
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
    <div className={cn(stepClasses, "qsl:flex qsl:flex-wrap qsl:items-center qsl:gap-x-1.5 qsl:gap-y-1 qsl:pl-6")} data-step="row">
      {messages.map((message) => {
        const thinking = message.role === "thinking";
        const description = describeStep(message, describeTool);
        const state = stepState(message);
        const running = state === "running" || state === "thinking";
        const label = thinking ? texts.thinkingChip : description?.label ?? toolLabel ?? (message.tool?.name || message.text || texts.toolChip);
        const content = (
          <>
            <StepIcon description={description} errorClassName="qsl:text-destructive" message={message} size={11} />
            {withText && <span className="qsl:min-w-0 qsl:self-baseline qsl:overflow-hidden qsl:text-ellipsis qsl:whitespace-nowrap">{label}</span>}
            {withText && <ToolElapsed after={elapsedAfter} className="qsl:flex-none qsl:self-baseline" message={message} texts={texts} />}
            {withText && <span className="qsl:inline-flex qsl:w-2.5 qsl:flex-none qsl:items-center qsl:justify-center qsl:text-success">{state === "done" && <CheckIcon size={10} />}</span>}
          </>
        );
        const classes = cn(chipClasses, !withText && "qsl:p-1", running && "qsl:animate-fade-pulse qsl:motion-reduce:animate-none");
        if (!expandable) {
          return (
            <span className={classes} data-kind={thinking ? "thinking" : "tool"} data-state={state} data-step="chip" key={message.key} title={label}>
              {content}
            </span>
          );
        }
        return (
          <button
            aria-haspopup="dialog"
            className={cn(classes, chipInteractiveClasses)}
            data-kind={thinking ? "thinking" : "tool"}
            data-state={state}
            data-step="chip"
            key={message.key}
            onClick={(event) => setDetail({ key: message.key, position: stepPopoverOrigin(event) })}
            title={label}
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
  const active = runningStep !== undefined;
  const errorCount = messages.filter((message) => message.tool?.isError).length;
  const errorLabel = errorCount === 1
    ? texts.stepGroupErrorOne ?? defaultTexts.stepGroupErrorOne
    : (texts.stepGroupErrorMany ?? defaultTexts.stepGroupErrorMany).replace("{count}", String(errorCount));
  const count = messages.length === 1 ? texts.stepGroupOne : texts.stepGroupMany.replace("{count}", String(messages.length));
  const runningLabel = runningStep && (runningStep.role === "thinking"
    ? texts.thinkingChip
    : describeStep(runningStep, describeTool)?.label ?? (runningStep.tool?.name || runningStep.text || texts.toolChip));
  const summary = (
    <>
      <LayersIcon className={errorCount > 0 ? rowErrorIconClasses : rowIconClasses} size={12} />
      <span className={cn(rowLineClasses, "qsl:overflow-hidden qsl:text-ellipsis qsl:whitespace-nowrap")}>
        {count}
        {errorCount > 0 && <span className="qsl:text-destructive" data-step="errors">{`, ${errorLabel}`}</span>}
        {runningLabel && <span className={traceRunningClasses}>{runningLabel} {texts.toolRunning}</span>}
        {runningStep && <ToolElapsed after={elapsedAfter} message={runningStep} texts={texts} />}
      </span>
    </>
  );

  if (!groupExpandable) {
    return (
      <div className={stepClasses} data-step="group">
        <div className={cn(traceClasses, "qsl:items-center qsl:pr-2 qsl:pl-1", active && "qsl:animate-fade-pulse qsl:motion-reduce:animate-none")}>{summary}</div>
      </div>
    );
  }

  return (
    <div className={stepClasses} data-step="group">
      <button
        aria-expanded={open}
        className={cn(traceClasses, traceButtonClasses, "qsl:items-center qsl:pl-1", active && "qsl:animate-fade-pulse qsl:motion-reduce:animate-none")}
        onClick={() => setOpen((value) => !value)}
        ref={header}
        type="button"
      >
        <ChevronRightIcon className={cn("qsl:flex-none qsl:opacity-60 qsl:transition-transform", open && "qsl:rotate-90")} size={12} />
        {summary}
      </button>
      {open && (
        <div className="qsl:mt-0.5 qsl:flex qsl:flex-col qsl:gap-[var(--qsl-tool-group-gap,1px)] qsl:pl-3">
          {messages.map((message) => (
            <TraceLine className="qsl:pl-3" describeTool={describeTool} elapsedAfter={elapsedAfter} expandable={expandable} key={message.key} message={message} texts={texts} toolArgumentsText={toolArgumentsText} />
          ))}
        </div>
      )}
      {open && messages.length >= collapseAtBottomFrom && (
        <button
          className={cn(traceClasses, traceButtonClasses, "qsl:mt-0.5 qsl:items-center qsl:pl-1")}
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

/** One step as one line; when enabled, a click opens the details in the popover. */
function TraceLine({
  message,
  className,
  elapsedAfter,
  expandable,
  texts,
  toolArgumentsText,
  describeTool,
}: {
  message: Message;
  className: string;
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
  const classes = cn(traceClasses, "qsl:items-center", className);
  const line = cn(rowLineClasses, thinking && "qsl:italic qsl:whitespace-pre-wrap", "qsl:overflow-hidden qsl:text-ellipsis qsl:whitespace-nowrap");
  const content = (
    <>
      <StepIcon className={rowIconClasses} description={description} errorClassName={rowErrorIconClasses} message={message} size={12} />
      <span className={line}>
        {description?.label ?? message.text}
        {tool && tool.result === undefined && <span className={traceRunningClasses}>{texts.toolRunning}</span>}
        <ToolElapsed after={elapsedAfter} message={message} texts={texts} />
      </span>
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

/** Elapsed time of a running tool call since Message.at; aria-hidden, so the ticking number never reaches screen readers. */
function ToolElapsed({ message, after, texts, className = traceRunningClasses }: { message: Message; after: number | undefined; texts: ChatTexts; className?: string }) {
  const start = stepState(message) === "running" ? messageDate(message.at)?.getTime() : undefined;
  return after === undefined || start === undefined ? null : <Elapsed after={after} className={className} start={start} texts={texts} />;
}

function Elapsed({ start, after, className, texts }: { start: number; after: number; className: string; texts: ChatTexts }) {
  const elapsed = useElapsed(start);
  if (elapsed === undefined || elapsed < after) return null;
  return <span aria-hidden="true" className={cn(className, "qsl:tabular-nums")} data-step="elapsed">{formatElapsed(elapsed, texts)}</span>;
}

const messageSide = (message: Message, bubbleOptions?: BubbleOptions): "start" | "end" =>
  (message.role === "user" ? bubbleOptions?.userSide : bubbleOptions?.assistantSide)
    ?? message.bubble?.side ?? (message.role === "user" ? "end" : "start");

function Bubble({
  message,
  plain,
  running,
  detailMode,
  dense,
  elapsedAfter,
  expandable,
  texts,
  toolArgumentsText,
  describeTool,
  renderAction,
  renderAttachment,
  onDismissAction,
  bubbleOptions,
  messageActions,
  parts = [message],
}: {
  message: Message;
  parts?: Message[];
  plain: boolean;
  running: boolean;
  detailMode: DetailMode;
  dense: boolean;
  elapsedAfter: number | undefined;
  expandable: boolean;
  texts: ChatTexts;
  toolArgumentsText: (tool: ToolInfo) => string;
  describeTool: DescribeTool | undefined;
  renderAction?: (action: PendingAction, text: string) => ReactNode | undefined;
  renderAttachment?: (attachment: ChatAttachment, message: Message) => ReactNode | undefined;
  onDismissAction?: (actionId: string) => void;
  bubbleOptions?: BubbleOptions;
  messageActions?: MessageActionsOptions;
}) {
  const stepSpacing = dense ? denseStepClasses : stepClasses;
  const textRef = useRef<HTMLDivElement>(null);
  const partsRef = useRef<HTMLDivElement>(null);

  if (message.role === "thinking" || (message.role === "tool" && message.tool)) {
    if (detailMode === "compact") {
      return <TraceLine className={stepSpacing} describeTool={describeTool} elapsedAfter={elapsedAfter} expandable={expandable} message={message} texts={texts} toolArgumentsText={toolArgumentsText} />;
    }
    const thinking = message.role === "thinking";
    const tool = message.tool;
    const description = describeStep(message, describeTool);
    const icon = <StepIcon className={traceIconClasses} description={description} errorClassName={traceErrorIconClasses} message={message} size={12} />;
    const line = (
      <>
        {description?.label ?? message.text}
        {tool && tool.result === undefined && <span className={traceRunningClasses}>{texts.toolRunning}</span>}
        <ToolElapsed after={elapsedAfter} message={message} texts={texts} />
      </>
    );
    return (
      <div className={cn(traceClasses, stepSpacing)} data-kind={thinking ? "thinking" : "tool"} data-step="detail">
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
    return (
      <div className={stepSpacing}>
        <ActionContent action={message.action} onDismissAction={onDismissAction} renderAction={renderAction} text={message.text} texts={texts} />
      </div>
    );
  }

  if (message.role === "system") {
    return (
      <div className={cn(stepSpacing, "qsl:border-l-2 qsl:border-destructive/50 qsl:pl-3 qsl:text-small qsl:text-muted-foreground")} data-message="system">
        <Markdown text={message.text} />
        <MessageAttachments message={message} renderAttachment={renderAttachment} texts={texts} />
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
    <div data-chat="message-text" ref={ref}><MessageMarkdown message={part} running={running} /></div>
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
    <div className={cn(stepSpacing, "qsl:group/message qsl:relative qsl:w-full qsl:text-foreground")} data-message="answer" data-parts={parts.length}>
      {senderLabel}
      <div className="qsl:flex qsl:flex-col qsl:gap-[var(--qsl-chat-answer-part-gap,0.75em)]" data-chat="answer-parts" ref={partsRef}>
        {parts.map((part) => <div data-chat="answer-part" data-chat-text-cursor={cursorOf(part)} key={part.key}>{body(part)}</div>)}
      </div>
      <MessageActions contentRef={partsRef} message={{ ...message, text: parts.map((part) => part.text.trim()).filter(Boolean).join("\n\n") }}
        options={messageActions} side={side} texts={texts} />
    </div>
  );
  if (!useBubble) return (
    <div data-chat-text-cursor={cursor} className={cn(stepSpacing, "qsl:group/message qsl:relative qsl:w-full qsl:text-foreground")} data-message="answer">
      {content}
      <MessageActions contentRef={textRef} message={message} options={messageActions} side={side} texts={texts} />
    </div>
  );
  const fullBackground = message.role === "user" && bubbleOptions?.userBackgroundFullWidth === true;
  const surfaceClasses = message.bubble
    ? "qsl:rounded-lg"
    : "qsl:rounded-[var(--qsl-bubble-radius,10px)] qsl:border qsl:border-border qsl:bg-secondary qsl:in-data-[tone=material]:rounded-[var(--qsl-bubble-radius,9px)] qsl:in-data-[tone=material]:border-glass-edge/20 qsl:in-data-[tone=material]:bg-primary/15";
  return <div className={cn(stepSpacing, "qsl:group/message")}>
    <div data-chat-text-cursor={cursor} className={cn("qsl:relative qsl:flex", side === "end" ? "qsl:justify-end" : "qsl:justify-start")}
      data-message={message.role === "user" && !message.bubble && variant === "default" ? "user" : "bubble"} data-side={side} data-background-width={fullBackground ? "full" : "content"}>
      {fullBackground && <div aria-hidden="true" className={cn("qsl:pointer-events-none qsl:absolute qsl:inset-0", surfaceClasses)} data-chat="bubble-background" style={{ background: message.bubble?.color }} />}
      <div className={cn(bubbleBodyClasses, !fullBackground && surfaceClasses, fullBackground && !message.bubble && "qsl:border qsl:border-transparent", message.bubble
        ? "qsl:text-white qsl:[--qsl-scroll-cover:var(--qsl-primary)]"
        : "qsl:text-foreground qsl:[--qsl-scroll-cover:var(--qsl-secondary)]")}
        data-chat="bubble-content"
        data-tone={message.bubble ? "on-color" : undefined}
        style={{ background: fullBackground ? undefined : message.bubble?.color, maxWidth: bubbleOptions?.maxWidth }}>
        {content}
      </div>
    </div>
    <MessageActions contentRef={textRef} message={message} options={messageActions} side={side} texts={texts} />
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
                  title={attachment.name}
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
                <small>{formatAttachmentSize(attachment.size)}</small>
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
