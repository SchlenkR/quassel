import { window } from "./dom";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, test } from "node:test";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { ChatMessages, ChatPanel, type Message } from "../src/index";

let root: Root;
let container: HTMLElement;
beforeEach(() => {
  container = window.document.createElement("div") as unknown as HTMLElement;
  window.document.body.appendChild(container as never);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const at = "2026-01-01T12:00:00.000Z";
const messages: Message[] = [
  { key: "user", role: "user", text: "A short question", at },
  { key: "tool", role: "tool", text: "Read the file", at, tool: { id: "read", name: "read", arguments: "{}", result: "ok" } },
  { key: "answer", role: "assistant", text: "The answer", at, closed: true },
];
type Options = Omit<Parameters<typeof ChatMessages>[0], "messages">;
const render = (options: Options = {}, input = messages) => act(() => root.render(createElement(ChatMessages, { messages: input, detailMode: "grouped", announce: false, ...options })));

test("user backgrounds fit their text by default and span the row on request without changing text width or alignment", () => {
  render({ bubbleOptions: { maxWidth: 240, userBackgroundFullWidth: true } });
  const user = container.querySelector<HTMLElement>('[data-message="user"]')!;
  const background = user.querySelector<HTMLElement>('[data-chat="bubble-background"]')!;
  const content = user.querySelector<HTMLElement>('[data-chat="bubble-content"]')!;
  assert.equal(user.dataset.backgroundWidth, "full");
  assert.equal(user.dataset.side, "end");
  assert.equal(background.getAttribute("aria-hidden"), "true");
  assert.equal(background.textContent, "");
  assert.equal(background.style.maxWidth, "");
  assert.equal(content.style.maxWidth, "240px");
  assert.equal(content.textContent, "A short question");
  assert.equal(container.querySelector('[data-message="answer"] [data-chat="bubble-background"]'), null);
  render({ bubbleOptions: { maxWidth: 240 } });
  assert.equal(container.querySelector('[data-message="user"]')?.getAttribute("data-background-width"), "content");
  assert.equal(container.querySelector('[data-chat="bubble-background"]'), null);
  assert.equal(container.querySelector<HTMLElement>('[data-chat="bubble-content"]')?.style.maxWidth, "240px");
});

test("a user background width gives short and long messages the same box, also on narrow surfaces", () => {
  render({ bubbleOptions: { userBackgroundFullWidth: "80%" } });
  const user = container.querySelector<HTMLElement>('[data-message="user"]')!;
  const content = user.querySelector<HTMLElement>('[data-chat="bubble-content"]')!;
  assert.equal(user.dataset.backgroundWidth, "fixed");
  assert.equal(user.dataset.side, "end");
  assert.equal(user.querySelector('[data-chat="bubble-background"]'), null);
  assert.equal(content.style.width, "80%");
  assert.equal(content.style.maxWidth, "100%");
  assert.ok(content.classList.contains("qsl:bg-secondary"));
  render({ bubbleOptions: { userBackgroundFullWidth: "80%", maxWidth: 600, variant: "bubbles" } });
  assert.equal(container.querySelector<HTMLElement>('[data-side="end"] [data-chat="bubble-content"]')?.style.maxWidth, "600px");
  assert.equal(container.querySelector<HTMLElement>('[data-side="start"] [data-chat="bubble-content"]')?.style.width, "");
  render({ bubbleOptions: { userBackgroundFullWidth: false } });
  assert.equal(container.querySelector<HTMLElement>('[data-chat="bubble-content"]')?.style.width, "");
});

test("the default user bubble keeps its surface, padding and width limit", () => {
  render();
  const bubble = container.querySelector("[data-message=user] [data-chat=bubble-content]")!;
  for (const name of [
    "qsl:border", "qsl:border-border", "qsl:bg-secondary", "qsl:rounded-[var(--qsl-bubble-radius,10px)]",
    "qsl:px-[var(--qsl-bubble-padding-x,10px)]", "qsl:py-[var(--qsl-bubble-padding-y,3px)]",
    "qsl:max-w-[86%]", "qsl:@max-[620px]/chat:max-w-full",
  ]) assert.ok(bubble.classList.contains(name), name);
});

test("plain transcripts stay plain and colored backgrounds keep their color in both widths", () => {
  render({ bubbleOptions: { variant: "plain" } });
  assert.equal(container.querySelector('[data-chat="bubble-background"]'), null);
  const colored: Message[] = [{ ...messages[0], bubble: { color: "#235789", side: "start" } }];
  render({ bubbleOptions: { userBackgroundFullWidth: true } }, colored);
  assert.equal(container.querySelector('[data-message="bubble"]')?.getAttribute("data-side"), "start");
  assert.equal(container.querySelector<HTMLElement>('[data-chat="bubble-background"]')?.style.background, "#235789");
  assert.equal(container.querySelector<HTMLElement>('[data-chat="bubble-content"]')?.style.background, "");
  render({}, colored);
  assert.equal(container.querySelector('[data-chat="bubble-background"]'), null);
  assert.equal(container.querySelector<HTMLElement>('[data-chat="bubble-content"]')?.style.background, "#235789");
});

test("timestamp placement changes without losing expanded tool groups or timestamp formatting", () => {
  render({ showTimestamps: true, timestampOptions: { position: "aside", show: "all", timeZone: "UTC" } });
  assert.equal(container.querySelector('[data-chat="timestamped"]')?.getAttribute("data-timestamp-position"), "aside");
  assert.equal(container.querySelector("time")?.textContent, "12:00");
  assert.equal(container.querySelector("time")?.getAttribute("datetime"), at);
  assert.ok(container.querySelector("time")?.classList.contains("qsl:text-timestamp"));
  assert.ok(container.querySelector("time")?.classList.contains("qsl:text-muted-foreground"));
  act(() => container.querySelector<HTMLButtonElement>('[data-step="group"] > button')!.click());
  render({ showTimestamps: true, timestampOptions: { position: "above", align: "message", show: "all", timeZone: "UTC" } });
  const wrappers = [...container.querySelectorAll('[data-chat="timestamped"]')];
  assert.equal(wrappers.length, 3);
  wrappers.forEach(wrapper => {
    assert.equal(wrapper.getAttribute("data-timestamp-position"), "above");
    assert.equal(wrapper.firstElementChild?.tagName, "TIME");
    assert.equal(wrapper.childElementCount, 2);
  });
  assert.ok(wrappers[0]!.querySelector("time")?.classList.contains("qsl:self-end"));
  assert.ok(wrappers[2]!.querySelector("time")?.classList.contains("qsl:self-start"));
  assert.equal(container.querySelector('[data-step="group"] > button')?.getAttribute("aria-expanded"), "true");
  assert.equal(container.querySelector("time")?.textContent, "12:00");
  render({ timestampOptions: { position: "above" } });
  assert.equal(container.querySelector("time"), null);
  render({ showTimestamps: true, timestampOptions: { position: "above" } }, [{ ...messages[0], at: undefined }]);
  assert.equal(container.querySelector("time"), null);
});

test("appearance spacing reaches nested chats without typography overrides", () => {
  act(() => root.render(createElement(ChatPanel, {
    appearance: { messageGap: 12, denseMessageGap: 5, resultGap: 0, turnGap: "2em", answerPartGap: 6, toolGroupGap: 2, toolRowPadding: 3 },
    children: createElement(ChatMessages, { messages, showTimestamps: true, announce: false }),
  })));
  const panel = container.querySelector<HTMLElement>('[data-chat="panel"]')!;
  assert.equal(panel.style.getPropertyValue("--qsl-chat-message-gap"), "12px");
  assert.equal(panel.style.getPropertyValue("--qsl-chat-dense-message-gap"), "5px");
  assert.equal(panel.style.getPropertyValue("--qsl-chat-result-gap"), "0px");
  assert.equal(panel.style.getPropertyValue("--qsl-chat-turn-gap"), "2em");
  assert.equal(panel.style.getPropertyValue("--qsl-chat-answer-part-gap"), "6px");
  assert.equal(panel.style.getPropertyValue("--qsl-tool-group-gap"), "2px");
  assert.equal(panel.style.getPropertyValue("--qsl-tool-row-padding"), "3px");
  assert.ok(container.querySelector("time")?.classList.contains("qsl:text-timestamp"));
  assert.doesNotMatch(container.innerHTML, /style="[^"]*(?:font-size|font-scale|line-height)/);
});

test("copy actions sit below the message: Markdown for inputs, Markdown and formatted for answers", () => {
  render();
  const labels = (actions: Element) => [...actions.querySelectorAll("button")].map((button) => button.getAttribute("aria-label"));
  const userActions = container.querySelector('[data-message="user"]')!.parentElement!.querySelector('[data-chat="message-actions"]')!;
  assert.equal(userActions.closest('[data-chat="bubble-content"]'), null);
  assert.deepEqual(labels(userActions), ["Copy as Markdown"]);
  assert.deepEqual(labels(container.querySelector('[data-message="answer"] [data-chat="message-actions"]')!), ["Copy as Markdown", "Copy with formatting"]);
});

test("floating copy actions sit on the bare surface of the host and fit the gap between messages", () => {
  const css = readFileSync(new URL("../build/chat.css", import.meta.url), "utf8");
  const rule = css.match(/\[data-chat="message-actions"\]:not\(\[data-footer\]\) \{([^}]*)\}/)?.[1] ?? "";
  assert.match(rule, /position: absolute/);
  assert.match(rule, /top: calc\(100% - 3px\)/);
  assert.doesNotMatch(rule, /background/);
});

const gaps = () => [...container.querySelectorAll("[data-chat-block]")].map((block) =>
  [...block.classList].filter((name) => name.startsWith("qsl:mt-")));
const normal = ["qsl:mt-[var(--qsl-chat-message-gap,12px)]"];
const dense = ["qsl:mt-[var(--qsl-chat-dense-message-gap,4px)]"];
const result = ["qsl:mt-[var(--qsl-chat-result-gap,var(--qsl-chat-message-gap,12px))]"];
const turn = ["qsl:mt-[var(--qsl-chat-turn-gap,16px)]"];
const notice: Message = { key: "notice", role: "system", text: "Ready", at };
const action: Message = { key: "action", role: "action", text: "Choose", action: { actionId: "choice", owner: null, payload: {} }, at };

test("only the outer block sets the gap, with and without timestamps", () => {
  const history: Message[] = [
    messages[0], { key: "think", role: "thinking", text: "Compare", at }, messages[1], messages[2],
    { ...messages[2], key: "more" }, action, notice, { ...messages[0], key: "next" },
  ];
  for (const position of [undefined, "aside", "above"] as const) {
    render({ detailMode: "compact", showTimestamps: !!position, timestampOptions: { position, show: "all" }, running: true }, history);
    assert.deepEqual(gaps(), [[], normal, dense, result, normal, normal, turn, normal]);
    assert.ok(container.querySelector("[data-chat=answer-parts]")?.classList.contains("qsl:gap-[var(--qsl-chat-answer-part-gap,8px)]"));
    assert.equal(container.querySelectorAll("[data-timestamp-position]").length, position ? 7 : 0);
    for (const node of container.querySelectorAll("[data-chat-block] [class]")) {
      assert.doesNotMatch(node.getAttribute("class")!, /mt-.*--qsl-chat-.*gap|qsl:mt-4\b/);
    }
  }
});

test("the result gap follows visible steps and summaries only", () => {
  for (const detailMode of ["grouped", "chips", "icons", "compact", "full"] as const) {
    render({ detailMode });
    assert.deepEqual(gaps(), [[], normal, result], detailMode);
  }
  render({ showTimestamps: true, renderTurnSummary: () => "Checked" });
  assert.deepEqual(gaps(), [[], normal, result]);
  render({ renderTurnSummary: () => null });
  assert.deepEqual(gaps(), [[], normal]);
  render({ detailMode: "off" });
  assert.deepEqual(gaps(), [[], normal]);
  render({ renderTool: () => "Read" });
  assert.deepEqual(gaps(), [[], normal, result]);
  render({ renderTool: () => "Read" }, [messages[1], notice, messages[2]]);
  assert.deepEqual(gaps(), [[], normal, normal]);
  render({ running: true, working: "Busy" }, [messages[1], action, messages[0]]);
  assert.deepEqual(gaps(), [[], normal, turn, normal]);
  render({ running: true, working: false }, [messages[1], { ...messages[0], text: "" }, messages[2]]);
  assert.deepEqual(gaps(), [[], result]);
});

test("a day divider separates steps from results and starts without an extra gap", () => {
  render({ timestampOptions: { showDaySeparators: true, timeZone: "UTC" } },
    [messages[0], messages[1], { ...messages[2], at: "2026-01-02T12:00:00.000Z" }]);
  assert.deepEqual(gaps(), [[], normal, normal, turn, normal]);
  assert.equal(container.querySelectorAll("[data-chat=day-separator]").length, 2);
});

test("step content, time, notices, cards and summaries share the answer edge", () => {
  const aligned = (selector: string) => {
    const node = container.querySelector(selector);
    assert.ok(node, selector);
    for (let element: Element | null = node; element && !element.hasAttribute("data-quassel-transcript"); element = element.parentElement) {
      const offsets: string[] = [...element.classList].filter((name) => /^qsl:-?(pl|ml|px|border-l)-/.test(name));
      assert.deepEqual(offsets.sort(), element.tagName === "BUTTON" ? ["qsl:-ml-[4px]", "qsl:pl-[4px]"] : [], selector);
    }
  };
  for (const expandable of [true, false]) {
    for (const [detailMode, selector] of [
      ["grouped", "[data-step=group] > :first-child"], ["compact", "[data-step=line]"],
      ["full", "[data-step=detail]"], ["chips", "[data-step=row]"], ["icons", "[data-step=row]"],
    ] as const) {
      render({ detailMode, stepsExpandable: expandable, groupsExpandable: expandable });
      aligned(selector);
    }
  }
  render({ showTimestamps: true, timestampOptions: { position: "above", show: "all" }, renderTurnSummary: () => "Summary" }, [...messages, notice, action]);
  for (const selector of ["[data-message=answer]", "[data-chat=turn-summary]", "[data-message=system]", "[data-chat-block=action]", "[data-chat-block=answer] time"]) {
    aligned(selector);
  }
});

test("the panel and transcript share a responsive inset and keep explicit host padding", () => {
  act(() => root.render(createElement(ChatPanel, {
    horizontalPadding: 20, composer: createElement("textarea"), children: createElement(ChatMessages, { messages, announce: false }),
  })));
  const panel = container.querySelector<HTMLElement>("[data-chat=panel]")!;
  assert.equal(panel.style.getPropertyValue("--qsl-chat-horizontal-padding"), "20px");
  for (const selector of ["[data-chat=composer]", "[data-quassel-transcript] > div"]) {
    assert.ok(panel.querySelector(selector)?.classList.contains("qsl:chat-inset"));
  }
  render({ horizontalPadding: 0 });
  assert.equal(container.querySelector<HTMLElement>("[data-quassel]")!.style.getPropertyValue("--qsl-chat-horizontal-padding"), "0px");
  const css = readFileSync(new URL("../build/chat.css", import.meta.url), "utf8");
  assert.match(css, /--qsl-chat-inset: var\(--qsl-chat-horizontal-padding, 16px\);/);
  assert.match(css, /@container chat \(width < 360px\)\s*\{\s*--qsl-chat-inset: var\(--qsl-chat-horizontal-padding, 12px\);/);
});
