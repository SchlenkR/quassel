import { window } from "./dom";
import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { ChatInputToolbar, englishTexts, germanTexts } from "../src/index";

let root: Root;
let container: HTMLElement;
let sent: string[];
beforeEach(() => {
  container = window.document.createElement("div") as unknown as HTMLElement;
  window.document.body.appendChild(container as never);
  root = createRoot(container);
  sent = [];
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

type Options = Partial<Parameters<typeof ChatInputToolbar>[0]>;
const render = (suggestions?: readonly string[], options: Options = {}) => act(() => root.render(createElement(ChatInputToolbar, {
  onSend: (text) => { sent.push(text); }, attachments: false, suggestions, ...options,
})));
const textarea = () => container.querySelector("textarea")!;
const indicator = () => container.querySelector("textarea + svg");
const key = (key: string, init: NonNullable<ConstructorParameters<typeof window.KeyboardEvent>[1]> = {}) => {
  const event = new window.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init });
  act(() => textarea().dispatchEvent(event as never));
  return event;
};
const changeDraft = (value: string) => act(() => {
  Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value")!.set!.call(textarea(), value);
  textarea().dispatchEvent(new window.Event("input", { bubbles: true }) as never);
});

test("arrows wrap through the first four nonblank suggestions and keep the draft empty", () => {
  render(["", "First", "Second", "  ", "Third", "Fourth", "Fifth"], { texts: germanTexts });
  const input = textarea();
  const hint = document.getElementById(input.getAttribute("aria-describedby")!)!;
  assert.equal(input.placeholder, "First");
  assert.equal(indicator()?.getAttribute("aria-hidden"), "true");
  assert.equal(indicator()?.closest("button, [title]"), null);
  assert.equal(indicator()?.querySelector("title"), null);
  assert.equal(key("ArrowUp").defaultPrevented, true);
  assert.equal(input.placeholder, "Fourth");
  for (const suggestion of ["First", "Second", "Third", "Fourth"]) {
    assert.equal(key("ArrowDown").defaultPrevented, true);
    assert.equal(input.placeholder, suggestion);
    assert.equal(hint.textContent, germanTexts.suggestionHint.replace("{suggestion}", suggestion));
    assert.equal(input.value, "");
  }
  key("Enter");
  assert.deepEqual(sent, []);
});

test("only plain Tab takes the suggestion and leaves an editable draft with the caret at the end", async () => {
  render(["First", "Second"]);
  const input = textarea();
  act(() => input.focus());
  key("ArrowDown");
  for (const modifier of ["shiftKey", "ctrlKey", "metaKey", "altKey"]) {
    assert.equal(key("Tab", { [modifier]: true }).defaultPrevented, false);
    assert.equal(input.value, "");
  }
  assert.equal(key("Tab").defaultPrevented, true);
  assert.equal(input.value, "Second");
  assert.equal(document.activeElement, input);
  assert.equal(input.selectionStart, input.value.length);
  assert.equal(input.selectionEnd, input.value.length);
  assert.deepEqual(sent, []);
  changeDraft(" ");
  assert.equal(input.placeholder, englishTexts.placeholder);
  assert.equal(input.hasAttribute("aria-describedby"), false);
  assert.equal(indicator(), null);
  for (const name of ["ArrowDown", "ArrowUp", "Tab"]) assert.equal(key(name).defaultPrevented, false);
  changeDraft("Edited");
  await act(async () => { key("Enter"); });
  assert.deepEqual(sent, ["Edited"]);
  assert.equal(input.placeholder, "Second");
});

test("selection survives equal lists and clearing the draft, and resets on changed content", () => {
  render(["One", "Two"]);
  key("ArrowDown");
  render(["One", "Two"]);
  assert.equal(textarea().placeholder, "Two");
  changeDraft("Draft");
  changeDraft("");
  assert.equal(textarea().placeholder, "Two");
  render(["New first", "Two"]);
  assert.equal(textarea().placeholder, "New first");
  key("ArrowDown");
  changeDraft("Keep editing");
  render(["New", "List"]);
  assert.equal(textarea().value, "Keep editing");
  changeDraft("");
  assert.equal(textarea().placeholder, "New");
});

test("composition leaves arrows and Tab to the IME", () => {
  render(["One", "Two"]);
  for (const name of ["Tab", "ArrowUp", "ArrowDown"]) {
    assert.equal(key(name, { isComposing: true }).defaultPrevented, false);
    assert.equal(key(name, { keyCode: 229 }).defaultPrevented, false);
  }
  act(() => textarea().dispatchEvent(new window.CompositionEvent("compositionstart", { bubbles: true }) as never));
  assert.equal(textarea().placeholder, englishTexts.placeholder);
  for (const name of ["Tab", "ArrowUp", "ArrowDown"]) assert.equal(key(name).defaultPrevented, false);
  act(() => textarea().dispatchEvent(new window.CompositionEvent("compositionend", { bubbles: true }) as never));
  assert.equal(textarea().placeholder, "One");
  assert.equal(textarea().value, "");
});

test("every layout can steer with one suggestion and restores its placeholder and keys without suggestions", () => {
  for (const layout of ["card", "inline", "toolbar", "pill"] as const) {
    const options = { layout, running: true };
    render(["One"], options);
    assert.equal(textarea().placeholder, "One");
    assert.equal(indicator(), null);
    assert.equal(key("ArrowDown").defaultPrevented, true);
    assert.equal(key("ArrowUp").defaultPrevented, true);
    assert.equal(key("Tab").defaultPrevented, true);
    assert.equal(textarea().value, "One");
    changeDraft("");
    for (const suggestions of [undefined, [], ["", "  "]]) {
      render(suggestions, options);
      assert.equal(textarea().placeholder, englishTexts.steeringPlaceholder);
      for (const name of ["Tab", "ArrowUp", "ArrowDown"]) assert.equal(key(name).defaultPrevented, false);
    }
  }
});

test("auto-grow measures the empty rows even when the suggestion wraps", () => {
  render();
  const input = textarea();
  input.style.lineHeight = "20px";
  input.style.padding = "4px";
  Object.defineProperty(input, "clientHeight", { value: 28 });
  Object.defineProperty(input, "scrollHeight", { get: () => !input.value && input.placeholder === englishTexts.placeholder ? 28 : 88 });
  const options = { rows: 1, maxRows: 5 };
  render([], options);
  assert.equal(input.style.height, "28px");
  render(["One", "A longer suggestion that wraps across several lines."], options);
  key("ArrowDown");
  assert.equal(input.style.height, "28px");
  key("Tab");
  assert.equal(input.style.height, "88px");
  changeDraft("");
  assert.equal(input.style.height, "28px");
  render([], options);
  assert.equal(input.style.height, "28px");
});
