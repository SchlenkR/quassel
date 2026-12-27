import "./dom";
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { act } from "react";
import { defineChatElement, mountChat, type EmbeddedChat, type EmbedOptions, type QuasselChatElement } from "../src/embed";

let target: HTMLElement;
let chat: EmbeddedChat;

const mount = (options: EmbedOptions) => act(async () => {
  target = document.createElement("div");
  document.body.append(target);
  chat = mountChat(target, options);
});
const run = (work: () => void) => act(async () => work());

afterEach(async () => {
  if (chat) await run(() => chat.unmount());
  document.body.replaceChildren();
});

test("a host without React sends events and sees them in the transcript", async () => {
  await mount({ onSend: () => {} });
  await run(() => {
    chat.dispatch({ kind: "status", running: true });
    chat.dispatch({ kind: "user", text: "When do we ship?" });
    chat.dispatch({ kind: "text", delta: "On **Friday**.", cursor: { conversationId: "c", sequence: 1, offset: 0 } });
  });
  assert.match(target.textContent!, /When do we ship\?/);
  assert.equal(target.querySelector("strong, [data-streamdown=strong]")?.textContent, "Friday");
  assert.equal(chat.messages.length, 2);
  const working = () => target.querySelector("[data-chat=working-dot], [data-chat=working]") !== null;
  assert.equal(working(), false);
  await run(() => chat.dispatch({ kind: "turn-done" }));
  assert.equal(working(), true);
  await run(() => chat.dispatch({ kind: "status", running: false }));
  assert.equal(working(), false);
  await run(() => chat.unmount());
  assert.equal(target.childNodes.length, 0);
});

test("a widget made of DOM nodes keeps its state until its action is resolved", async () => {
  let built = 0;
  await mount({
    onSend: () => {},
    renderAction: (action, text) => {
      if (action.status || action.owner !== "name") return undefined;
      built += 1;
      const form = document.createElement("form");
      const input = document.createElement("input");
      form.append(text, input);
      return form;
    },
  });
  await run(() => chat.dispatch({ kind: "action", actionId: "a", owner: "name", text: "Name?", payload: {} }));
  const input = target.querySelector<HTMLInputElement>("form input")!;
  input.value = "Release 2.4";
  await run(() => {
    chat.dispatch({ kind: "user", text: "One moment." });
    chat.update({ running: true });
  });
  assert.equal(target.querySelector("form input"), input);
  assert.equal(input.value, "Release 2.4");
  assert.equal(built, 1);
  await run(() => chat.dispatch({ kind: "action-resolved", actionId: "a", status: "approved", result: "Release 2.4" }));
  assert.equal(target.querySelector("form"), null);
  assert.match(target.textContent!, /Release 2\.4/);
});

test("host content accepts nodes, fragments and text, and undefined keeps the default", async () => {
  const pause = document.createElement("button");
  pause.textContent = "Pause";
  const fragment = document.createDocumentFragment();
  fragment.append("Nothing ", "yet");
  await mount({ onSend: () => {}, emptyState: fragment, composer: { toolbarLeft: pause, attachments: false } });
  assert.match(target.textContent!, /Nothing yet/);
  assert.ok(target.contains(pause));
  await run(() => chat.update({ running: true }));
  await run(() => chat.update({ running: false }));
  assert.match(target.textContent!, /Nothing yet/);
  assert.ok(target.contains(pause));
  await run(() => chat.update({
    messages: [{ key: "t", role: "tool", text: "lookup", tool: { id: "t", name: "lookup", arguments: "{}", result: "ok" } }],
    detailMode: "full",
    renderTool: () => undefined,
  }));
  assert.match(target.textContent!, /lookup/);
});

test("the element carries options over a move and reports what the user sends", async () => {
  defineChatElement();
  defineChatElement();
  const element = document.createElement("quassel-chat") as QuasselChatElement;
  element.messages = [{ key: "1", role: "assistant", text: "Hello", closed: true }];
  await run(() => document.body.append(element));
  assert.match(element.textContent!, /Hello/);
  await run(() => document.body.prepend(element));
  assert.match(element.textContent!, /Hello/);
  const sent: string[] = [];
  element.addEventListener("quassel-send", (event) => sent.push((event as CustomEvent<{ text: string }>).detail.text));
  await run(() => element.insert("Hi"));
  await run(() => element.querySelector<HTMLButtonElement>("button[aria-label=Send]")!.click());
  assert.deepEqual(sent, ["Hi"]);
  await run(() => element.dispatch({ kind: "status", running: true }));
  assert.equal(element.running, true);
  await run(() => element.remove());
  assert.equal(element.childNodes.length, 0);
});
