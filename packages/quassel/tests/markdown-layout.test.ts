import { window } from "./dom";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, test } from "node:test";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { ChatMessages, Markdown } from "../src/index";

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

const render = (text: string, streaming = false) => act(() => root.render(createElement(Markdown, { text, streaming })));
const css = readFileSync(new URL("../build/chat.css", import.meta.url), "utf8");
const rules = [...css.matchAll(/^  (\[data-quassel-markdown\].+?) \{([\s\S]*?)^  \}/gm)];
function rule(selector: string) {
  const match = rules.find(([, selectors]) => selectors.trim().split(/, (?=\[data-quassel-markdown\])/).includes(`[data-quassel-markdown] ${selector}`));
  assert.ok(match, selector);
  return match[2];
}
const units = (amount: number) => `calc(${amount} * var(--qsl-md-unit))`;
const blockGap = () => rule(":where(p, ul, ol, blockquote, pre, [data-quassel-code], [data-quassel-table])");

test("headings scale from the base and only an explicit divider draws a rule", () => {
  render("# Title\n\n## Section\n\nText\n\n### Topic\n\n#### Note\n\n##### Detail\n\n---\n\n###### End");
  assert.deepEqual([...container.querySelectorAll("h1,h2,h3,h4,h5,h6,hr")].map((node) => node.tagName),
    ["H1", "H2", "H3", "H4", "H5", "HR", "H6"]);
  assert.ok(css.includes("--qsl-md-unit: calc(var(--qsl-base) / 13)"));
  const headings = ":where(h1, h2, h3, h4, h5, h6)";
  assert.match(rule(headings), /font-weight: 600;/);
  assert.match(rule(headings), /line-height: 1.35;/);
  for (const [selector, size, before, after] of [
    ["h1", 1.65, 24, 8], ["h2", 1.35, 22, 6], ["h3", 1.15, 18, 4], [":where(h4, h5, h6)", 1, 12, 4],
  ] as const) {
    const styles = rule(selector);
    const font = size === 1 ? "var(--qsl-base)" : `calc(var(--qsl-base) * ${size})`;
    assert.ok(styles.includes(`font-size: ${font};`), selector);
    assert.ok(styles.includes(`margin-block: ${units(before)} ${units(after)};`), selector);
    assert.doesNotMatch(styles, /border|padding/);
  }
  assert.match(rule("h1"), /font-weight: 700;/);
  assert.match(rule("h2"), /color: var\(--qsl-heading-accent, var\(--qsl-primary\)\)/);
  assert.match(rule(":where(h4, h5, h6)"), /--qsl-muted-foreground/);
  assert.match(css, /\[data-tone="on-color"\][^{]*h2[^{]*\{\s*color: inherit;/);
  assert.match(rule(headings + " + p"), /margin-top: 0;/);
  assert.match(rule("> div > :first-child"), /margin-top: 0;/);
  assert.match(rule("> div > :last-child"), /margin-bottom: 0;/);
  assert.ok(rule("hr").includes(`margin-block: ${units(16)};`));
  assert.match(rule("hr"), /border-top: 1px solid var\(--qsl-border-soft/);
});

test("paragraphs, lists and code use the same scaled 4 and 8px spacing", () => {
  render("Intro\n\n- Short\n  - Nested\n- Longer\n\n  Second paragraph\n\nAfter\n\n```\nvalue\n```");
  for (const selector of ["p + ul", "li > ul", "li > p + p", "ul + p", "p + pre"]) {
    assert.ok(container.querySelector(selector), selector);
  }
  assert.ok(blockGap().includes(`margin-top: ${units(8)};`));
  for (const selector of ["p + :where(ul, ol)", "li > :where(ul, ol)", "li + li"]) {
    assert.ok(rule(selector).includes(`margin-top: ${units(4)};`), selector);
  }
  for (const selector of ["li + li:has(> p ~ p)", "li:has(> p ~ p) + li"]) {
    assert.ok(rule(selector).includes(`margin-top: ${units(8)};`), selector);
  }
  assert.match(rule("li > p:first-child"), /margin-top: 0;/);
  assert.match(rule("[data-quassel-code] > pre"), /margin-top: 0;/);
  assert.match(rule("pre"), /padding: 0.85em 1.05em;/);
  assert.match(rule("pre"), /border: 1px solid var\(--qsl-code-border/);
  for (const selector of ["code", "pre"]) assert.match(rule(selector), /font-size: 0.9em;/);
});

const alignment = () => [...container.querySelectorAll("tr")].map((row) => [...row.cells].map((cell) => cell.style.textAlign));

test("Markdown alignment wins over numeric inference for headers and body cells", () => {
  render("| Left | Center | Right | Count | Mixed | Missing |\n| :--- | :---: | ---: | --- | --- | --- |\n| 12 | 42 | Text | 25 | 4 | 1 |\n| 7 | 0 | More | **12** | pending | |");
  const expected = ["left", "center", "right", "right", "", ""];
  assert.deepEqual(alignment(), [expected, expected, expected]);
});

test("numeric columns accept signs, currencies, grouping separators, decimals and percentages", () => {
  const values = ["-1,240.50", "1.240,50 €", "$1,200", "CHF 1'240.50", "+1 200", "1\u202f200,5", "12 %", "\u22122.5%", "0"];
  render(["| Name | Amount |", "| --- | --- |", ...values.map((value) => `| Cost | ${value} |`)].join("\n"));
  assert.deepEqual(alignment(), Array.from({ length: values.length + 1 }, () => ["", "right"]));
});

test("streaming defers numeric alignment until the table ends and keeps explicit alignment", () => {
  const start = "| Amount | Label |\n| --- | :---: |\n| 12 | OK |";
  for (const tail of ["", "\n| 1", "\n| 1.", "\n| 1.5 | OK |"]) {
    render(start + tail, true);
    assert.deepEqual(alignment()[0], ["", "center"]);
  }
  render(start + "\n\nMore", true);
  assert.deepEqual(alignment()[0], ["right", "center"]);
  render(start + "\n| unknown | OK |\n\nMore", true);
  assert.deepEqual(alignment()[0], ["", "center"]);
  render(start);
  assert.deepEqual(alignment()[0], ["right", "center"]);
});

test("both chat layouts settle a numeric column when the last token completes", () => {
  for (const layout of ["assistant", "multi-party"] as const) {
    const text = "| Name | Count |\n| --- | --- |\n| Sample | 42 |";
    for (const running of [true, false]) {
      act(() => root.render(createElement(ChatMessages, {
        messages: [{ key: "sample", role: "assistant", text }], layout, running, announce: false,
      })));
      assert.deepEqual(alignment()[0], ["", running ? "" : "right"], layout);
    }
  }
});

test("tables keep compact cells, internal column rules and no zebra stripes", () => {
  assert.match(rule("table"), /font-variant-numeric: tabular-nums;/);
  const cell = rule(":where(th, td)");
  assert.ok(cell.includes(`padding: ${units(2)} ${units(6)};`));
  assert.match(cell, /line-height: 1.35;/);
  assert.match(cell, /border-bottom: 1px solid var\(--qsl-border\);/);
  assert.doesNotMatch(cell, /border:|border-(left|right|top):/);
  assert.match(rule(":where(th, td) + :where(th, td)"), /border-left: 1px solid/);
  assert.match(rule("th"), /padding-block: var\(--qsl-md-unit\);/);
  assert.match(rule("th"), /font-weight: 600;/);
  assert.match(rule("th"), /background: var\(--qsl-secondary\);/);
  assert.doesNotMatch(css, /\[data-quassel-markdown\][^{]*nth-child\(even\)/);
});

test("only the table scrolls and the following paragraph stays in the full answer flow", () => {
  for (const count of [2, 14]) {
    const row = (cell: string) => "|" + (cell + "|").repeat(count);
    const text = [row("Channel"), row("---"), row("Newsletter"), "", "Full width paragraph."].join("\n");
    act(() => root.render(createElement(ChatMessages, {
      messages: [{ key: "report", role: "assistant", text, closed: true }], announce: false,
    })));
    const scroll = container.querySelector("[data-quassel-table]")!;
    assert.ok(scroll.classList.contains("qsl:overflow-x-auto"));
    assert.ok(scroll.classList.contains("qsl:max-w-full"));
    assert.equal(scroll.childElementCount, 1);
    const table = scroll.querySelector("table")!;
    assert.ok(table.classList.contains("qsl:w-full"));
    assert.doesNotMatch(table.className, /min-w|w-max/);
    const paragraph = container.querySelector("[data-quassel-markdown] > div > p")!;
    assert.ok(scroll.nextElementSibling === paragraph);
    assert.equal(paragraph.textContent, "Full width paragraph.");
    assert.ok(blockGap().includes(`margin-top: ${units(8)};`));
  }
  assert.match(rule(":where(th, td)"), /max-width: 44ch;/);
  assert.match(rule(":where(th, td)"), /overflow-wrap: break-word;/);
});

test("quotes have a neutral edge and optional background while links stay underlined", () => {
  const quote = rule("blockquote");
  assert.match(quote, /border-left: 2px solid var\(--qsl-border\);/);
  assert.ok(quote.includes(`padding-inline: ${units(8)};`));
  assert.match(quote, /background: var\(--qsl-blockquote-background, transparent\);/);
  assert.match(quote, /color: var\(--qsl-muted-foreground\);/);
  assert.match(rule("a"), /color: var\(--qsl-primary\);/);
  assert.match(rule("a"), /text-decoration: underline;/);
});
