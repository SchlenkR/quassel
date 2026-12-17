import { window } from "./dom";
import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { applyEvent, ChatMessages, defaultTexts, englishTexts, germanTexts, type Message } from "../src/index";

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

const render = (messages: Message[], options: Omit<Parameters<typeof ChatMessages>[0], "messages"> = {}) =>
  act(() => root.render(createElement(ChatMessages, { messages, detailMode: "grouped", announce: false, ...options })));
const header = () => container.querySelector("[data-step=group]")?.firstElementChild;
const done = (id: string, isError = false): Message => ({ key: id, role: "tool", text: id, tool: { id, name: id, arguments: "{}", result: isError ? "timeout" : "ok", isError } });

test("completed groups distinguish total steps and errors, including locked and expanded groups", () => {
  render([done("read")]);
  assert.equal(header()?.textContent, "1 step");
  assert.equal(container.querySelector("[data-step=errors]"), null);
  render([done("read", true)]);
  assert.equal(header()?.textContent, "1 step, 1 error");
  const messages: Message[] = [done("read", true), { key: "think", role: "thinking", text: "Compare", closed: true }, done("retry"), done("check", true)];
  render(messages);
  assert.equal(header()?.textContent, "4 steps, 2 errors");
  act(() => container.querySelector<HTMLButtonElement>("[data-step=group] > button")?.click());
  assert.equal(header()?.getAttribute("aria-expanded"), "true");
  assert.equal(header()?.textContent, "4 steps, 2 errors");
  assert.equal(container.querySelectorAll("[data-kind=tool]").length, 3);
  render(messages, { groupsExpandable: false });
  assert.equal(container.querySelector("[data-step=group] button"), null);
  assert.equal(header()?.textContent, "4 steps, 2 errors");
});

test("streamed failures stay visible during and after a successful retry", () => {
  let messages = applyEvent([], { kind: "tool", id: "read", name: "read", arguments: "{}" });
  const options = { running: true, working: createElement("span"), groupsExpandable: false };
  render(messages, options);
  assert.equal(container.querySelector("[data-step=errors]"), null);
  messages = applyEvent(messages, { kind: "tool-result", id: "read", result: "timeout", isError: true });
  render(messages, options);
  assert.equal(header()?.textContent, "1 step, 1 error");
  messages = applyEvent(messages, { kind: "tool", id: "retry", name: "retry", arguments: "{}" });
  render(messages, options);
  assert.equal(header()?.textContent, "2 steps, 1 error, retry ...");
  messages = applyEvent(messages, { kind: "tool-result", id: "retry", result: "ok" });
  render(messages);
  assert.equal(header()?.textContent, "2 steps, 1 error");
});

test("language switches preserve expanded groups and content; custom error labels are supported", () => {
  const messages = [done("read", true), done("retry")];
  render(messages, { texts: germanTexts });
  assert.equal(header()?.textContent, "2 Schritte, 1 Fehler");
  act(() => container.querySelector<HTMLButtonElement>("[data-step=group] > button")?.click());
  render(messages, { texts: englishTexts });
  assert.equal(header()?.getAttribute("aria-expanded"), "true");
  assert.equal(header()?.textContent, "2 steps, 1 error");
  assert.equal(container.querySelectorAll("[data-kind=tool]").length, 2);
  render([done("read", true), done("check", true)], { texts: germanTexts });
  assert.equal(header()?.textContent, "2 Schritte, 2 Fehler");
  render(messages, { texts: { stepGroupErrorOne: "one failure" } });
  assert.equal(header()?.textContent, "2 steps, one failure");
  render([done("read", true), done("check", true)], { texts: { stepGroupErrorMany: "{count} failures" } });
  assert.equal(header()?.textContent, "2 steps, 2 failures");
});

test("German and English presets cover every label and preserve every placeholder", () => {
  assert.equal(defaultTexts, englishTexts);
  assert.deepEqual(Object.keys(germanTexts).sort(), Object.keys(englishTexts).sort());
  for (const key of Object.keys(englishTexts) as (keyof typeof englishTexts)[]) {
    assert.ok(germanTexts[key].trim(), key);
    assert.deepEqual(germanTexts[key].match(/\{\w+\}/g)?.sort(), englishTexts[key].match(/\{\w+\}/g)?.sort(), key);
  }
});

test("the header keeps the icon, count, errors and disclosure in reading order", () => {
  const messages = [done("read", true), done("retry")];
  render(messages);
  const [icon, label, arrow] = [...header()!.children];
  assert.ok(icon.classList.contains("lucide-layers"));
  assert.ok(icon.classList.contains("qsl:text-destructive"));
  assert.equal(label.textContent, "2 steps, 1 error");
  assert.ok(arrow.classList.contains("lucide-chevron-right"));
  assert.ok(!arrow.classList.contains("qsl:ml-auto"));
  assert.ok(header()!.classList.contains("qsl:min-h-[24px]"));
  act(() => (header() as HTMLButtonElement).click());
  assert.ok(arrow.classList.contains("qsl:rotate-90"));
  const children = container.querySelector("[data-step=children]")!;
  for (const name of ["qsl:ml-[6px]", "qsl:border-l", "qsl:pl-[13px]", "qsl:gap-[var(--qsl-tool-group-gap,4px)]"]) {
    assert.ok(children.classList.contains(name), name);
  }
  assert.ok(children.firstElementChild!.classList.contains("qsl:min-h-[24px]"));
  render(messages, { groupsExpandable: false });
  assert.equal(header()?.children.length, 2);
  assert.equal(header()?.textContent, "2 steps, 1 error");
});

test("expanded and compact rows protect the filename and the localized error label", () => {
  const path = "Read /home/user/project/src/example/data/report.json";
  const message = { ...done("read", true), text: path };
  for (const detailMode of ["grouped", "compact"] as const) {
    render([message], { detailMode, texts: germanTexts });
    if (detailMode === "grouped") act(() => (header() as HTMLButtonElement).click());
    const row = container.querySelector<HTMLButtonElement>("[data-step=line]")!;
    const filename = row.querySelector("[data-step=filename]")!;
    assert.equal(filename.textContent, "report.json");
    assert.ok(filename.classList.contains("qsl:flex-none"));
    assert.ok(filename.classList.contains("qsl:max-w-[60%]"));
    assert.ok(filename.previousElementSibling!.classList.contains("qsl:truncate"));
    assert.equal(filename.parentElement!.hasAttribute("title"), false, "the visible label needs no tooltip");
    assert.equal(row.textContent, path + " Fehler");
    assert.ok(row.firstElementChild!.classList.contains("qsl:text-destructive"));
    assert.equal(row.lastElementChild!.textContent, "Fehler");
    assert.ok(row.lastElementChild!.classList.contains("qsl:flex-none"));
    act(() => row.click());
    const dialog = window.document.querySelector("[role=dialog]")!;
    assert.ok(dialog.textContent.includes(path));
    act(() => (dialog.querySelector("button") as unknown as HTMLButtonElement).click());
  }
  render([message], { detailMode: "compact", describeTool: () => ({ label: "Read src\\data\\file.txt" }), texts: { stepError: "Failed" } });
  assert.equal(container.querySelector("[data-step=filename]")?.textContent, "file.txt");
  assert.equal(container.querySelector("[data-step=error]")?.textContent, "Failed");
  render([done("read")], { detailMode: "compact" });
  assert.equal(container.querySelector("[data-step=filename]"), null);
  assert.equal(container.querySelector("[data-step=line]")?.textContent, "read");
});

test("long groups still have a second collapse button", () => {
  render(Array.from({ length: 11 }, (_, index) => done(String(index))));
  act(() => (header() as HTMLButtonElement).click());
  assert.equal(container.querySelector("[data-step=group-collapse]")?.textContent, "Collapse");
});

test("commands, URLs and oversized tails truncate at the end", () => {
  for (const label of [
    "npm test -- a/b && build ...", "Read https://example.com/data?query=report",
    "Read https://example.com/search?q=src/file.txt", "Read src/" + "a".repeat(49),
  ]) {
    render([done("read")], { detailMode: "compact", describeTool: () => ({ label }) });
    assert.equal(container.querySelector("[data-step=filename]"), null, label);
    assert.equal(container.querySelector("[data-step=line] [title]"), null, "the visible label needs no tooltip");
    const text = container.querySelector<HTMLElement>("[data-step=line] .qsl\\:truncate")!;
    assert.equal(text.textContent, label);
    assert.ok(text.classList.contains("qsl:truncate"));
  }
});
