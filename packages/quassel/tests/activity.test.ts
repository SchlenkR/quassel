import { window } from "./dom";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, test } from "node:test";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { applyEvent, ChatMessages, WorkingScenes, type Message } from "../src/index";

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

type Options = Omit<Parameters<typeof ChatMessages>[0], "messages">;
const render = (messages: Message[], options: Options = {}) =>
  act(() => root.render(createElement(ChatMessages, { messages, running: true, announce: false, ...options })));
const tools = applyEvent([], { kind: "tool", id: "check", name: "Checking data", arguments: "{}" });
const cursor = { conversationId: "demo", sequence: 1, offset: 0 };
const waves = () => container.querySelectorAll('[class~="qsl:text-wave"]');
const pulses = () => container.querySelectorAll('[class~="qsl:animate-fade-pulse"]');
const status = () => container.querySelector("[data-chat=working]");
const carets = () => container.querySelectorAll("[data-streaming]");

test("the default signal follows waiting, a step, streaming text and completion", () => {
  render([], { texts: { working: "Preparing" } });
  assert.equal(status()?.textContent, "Preparing");
  assert.equal(status()?.getAttribute("role"), "status");
  assert.ok(status()?.classList.contains("qsl:min-h-[18px]"));
  assert.equal(waves().length, 0);
  assert.equal(carets().length, 0);
  render(tools);
  assert.equal(status(), null);
  assert.equal(waves().length, 1);
  const complete = applyEvent(tools, { kind: "tool-result", id: "check", result: "ok" });
  render(complete);
  assert.equal(status()?.textContent, "Working ...");
  const reply = applyEvent(complete, { kind: "text", cursor, delta: "First line" });
  render(reply);
  assert.equal(status(), null);
  assert.equal(waves().length, 0);
  assert.equal(carets().length, 1);
  assert.equal(carets()[0].textContent, "First line");
  render(applyEvent(reply, { kind: "user", text: "Include totals" }));
  assert.equal(carets().length, 1);
  assert.equal(status(), null);
  render(applyEvent(reply, { kind: "turn-done" }));
  assert.equal(carets().length, 0);
  assert.ok(status());
  render(reply, { running: false });
  assert.equal(carets().length, 0);
  assert.equal(status(), null);
});

test("the working row stays through waiting and steps and is gone while a reply streams", () => {
  const slot = () => container.querySelectorAll("[data-chat-block=working]").length;
  const animation = () => container.querySelector("[data-chat-block=working] canvas");
  const complete = applyEvent(tools, { kind: "tool-result", id: "check", result: "ok" });
  const reply = applyEvent(complete, { kind: "text", cursor, delta: "Line" });
  render([]);
  const first = animation();
  assert.ok(first);
  for (const messages of [tools, complete]) {
    render(messages);
    assert.equal(slot(), 1);
    assert.ok(animation() === first);
  }
  for (const messages of [reply, applyEvent(reply, { kind: "user", text: "Include totals" })]) {
    render(messages);
    assert.equal(slot(), 0);
    render(messages, { working: createElement("span") });
    assert.equal(slot(), 1);
    render(messages, { transcriptMode: "latest" });
    assert.equal(slot(), 0);
  }
  render(applyEvent(reply, { kind: "tool", id: "read", name: "Read", arguments: "{}" }));
  assert.ok(animation());
  render(applyEvent(reply, { kind: "turn-done" }));
  assert.ok(animation());
  render(tools, { running: false });
  assert.equal(slot(), 0);
});

test("only the active label waves, except for the pulse in icons mode", () => {
  for (const messages of [tools, applyEvent([], { kind: "thinking", delta: "Compare" })]) {
    for (const detailMode of ["current", "chips", "compact", "full", "grouped", "icons"] as const) {
      render(messages, { detailMode });
      assert.equal(status(), null, detailMode);
      assert.equal(waves().length, detailMode === "icons" ? 0 : 1, detailMode);
      assert.equal(pulses().length, detailMode === "icons" ? 1 : 0, detailMode);
      if (detailMode !== "icons") {
        assert.ok(waves()[0].textContent);
        assert.equal(waves()[0].querySelector("svg"), null);
      }
      render(messages, { detailMode, running: false });
      assert.equal(waves().length + pulses().length, 0);
    }
  }
});

test("the signal moves from the collapsed header to the active row and back", () => {
  const parallel = applyEvent(tools, { kind: "tool", id: "read", name: "Read", arguments: "{}" });
  render(parallel, { detailMode: "grouped" });
  const button = container.querySelector<HTMLButtonElement>("[data-step=group] > button")!;
  assert.equal(button.textContent, "2 steps, Read ...");
  assert.ok(button.contains(waves()[0]));
  act(() => button.click());
  assert.equal(waves().length, 1);
  assert.ok(waves()[0].closest("[data-step=line]"));
  assert.equal(status(), null);
  act(() => button.click());
  assert.ok(button.contains(waves()[0]));
  render(applyEvent(parallel, { kind: "tool-result", id: "read", result: "ok" }), { detailMode: "chips" });
  assert.equal(waves().length, 1);
  assert.equal(waves()[0].textContent, "Checking data");
  render(applyEvent(parallel, { kind: "text", cursor, delta: "Result" }), { detailMode: "grouped" });
  assert.equal(waves().length, 0);
  assert.equal(carets().length, 1);
});

test("hidden work falls back to the status, and a host indicator keeps its own policy", () => {
  render(tools, { detailMode: "off" });
  assert.ok(status());
  render(tools, { detailMode: "grouped", renderTurnSummary: () => null });
  assert.ok(status());
  render(tools, { detailMode: "compact", renderTool: () => null });
  assert.ok(status());
  render(tools, { working: createElement("span", { "data-custom": true }, "Busy") });
  assert.ok(container.querySelector("[data-custom]"));
  assert.equal(status(), null);
  render([], { working: false });
  assert.equal(status(), null);
  render(tools, { working: createElement(WorkingScenes, { label: "Custom" }) });
  assert.equal(status()?.getAttribute("aria-label"), "Custom");
});

test("the built wave is opt-in to motion and leaves ordinary text outside its support guard", () => {
  const css = readFileSync(new URL("../build/chat.css", import.meta.url), "utf8");
  assert.match(css, /color: var\(--qsl-foreground\);\s*@supports \(background-clip: text\)/);
  assert.match(css, /prefers-reduced-motion: no-preference\) and \(not \(forced-colors: active\)\)/);
  assert.match(css, /animation: qsl-text-wave var\(--qsl-wave-duration, 1.4s\) linear infinite/);
  assert.match(css, /background-clip: text;\s*color: transparent/);
});
