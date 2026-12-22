import { window } from "./dom";
import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { act, createElement, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { ChatMessages, ChatPanel, useChatBarEntry, type ChatBarEntry, type Message } from "../src/index";

class FakeObserver {
  static readonly all = new Set<FakeObserver>();
  constructor(readonly callback: () => void) {
    FakeObserver.all.add(this);
  }
  observe() {}
  unobserve() {}
  disconnect() {
    FakeObserver.all.delete(this);
  }
}

const nativeObserver = globalThis.ResizeObserver;
const user: Message = { key: "u", role: "user", text: "Prepare the release notes.", closed: true };

let root: Root;
let container: HTMLElement;

beforeEach(() => {
  Object.defineProperty(globalThis, "ResizeObserver", { value: FakeObserver, configurable: true, writable: true });
  container = window.document.createElement("div") as unknown as HTMLElement;
  window.document.body.appendChild(container as never);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  FakeObserver.all.clear();
  Object.defineProperty(globalThis, "ResizeObserver", { value: nativeObserver, configurable: true, writable: true });
});

const entry = (id: string, extra: Partial<ChatBarEntry> = {}): ChatBarEntry =>
  ({ id, label: id.toUpperCase(), content: createElement("p", { "data-testid": id }, `${id} content`), ...extra });

const input = createElement("textarea", { "data-testid": "input" });
const show = (bar: readonly ChatBarEntry[] | undefined, messages: Message[] = [user], composer = input) =>
  act(() => root.render(createElement(ChatPanel, { bar, composer, children: createElement(ChatMessages, { messages, announce: false }) })));

const bar = () => container.querySelector<HTMLElement>("[data-chat=bar]");
const entries = () => [...container.querySelectorAll<HTMLElement>("[data-bar=entry]")];
const labels = () => entries().map((element) => element.querySelector("[data-bar=label]")?.textContent);
const opened = () => entries().filter((element) => element.getAttribute("aria-expanded") === "true").map((element) => element.dataset.entry);
const visiblePanels = () => [...container.querySelectorAll("[data-bar=panel]")].filter((element) => !element.hasAttribute("hidden"));
const toggle = () => bar()!.querySelector<HTMLElement>("[data-bar=row] > button")!;
const click = (element: Element | null | undefined) => act(() => (element as HTMLElement).click());
const press = (target: Element, key: string) => act(() => {
  target.dispatchEvent(new window.KeyboardEvent("keydown", { key, bubbles: true }) as never);
});
const setWidth = (width: number) => {
  Object.defineProperty(container.querySelector("[data-bar=entries]")!, "clientWidth", { value: width, configurable: true });
  act(() => [...FakeObserver.all].forEach((observer) => observer.callback()));
};

test("one entry is a single row with icon, label, count and summary, closed by default and part of the composer", () => {
  show([entry("todo", { label: "To-do", count: "1/4", summary: "Drafting the notes", icon: createElement("svg", { "data-testid": "icon" }) })]);
  assert.equal(entries().length, 1);
  const row = entries()[0];
  assert.equal(row.querySelector("[data-bar=label]")?.textContent, "To-do");
  assert.equal(row.querySelector("[data-bar=count]")?.textContent, "1/4");
  assert.ok(row.querySelector("[data-bar=count]")?.classList.contains("qsl:tabular-nums"));
  assert.equal(row.querySelector("[data-bar=summary]")?.textContent, "Drafting the notes");
  assert.ok(row.querySelector("[data-bar=summary]")?.classList.contains("qsl:truncate"));
  assert.ok(row.querySelector("[data-bar=summary]")?.classList.contains("qsl:@max-[176px]/entry:hidden"));
  assert.ok(row.querySelector("[data-testid=icon]"));
  assert.ok(row.classList.contains("qsl:flex-[1_1_0]") && row.classList.contains("qsl:min-w-0"));
  assert.equal(row.getAttribute("aria-expanded"), "false");
  assert.equal(bar()?.getAttribute("data-attention"), "false");
  assert.equal(visiblePanels().length, 0);
  assert.ok(container.querySelector("[data-bar=content]")?.hasAttribute("hidden"));
  assert.ok(container.querySelector("[data-chat=composer]")?.contains(bar()));
  assert.equal(bar()?.parentElement?.nextElementSibling?.getAttribute("data-testid"), "input");
  assert.ok(container.querySelector("[data-quassel-transcript]")?.classList.contains("qsl:[--qsl-fade-overlap:0px]"));
});

test("a click opens the content above the row, and a second click, the chevron and Escape close it", () => {
  show([entry("todo", { summary: "Drafting" }), entry("files")]);
  click(entries()[0]);
  assert.deepEqual(opened(), ["todo"]);
  assert.equal(visiblePanels().length, 1);
  assert.equal(visiblePanels()[0].textContent?.includes("todo content"), true);
  assert.equal(bar()?.firstElementChild?.getAttribute("data-bar"), "content");
  assert.equal(bar()?.lastElementChild?.getAttribute("data-bar"), "row");
  assert.equal(entries()[0].querySelector("[data-bar=summary]"), null);
  assert.equal(visiblePanels()[0].querySelector("[data-bar=head]")?.textContent, "Drafting");
  click(entries()[0]);
  assert.deepEqual(opened(), []);
  assert.equal(visiblePanels().length, 0);

  assert.equal(toggle().getAttribute("aria-label"), "Expand");
  click(toggle());
  assert.deepEqual(opened(), ["todo"]);
  assert.equal(toggle().getAttribute("aria-label"), "Collapse");
  click(toggle());
  assert.deepEqual(opened(), []);

  click(entries()[1]);
  press(container.querySelector("textarea")!, "Escape");
  assert.deepEqual(opened(), []);
  press(container.querySelector("textarea")!, "Escape");
  assert.deepEqual(opened(), []);
});

test("at most one entry is open", () => {
  show([entry("a"), entry("b"), entry("c")]);
  click(entries()[0]);
  click(entries()[2]);
  assert.deepEqual(opened(), ["c"]);
  assert.equal(visiblePanels().length, 1);
  assert.match(visiblePanels()[0].textContent ?? "", /c content/);
});

test("Escape inside the content closes it and returns the focus to the entry", () => {
  show([entry("ask", { content: createElement("input", { "data-testid": "field" }) })]);
  click(entries()[0]);
  const field = container.querySelector<HTMLElement>("[data-testid=field]")!;
  field.focus();
  assert.equal(window.document.activeElement, field);
  press(field, "Escape");
  assert.deepEqual(opened(), []);
  assert.equal(window.document.activeElement, entries()[0]);
});

test("a closed entry stays mounted, so its local state survives", () => {
  const Counter = () => {
    const [count, setCount] = useState(0);
    return createElement("button", { "data-testid": "counter", onClick: () => setCount(count + 1) }, `count ${count}`);
  };
  show([entry("a", { content: createElement(Counter) }), entry("b")]);
  click(entries()[0]);
  click(container.querySelector("[data-testid=counter]"));
  click(entries()[1]);
  assert.equal(visiblePanels().length, 1);
  click(entries()[0]);
  assert.equal(container.querySelector("[data-testid=counter]")?.textContent, "count 1");
});

test("content learns from useChatBarEntry whether its entry is open", () => {
  const State = () => createElement("span", { "data-testid": "state" }, useChatBarEntry()?.open ? "open" : "closed");
  show([entry("a", { content: createElement(State) })]);
  assert.equal(container.querySelector("[data-testid=state]")?.textContent, "closed");
  click(entries()[0]);
  assert.equal(container.querySelector("[data-testid=state]")?.textContent, "open");
});

test("an entry that waits for the user comes first, is accent colored, colors the frame and opens itself once", () => {
  const waiting = entry("ask", { attention: true, label: "Question" });
  show([entry("late", { order: 5 }), entry("early", { order: -1 }), waiting]);
  assert.deepEqual(labels(), ["Question", "EARLY", "LATE"]);
  assert.equal(bar()?.getAttribute("data-attention"), "true");
  assert.deepEqual(opened(), ["ask"]);
  assert.ok(entries()[0].querySelector("[data-bar=label]")?.classList.contains("qsl:text-primary"));
  assert.ok(!entries()[1].querySelector("[data-bar=label]")?.classList.contains("qsl:text-primary"));
  assert.ok(bar()?.classList.contains("qsl:data-[attention=true]:border-primary"));

  click(entries()[0]);
  assert.deepEqual(opened(), []);
  show([entry("late", { order: 5 }), entry("early", { order: -1 }), waiting]);
  assert.deepEqual(opened(), []);

  show([entry("late", { order: 5 }), waiting, entry("second", { attention: true })]);
  assert.deepEqual(opened(), ["second"]);

  show([entry("late", { order: 5 }), entry("ask", { label: "Question" })]);
  assert.equal(bar()?.getAttribute("data-attention"), "false");
  show([entry("late", { order: 5 }), waiting]);
  assert.deepEqual(opened(), ["ask"]);
});

test("an entry that waits for the user opens itself over an entry that is open", () => {
  show([entry("todo")]);
  click(entries()[0]);
  show([entry("todo"), entry("ask", { attention: true })]);
  assert.deepEqual(opened(), ["ask"]);
  assert.equal(visiblePanels().length, 1);
});

test("the entries that do not fit go behind + N, which lists them and opens the chosen one", () => {
  const all = ["a", "b", "c", "d", "e"].map((id) => entry(id, { count: id === "e" ? "9/9" : undefined, attention: id === "e" }));
  show(all.map((item) => ({ ...item, attention: false })));
  assert.equal(entries().length, 5);
  assert.equal(container.querySelector("[data-bar=more]"), null);

  setWidth(542);
  assert.deepEqual(labels(), ["A", "B", "C"]);
  const more = () => container.querySelector<HTMLElement>("[data-bar=more]")!;
  assert.equal(more().textContent, "+ 2");
  assert.equal(more().getAttribute("aria-label"), "2 more entries");
  assert.equal(more().getAttribute("data-attention"), "false");
  assert.ok(more().classList.contains("qsl:flex-none"));
  assert.ok(!more().classList.contains("qsl:@container/entry"), "A container query collapses the intrinsic width of + N");

  click(more());
  assert.equal(more().getAttribute("aria-expanded"), "true");
  const list = [...container.querySelectorAll<HTMLElement>("[data-bar=list-entry]")];
  assert.deepEqual(list.map((item) => item.querySelector("[data-bar=label]")?.textContent), ["D", "E"]);
  assert.equal(visiblePanels().length, 0);
  click(list[1]);
  assert.equal(container.querySelector("[data-bar=list]"), null);
  assert.equal(visiblePanels().length, 1);
  assert.match(visiblePanels()[0].textContent ?? "", /e content/);
  assert.equal(more().getAttribute("data-selected"), "true");
  assert.equal(window.document.activeElement, more(), "Focus moves to + N, so Escape still closes the entry");
  assert.deepEqual(opened(), []);

  click(more());
  assert.equal(container.querySelectorAll("[data-bar=list-entry]").length, 2);
  click(more());
  assert.equal(container.querySelector("[data-bar=list]"), null);
  assert.equal(visiblePanels().length, 0);

  setWidth(322);
  assert.deepEqual(labels(), ["A", "B"]);
  assert.equal(more().textContent, "+ 3");

  setWidth(900);
  assert.equal(entries().length, 5);
  assert.equal(container.querySelector("[data-bar=more]"), null);
});

test("a hidden entry that waits for the user marks + N with the accent and opens itself behind it", () => {
  const four = (attention: readonly string[]) => ["a", "b", "c", "d"].map((id) => entry(id, { attention: attention.includes(id) }));
  show(four([]));
  setWidth(300);
  const more = () => container.querySelector<HTMLElement>("[data-bar=more]")!;
  assert.deepEqual(labels(), ["A"]);
  assert.equal(more().textContent, "+ 3");
  assert.equal(more().getAttribute("data-attention"), "false");
  show(four(["d"]));
  assert.deepEqual(labels(), ["D"]);
  assert.deepEqual(opened(), ["d"]);
  assert.equal(more().getAttribute("data-attention"), "false");
  show([...four(["d"]), entry("e", { attention: true })]);
  assert.deepEqual(labels(), ["D"]);
  assert.equal(more().getAttribute("data-attention"), "true");
  assert.ok(more().classList.contains("qsl:text-primary"));
  assert.equal(more().getAttribute("data-selected"), "true");
  assert.deepEqual(opened(), []);
  assert.match(visiblePanels()[0].textContent ?? "", /e content/);
  setWidth(0);
  assert.equal(entries().length, 5);
});

test("the bar only exists while it has entries, and the composer keeps its node", () => {
  show([]);
  const textarea = container.querySelector("textarea");
  assert.equal(bar(), null);
  assert.ok(!container.querySelector("[data-quassel-transcript]")?.classList.contains("qsl:[--qsl-fade-overlap:0px]"));
  show([entry("a")]);
  assert.ok(bar());
  assert.equal(container.querySelector("textarea"), textarea);
  show([]);
  assert.equal(bar(), null);
  assert.equal(container.querySelector("textarea"), textarea);
  show(undefined);
  assert.equal(bar(), null);
});

test("the open content is capped at half the panel height and scrolls inside the bar", () => {
  show([entry("a")]);
  const content = container.querySelector("[data-bar=content]")!;
  assert.ok(content.classList.contains("qsl:max-h-[calc(var(--qsl-panel-height,100dvh)_/_2)]"));
  assert.ok(content.classList.contains("qsl:overflow-y-auto"));
});

test("the head of an open entry shows an X that dismisses through onDismiss", () => {
  const dismissed: string[] = [];
  show([entry("ask", { summary: "Which audience?", onDismiss: () => dismissed.push("ask"), dismissLabel: "Close question" })]);
  click(entries()[0]);
  const x = container.querySelector("[data-bar=head] button");
  assert.equal(x?.getAttribute("aria-label"), "Close question");
  click(x);
  assert.deepEqual(dismissed, ["ask"]);
  show([entry("plain", { onDismiss: () => {} })], undefined, input);
  assert.equal(container.querySelector("[data-bar=head] button")?.getAttribute("aria-label"), "Dismiss");
});

test("summaryInHead false keeps the summary in the row only", () => {
  show([entry("a", { summary: "Same as the body", summaryInHead: false }), entry("b", { summary: "Shown twice" })]);
  assert.equal(entries()[0].querySelector("[data-bar=summary]")?.textContent, "Same as the body");
  click(entries()[0]);
  assert.ok(visiblePanels()[0].querySelector("[data-bar=head]") === null);
  assert.ok(entries()[0].querySelector("[data-bar=summary]") === null);
  click(entries()[1]);
  assert.equal(visiblePanels()[0].querySelector("[data-bar=head]")?.textContent, "Shown twice");
});

test("texts of the panel replace the labels of the bar", () => {
  act(() => root.render(createElement(ChatPanel, {
    bar: [entry("a"), entry("b")],
    composer: input,
    texts: { bar: "Leiste", barExpand: "Aufklappen", barCollapse: "Einklappen" },
    children: createElement(ChatMessages, { messages: [user], announce: false }),
  })));
  assert.equal(bar()?.getAttribute("aria-label"), "Leiste");
  assert.equal(toggle().getAttribute("aria-label"), "Aufklappen");
  click(toggle());
  assert.equal(toggle().getAttribute("aria-label"), "Einklappen");
});

test("open actions and entries of the host share one bar, with the actions first", () => {
  const messages: Message[] = [user, { key: "q", role: "action", text: "Publish the draft?", closed: true, action: { actionId: "q", owner: null, payload: {} } }];
  show([entry("todo", { label: "To-do" })], messages);
  assert.deepEqual(labels(), ["Action", "To-do"]);
  assert.deepEqual(opened(), ["action:q"]);
  click(entries()[1]);
  assert.deepEqual(opened(), ["todo"]);
  show([entry("todo", { label: "To-do" })], [user]);
  assert.deepEqual(labels(), ["To-do"]);
  assert.deepEqual(opened(), ["todo"]);
});

test("without a composer the entries have nothing to sit on", () => {
  act(() => root.render(createElement(ChatPanel, { bar: [entry("a")], children: createElement(ChatMessages, { messages: [user], announce: false }) })));
  assert.equal(bar(), null);
});

test("two entries with the same id are an error", () => {
  const consoleError = console.error;
  console.error = () => {};
  try {
    assert.throws(() => show([entry("a"), entry("a")]), /same id|id a/);
  } finally {
    console.error = consoleError;
  }
});

test("entries rest on a quiet surface, hover changes the surface, and keyboard focus draws one inset ring, never a line at one edge", () => {
  show([entry("a"), entry("b")]);
  for (const element of [...entries(), toggle()]) assert.doesNotMatch(element.className, /outline-(?!none)|\bqsl:ring|shadow-\[inset/);
  const first = entries()[0];
  assert.ok(first.classList.contains("qsl:hover:bg-foreground/5"));
  for (const name of ["bg-secondary", "ring-2", "ring-ring", "ring-inset"]) assert.ok(first.classList.contains(`qsl:focus-visible:${name}`), name);
  assert.ok(first.classList.contains("qsl:aria-expanded:bg-secondary"));
});
