import { window } from "./dom";
import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { ChatMessages, type CodeBlockOptions, defaultTexts, Markdown, MarkdownCodeBlocks, type Message } from "../src/index";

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

const codeBlockOptions: CodeBlockOptions = {
  showCopyButton: true,
  renderers: { note: ({ language, text, complete }) => createElement("aside", { title: language, "data-complete": complete }, text) },
};
const render = (text: string, options: Partial<Parameters<typeof ChatMessages>[0]> = {}, closed = false, role: Message["role"] = "assistant") =>
  act(() => root.render(createElement(ChatMessages, {
    messages: [{ key: "message", role, text, closed }], codeBlockOptions, announce: false, ...options,
  })));
const notes = () => [...container.querySelectorAll("aside")].map((note) => [note.title, note.textContent, note.dataset.complete]);

test("an open fence below other text stays incomplete, also on the first render of the page", () => {
  render("Three of four files:\n\n```note\n75", { running: true });
  assert.deepEqual(notes(), [["note", "75", "false"]]);
  render("Three of four files:\n\n```note\n75\n```", { running: true });
  assert.deepEqual(notes(), [["note", "75", "true"]]);
});

test("registered fences replace the whole code block and unmatched code keeps its controls", () => {
  const markdown = ["`inline`", "```note title", "  Keep <tags> & spaces  ", "", "```", "~~~js", "value", "~~~", "```constructor", "plain", "```"].join("\n");
  for (const role of ["assistant", "user", "system"] as const) {
    render(markdown, {}, true, role);
    assert.deepEqual(notes(), [["note", "  Keep <tags> & spaces  \n", "true"]]);
    assert.equal(container.querySelector("p code")?.textContent, "inline");
    assert.deepEqual([...container.querySelectorAll("pre code")].map((code) => code.className), ["language-js", "language-constructor"]);
    assert.equal(container.querySelectorAll('button[aria-label="Copy code"]').length, 2);
  }
});

test("each fence settles independently in both transcripts and layouts", () => {
  for (const layout of ["assistant", "multi-party"] as const) {
    for (const transcriptMode of ["all", "latest"] as const) {
      const options = { layout, transcriptMode, running: true };
      const open = "```note\nsame\n```\n\n```note\nsame";
      render(open, options);
      assert.deepEqual(notes(), [["note", "same", "true"], ["note", "same", "false"]]);
      render(open + "\n```", options);
      assert.deepEqual(notes().at(-1), ["note", "same", "true"]);
      render(open, options, true);
      assert.deepEqual(notes().at(-1), ["note", "same", "true"]);
      render(open, { ...options, running: false });
      assert.deepEqual(notes().at(-1), ["note", "same", "true"]);
    }
  }
});

test("streamed code keeps literal text and waits for a valid closing fence", () => {
  for (const [source, body, complete] of [
    ["~~~note", "", "false"],
    ["~~~note\n[item](unfinished ", "[item](unfinished ", "false"],
    ["> ```note\n>  indented ", " indented ", "false"],
    ["````note\n```\n````text", "```\n````text", "false"],
    ["```note\n    ```", "    ```", "false"],
    ["```note\n    ```\n```", "    ```", "true"],
    ["~~~note\n", "", "false"],
    ["~~~note\n~~~", "", "true"],
    ["> ~~~note\n> x\n> ~~~\n\nMore text", "x", "true"],
  ]) {
    render(source, { running: true });
    assert.deepEqual(notes(), [["note", body, complete]], source);
  }
});

test("standalone Markdown uses the same renderers and preserves each streamed edit", () => {
  for (const text of ["item", "item ", "item  "]) {
    act(() => root.render(createElement(MarkdownCodeBlocks, {
      options: codeBlockOptions, texts: defaultTexts, children: createElement(Markdown, { text: "```note\n" + text, streaming: true }),
    })));
    assert.deepEqual(notes(), [["note", text, "false"]]);
  }
});

test("mention formatting leaves custom code literal in a multi-party message", () => {
  const text = "@editor\n\n~~~note\n@editor";
  render(text, { layout: "multi-party", running: true, messages: [
    { key: "reply", role: "assistant", text, mentions: [{ id: "editor", name: "editor" }] },
  ] });
  assert.equal(container.querySelector("[data-chat=mention]")?.textContent, "@editor");
  assert.deepEqual(notes(), [["note", "@editor", "false"]]);
});

test("code blocks keep vertical scrolling for the transcript unless they have their own height", () => {
  const classes = () => container.querySelector('[data-chat="code-block"]')?.className ?? "";
  render("```js\nvalue\n```", { codeBlockOptions: { wrap: true } }, true);
  assert.match(classes(), /overscroll-x-contain/);
  assert.doesNotMatch(classes(), /overscroll-y-contain|overscroll-contain/);
  render("```js\nvalue\n```", { codeBlockOptions: { maxHeight: 200 } }, true);
  assert.match(classes(), /overscroll-y-contain/);
});
