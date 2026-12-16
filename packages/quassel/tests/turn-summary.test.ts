import { window } from "./dom";
import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { ChatMessages, type ChatTurn, type Message } from "../src/index";

const tool = (key: string, result?: string): Message =>
  ({ key, role: "tool", text: key, closed: true, tool: { id: key, name: key, arguments: "{}", result } });
const user = (key: string): Message => ({ key, role: "user", text: `[${key}]` });
const reply = (key: string): Message => ({ key, role: "assistant", text: `[${key}]`, closed: true });
const thought: Message = { key: "th", role: "thinking", text: "Plan the search", closed: true };

const first = [user("q1"), thought, tool("search", "ok"), reply("progress"), tool("read", "ok"), reply("answer")];
const second = [user("q2"), tool("draft", "ok"), tool("check", "ok")];
const history = [...first, ...second];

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
  act(() => root.render(createElement(ChatMessages, { messages, detailMode: "grouped", announce: false, working: false, ...options })));
const order = () => [...(container.querySelector("[data-quassel-transcript] > div")?.children ?? [])]
  .map((block) => block.querySelector("[data-summary]")?.getAttribute("data-summary") ?? block.textContent?.match(/\[(\w+)\]/)?.[1] ?? block.querySelector("[data-step]")?.getAttribute("data-step"));

const summary = (turn: ChatTurn) => createElement("div", { "data-summary": `${turn.prompt?.key}:${turn.steps.map((step) => step.key).join(",")}${turn.running ? ":running" : ""}` });

test("one host summary per turn stands in front of the newest answer, or at the end of a turn without one", () => {
  const turns: ChatTurn[] = [];
  render(history, { renderTurnSummary: (turn) => (turns.push(turn), summary(turn)) });
  assert.deepEqual(order(), ["q1", "progress", "q1:th,search,read", "answer", "q2", "q2:draft,check"]);
  assert.equal(container.querySelector("[data-step=group]"), null);
  assert.deepEqual(turns.map((turn) => turn.messages.map((message) => message.key)), [first.slice(1).map((message) => message.key), ["draft", "check"]]);
});

test("the running turn is marked and gets a summary before it has steps", () => {
  render([...first, user("q2")], { running: true, renderTurnSummary: summary });
  assert.deepEqual(order(), ["q1", "progress", "q1:th,search,read", "answer", "q2", "q2::running"]);
  render([...first, user("q2"), tool("draft"), reply("streaming")], { running: true, renderTurnSummary: summary });
  assert.deepEqual(order(), ["q1", "progress", "q1:th,search,read", "answer", "q2", "q2:draft:running", "streaming"]);
});

test("undefined keeps the default group for the whole turn, null shows nothing", () => {
  render(history, { renderTurnSummary: (turn) => turn.prompt?.key === "q1" ? undefined : null });
  assert.deepEqual(order(), ["q1", "progress", "group", "answer", "q2"]);
  assert.equal(container.querySelector("[data-step=group]")?.textContent, "3 steps");
});

test("tools the host renders itself stay in place and are no part of the summary", () => {
  const messages = [user("q1"), tool("search", "ok"), tool("note", "ok"), reply("answer")];
  render(messages, {
    renderTool: (info) => info.name === "note" ? createElement("p", null, "[note]") : undefined,
    renderTurnSummary: summary,
  });
  assert.deepEqual(order(), ["q1", "note", "q1:search", "answer"]);
});

test("messages before the first question form a turn without prompt; latest keeps the summary before the kept answer", () => {
  render([tool("warmup", "ok"), reply("hello"), ...first], { renderTurnSummary: summary, transcriptMode: "latest" });
  assert.deepEqual(order(), ["undefined:warmup", "hello", "q1", "q1:th,search,read", "answer"]);
});

test("other detail modes and a missing hook keep the consecutive groups", () => {
  render(history);
  assert.deepEqual(order(), ["q1", "group", "progress", "group", "answer", "q2", "group"]);
  render(history, { detailMode: "chips", renderTurnSummary: summary });
  assert.equal(container.querySelector("[data-summary]"), null);
  assert.equal(container.querySelectorAll("[data-step=row]").length, 3);
});
