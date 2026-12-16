import { window } from "./dom";
import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { ChatMessages, type Message } from "../src/index";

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
const later = "2026-01-01T12:00:20.000Z";
const messages: Message[] = [
  { key: "user", role: "user", text: "Compare both lines", at },
  { key: "first", role: "assistant", text: "Line A is ahead.", at, closed: true },
  { key: "thinking", role: "thinking", text: "Checking line B", at: later, closed: true },
  { key: "second", role: "assistant", text: "Line B follows.", at: later, closed: true },
  { key: "tool", role: "tool", text: "Read the totals", at: later, tool: { id: "read", name: "read", arguments: "{}", result: "ok" } },
  { key: "third", role: "assistant", text: "Totals are attached.", at: later, closed: true },
];
type Options = Omit<Parameters<typeof ChatMessages>[0], "messages">;
const render = (options: Options) => act(() => root.render(createElement(ChatMessages, {
  messages, announce: false, showTimestamps: true, timestampOptions: { position: "above", show: "all" }, ...options,
})));

test("consecutive answer texts read as one answer with one time and one actions row, and steps between them keep them apart", () => {
  render({ detailMode: "off" });
  const answers = [...container.querySelectorAll<HTMLElement>('[data-message="answer"]')];
  assert.equal(answers.length, 1);
  assert.equal(answers[0].dataset.parts, "3");
  assert.deepEqual([...answers[0].querySelectorAll('[data-chat="answer-part"]')].map((part) => part.textContent?.trim()),
    ["Line A is ahead.", "Line B follows.", "Totals are attached."]);
  assert.equal(container.querySelectorAll('[data-chat="timestamped"]').length, 2);
  assert.equal(container.querySelectorAll('[data-chat="message-actions"]').length, 2);
  assert.equal(answers[0].querySelectorAll('[data-chat="message-actions"]').length, 1);

  render({ detailMode: "grouped" });
  assert.deepEqual([...container.querySelectorAll('[data-message="answer"]')].map((answer) => answer.textContent?.trim()),
    ["Line A is ahead.", "Line B follows.", "Totals are attached."]);
  assert.equal(container.querySelector('[data-chat="answer-part"]'), null);
});
