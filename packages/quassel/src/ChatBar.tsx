import { ChevronDownIcon, ChevronUpIcon, XIcon } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ChatBarEntryContext } from "./ChatBarContext";
import type { ChatBarEntry } from "./options";
import { useQuasselComponents } from "./QuasselProvider";
import { defaultTexts, fillText, type ChatTexts } from "./texts";
import { cn } from "./ui/cn";

/** An entry by id, "list" = the list of the entries that do not fit, undefined = nothing open. */
export type ChatBarOpen = { readonly entry: string } | "list" | undefined;

const entryMinWidth = 128;
const moreWidth = 56;

const entryClasses = "qsl:flex qsl:min-w-0 qsl:flex-[1_1_0] qsl:cursor-pointer qsl:items-center qsl:gap-[8px] qsl:pr-[10px] qsl:pl-[12px] qsl:text-left qsl:not-first:border-l qsl:border-border-soft qsl:transition-colors qsl:outline-none qsl:hover:bg-foreground/5 qsl:aria-expanded:bg-secondary qsl:data-[selected=true]:bg-secondary qsl:focus-visible:bg-secondary qsl:focus-visible:ring-2 qsl:focus-visible:ring-ring qsl:focus-visible:ring-inset";
const listItemClasses = "qsl:flex qsl:h-[28px] qsl:text-small qsl:w-full qsl:cursor-pointer qsl:items-center qsl:gap-[8px] qsl:rounded-md qsl:px-[6px] qsl:text-left qsl:outline-none qsl:hover:bg-secondary qsl:focus-visible:bg-secondary";
const iconClasses = "qsl:flex qsl:flex-none qsl:[&>svg]:size-[14px]";

export function sortedBarEntries(entries: readonly ChatBarEntry[]): readonly ChatBarEntry[] {
  const ids = new Set<string>();
  for (const entry of entries) {
    if (ids.has(entry.id)) throw new Error(`Two input bar entries have the id ${entry.id}`);
    ids.add(entry.id);
  }
  return [...entries].sort((left, right) =>
    Number(right.attention === true) - Number(left.attention === true) || (left.order ?? 0) - (right.order ?? 0));
}

/** How many entries get a place of their own in a row of this width; the rest goes behind "+ N". An unknown width shows all. */
export function barVisibleCount(width: number, count: number): number {
  if (width <= 0 || count * entryMinWidth <= width) return count;
  return Math.max(1, Math.floor((width - moreWidth) / entryMinWidth));
}

/** The open entry; an entry that waits for the user opens itself once when it appears. */
export function useBarOpen(entries: readonly ChatBarEntry[]) {
  const [open, setOpen] = useState<ChatBarOpen>();
  const [attended, setAttended] = useState<readonly string[]>([]);
  const attention = entries.filter((entry) => entry.attention).map((entry) => entry.id);
  const fresh = attention.find((id) => !attended.includes(id));
  const kept = open === "list" || (open !== undefined && entries.some((entry) => entry.id === open.entry)) ? open : undefined;
  const next = fresh === undefined ? kept : { entry: fresh };
  if (fresh !== undefined || attended.some((id) => !attention.includes(id))) setAttended(attention);
  if (next !== open) setOpen(next);
  return { open: next, setOpen } as const;
}

export function ChatBar({
  entries,
  open,
  onOpenChange,
  texts,
}: {
  entries: readonly ChatBarEntry[];
  open: ChatBarOpen;
  onOpenChange: (open: ChatBarOpen) => void;
  texts?: Partial<ChatTexts>;
}) {
  const { Button } = useQuasselComponents();
  const allTexts = { ...defaultTexts, ...texts };
  const baseId = useId();
  const frame = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const more = useRef<HTMLButtonElement>(null);
  const [width, setWidth] = useState(0);

  useLayoutEffect(() => {
    const element = track.current;
    if (!element) return;
    const measure = () => setWidth(element.clientWidth);
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    measure();
    return () => observer.disconnect();
  }, []);

  const visible = barVisibleCount(width, entries.length);
  const shown = entries.slice(0, visible);
  const hidden = entries.slice(visible);
  const openIndex = open === undefined || open === "list" ? -1 : entries.findIndex((entry) => entry.id === open.entry);
  const listOpen = open === "list" && hidden.length > 0;
  const hiddenOpen = openIndex >= visible;
  const expanded = openIndex >= 0 || listOpen;
  const attention = entries.some((entry) => entry.attention);
  const entryId = (index: number) => `${baseId}-entry-${index}`;
  const panelId = (index: number) => `${baseId}-panel-${index}`;

  useEffect(() => {
    const panel = frame.current?.closest<HTMLElement>("[data-chat=panel]");
    if (!panel || !expanded) return;
    const close = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || event.isComposing) return;
      const focused = frame.current?.contains(document.activeElement) ?? false;
      const opener = frame.current?.querySelector<HTMLElement>("[data-opener=true]");
      onOpenChange(undefined);
      if (focused) opener?.focus();
    };
    panel.addEventListener("keydown", close);
    return () => panel.removeEventListener("keydown", close);
  }, [expanded, onOpenChange]);

  return (
    <div
      aria-label={allTexts.bar}
      className="qsl:mx-[8px] qsl:flex qsl:flex-col qsl:overflow-hidden qsl:rounded-t-[var(--qsl-bar-radius,12px)] qsl:border qsl:border-b-0 qsl:border-border qsl:bg-card qsl:text-body qsl:text-foreground qsl:data-[attention=true]:border-primary"
      data-attention={attention}
      data-chat="bar"
      data-open={expanded}
      ref={frame}
      role="group"
    >
      <div
        className="qsl:max-h-[calc(var(--qsl-panel-height,100dvh)_/_2)] qsl:overflow-y-auto qsl:overscroll-contain qsl:border-b qsl:border-border-soft"
        data-bar="content"
        hidden={!expanded}
      >
        {entries.map((entry, index) => (
          <BarPanel
            dismissLabel={allTexts.dismissAction}
            entry={entry}
            id={panelId(index)}
            key={entry.id}
            labelledBy={entryId(index)}
            open={openIndex === index}
          />
        ))}
        {listOpen && (
          <ul className="qsl:flex qsl:flex-col qsl:p-[6px] qsl:text-small" data-bar="list">
            {hidden.map((entry) => (
              <li key={entry.id}>
                <button className={listItemClasses} data-attention={entry.attention === true} data-bar="list-entry" onClick={() => { onOpenChange({ entry: entry.id }); more.current?.focus(); }} type="button">
                  {entry.icon && <span aria-hidden className={cn(iconClasses, entry.attention && "qsl:text-primary")}>{entry.icon}</span>}
                  <span className={cn("qsl:min-w-0 qsl:truncate qsl:font-semibold", entry.attention && "qsl:text-primary")} data-bar="label">{entry.label}</span>
                  {entry.count !== undefined && <span className="qsl:flex-none qsl:tabular-nums qsl:text-muted-foreground" data-bar="count">{entry.count}</span>}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="qsl:flex qsl:h-[32px] qsl:min-w-0 qsl:text-small" data-bar="row">
        <div className="qsl:flex qsl:min-w-0 qsl:flex-1" data-bar="entries" ref={track}>
          {shown.map((entry, index) => (
            <button
              aria-controls={panelId(index)}
              aria-expanded={openIndex === index}
              className={cn(entryClasses, "qsl:@container/entry")}
              data-attention={entry.attention === true}
              data-bar="entry"
              data-entry={entry.id}
              data-opener={openIndex === index}
              id={entryId(index)}
              key={entry.id}
              onClick={() => onOpenChange(openIndex === index ? undefined : { entry: entry.id })}
              type="button"
            >
              {entry.icon && <span aria-hidden className={cn(iconClasses, entry.attention && "qsl:text-primary")}>{entry.icon}</span>}
              <span className={cn("qsl:min-w-0 qsl:truncate qsl:font-semibold", entry.attention && "qsl:text-primary")} data-bar="label">{entry.label}</span>
              {entry.count !== undefined && <span className="qsl:flex-none qsl:tabular-nums qsl:text-muted-foreground" data-bar="count">{entry.count}</span>}
              {entry.summary && openIndex !== index && <span className="qsl:min-w-0 qsl:flex-1 qsl:truncate qsl:text-muted-foreground qsl:@max-[176px]/entry:hidden" data-bar="summary">{entry.summary}</span>}
            </button>
          ))}
          {hidden.length > 0 && (
            <button
              aria-expanded={listOpen}
              aria-label={fillText(allTexts.barMoreLabel, { count: hidden.length })}
              className={cn(entryClasses, "qsl:flex-none qsl:justify-center qsl:px-[12px]", hidden.some((entry) => entry.attention) && "qsl:text-primary")}
              data-attention={hidden.some((entry) => entry.attention)}
              data-bar="more"
              data-opener={listOpen || hiddenOpen}
              data-selected={hiddenOpen}
              onClick={() => onOpenChange(listOpen ? undefined : "list")}
              ref={more}
              type="button"
            >
              <span className="qsl:font-semibold qsl:tabular-nums">{fillText(allTexts.barMore, { count: hidden.length })}</span>
            </button>
          )}
        </div>
        <Button
          aria-label={expanded ? allTexts.barCollapse : allTexts.barExpand}
          className="qsl:mr-[6px] qsl:self-center"
          onClick={() => onOpenChange(expanded ? undefined : { entry: entries[0].id })}
          size="icon-xs"
          variant="ghost"
        >
          {expanded ? <ChevronDownIcon /> : <ChevronUpIcon />}
        </Button>
      </div>
    </div>
  );
}

function BarPanel({ entry, id, labelledBy, open, dismissLabel }: {
  entry: ChatBarEntry;
  id: string;
  labelledBy: string;
  open: boolean;
  dismissLabel: string;
}) {
  const { Button } = useQuasselComponents();
  const state = useMemo(() => ({ open }), [open]);
  const headline = entry.summaryInHead === false ? undefined : entry.summary;
  const head = Boolean(headline) || entry.onDismiss !== undefined;
  return (
    <ChatBarEntryContext.Provider value={state}>
      <div aria-labelledby={labelledBy} data-bar="panel" hidden={!open} id={id} role="region">
        {head && (
          <div className="qsl:flex qsl:h-[32px] qsl:items-center qsl:gap-[8px] qsl:pr-[6px] qsl:pl-[12px] qsl:text-small" data-bar="head">
            <span className="qsl:min-w-0 qsl:flex-1 qsl:truncate qsl:text-muted-foreground">{headline}</span>
            {entry.onDismiss && (
              <Button aria-label={entry.dismissLabel ?? dismissLabel} onClick={entry.onDismiss} size="icon-xs" variant="ghost">
                <XIcon />
              </Button>
            )}
          </div>
        )}
        <div className={cn("qsl:px-[12px] qsl:pb-[12px]", !head && "qsl:pt-[8px]")} data-bar="body">{entry.content}</div>
      </div>
    </ChatBarEntryContext.Provider>
  );
}
