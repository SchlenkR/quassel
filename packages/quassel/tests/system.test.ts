import { window } from "./dom";
import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { applyEvent, ChatMessages, germanTexts, type Message } from "../src/index";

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

const at = "2026-01-01T12:00:00Z";
const notice: Message = { key: "notice", role: "system", text: "Error log **ready**.", at };
const render = (messages: Message[], options: Omit<Parameters<typeof ChatMessages>[0], "messages"> = {}) =>
  act(() => root.render(createElement(ChatMessages, { messages, announce: false, ...options })));
const rows = () => [...container.querySelectorAll<HTMLElement>("[data-message=system]")];

test("system events keep the producer's tone regardless of the wording", () => {
  const messages = [undefined, "neutral", "warning", "error"] as const;
  const input = messages.reduce<Message[]>((all, tone) =>
    applyEvent(all, { kind: "system", text: "Error log ready.", tone, at }), []);
  assert.deepEqual(input.map((message) => message.tone), messages);
  render(input, { texts: germanTexts });
  const entries = rows();
  for (const [index, tone, icon, color, label] of [
    [0, "neutral", "refresh-cw", "muted-foreground", null],
    [1, "neutral", "refresh-cw", "muted-foreground", null],
    [2, "warning", "triangle-alert", "warning", "Warnung"],
    [3, "error", "circle-alert", "destructive", "Fehler"],
  ] as const) {
    const row = entries[index];
    assert.equal(row.dataset.tone, tone);
    assert.ok(row.classList.contains("qsl:text-" + color));
    assert.doesNotMatch(row.className, /before:|border|qsl:bg-|qsl:pl-/);
    assert.equal(row.querySelector(".lucide-" + icon)?.getAttribute("width"), "12");
    assert.equal(row.querySelector("[role=img]")?.getAttribute("aria-label") ?? null, label);
  }
});

test("the neutral icon hook can replace or hide the icon without changing warning and error semantics", () => {
  const calls: string[] = [];
  render([notice, { ...notice, key: "warning", tone: "warning" }, { ...notice, key: "error", tone: "error" }], {
    renderSystemIcon: (message) => {
      calls.push(message.key);
      return createElement("span", { "data-host": "icon" });
    },
  });
  assert.deepEqual(calls, ["notice"]);
  assert.ok(rows()[0].querySelector("[aria-hidden=true] [data-host=icon]"));
  assert.equal(rows()[1].querySelector("[role=img]")?.getAttribute("aria-label"), "Warning");
  assert.equal(rows()[2].querySelector("[role=img]")?.getAttribute("aria-label"), "Error");
  render([notice], { renderSystemIcon: () => null });
  assert.equal(rows()[0].childElementCount, 1);
  render([notice], { renderSystemIcon: () => undefined });
  assert.ok(rows()[0].querySelector(".lucide-refresh-cw"));
});

test("an automatic turn keeps its timestamp, Markdown and attachments", () => {
  render([
    { key: "answer", role: "assistant", text: "Done.", closed: true, at },
    { ...notice, attachments: [{ name: "log.txt", url: "data:text/plain,ok", mediaType: "text/plain", size: 2 }] },
    { key: "next", role: "assistant", text: "Checked.", closed: true, at },
  ], { showTimestamps: true, timestampOptions: { position: "above" } });
  const row = rows()[0];
  const block = row.closest("[data-chat-block=system]")!;
  assert.ok(block.querySelector("time[data-timestamp=visible]"));
  assert.ok(block.classList.contains("qsl:mt-[var(--qsl-chat-message-gap,12px)]"));
  assert.equal(container.querySelectorAll("time[data-timestamp=visible]").length, 2);
  assert.equal(row.querySelector("strong")?.textContent, "ready");
  assert.match(row.querySelector("ul")?.textContent ?? "", /log.txt/);
});
