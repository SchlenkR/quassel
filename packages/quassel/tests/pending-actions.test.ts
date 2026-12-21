import { window } from "./dom";
import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { act, createElement, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { ChatMessages, ChatPanel, type ChatAnnouncement, type Message, type PendingAction } from "../src/index";

const question = (key: string, text: string, action: Partial<PendingAction> = {}): Message =>
  ({ key, role: "action", text, closed: true, action: { actionId: key, owner: null, payload: {}, ...action } });
const user: Message = { key: "u", role: "user", text: "Prepare the release notes.", closed: true };
const answered = question("a1", "Which audience?", { status: "approved", result: "End users" });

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

const chat = (messages: Message[], options: Options = {}) => createElement(ChatMessages, { messages, ...options });
const render = (element: ReactNode) => act(() => root.render(element));
const inPanel = (messages: Message[], options: Options = {}) =>
  render(createElement(ChatPanel, { composer: createElement("textarea", { "data-testid": "input" }), children: chat(messages, options) }));

const bar = () => container.querySelector("[data-chat=bar]");
const transcript = () => container.querySelector("[data-quassel-transcript]");
const bodies = () => [...container.querySelectorAll("[data-bar=body]")].map((element) => element.textContent);
const labels = () => [...container.querySelectorAll("[data-bar=entry] [data-bar=label]")].map((element) => element.textContent);

test("an open action is an attention entry in the bar right above the composer, not in the transcript", () => {
  inPanel([user, question("q1", "Publish the draft?")]);
  assert.deepEqual(labels(), ["Action"]);
  assert.deepEqual(bodies(), ["Publish the draft?waiting for input"]);
  assert.equal(bar()?.getAttribute("data-attention"), "true");
  assert.equal(container.querySelector("[data-bar=entry]")?.getAttribute("aria-expanded"), "true");
  assert.doesNotMatch(transcript()?.textContent ?? "", /Publish the draft/);
  const composer = container.querySelector("[data-chat=composer]");
  assert.ok(composer?.contains(bar()));
  assert.equal(bar()?.parentElement?.nextElementSibling?.getAttribute("data-testid"), "input");
  assert.equal(container.querySelector("[data-chat=actions]"), null);
});

test("a resolved action is a receipt in the transcript and takes the bar away", () => {
  inPanel([user, question("q1", "Publish the draft?")]);
  inPanel([user, question("q1", "Publish the draft?", { status: "approved", result: "published" })]);
  assert.equal(bar(), null);
  assert.ok(!transcript()?.classList.contains("qsl:[--qsl-fade-overlap:0px]"));
  assert.match(transcript()?.textContent ?? "", /Publish the draft\?published/);
  assert.ok(transcript()?.querySelector("[data-action=resolved]"));
});

test("without a composer, or outside a panel, open actions stay inline", () => {
  render(createElement(ChatPanel, { children: chat([user, question("q1", "Publish the draft?")]) }));
  assert.equal(bar(), null);
  assert.match(transcript()?.textContent ?? "", /Publish the draft\?waiting for input/);

  render(chat([user, question("q1", "Publish the draft?")]));
  assert.equal(bar(), null);
  assert.match(transcript()?.textContent ?? "", /Publish the draft\?waiting for input/);
});

test("several open actions are entries in chronological order, answered ones stay in the transcript", () => {
  const texts = { pendingAction: "" };
  inPanel([user, question("q1", "First?"), answered, question("q2", "Second?"), question("q3", "Third?")], { texts });
  assert.deepEqual(bodies(), ["First?", "Second?", "Third?"]);
  assert.deepEqual([...container.querySelectorAll("[data-bar=entry]")].map((element) => element.getAttribute("aria-expanded")), ["true", "false", "false"]);
  assert.match(transcript()?.textContent ?? "", /Which audience\?End users/);
  assert.doesNotMatch(transcript()?.textContent ?? "", /First|Second|Third/);
});

test("renderAction fills the entry, describeAction names it, and the generic card is the fallback", () => {
  const renderAction = (action: PendingAction, text: string) => action.owner === "choice"
    ? createElement("div", { "data-testid": "choice" }, `${text} ${action.status ?? "open"}`)
    : undefined;
  const describeAction = (action: PendingAction) => action.owner === "choice"
    ? { label: "Choice", count: 3, summary: "Pick a source", icon: createElement("i", { "data-testid": "icon" }) }
    : undefined;
  const options = { renderAction, describeAction };
  inPanel([user, question("q1", "Pick one", { owner: "choice" }), question("q2", "Publish the draft?")], options);
  const [choice, generic] = [...container.querySelectorAll("[data-bar=entry]")];
  assert.equal(choice.textContent, "Choice3");
  assert.ok(choice.querySelector("[data-testid=icon]"));
  assert.ok(generic.querySelector("svg"));
  assert.equal(generic.textContent, "ActionPublish the draft?");
  assert.equal(container.querySelector("[data-bar=head]")?.textContent, "Pick a source");
  assert.equal(bar()?.querySelector("[data-testid=choice]")?.textContent, "Pick one open");
  assert.ok(bar()?.querySelector("[data-action=waiting]"));
  assert.equal(transcript()?.querySelector("[data-testid=choice]"), null);

  inPanel([user, question("q1", "Pick one", { owner: "choice", status: "approved", result: "A" }), question("q2", "Publish the draft?")], options);
  assert.equal(transcript()?.querySelector("[data-testid=choice]")?.textContent, "Pick one approved");
  assert.equal(bar()?.querySelector("[data-testid=choice]"), null);
  assert.deepEqual(labels(), ["Action"]);
});

test("the head of an open action dismisses it through onDismissAction and keeps the host texts", () => {
  const dismissed: string[] = [];
  const options = { onDismissAction: (actionId: string) => dismissed.push(actionId), texts: { pendingAction: "awaiting reply", dismissAction: "Discard", actionDismissed: "discarded" } };
  inPanel([user, question("q1", "Publish the draft?")], options);
  const buttons = [...bar()?.querySelectorAll("button") ?? []];
  const button = buttons.find((element) => element.getAttribute("aria-label") === "Discard");
  assert.ok(button);
  assert.ok(container.querySelector("[data-bar=head]")?.contains(button));
  assert.equal(buttons.filter((element) => element.textContent === "Discard").length, 0);
  assert.match(bar()?.textContent ?? "", /awaiting reply/);
  act(() => (button as unknown as { click: () => void }).click());
  assert.deepEqual(dismissed, ["q1"]);

  inPanel([user, question("q1", "Publish the draft?", { status: "dismissed", result: null })], options);
  assert.equal(bar(), null);
  assert.match(transcript()?.textContent ?? "", /Publish the draft\?discarded/);
});

test("without onDismissAction the generic entry has no head, and with it the head repeats nothing", () => {
  inPanel([user, question("q1", "Publish the draft?")]);
  assert.equal(container.querySelector("[data-bar=head]"), null);
  assert.equal(bar()?.textContent?.split("Publish the draft?").length, 2);
  inPanel([user, question("q1", "Publish the draft?")], { onDismissAction: () => undefined });
  assert.equal(container.querySelector("[data-bar=head]")?.textContent, "");
  assert.equal(bar()?.textContent?.split("Publish the draft?").length, 2);
});

test("a new open action is still announced", () => {
  const announced: ChatAnnouncement[] = [];
  const announce = (announcement: ChatAnnouncement) => {
    announced.push(announcement);
    return undefined;
  };
  inPanel([user], { announce });
  inPanel([user, question("q1", "Publish the draft?")], { announce });
  assert.deepEqual(announced.map(({ kind, message }) => [kind, message.key]), [["action", "q1"]]);
});

test("the generic card in the bar has two lines and no frame of its own", () => {
  inPanel([question("q1", "Include the draft?")], { onDismissAction: () => {} });
  const action = bar()!.querySelector("[data-action=open]")!;
  assert.ok(transcript()?.classList.contains("qsl:[--qsl-fade-overlap:0px]"));
  assert.equal(action.childElementCount, 2);
  assert.equal(action.firstElementChild?.textContent, "Include the draft?");
  assert.ok(action.lastElementChild?.querySelector("[data-action=waiting]"));
  assert.equal(action.querySelector("button"), null);
  assert.ok(!bar()!.querySelector("[data-slot=card]"));
  assert.doesNotMatch(action.className, /border|shadow|rounded|qsl:p[xlyr]?-/);
});

test("adjacent resolved actions show a quiet question and a labeled outcome with the normal block gap", () => {
  const skipped = question("skip", "Include the appendix?", { status: "dismissed", result: "Already linked." });
  render(chat([answered, skipped]));
  const blocks = [...transcript()!.querySelectorAll("[data-chat-block=action]")];
  assert.equal(blocks.length, 2);
  assert.ok(blocks[1].classList.contains("qsl:mt-[var(--qsl-chat-message-gap,12px)]"));
  for (const [index, icon, label, result] of [[0, "check", "approved", "End users"], [1, "x", "dismissed", "Already linked."]] as const) {
    const row = blocks[index].querySelector("[data-action=resolved]")!;
    assert.ok(row.previousElementSibling?.classList.contains("qsl:text-muted-foreground"));
    assert.ok(!row.classList.contains("qsl:text-muted-foreground"));
    assert.equal(row.textContent, result);
    assert.equal(row.querySelector(".lucide-" + icon)?.getAttribute("aria-label"), label);
    assert.ok(!blocks[index].querySelector("[data-slot=card], button"));
  }
});

test("dismissal reasons and empty results use the host's fallback labels", () => {
  const input = [
    question("one", "First?", { status: "dismissed", result: { reason: "Duplicate" } }),
    question("two", "Second?", { status: "dismissed", result: null }),
    question("three", "Third?", { status: "approved" }),
  ];
  render(chat(input, { texts: { actionApproved: "Accepted", actionDismissed: "Skipped" } }));
  assert.deepEqual([...container.querySelectorAll("[data-action=resolved]")].map((row) => row.textContent),
    ["Duplicate", "Skipped", "Accepted"]);
});
