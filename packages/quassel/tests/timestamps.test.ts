import { window } from "./dom";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, test } from "node:test";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { ChatMessages, type Message, type TimestampOptions } from "../src/index";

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

const entry = (role: Message["role"], clock: string): Message => ({
  key: role + clock, role, text: role, closed: true, at: `2026-01-01T${clock}:00.000Z`,
});
const prompt = entry("user", "12:00");
const step = entry("thinking", "12:01");
const answer = entry("assistant", "12:02");
const messages = [prompt, step, answer];

type Options = Omit<Parameters<typeof ChatMessages>[0], "messages" | "timestampOptions">;
const render = (input = messages, options: TimestampOptions = {}, props: Options = {}) =>
  act(() => root.render(createElement(ChatMessages, {
    messages: input, showTimestamps: true, detailMode: "compact", announce: false,
    timestampOptions: { timeZone: "UTC", ...options }, ...props,
  })));
const times = () => [...container.querySelectorAll("time")];
const visible = () => times().filter((time) => time.dataset.timestamp === "visible").map((time) => time.textContent);

test("times default to above the block at the end with a 4px gap and no indent", () => {
  render();
  assert.deepEqual(visible(), ["12:00"]);
  for (const time of times()) {
    const block = time.parentElement!;
    assert.equal(block.dataset.timestampPosition, "above");
    assert.ok(block.classList.contains("qsl:gap-[var(--qsl-timestamp-gap,4px)]"));
    for (const name of ["qsl:self-end", "qsl:me-[var(--qsl-timestamp-indent,0px)]", "qsl:tabular-nums", "qsl:text-muted-foreground"]) {
      assert.ok(time.classList.contains(name), name);
    }
  }
  assert.doesNotMatch(container.innerHTML, /style="[^"]*--qsl-timestamp-/);
});

test("above follows the selected edge or message side and aside always uses the start edge", () => {
  for (const align of ["start", "end", "message"] as const) {
    render(messages, { align });
    assert.deepEqual(times().map((time) => time.classList.contains("qsl:self-end")),
      align === "message" ? [true, false, false] : messages.map(() => align === "end"));
    render(messages, { align, position: "aside" });
    for (const time of times()) {
      assert.equal(time.parentElement!.dataset.timestampPosition, "aside");
      assert.ok(time.classList.contains("qsl:ms-[var(--qsl-timestamp-indent,0px)]"));
      assert.ok(time.classList.contains("qsl:min-w-[5ch]"));
      assert.ok(!time.classList.contains("qsl:self-end"));
    }
  }
});

test("explicit lengths override inherited gap and indent with pixels or CSS lengths", () => {
  for (const position of ["above", "aside"] as const) {
    render(messages, { position, gap: 0, indent: "2em" });
    const style = container.querySelector<HTMLElement>("[data-quassel]")!.style;
    assert.equal(style.getPropertyValue("--qsl-timestamp-gap"), "0px");
    assert.equal(style.getPropertyValue("--qsl-timestamp-indent"), "2em");
    render(messages, { position, gap: "0.5rem", indent: 12 });
    assert.equal(style.getPropertyValue("--qsl-timestamp-gap"), "0.5rem");
    assert.equal(style.getPropertyValue("--qsl-timestamp-indent"), "12px");
  }
});

test("pauses use consecutive dated entries and restart with each prompt", () => {
  const input = [...messages, entry("assistant", "12:04"), entry("assistant", "12:05"), entry("assistant", "12:10"), entry("user", "12:11")];
  render(input);
  assert.deepEqual(visible(), ["12:00", "12:10", "12:11"]);
  assert.equal(container.querySelectorAll("[data-message=answer]").length, 2);
  assert.deepEqual(times().map((time) => time.getAttribute("datetime")), input.map((message) => message.at));
  render(input, { show: "turns", pauseAfter: 120_000 });
  assert.deepEqual(visible(), ["12:00", "12:04", "12:10", "12:11"]);
  render(input, { show: "all" });
  assert.deepEqual(visible(), ["12:00", "12:01", "12:02", "12:11"]);
  assert.equal(container.querySelector("[data-timestamp=reveal]"), null);
  assert.equal(container.querySelectorAll("[data-message=answer]").length, 1);
});

test("twelve minutes of continuous steps keep one group and one visible time", () => {
  const steps = Array.from({ length: 12 }, (_, index) => entry("thinking", `12:${String(index + 1).padStart(2, "0")}`));
  render([prompt, ...steps], {}, { detailMode: "grouped" });
  assert.deepEqual(visible(), ["12:00"]);
  assert.equal(container.querySelectorAll("[data-step=group]").length, 1);
  assert.equal(container.querySelector("[data-step=group]")?.textContent, "12 steps");
});

test("undated entries neither reset the pause nor trigger a timestamp", () => {
  render([prompt, step, { ...answer, at: "invalid" }, entry("assistant", "12:05"),
    { ...entry("assistant", "12:08"), at: undefined }, entry("assistant", "12:10")]);
  assert.deepEqual(visible(), ["12:00", "12:10"]);
});

test("automatic turns start at the first dated block and at a trigger after an answer", () => {
  render([step, answer, entry("system", "12:03"), entry("assistant", "12:04")]);
  assert.deepEqual(visible(), ["12:01", "12:03"]);
  render([answer, { ...prompt, at: undefined }, { ...step, at: "invalid" }, entry("assistant", "12:03")]);
  assert.deepEqual(visible(), ["12:02", "12:03"]);
});

test("missing, invalid or disabled times have neither time elements nor timestamp layout", () => {
  for (const position of ["above", "aside"] as const) {
    for (const show of ["all", "turns"] as const) {
      render([{ ...prompt, at: undefined }, { ...answer, at: "invalid" }], { position, show, showDaySeparators: true });
      assert.equal(container.querySelector("time, [data-timestamp-position], [data-day]"), null);
      render(messages, { position, show }, { showTimestamps: false });
      assert.equal(container.querySelector("time, [data-timestamp-position]"), null);
    }
  }
});

test("midnight follows the configured time zone even without day separators", () => {
  const input = [entry("user", "23:59"), { ...answer, at: "2026-01-02T00:01:00Z" }];
  render(input);
  assert.deepEqual(visible(), ["23:59", "00:01"]);
  render(input, { timeZone: "Etc/GMT+1" });
  assert.deepEqual(visible(), ["22:59"]);
  render(input, { showDaySeparators: true, dayLabel: (date) => "Day " + date.getUTCDate() });
  assert.deepEqual(visible(), ["23:59", "00:01"]);
  const days = [...container.querySelectorAll("[data-chat=day-separator]")];
  assert.deepEqual(days.map((day) => day.textContent), ["Day 1", "Day 2"]);
  for (const day of days) {
    for (const name of ["qsl:before:h-px", "qsl:after:h-px", "qsl:before:bg-border-soft", "qsl:after:bg-border-soft", "qsl:text-muted-foreground"]) {
      assert.ok(day.classList.contains(name), name);
    }
    assert.ok(day.parentElement!.parentElement!.nextElementSibling!.matches("[data-chat=timestamped]"));
  }
});

test("reveal times remain readable without tab stops and transition only when motion is allowed", () => {
  render(messages, { format: "relative" });
  const hints = [...container.querySelectorAll("time[data-timestamp=reveal]")];
  assert.deepEqual(hints.map((time) => time.textContent), ["12:01", "12:02"]);
  assert.deepEqual(hints.map((time) => time.getAttribute("datetime")), [step.at, answer.at]);
  for (const hint of hints) {
    assert.ok(!hint.closest("[aria-hidden=true], [hidden]"));
    assert.ok(!hint.parentElement!.hasAttribute("tabindex"));
    assert.ok(!hint.hasAttribute("tabindex"));
  }
  const css = readFileSync(new URL("../build/chat.css", import.meta.url), "utf8");
  assert.match(css, /:is\(:hover, :focus-within\) > time\[data-timestamp="?reveal"?\]/);
  assert.match(css, /prefers-reduced-motion: no-preference\)\s*\{\s*transition: opacity/);
});

test("expanded group rows, chips and separate answer parts keep each entry time", () => {
  const input = [prompt, step, entry("thinking", "12:02"), entry("assistant", "12:03"), entry("assistant", "12:04")];
  for (const detailMode of ["grouped", "chips", "icons"] as const) {
    render(input, {}, { detailMode });
    if (detailMode === "grouped") act(() => container.querySelector<HTMLButtonElement>("[data-step=group] > button")!.click());
    assert.deepEqual(times().map((time) => time.getAttribute("datetime")), input.map((message) => message.at));
    assert.deepEqual(visible(), ["12:00"]);
  }
});

test("pauses split step groups and hidden summaries never consume a visible time", () => {
  const input = [prompt, step, entry("thinking", "12:06"), entry("assistant", "12:07")];
  render(input, {}, { detailMode: "grouped" });
  assert.deepEqual(visible(), ["12:00", "12:06"]);
  assert.equal(container.querySelectorAll("[data-step=group]").length, 2);
  render(input, {}, { detailMode: "grouped", renderTurnSummary: () => null });
  assert.deepEqual(visible(), ["12:00", "12:07"]);
  render(input, {}, { detailMode: "grouped", renderTurnSummary: () => "Checked" });
  assert.deepEqual(times().map((time) => time.textContent), ["12:00", "12:01", "12:07"]);
});

test("actions and system notices share the same clock policy as answers", () => {
  const action = { ...entry("action", "12:03"), action: { actionId: "demo", owner: null, payload: {} } };
  const input = [prompt, entry("system", "12:01"), action, entry("system", "12:04")];
  render(input);
  assert.deepEqual(visible(), ["12:00", "12:04"]);
  assert.deepEqual(times().map((time) => time.getAttribute("datetime")), input.map((message) => message.at));
});

test("multi-party headers keep their own time without duplicate clocks", () => {
  render([prompt, answer], { position: "aside", show: "all" }, { layout: "multi-party" });
  assert.deepEqual(times().map((time) => time.textContent), ["12:00", "12:02"]);
  assert.equal(container.querySelector("[data-timestamp-position]"), null);
});
