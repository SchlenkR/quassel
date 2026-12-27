import type { ChatEvent, Message } from "@schlenkr/quassel";

const at = (minute: number) => `2026-09-26T09:${String(minute).padStart(2, "0")}:00Z`;

const tool = (key: string, name: string, args: string, result: string | undefined, time: number | string, isError = false): Message => ({
  key,
  role: "tool",
  text: `${name} ${args}`,
  closed: true,
  at: typeof time === "number" ? at(time) : time,
  tool: { id: key, name, arguments: args, result, isError },
});

const loginPage = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="300" viewBox="0 0 480 300"><rect width="480" height="300" fill="#f1f5f9"/><rect x="140" y="40" width="200" height="220" rx="10" fill="#fff" stroke="#cbd5e1"/><rect x="165" y="80" width="150" height="24" rx="4" fill="#e2e8f0"/><rect x="165" y="120" width="150" height="24" rx="4" fill="#e2e8f0"/><rect x="165" y="170" width="150" height="30" rx="6" fill="#3b82f6"/><rect x="190" y="220" width="100" height="8" rx="4" fill="#cbd5e1"/></svg>`;

export const research: Message[] = [
  {
    key: "u1",
    role: "user",
    text: "Which of our open issues are about the login page?",
    closed: true,
    at: at(12),
    attachments: [{ name: "login-page.svg", mediaType: "image/svg+xml", size: 498, url: `data:image/svg+xml,${encodeURIComponent(loginPage)}` }],
  },
  { key: "th1", role: "thinking", text: "Search the tracker, then group the hits by topic.", closed: true, at: at(12) },
  tool("t1", "search_issues", '{ "query": "login" }', '{ "hits": 7 }', 12),
  tool("t2", "read_issue", '{ "id": 412 }', '{ "title": "Password reset mail arrives late" }', 12),
  tool("t3", "read_issue", '{ "id": 415 }', '{ "title": "Remember me is ignored on Safari" }', 13),
  {
    key: "a1",
    role: "assistant",
    closed: true,
    at: at(13),
    text: [
      "Seven open issues touch the login page. They fall into three groups:",
      "",
      "| Topic | Issues | Oldest |",
      "|---|---|---|",
      "| Password reset | 3 | #398 |",
      "| Session handling | 2 | #412 |",
      "| Layout on mobile | 2 | #420 |",
      "",
      "The **session handling** issues share a root cause: the `remember_me` cookie is set without `SameSite`.",
    ].join("\n"),
  },
  { key: "u2", role: "user", text: "Fix the cookie and open a pull request.", closed: true, at: at(14) },
  tool("t4", "read_file", '{ "path": "src/auth/session.ts" }', "...", 14),
  tool("t5", "edit_file", '{ "path": "src/auth/session.ts" }', '{ "changed": 1 }', 14),
  tool("t6", "run_tests", '{ "filter": "auth" }', undefined, 15),
];

const notes = [
  "## Version 2.4",
  "",
  "- Export any table as CSV.",
  "- Search results load twice as fast.",
  "- Dark mode follows the system.",
].join("\n");

export const checks: Message[] = [
  { key: "plan", role: "thinking", text: "Check blockers.", closed: true, at: at(28) },
  tool("search", "search_issues", '{ "version": "2.4" }', '{ "blockers": 0 }', 28),
  tool("tests", "run_tests", '{ "suite": "all" }', '{ "passed": 248 }', 28),
  tool("read", "read_file", '{ "path": "latency.csv" }', "2.3,240\n2.4,120", 29),
];

export const release: Message[] = [
  { key: "request", role: "user", text: "Is 2.4 ready? Check search speed too.", at: at(28) },
  ...checks,
  {
    key: "summary", role: "assistant", closed: true, at: at(29),
    text: [
      "**All 248 tests passed.** No open issue blocks the release.",
      "",
      "```latency",
      "2.3,240",
      "2.4,120",
      "```",
    ].join("\n"),
  },
];

export const rollout: Message[] = [
  { key: "request", role: "user", text: "How far along is the rollout?", at: at(41) },
  {
    key: "status", role: "assistant", closed: true, at: at(42),
    text: [
      "Version **2.4** is live in three of four regions.",
      "",
      "```progress",
      "75",
      "```",
    ].join("\n"),
  },
];

export const performanceReport: Message[] = [
  { key: "request", role: "user", text: "How fast is search now?", at: at(48) },
  {
    key: "report", role: "assistant", closed: true, at: at(49),
    text: [
      "## Search latency",
      "",
      "Median latency fell by **50%** across 10,000 searches.",
      "",
      "| Percentile | Version 2.3 | Version 2.4 |",
      "| --- | ---: | ---: |",
      "| Median | 240 ms | 120 ms |",
      "| 95th | 480 ms | 290 ms |",
      "| 99th | 810 ms | 460 ms |",
      "",
      "Run the same benchmark locally.",
      "",
      "```sh",
      "npm run bench -- search",
      "```",
    ].join("\n"),
  },
];

const docs = { id: "docs", name: "Documentation" };
const support = { id: "support", name: "Support" };
const engineering = { id: "engineering", name: "Engineering" };

export const channel: Message[] = [
  {
    key: "draft", role: "assistant", author: docs, at: at(34),
    text: "Please review the **2.4** release notes.",
    attachments: [{ name: "release-notes.md", mediaType: "text/markdown", size: notes.length, url: `data:text/markdown,${encodeURIComponent(notes)}` }],
    reactions: [{ key: "Approved", count: 2, mine: true }],
  },
  { key: "review", role: "assistant", author: engineering, parentId: "draft", at: at(35), text: "The search numbers look right." },
  { key: "edit", role: "user", author: support, parentId: "draft", at: at(36), text: "Can we link to the export guide?" },
  { key: "checked", role: "user", author: support, at: at(37), text: "I added a link to the CSV export guide." },
  {
    key: "ready", role: "assistant", author: engineering, at: at(38),
    badges: [{ label: "Released", tone: "success" }],
    text: "@Support, can you post the notes today?",
    mentions: [support],
  },
];

export const report: Message[] = [
  { key: "report-request", role: "user", text: "How did our two demo sites perform in May?" },
  {
    key: "report", role: "assistant", closed: true,
    text: [
      "# May traffic report",
      "",
      "Both sites together received 2,000 visits, the same total as in April.",
      "",
      "## Changes by site",
      "",
      "| Site | April | May | Change | Cost |",
      "| --- | --- | --- | --- | --- |",
      "| North | 1,200 | 1,250 | +4.17% | $42.50 |",
      "| South | 800 | 750 | -6.25% | $28.00 |",
      "",
      "North gained exactly as many visits as South lost.",
      "",
      "### What to check",
      "",
      "Start with the two largest changes.",
      "",
      "- Compare referral sources for North.",
      "- Check the campaign calendar for South.",
      "  - Include the last week of April.",
      "  - Exclude internal previews.",
      "",
      "#### Data quality",
      "",
      "> The counts exclude automated requests. A repeat visitor can contribute several visits.",
      "",
      "## Channel breakdown",
      "",
      "| Site | Direct | Search | Referrals | Newsletter | Advertising | Partnerships | Community | Bookmarks | Promotions | Unclassified | Total |",
      "| :--- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | ---: |",
      "| North | 300 | 320 | 150 | 110 | 90 | 80 | 70 | 60 | 50 | 20 | 1,250 |",
      "| South | 180 | 200 | 100 | 80 | 60 | 40 | 30 | 30 | 20 | 10 | 750 |",
      "",
      "Search was the largest source of visits for both sites. It accounted for 520 visits, or 26% of the combined total.",
      "",
      "---",
      "",
      "The [demo project](https://example.com) publishes the next report in June.",
    ].join("\n"),
  },
];

export const steps: Message[] = [
  { key: "s-u", role: "user", text: "Summarize yesterday's build failures.", closed: true, at: at(20) },
  { key: "s-th", role: "thinking", text: "List the failed runs, then read their logs.", closed: true, at: at(20) },
  tool("s-1", "list_runs", '{ "status": "failed" }', '{ "runs": 3 }', 20),
  tool("s-2", "read_log", '{ "run": 881 }', "...", 20),
  tool("s-3", "read_log", '{ "run": 884 }', '{ "error": "log expired" }', 21, true),
  tool("s-4", "read_log", '{ "run": 887 }', "...", 21),
  {
    key: "s-a",
    role: "assistant",
    closed: true,
    at: at(21),
    text: "Two of three failures are the same flaky test in `checkout.spec.ts`. The log of run 884 has expired.",
  },
];

export function activity(now: number) {
  const time = (seconds: number) => new Date(now - seconds * 1000).toISOString();
  const waiting: Message[] = [
    { key: "start", role: "system", text: "Scheduled check started for **demo-project**.", at: time(95) },
    tool("list", "List files", "{}", "12 files", time(90)),
    tool("read", "Read configuration", "{}", "OK", time(82)),
    { key: "ready", role: "assistant", text: "The configuration is valid.", closed: true, at: time(74) },
    { key: "retry", role: "system", text: "Checking the latest export.", at: time(60) },
    tool("load", "Read report", "{}", "File missing", time(56), true),
    tool("backup", "Find backup", "{}", "Found", time(49)),
    { key: "missing", role: "system", tone: "error", text: "Could not open `report.csv`.", at: time(45) },
    { key: "old", role: "system", tone: "warning", text: "The backup is two days old.", at: time(40) },
    { key: "request", role: "user", text: "Check the backup for missing rows.", at: time(20) },
  ];
  const running = [
    ...waiting,
    tool("open", "Open backup", "{}", "Ready", time(15)),
    tool("check", "Checking rows", "{}", undefined, time(5)),
  ];
  return { waiting, running };
}

export const actions: Message[] = [
  { key: "q-u", role: "user", text: "Prepare the release notes for 2.4.", closed: true, at: at(30) },
  {
    key: "q-1",
    role: "action",
    text: "Who will read the notes?",
    closed: true,
    at: at(30),
    action: { actionId: "c1", owner: "choice", payload: { options: ["Developers", "End users"] }, status: "approved", result: "End users" },
  },
  { key: "q-a", role: "assistant", text: "Got it - plain language, no internals.", closed: true, at: at(31) },
  {
    key: "q-summary", role: "action", text: "Include a short summary?",
    action: { actionId: "summary", owner: null, payload: {}, status: "approved", result: "Added a two-line summary." },
    at: at(31),
  },
  {
    key: "q-appendix", role: "action", text: "Attach the full change log?",
    action: { actionId: "appendix", owner: null, payload: {}, status: "dismissed", result: "The draft already links to it." },
    at: at(31),
  },
  {
    key: "q-2",
    role: "action",
    text: "Which change should come first?",
    closed: true,
    at: at(31),
    action: { actionId: "c2", owner: "choice", payload: { options: ["Dark mode", "Faster search", "CSV export"] } },
  },
  {
    key: "q-3",
    role: "action",
    text: "Publish the draft to the team wiki?",
    closed: true,
    at: at(32),
    action: { actionId: "c3", owner: null, payload: {} },
  },
];

export const party: Message[] = [
  { key: "p1", role: "user", text: "Plan and review the migration to the new API.", closed: true, at: at(40) },
  {
    key: "p2",
    role: "assistant",
    closed: true,
    at: at(40),
    bubble: { color: "#2a94fa", side: "start", label: "Planner" },
    text: "1. Add the new client next to the old one\n2. Switch reads first\n3. Switch writes behind a flag",
  },
  {
    key: "p3",
    role: "assistant",
    closed: true,
    at: at(41),
    bubble: { color: "#14a06d", side: "end", label: "Reviewer" },
    text: "Step 3 needs a rollback plan - writes are not idempotent yet.",
  },
  {
    key: "p4",
    role: "assistant",
    closed: true,
    at: at(41),
    bubble: { color: "#2a94fa", side: "start", label: "Planner" },
    text: "Agreed. I add an idempotency key before the switch.",
  },
];

export const tokens: Message[] = [
  ...steps,
  {
    key: "k-u",
    role: "user",
    text: "Skip the flaky test for now.",
    closed: true,
    at: at(22),
    steered: true,
    attachments: [{ name: "flaky-runs.csv", mediaType: "text/csv", size: 2048, url: "data:text/csv,run" }],
  },
  {
    key: "k-q",
    role: "action",
    text: "Rerun the pipeline without the flaky test?",
    closed: true,
    at: at(22),
    action: { actionId: "k1", owner: null, payload: {}, status: "dismissed", result: null },
  },
];

export const steering: Message[] = [
  { key: "request", role: "user", text: "Run the release checks.", at: at(23) },
  { key: "reply", role: "assistant", text: "I'll start with the desktop tests.", closed: true, at: at(24) },
  { key: "follow", role: "user", text: "Include the mobile tests too.", steered: true, at: at(24) },
  tool("find", "list_runs", "{}", '{ "suites": 2 }', 24),
  tool("run", "run_tests", '{ "suite": "all" }', undefined, 24),
];

interface TimedEvent {
  seconds: number;
  event: ChatEvent;
}

const streamed = (seconds: number, sequence: number, text: string): TimedEvent[] => (text.match(/\S+\s*/g) ?? []).map((delta, index) => ({
  seconds: seconds + index * 0.12,
  event: { kind: "text", delta, cursor: { conversationId: "activity", sequence, offset: 0 } },
}));

const called = (seconds: number, duration: number, name: string, args: string, result: string): TimedEvent[] => [
  { seconds, event: { kind: "tool", id: name, name, arguments: args } },
  { seconds: seconds + duration, event: { kind: "tool-result", id: name, result } },
];

export const activityRun: TimedEvent[] = [
  ...streamed(0.8, 1, "I'll check the open issues, then the tests."),
  ...called(2.6, 3.4, "search_issues", '{ "milestone": "2.4" }', '{ "open": 1 }'),
  ...called(6.1, 2.5, "read_issue", '{ "id": 418 }', "Move the search index"),
  ...called(8.7, 2.7, "read_file", '{ "path": "CHANGELOG.md" }', "# 2.4"),
  ...called(11.5, 8, "run_tests", '{ "suite": "all" }', "214 passed"),
  ...streamed(20, 2, "All 214 tests pass. One issue is open, and it does not block the release."),
  { seconds: 22.4, event: { kind: "turn-done" } },
  { seconds: 22.4, event: { kind: "status", running: false } },
];

export const widgetActions: Message[] = [
  { key: "w-u", role: "user", text: "Roll out version 2.4.", closed: true, at: at(30) },
  {
    key: "w-choice", role: "action", text: "Who gets it first?", closed: true, at: at(30),
    action: { actionId: "w1", owner: "choice", payload: { options: ["Beta testers", "Everyone"] }, status: "approved", result: "Beta testers" },
  },
  {
    key: "w-freeze", role: "action", text: "Freeze other releases?", closed: true, at: at(30),
    action: { actionId: "w2", owner: "approval", payload: {}, status: "dismissed", result: "No other release is planned." },
  },
  {
    key: "w-schedule", role: "action", text: "When should the rollout start?", closed: true, at: at(31),
    action: {
      actionId: "w3", owner: "schedule",
      payload: {
        days: [
          { name: "Tue 14", times: ["09:00", "13:30"] },
          { name: "Wed 15", times: ["10:00", "15:00"] },
          { name: "Thu 16", times: ["08:30", "11:00"] },
        ],
      },
    },
  },
  {
    key: "w-share", role: "action", text: "How many users in the first step?", closed: true, at: at(31),
    action: { actionId: "w4", owner: "share", payload: { share: 25 } },
  },
  {
    key: "w-approval", role: "action", text: "Publish the release notes?", closed: true, at: at(32),
    action: { actionId: "w5", owner: "approval", payload: {} },
  },
];
