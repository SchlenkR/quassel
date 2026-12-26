import { Window } from "happy-dom";

export const window = new Window({ url: "http://localhost/" });

const globals = {
  window,
  document: window.document,
  navigator: window.navigator,
  Node: window.Node,
  Element: window.Element,
  HTMLElement: window.HTMLElement,
  DocumentFragment: window.DocumentFragment,
  CustomEvent: window.CustomEvent,
  customElements: window.customElements,
  HTMLIFrameElement: window.HTMLIFrameElement,
  Event: window.Event,
  DOMRect: window.DOMRect,
  ResizeObserver: window.ResizeObserver,
  getComputedStyle: window.getComputedStyle.bind(window),
  requestAnimationFrame: window.requestAnimationFrame.bind(window),
  cancelAnimationFrame: window.cancelAnimationFrame.bind(window),
  MutationObserver: window.MutationObserver,
  KeyboardEvent: window.KeyboardEvent,
  IS_REACT_ACT_ENVIRONMENT: true,
};

Object.entries(globals).forEach(([name, value]) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true }));
