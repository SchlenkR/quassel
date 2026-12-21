import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type Ref } from "react";
import { cn } from "./ui/cn";
import { ChatSendContext, createChatSendScope } from "./ChatSendContext";
import { ChatBar, sortedBarEntries, useBarOpen } from "./ChatBar";
import { ChatBarContext, type ChatBarScope } from "./ChatBarContext";
import { appearanceStyle, type ChatAppearance, type ChatBarEntry } from "./options";
import type { ChatTexts } from "./texts";

/**
 * Transcript with an overlaid composer. The frame measures the composer itself and gives the
 * transcript the footer space it needs, so no host has to set inner dimensions.
 */
export function ChatPanel({
  children,
  composer,
  className,
  nodeRef,
  maxWidth,
  horizontalPadding,
  appearance,
  scrollOnSend = false,
  bar,
  texts,
}: {
  children: ReactNode;
  /** The composer; it lies over the transcript, not below it. */
  composer?: ReactNode;
  className?: string;
  nodeRef?: Ref<HTMLDivElement>;
  maxWidth?: CSSProperties["maxWidth"];
  horizontalPadding?: CSSProperties["paddingInline"];
  appearance?: ChatAppearance;
  scrollOnSend?: boolean;
  /** Entries of the bar on the composer; open actions of ChatMessages join them. Needs a composer. */
  bar?: readonly ChatBarEntry[];
  texts?: Partial<ChatTexts>;
}) {
  const root = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLDivElement>(null);
  const hasComposer = composer !== undefined;
  const [registered, setRegistered] = useState<ReadonlyMap<string, readonly ChatBarEntry[]>>(() => new Map());
  const entries = useMemo(() => sortedBarEntries([...(hasComposer ? bar ?? [] : []), ...[...registered.values()].flat()]), [hasComposer, bar, registered]);
  const barOpen = useBarOpen(entries);
  const register = useCallback((source: string, next: readonly ChatBarEntry[]) =>
    setRegistered((current) => current.get(source) === next ? current : new Map(current).set(source, next)), []);
  const unregister = useCallback((source: string) => setRegistered((current) => {
    if (!current.has(source)) return current;
    const next = new Map(current);
    next.delete(source);
    return next;
  }), []);
  const active = entries.length > 0;
  const scope = useMemo<ChatBarScope | undefined>(() => hasComposer ? { active, register, unregister } : undefined, [hasComposer, active, register, unregister]);
  const scrollOnSendRef = useRef(scrollOnSend);
  const [sendScope] = useState(() => createChatSendScope(scrollOnSendRef));
  useLayoutEffect(() => { scrollOnSendRef.current = scrollOnSend; }, [scrollOnSend]);

  useEffect(() => {
    const element = composerRef.current;
    const frame = root.current;
    if (!element || !frame) {
      return;
    }
    const measure = () => {
      frame.style.setProperty("--qsl-composer-height", `${element.offsetHeight}px`);
      frame.style.setProperty("--qsl-panel-height", `${frame.offsetHeight}px`);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    observer.observe(frame);
    measure();
    return () => {
      observer.disconnect();
      frame.style.removeProperty("--qsl-composer-height");
      frame.style.removeProperty("--qsl-panel-height");
    };
  }, [hasComposer]);

  return (
    <ChatSendContext.Provider value={sendScope}>
    <ChatBarContext.Provider value={scope}>
    <div
      className={cn("qsl:@container/chat qsl:relative qsl:flex qsl:min-h-0 qsl:min-w-0 qsl:flex-col qsl:overflow-hidden", className)}
      data-chat="panel"
      data-quassel=""
      style={{
        ...appearanceStyle(appearance),
        "--qsl-chat-content-max-width": typeof maxWidth === "number" ? `${maxWidth}px` : maxWidth,
        "--qsl-chat-horizontal-padding": typeof horizontalPadding === "number" ? `${horizontalPadding}px` : horizontalPadding,
      } as CSSProperties}
      ref={(element) => {
        root.current = element;
        if (typeof nodeRef === "function") {
          nodeRef(element);
        } else if (nodeRef) {
          nodeRef.current = element;
        }
      }}
    >
      {children}
      {hasComposer && (
        <div className="qsl:absolute qsl:inset-x-0 qsl:bottom-0 qsl:z-[5] qsl:chat-inset qsl:px-[var(--qsl-chat-inset)] qsl:pb-3.5 qsl:*:mx-auto qsl:*:max-w-[var(--qsl-chat-content-max-width,none)]" data-chat="composer" ref={composerRef}>
          {active && <div><ChatBar entries={entries} onOpenChange={barOpen.setOpen} open={barOpen.open} texts={texts} /></div>}
          {composer}
        </div>
      )}
    </div>
    </ChatBarContext.Provider>
    </ChatSendContext.Provider>
  );
}
