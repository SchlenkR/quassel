import { createRef, memo, useLayoutEffect, useMemo, useRef, type ComponentProps, type ReactNode, type Ref } from "react";
import { createRoot } from "react-dom/client";
import { ChatInputToolbar, type ChatInputHandle } from "./ChatInputToolbar";
import { ChatMessages } from "./ChatMessages";
import { ChatPanel } from "./ChatPanel";
import type { DecorationPlace } from "./PartyMessage";
import type { ChatAttachment, ChatAttachmentInput, ChatAuthor, ChatCard, ChatEvent, ChatThread, Message, PendingAction, ToolInfo } from "./events";
import { applyEvent } from "./events";
import type { ActionDescription, ChatBarEntry, CodeBlockOptions, MessageAction, MessageActionsOptions, ToolDescription } from "./options";
import { QuasselProvider } from "./QuasselProvider";
import type { ChatTexts } from "./texts";
import type { ChatTurn } from "./types";

export { applyEvent } from "./events";
export type { ChatEvent, Message } from "./events";
export { defaultTexts, englishTexts, germanTexts, type ChatTexts } from "./texts";
export { activityScenes, defaultActivityScenes } from "./working/scenes";
export type { ActivityScene } from "./working/kit";
export type { Pen as ActivityPen, Point as ActivityPoint } from "./working/pen";

/** The stylesheet, inlined by the package build. */
declare const QUASSEL_CSS: string | undefined;

/** What a host returns for its own content: a DOM node, text or nothing. `undefined` keeps quassel's default. */
export type EmbedContent = Node | string | null | undefined;

type Transcript = ComponentProps<typeof ChatMessages>;
type Composer = ComponentProps<typeof ChatInputToolbar>;
type Panel = ComponentProps<typeof ChatPanel>;
type WithNodeIcon<T> = Omit<T, "icon"> & { icon?: EmbedContent };

export interface EmbedOptions extends
  Pick<Transcript,
    | "owner" | "detailMode" | "transcriptMode" | "running" | "activityScenes" | "stepsExpandable" | "groupsExpandable" | "toolArgumentsText"
    | "onDismissAction" | "onLinkClick" | "showTimestamps" | "announce" | "scrollerRef" | "jumpToEndThreshold" | "timestampOptions"
    | "bubbleOptions" | "toolElapsedThreshold" | "layout" | "currentUserId" | "isHighlighted" | "unreadFromKey" | "threadParentKey"
    | "groupWithin" | "activeThreadKey" | "onOpenThread" | "onToggleReaction" | "reactionChoices">,
  Pick<Panel, "maxWidth" | "horizontalPadding" | "appearance" | "scrollOnSend"> {
  messages?: Message[];
  texts?: Partial<ChatTexts>;
  /** Without it the chat has no input. */
  onSend?: (text: string, attachments?: ChatAttachmentInput[]) => void | Promise<void>;
  onStop?: () => void;
  /** Settings of the input, e.g. `{ layout: "pill", rows: 1 }`. */
  composer?: Omit<Composer, "onSend" | "onStop" | "running" | "texts" | "handleRef" | "toolbarLeft" | "toolbarRight" | "replaceInput" | "actions"> & {
    toolbarLeft?: EmbedContent;
    toolbarRight?: EmbedContent;
    replaceInput?: EmbedContent;
  };
  bar?: readonly (Omit<ChatBarEntry, "icon" | "content"> & { icon?: EmbedContent; content: EmbedContent })[];
  messageActions?: Omit<MessageActionsOptions, "custom"> & { custom?: (message: Message) => readonly WithNodeIcon<MessageAction>[] };
  codeBlockOptions?: Omit<CodeBlockOptions, "renderers"> & {
    renderers?: Readonly<Record<string, (block: { language: string; text: string; complete: boolean }) => EmbedContent>>;
  };
  /** Own status row while running; `false` removes it. */
  working?: EmbedContent | false;
  emptyState?: EmbedContent;
  before?: EmbedContent;
  describeTool?: (tool: ToolInfo) => WithNodeIcon<ToolDescription> | undefined;
  describeAction?: (action: PendingAction, text: string) => WithNodeIcon<ActionDescription> | undefined;
  /** Render functions run once per item and again when the item changes, so a node keeps its state. */
  renderTool?: (tool: ToolInfo) => EmbedContent;
  renderAction?: (action: PendingAction, text: string) => EmbedContent;
  renderCard?: (card: ChatCard, message: Message) => EmbedContent;
  renderAttachment?: (attachment: ChatAttachment, message: Message) => EmbedContent;
  renderAvatar?: (author: ChatAuthor, message: Message) => EmbedContent;
  renderReaction?: (key: string) => EmbedContent;
  renderSystemIcon?: (message: Message) => EmbedContent;
  renderThreadSummary?: (message: Message, thread: ChatThread) => EmbedContent;
  renderMessageDecorations?: (message: Message, place: DecorationPlace) => EmbedContent;
  renderTurnSummary?: (turn: ChatTurn) => EmbedContent;
  /** Popovers and dialogs open in here; default: document.body. */
  portalContainer?: HTMLElement;
  /** `false` when the page loads `chat.css` itself. */
  injectStyles?: boolean;
}

export interface EmbeddedChat {
  readonly messages: Message[];
  /** Changes the given options and keeps the others. */
  update: (options: Partial<EmbedOptions>) => void;
  /** Applies one event of the agent to the messages; `status` also sets `running`. */
  dispatch: (event: ChatEvent) => void;
  /** Replaces the draft of the input. */
  insert: (text: string) => void;
  focus: () => void;
  unmount: () => void;
}

const nodeLists = new WeakMap<Node, readonly Node[]>();

/** The same list for the same content, also after a fragment has given its children away. */
function nodesOf(content: Node): readonly Node[] {
  const nodes = nodeLists.get(content) ?? (content instanceof DocumentFragment ? [...content.childNodes] : [content]);
  nodeLists.set(content, nodes);
  return nodes;
}

const NodeSlot = memo(function NodeSlot({ nodes, copy }: { nodes: readonly Node[]; copy: boolean }) {
  const slot = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    slot.current?.replaceChildren(...copy ? nodes.map((node) => node.cloneNode(true)) : nodes);
  }, [nodes, copy]);
  return <span data-chat="slot" ref={slot} style={{ display: "contents" }} />;
});

const toReact = (content: EmbedContent, copy = false): ReactNode =>
  content instanceof Node ? <NodeSlot copy={copy} nodes={nodesOf(content)} /> : content;

function Fence({ render, language, text, complete }: { render: () => EmbedContent; language: string; text: string; complete: boolean }) {
  return useMemo(() => toReact(render()), [language, text, complete]);
}

interface CacheKey {
  /** The content lives as long as this object. */
  item: object;
  /** Separates several contents of one item. */
  place?: string;
  /** The content is built again when one of these changes. */
  inputs?: readonly unknown[];
}

/** React renders often. The cache keeps the node of an item, so an open widget does not lose its state. */
function createContentCache() {
  const items = new WeakMap<object, Map<string, { render: unknown; inputs: readonly unknown[]; content: ReactNode }>>();
  return <Args extends unknown[]>(name: string, render: ((...args: Args) => EmbedContent) | undefined, keyOf: (...args: Args) => CacheKey) =>
    render && ((...args: Args): ReactNode => {
      const { item, place = "", inputs = [] } = keyOf(...args);
      const contents = items.get(item) ?? new Map<string, { render: unknown; inputs: readonly unknown[]; content: ReactNode }>();
      items.set(item, contents);
      const known = contents.get(name + place);
      if (known && known.render === render && known.inputs.length === inputs.length && known.inputs.every((input, index) => input === inputs[index])) return known.content;
      const content = toReact(render(...args));
      contents.set(name + place, { render, inputs, content });
      return content;
    });
}

const withIcon = <T extends object>(description: WithNodeIcon<T> | undefined) =>
  description && { ...description, ...("icon" in description ? { icon: toReact(description.icon, true) } : {}) } as T | undefined;

type ContentCache = ReturnType<typeof createContentCache>;

function EmbeddedView({ options, cache, input }: { options: EmbedOptions; cache: ContentCache; input: Ref<ChatInputHandle> }) {
  const {
    messages = [], running, texts, onSend, onStop, composer = {}, bar, messageActions, codeBlockOptions, working, emptyState, before,
    describeTool, describeAction, renderTool, renderAction, renderCard, renderAttachment, renderAvatar, renderReaction, renderSystemIcon,
    renderThreadSummary, renderMessageDecorations, renderTurnSummary, portalContainer, injectStyles, maxWidth, horizontalPadding, appearance,
    scrollOnSend, ...transcript
  } = options;
  const { toolbarLeft, toolbarRight, replaceInput, ...inputOptions } = composer;
  return (
    <QuasselProvider portalContainer={portalContainer}>
      <ChatPanel
        appearance={appearance}
        bar={bar?.map((entry) => ({ ...entry, icon: toReact(entry.icon), content: toReact(entry.content) }))}
        className="qsl:min-h-0 qsl:flex-1"
        composer={onSend && (
          <ChatInputToolbar
            {...inputOptions}
            handleRef={input}
            onSend={onSend}
            onStop={onStop}
            replaceInput={toReact(replaceInput)}
            running={running}
            texts={texts}
            toolbarLeft={toReact(toolbarLeft)}
            toolbarRight={toReact(toolbarRight)}
          />
        )}
        horizontalPadding={horizontalPadding}
        maxWidth={maxWidth}
        scrollOnSend={scrollOnSend}
        texts={texts}
      >
        <ChatMessages
          {...transcript}
          before={toReact(before)}
          codeBlockOptions={codeBlockOptions && {
            ...codeBlockOptions,
            renderers: codeBlockOptions.renderers && Object.fromEntries(Object.entries(codeBlockOptions.renderers)
              .map(([language, render]) => [language, (block) => <Fence {...block} render={() => render(block)} />])),
          } as CodeBlockOptions | undefined}
          describeAction={describeAction && ((action, text) => withIcon<ActionDescription>(describeAction(action, text)))}
          describeTool={describeTool && ((tool) => withIcon<ToolDescription>(describeTool(tool)))}
          emptyState={toReact(emptyState)}
          messageActions={messageActions && {
            ...messageActions,
            custom: messageActions.custom && ((message) => messageActions.custom!(message).map((action) => withIcon<MessageAction>(action)!)),
          }}
          messages={messages}
          renderAction={cache("action", renderAction, (action, text) => ({ item: action, inputs: [text] }))}
          renderAttachment={cache("attachment", renderAttachment, (attachment, message) => ({ item: attachment, inputs: [message] }))}
          renderAvatar={cache("avatar", renderAvatar, (author, message) => ({ item: message, inputs: [author] }))}
          renderCard={cache("card", renderCard, (card, message) => ({ item: card, inputs: [message] }))}
          renderMessageDecorations={cache("decoration", renderMessageDecorations, (message, place) => ({ item: message, place }))}
          renderReaction={renderReaction && ((key) => toReact(renderReaction(key), true))}
          renderSystemIcon={cache("system", renderSystemIcon, (message) => ({ item: message }))}
          renderThreadSummary={cache("thread", renderThreadSummary, (message, thread) => ({ item: message, inputs: [thread.count, thread.lastReplyAt] }))}
          renderTool={cache("tool", renderTool, (tool) => ({ item: tool }))}
          renderTurnSummary={cache("turn", renderTurnSummary, ({ prompt, messages: replies, steps, running: active }) => ({ item: prompt ?? replies[0] ?? steps, inputs: [active, ...replies, ...steps] }))}
          running={running}
          texts={texts}
          working={working === false ? false : toReact(working)}
        />
      </ChatPanel>
    </QuasselProvider>
  );
}

function addStyles() {
  if (typeof QUASSEL_CSS === "undefined" || document.querySelector("style[data-quassel-styles]")) return;
  const style = document.createElement("style");
  style.dataset.quasselStyles = "";
  style.textContent = QUASSEL_CSS;
  document.head.prepend(style);
}

/** Shows a chat inside `target`, on any page. React is part of the bundle and stays invisible to the host. */
export function mountChat(target: HTMLElement, initial: EmbedOptions = {}): EmbeddedChat {
  if (initial.injectStyles !== false) addStyles();
  const frame = document.createElement("div");
  frame.style.cssText = "display:flex;flex-direction:column;height:100%;min-height:0";
  target.append(frame);
  const root = createRoot(frame);
  const cache = createContentCache();
  const input = createRef<ChatInputHandle>();
  let options = initial;
  const update = (changes: Partial<EmbedOptions>) => {
    options = { ...options, ...changes };
    root.render(<EmbeddedView cache={cache} input={input} options={options} />);
  };
  update({});
  return {
    get messages() {
      return options.messages ?? [];
    },
    update,
    dispatch: (event) => update({
      messages: applyEvent(options.messages ?? [], event),
      ...(event.kind === "status" ? { running: event.running } : {}),
    }),
    insert: (text) => input.current?.insert(text),
    focus: () => input.current?.focus(),
    unmount: () => {
      root.unmount();
      frame.remove();
    },
  };
}

export interface QuasselChatElement extends HTMLElement, Omit<EmbeddedChat, "unmount" | "messages" | "focus"> {
  /** Assigning merges into the current options, like `update`. */
  options: EmbedOptions;
  messages: Message[];
  running: boolean;
}

/**
 * Registers `<quassel-chat>`. The element sends `quassel-send` with `{ text, attachments }` and
 * `quassel-stop` as events; everything else goes through its properties and methods.
 */
export function defineChatElement(name = "quassel-chat"): void {
  if (customElements.get(name)) return;
  customElements.define(name, class extends HTMLElement implements QuasselChatElement {
    #chat: EmbeddedChat | undefined;
    #options: EmbedOptions = {
      onSend: (text, attachments) => { this.dispatchEvent(new CustomEvent("quassel-send", { detail: { text, attachments }, bubbles: true })); },
      onStop: () => { this.dispatchEvent(new CustomEvent("quassel-stop", { bubbles: true })); },
    };

    connectedCallback() {
      if (!this.style.display) this.style.display = "block";
      this.#chat = mountChat(this, this.#options);
    }

    disconnectedCallback() {
      this.#chat?.unmount();
      this.#chat = undefined;
    }

    get options() {
      return this.#options;
    }

    set options(changes: EmbedOptions) {
      this.update(changes);
    }

    get messages() {
      return this.#options.messages ?? [];
    }

    set messages(messages: Message[]) {
      this.update({ messages });
    }

    get running() {
      return this.#options.running ?? false;
    }

    set running(running: boolean) {
      this.update({ running });
    }

    update(changes: Partial<EmbedOptions>) {
      this.#options = { ...this.#options, ...changes };
      this.#chat?.update(changes);
    }

    dispatch(event: ChatEvent) {
      this.update({
        messages: applyEvent(this.messages, event),
        ...(event.kind === "status" ? { running: event.running } : {}),
      });
    }

    insert(text: string) {
      this.#chat?.insert(text);
    }
  });
}

declare global {
  interface HTMLElementTagNameMap {
    "quassel-chat": QuasselChatElement;
  }
}
