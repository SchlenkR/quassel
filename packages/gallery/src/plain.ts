import { mountChat, type ChatEvent } from "@schlenkr/quassel/embed";
import "@schlenkr/quassel/chat.css";

document.documentElement.dataset.theme = new URLSearchParams(location.search).get("theme") ?? "light";

const conversationId = "plain";
let sequence = 0;

const wait = (milliseconds: number) => new Promise((resolve) => setTimeout(resolve, milliseconds));

const chat = mountChat(document.querySelector<HTMLElement>("#chat")!, {
  maxWidth: 760,
  composer: { rows: 1, attachments: false },
  detailMode: "chips",
  messages: [{ key: "hello", role: "assistant", text: "This page uses no React. Send a message.", closed: true }],
  onSend: (text) => void answer(text),
  describeAction: () => ({ label: "Date" }),
  onDismissAction: (actionId) => chat.dispatch({ kind: "action-resolved", actionId, status: "dismissed", result: null }),
  renderAction: (action, question) => action.status ? undefined : dateForm(question, (date) => {
    chat.dispatch({ kind: "action-resolved", actionId: action.actionId, status: "approved", result: date });
    void write(`Noted: **${date}**.`);
  }),
});

function dateForm(question: string, onChoose: (date: string) => void): HTMLElement {
  const form = document.createElement("form");
  form.className = "date-form";
  form.innerHTML = `<p></p><input type="date" required value="2027-01-15" aria-label="Date"><button>Choose</button>`;
  form.querySelector("p")!.textContent = question;
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    onChoose(form.querySelector("input")!.value);
  });
  return form;
}

async function write(text: string) {
  const cursor = { conversationId, sequence: sequence += 1, offset: 0 };
  chat.dispatch({ kind: "status", running: true });
  for (const word of text.split(/(?<= )/)) {
    chat.dispatch({ kind: "text", delta: word, cursor });
    await wait(60);
  }
  chat.dispatch({ kind: "turn-done" });
  chat.dispatch({ kind: "status", running: false });
}

async function answer(text: string) {
  const id = crypto.randomUUID();
  const events: ChatEvent[] = [
    { kind: "user", text },
    { kind: "status", running: true },
    { kind: "tool", id, name: "read_calendar", arguments: "{}" },
  ];
  events.forEach(chat.dispatch);
  await wait(2500);
  chat.dispatch({ kind: "tool-result", id, result: "Three free days" });
  await write("The calendar has three free days.");
  chat.dispatch({ kind: "action", actionId: crypto.randomUUID(), owner: "date", text: "Which day suits you?", payload: {} });
}
