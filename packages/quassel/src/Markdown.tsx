import { createContext, isValidElement, ReactNode, useCallback, useContext, useMemo, useRef } from "react";
import { Block, type BlockProps, type Components, defaultRemarkPlugins, type ExtraProps, parseMarkdownIntoBlocks, Streamdown } from "streamdown";
import { CheckIcon, CopyIcon } from "lucide-react";
import { cn } from "./ui/cn";
import { useAllowUrl, useQuasselComponents, useResolveUrl } from "./QuasselProvider";
import type { CodeBlockOptions } from "./options";
import { type ChatTexts, defaultTexts } from "./texts";
import { copyChatText, useChatAction } from "./useChatAction";
import { mentionHrefPrefix, mentionMarkdown } from "./threads";
import type { Message } from "./types";

const mentionClasses = cn(
  "qsl:rounded-[4px] qsl:px-[3px] qsl:font-medium",
  "qsl:bg-[var(--qsl-mention-background,color-mix(in_srgb,var(--qsl-primary)_14%,transparent))] qsl:text-[var(--qsl-mention-foreground,var(--qsl-primary))]",
  "qsl:data-self:bg-[var(--qsl-mention-self-background,color-mix(in_srgb,var(--qsl-warning)_22%,transparent))] qsl:data-self:text-[var(--qsl-mention-self-foreground,inherit)]",
);

export type LinkClickHandler = (href: string, label: string) => boolean;

const LinkClickContext = createContext<LinkClickHandler | undefined>(undefined);
const MentionContext = createContext<string | undefined>(undefined);

/** Marks mentions of this user id as addressed to the reader. */
export function MarkdownMentions({ children, currentUserId }: { children: ReactNode; currentUserId?: string }) {
  return <MentionContext.Provider value={currentUserId}>{children}</MentionContext.Provider>;
}
const CodeBlockContext = createContext<{ options?: CodeBlockOptions; texts: ChatTexts }>({ texts: defaultTexts });

export function MarkdownCodeBlocks({ children, options, texts }: { children: ReactNode; options?: CodeBlockOptions; texts: ChatTexts }) {
  return <CodeBlockContext.Provider value={{ options, texts }}>{children}</CodeBlockContext.Provider>;
}

type MarkdownNode = {
  type: string;
  lang?: string;
  align?: ("left" | "center" | "right" | null)[];
  value?: string;
  position?: NonNullable<ExtraProps["node"]>["position"];
  children?: MarkdownNode[];
  data?: { hProperties?: Record<string, unknown> };
};

function cellText(node: MarkdownNode): string {
  return node.value ?? node.children?.map(cellText).join("") ?? "";
}

const currency = /^([+\-\u2212]?)\s*(?:\p{Sc}|EUR|USD|GBP|CHF|CAD|AUD|JPY|CNY)|(?:\p{Sc}|EUR|USD|GBP|CHF|CAD|AUD|JPY|CNY)$/u;
const amount = /^[+\-\u2212]?\s*(?:\d+|\d{1,3}([.,'\s\u2019])\d{3}(?:\1\d{3})*)(?:[.,]\d+)?$/;

function numericCell(cell?: MarkdownNode): boolean {
  if (!cell) return false;
  const text = cellText(cell).trim().replace(currency, "$1").replace(/%$/, "");
  return amount.test(text.trim());
}

function alignTables() {
  return function visit(node: MarkdownNode) {
    if (node.type !== "table") {
      node.children?.forEach(visit);
      return;
    }
    const rows = node.children?.slice(1);
    if (!rows?.length) return;
    node.align = node.align?.map((align, index) =>
      align ?? (rows.every((row) => numericCell(row.children?.[index])) ? "right" : null));
  };
}

const defaultPlugins = Object.values(defaultRemarkPlugins);
const tablePlugins = [...defaultPlugins, alignTables];

function fencedNodes(node: MarkdownNode): MarkdownNode[] {
  return node.type === "code" && node.lang ? [node] : node.children?.flatMap(fencedNodes) ?? [];
}

function annotateFences(this: { parse: (text: string) => MarkdownNode }, originalSource: string | undefined, last: boolean) {
  return (tree: MarkdownNode, file: { toString(): string }) => {
    const fences = fencedNodes(tree);
    if (!fences.length) return;
    const source = originalSource ?? file.toString();
    const originals = originalSource === undefined ? undefined
      : new Map(fencedNodes(this.parse(originalSource)).map((node) => [node.position?.start.line, node]));
    for (const node of fences) {
      const original = originals?.get(node.position?.start.line) ?? node;
      const text = original.value ?? "";
      node.data ??= {};
      node.data.hProperties = {
        ...node.data.hProperties, fenceLanguage: original.lang, fenceText: text,
        fenceComplete: !last || fenceComplete(source, original.position, text),
      };
    }
  };
}

function useMarkdownPlugins(text: string, source: string | undefined, last: boolean, inferColumns: boolean) {
  return useMemo((): BlockProps["remarkPlugins"] => {
    const plugins = inferColumns && text.includes("|") ? tablePlugins : defaultPlugins;
    if (source === undefined) return plugins;
    return [...plugins, [annotateFences, source === text ? undefined : source, last]];
  }, [text, source, last, inferColumns]);
}

const MarkdownSource = createContext<{ blocks?: readonly string[]; live: boolean }>({ live: false });

function MarkdownBlock(props: BlockProps) {
  const { blocks, live } = useContext(MarkdownSource);
  const { options } = useContext(CodeBlockContext);
  const source = blocks?.[props.index];
  const last = props.index + 1 === blocks?.length;
  // Wait for the end of the table before inferring column alignment.
  const complete = !live || !last || /\n[ \t]*\r?\n$/.test(source ?? "");
  const plugins = useMarkdownPlugins(props.content, options?.renderers ? source : undefined, last, complete);
  return <Block {...props} remarkPlugins={plugins} />;
}

function fenceComplete(source: string, position: MarkdownNode["position"], text: string) {
  if (!position || position.end.offset !== source.length) return true;
  const bodyLines = text ? text.split(/\r\n|\r|\n/).length : 0;
  // A closing fence occupies a source line beyond the parsed code body.
  return position.end.line - position.start.line > bodyLines && /(?:`{3,}|~{3,})[ \t]*$/.test(source);
}

function CodeBlock({ children }: { children?: ReactNode }) {
  const { options, texts } = useContext(CodeBlockContext);
  const { live } = useContext(MarkdownSource);
  const { Button } = useQuasselComponents();
  const code = useRef<HTMLPreElement>(null);
  const action = useChatAction();
  if (options?.renderers && isValidElement<{ fenceLanguage?: string; fenceText: string; fenceComplete: boolean }>(children)) {
    const { fenceLanguage: language, fenceText: text, fenceComplete: complete } = children.props;
    if (language && Object.hasOwn(options.renderers, language)) {
      return options.renderers[language]({ language, text, complete: !live || complete });
    }
  }
  const label = action.status === "done" ? texts.copied : texts.copyCode;
  const block = <pre ref={code} data-chat="code-block"
    className={cn(scrollbar, "qsl:overflow-auto qsl:overscroll-x-contain", options?.maxHeight !== undefined && "qsl:overscroll-y-contain")}
    style={{ maxHeight: options?.maxHeight, whiteSpace: options?.wrap ? "pre-wrap" : undefined, overflowWrap: options?.wrap ? "anywhere" : undefined }}>{children}</pre>;
  if (!options?.showCopyButton) return block;
  return <div className="qsl:relative" data-quassel-code="">
    {block}
    <Button aria-label={label} className="qsl:absolute qsl:top-1 qsl:right-1 qsl:bg-secondary" disabled={action.status === "pending"} size="icon-sm" title={label} variant="ghost"
      onClick={() => { void action.invoke(() => copyChatText(code.current?.textContent ?? "", texts.clipboardUnavailable), texts.actionFailed); }}>
      {action.status === "done" ? <CheckIcon /> : <CopyIcon />}
    </Button>
    {action.error && <p className="qsl:text-small qsl:text-destructive" role="alert">{action.error}</p>}
  </div>;
}

export function MarkdownLinks({ children, onLinkClick }: { children: ReactNode; onLinkClick?: LinkClickHandler }) {
  return <LinkClickContext.Provider value={onLinkClick}>{children}</LinkClickContext.Provider>;
}

function MarkdownLink({ href, children }: { href?: string; children?: ReactNode }) {
  const onLinkClick = useContext(LinkClickContext);
  const currentUserId = useContext(MentionContext);
  if (href?.startsWith(mentionHrefPrefix)) {
    const id = decodeURIComponent(href.slice(mentionHrefPrefix.length));
    return <span className={mentionClasses} data-chat="mention" data-mention-id={id} data-self={id === currentUserId || undefined}>{children}</span>;
  }
  if (!href || href === "streamdown:incomplete-link") {
    return <span>{children}</span>;
  }
  return (
    <a
      href={href}
      onClick={(event) => {
        if (href && onLinkClick?.(href, event.currentTarget.textContent ?? "")) {
          event.preventDefault();
        }
      }}
      rel="noreferrer"
      target="_blank"
    >
      {children}
    </a>
  );
}

// Horizontal scrollbars stay visible - otherwise the overflow cannot be found.
const scrollbar = "qsl:[scrollbar-width:thin] qsl:[&::-webkit-scrollbar]:block qsl:[&::-webkit-scrollbar]:h-2 qsl:[&::-webkit-scrollbar-thumb]:rounded-full qsl:[&::-webkit-scrollbar-thumb]:bg-border";

// The cover strips hide the cut at the edge; --qsl-scroll-cover comes from the surrounding bubble.
const scrollCover = "qsl:bg-[linear-gradient(to_right,var(--qsl-scroll-cover,var(--qsl-background))_50%,transparent)_left/20px_100%_no-repeat_local,linear-gradient(to_left,var(--qsl-scroll-cover,var(--qsl-background))_50%,transparent)_right/20px_100%_no-repeat_local,linear-gradient(to_right,#00000047,transparent)_left/14px_100%_no-repeat_scroll,linear-gradient(to_left,#00000047,transparent)_right/14px_100%_no-repeat_scroll]";

const components: Components = {
  h1: ({ children }) => <h1>{children}</h1>,
  h2: ({ children }) => <h2>{children}</h2>,
  h3: ({ children }) => <h3>{children}</h3>,
  h4: ({ children }) => <h4>{children}</h4>,
  h5: ({ children }) => <h5>{children}</h5>,
  h6: ({ children }) => <h6>{children}</h6>,
  p: ({ children }) => <p>{children}</p>,
  ul: ({ children }) => <ul>{children}</ul>,
  ol: ({ children }) => <ol>{children}</ol>,
  li: ({ children }) => <li>{children}</li>,
  hr: () => <hr />,
  img: ({ src, alt }) => <img alt={alt} className="qsl:h-auto qsl:max-w-full" src={typeof src === "string" ? src : undefined} />,
  blockquote: ({ children }) => (
    <blockquote>{children}</blockquote>
  ),
  strong: ({ children }) => <strong>{children}</strong>,
  em: ({ children }) => <em>{children}</em>,
  a: ({ href, children }) => <MarkdownLink href={href}>{children}</MarkdownLink>,
  pre: ({ children }) => <CodeBlock>{children}</CodeBlock>,
  code: ({ children, className }) => (
    <code className={className}>{children}</code>
  ),
  table: ({ children }) => (
    <div className={cn(scrollbar, scrollCover, "qsl:max-w-full qsl:overflow-x-auto qsl:overscroll-x-contain")} data-quassel-table="">
      <table className="qsl:w-full qsl:border-collapse">{children}</table>
    </div>
  ),
  thead: ({ children }) => <thead>{children}</thead>,
  tbody: ({ children }) => <tbody>{children}</tbody>,
  tr: ({ children }) => <tr>{children}</tr>,
  th: ({ children, style }) => <th style={style}>{children}</th>,
  td: ({ children, style }) => <td style={style}>{children}</td>,
};

function transformUrl(url: string, allowUrl?: (url: string) => boolean, resolveUrl?: (url: string) => string) {
  const resolved = resolveUrl ? resolveUrl(url) : url;
  if (allowUrl?.(resolved)) return resolved;
  const scheme = /^[^/?#]*:/.exec(resolved);
  return !scheme || /^(https?|mailto|tel|ftp|irc|ircs|xmpp):$/i.test(scheme[0]) ? resolved : "";
}

export function Markdown({ text, streaming = false }: { text: string; streaming?: boolean }) {
  return <MarkdownContent text={text} source={text} streaming={streaming} live={streaming} />;
}

export function MessageMarkdown({ message, running, multiParty = false }: { message: Message; running: boolean; multiParty?: boolean }) {
  const open = message.role === "assistant" && !message.closed;
  return <MarkdownContent text={multiParty ? mentionMarkdown(message.text, message.mentions) : message.text}
    source={message.text} streaming={!multiParty && open} live={running && open} caret={running && open} />;
}

function MarkdownContent({ text, source, streaming, live, caret }: { text: string; source: string; streaming: boolean; live: boolean; caret?: boolean }) {
  const { options } = useContext(CodeBlockContext);
  const custom = options?.renderers !== undefined;
  const split = streaming && (custom || (live && source.includes("|")));
  const blocks = useMemo(() => split ? parseMarkdownIntoBlocks(source) : undefined, [split, source]);
  const parseBlocks = useCallback((value: string) => value === source && blocks ? blocks : parseMarkdownIntoBlocks(value), [blocks, source]);
  const staticPlugins = useMarkdownPlugins(text, !streaming && custom ? source : undefined, true, !streaming && !live);
  const allowUrl = useAllowUrl();
  const resolveUrl = useResolveUrl();
  const urlTransform = useCallback((url: string) => transformUrl(url, allowUrl, resolveUrl), [allowUrl, resolveUrl]);
  return (
    <div data-quassel="" data-quassel-markdown="" data-streaming={caret || undefined}>
    <MarkdownSource.Provider value={{ blocks, live }}><Streamdown
      key={custom ? "custom" : "default"}
      BlockComponent={MarkdownBlock}
      remarkPlugins={staticPlugins}
      prefix="qsl"
      mode={streaming ? "streaming" : "static"}
      isAnimating={streaming || live}
      parseMarkdownIntoBlocksFn={parseBlocks}
      parseIncompleteMarkdown={streaming}
      components={components}
      controls={false}
      rehypePlugins={[]}
      urlTransform={urlTransform}
      skipHtml
    >
      {text}
    </Streamdown></MarkdownSource.Provider>
    </div>
  );
}

/** The same syntax as the renderer, as plain text without markup, e.g. for screen reader announcements. */
export function markdownPlainText(text: string): string {
  return text
    .split("\n")
    .filter((line) => !/^\s*```\w*\s*$/.test(line) && !isTableDivider(line))
    .map((line) => (line.trim().startsWith("|") ? splitTableRow(line).join(", ") : line)
      .replace(/^(#{1,6})\s+/, "")
      .replace(/^\s*>\s?/, "")
      .replace(/^\s*([-*+]|\d+[.)])\s+/, "")
      .replace(/!?\[([^\]]*)\]\(([^)]+)\)|\*\*([^*]+)\*\*|__([^_]+)__|\*([^*]+)\*|`([^`]+)`/g, (_, link, _href, bold, boldUnderscore, italic, code) => link ?? bold ?? boldUnderscore ?? italic ?? code)
      .trim())
    .filter((line) => line !== "")
    .join("\n");
}

function splitTableRow(line: string): string[] {
  let row = line.trim();
  if (row.startsWith("|")) {
    row = row.slice(1);
  }
  if (row.endsWith("|")) {
    row = row.slice(0, -1);
  }
  return row.split("|").map((cell) => cell.trim());
}

function isTableDivider(line: string): boolean {
  return /^\s*\|?\s*:?-{1,}:?\s*(\|\s*:?-{1,}:?\s*)*\|?\s*$/.test(line) && line.includes("-");
}
