import { window } from "./dom";
import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { ChatMessages, type DetailMode, type Message, type ToolDescription, type ToolInfo } from "../src/index";

const tool = (key: string, name: string, result?: string, isError = false): Message =>
  ({ key, role: "tool", text: `${name} {"id":1}`, closed: true, tool: { id: key, name, arguments: '{"id":1}', result, isError } });
const question: Message = { key: "u", role: "user", text: "Check the order" };
const messages = [question, tool("t1", "read_order", "ok"), tool("t2", "send_mail", "bounced", true), tool("t3", "unknown_tool", "ok")];

const describeTool = (info: ToolInfo): ToolDescription | undefined => ({
  read_order: { label: "Read the order", icon: createElement("svg", { "data-icon": "order" }) },
  send_mail: { label: "Send the mail", icon: createElement("svg", { "data-icon": "mail" }) },
} as Record<string, ToolDescription>)[info.name];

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
const render = (list: Message[], options: Options = {}) =>
  act(() => root.render(createElement(ChatMessages, { messages: list, announce: false, ...options })));
const icons = () => [...container.querySelectorAll("[data-kind=tool] [data-icon], [data-kind=tool] svg.lucide-wrench")]
  .map((icon) => icon.getAttribute("data-icon") ?? "wrench");
const toolText = () => [...container.querySelectorAll("[data-kind=tool]")].map((step) => step.textContent);

test("every step view shows the described label and icon and keeps the defaults for undescribed tools", () => {
  const views: [DetailMode, string[]][] = [
    ["chips", ["Read the order", "Send the mail", "unknown_tool"]],
    ["compact", ["Read the order", "Send the mail Error", 'unknown_tool {"id":1}']],
    ["full", ['Read the order{\n  "id": 1\n}ok', 'Send the mail{\n  "id": 1\n}bounced', 'unknown_tool {"id":1}{\n  "id": 1\n}ok']],
  ];
  for (const [detailMode, labels] of views) {
    render(messages, { detailMode, describeTool });
    assert.deepEqual(icons(), ["order", "mail", "wrench"], detailMode);
    assert.deepEqual(toolText(), labels, detailMode);
  }
  for (const stepsExpandable of [true, false]) {
    render(messages, { detailMode: "icons", describeTool, stepsExpandable });
    assert.deepEqual(icons(), ["order", "mail", "wrench"]);
    const chips = [...container.querySelectorAll(stepsExpandable ? "button[data-step=chip]" : '[data-step=chip][role="img"]')];
    assert.deepEqual(chips.map((chip) => chip.getAttribute("aria-label")), ["Read the order", "Send the mail", "unknown_tool"]);
    assert.equal(container.querySelector("[title]"), null);
  }
  render(messages, { detailMode: "grouped", describeTool });
  act(() => container.querySelector<HTMLButtonElement>("[data-step=group] > button")?.click());
  assert.deepEqual(icons(), ["order", "mail", "wrench"]);
  assert.deepEqual(toolText(), ["Read the order", "Send the mail Error", 'unknown_tool {"id":1}']);
});

test("a failed described tool keeps the error color on the host icon", () => {
  render(messages, { detailMode: "compact", describeTool });
  const mail = container.querySelector("[data-icon=mail]")?.closest("[data-step-icon]");
  assert.match(mail?.getAttribute("class") ?? "", /text-destructive/);
  assert.doesNotMatch(container.querySelector("[data-icon=order]")?.closest("[data-step-icon]")?.getAttribute("class") ?? "", /text-destructive/);
});

test("the running step in the group header and in the current mode uses the described label", () => {
  const running = [question, tool("t1", "read_order")];
  render(running, { detailMode: "grouped", describeTool, running: true, working: createElement("span") });
  assert.equal(container.querySelector("[data-step=group]")?.textContent, "1 step, Read the order ...");
  render(running, { detailMode: "current", describeTool, running: true, working: createElement("span"), stepsExpandable: false });
  assert.equal(container.querySelector("[data-step=chip]")?.textContent, "Read the order");
});

test("the detail popover names the described tool in its title", () => {
  render(messages, { detailMode: "chips", describeTool });
  act(() => container.querySelector<HTMLButtonElement>("[data-step=chip]")?.click());
  const dialog = window.document.querySelector("[role=dialog]");
  assert.equal(dialog?.getAttribute("aria-label"), "Read the order");
  assert.ok(dialog?.querySelector("[data-icon=order]"));
  assert.match(dialog?.textContent ?? "", /read_order \{"id":1\}/);
  act(() => (dialog?.querySelector("button") as unknown as HTMLButtonElement | null)?.click());
});

test("without describeTool nothing changes", () => {
  render(messages, { detailMode: "chips" });
  assert.deepEqual(icons(), ["wrench", "wrench", "wrench"]);
  assert.deepEqual(toolText(), ["read_order", "send_mail", "unknown_tool"]);
  assert.equal(container.querySelector("[data-step-icon]"), null);
});
