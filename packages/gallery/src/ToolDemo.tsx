import type { ReactNode } from "react";
import { ChatMessages, type ChatTurn, type DetailMode, type Message, type ToolDescription, type ToolInfo } from "@schlenkr/quassel";
import { research, steps } from "./samples";
import "./tools.css";

const icon = (path: ReactNode) => (
  <svg fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} viewBox="0 0 24 24">{path}</svg>
);

const searchIcon = icon(<><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>);
const pageIcon = icon(<><path d="M6 3h8l4 4v14H6z" /><path d="M9 12h6M9 16h6" /></>);
const penIcon = icon(<path d="M4 20h4L19 9l-4-4L4 16z" />);
const checkIcon = icon(<path d="m5 12 4 4 10-10" />);
const listIcon = icon(<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />);

const tools: Readonly<Record<string, ToolDescription>> = {
  search_issues: { label: "Search issues", icon: searchIcon },
  read_issue: { label: "Read an issue", icon: pageIcon },
  read_file: { label: "Read a file", icon: pageIcon },
  edit_file: { label: "Edit a file", icon: penIcon },
  run_tests: { label: "Run tests", icon: checkIcon },
  list_runs: { label: "List build runs", icon: listIcon },
  read_log: { label: "Read a build log", icon: pageIcon },
};

export const describeTool = (tool: ToolInfo): ToolDescription | undefined => tools[tool.name];

function WorkSummary({ turn }: { turn: ChatTurn }) {
  const calls = turn.steps.flatMap((step) => step.tool ? [{ key: step.key, tool: step.tool }] : []);
  const failed = calls.filter(({ tool }) => tool.isError).length;
  const open = turn.running ? calls.find(({ tool }) => tool.result === undefined)?.tool : undefined;
  return (
    <div className="work-summary" data-running={open ? true : undefined}>
      <span className="work-icons" aria-hidden="true">
        {calls.map(({ key, tool }) => <span data-failed={tool.isError || undefined} key={key}>{describeTool(tool)?.icon}</span>)}
      </span>
      <span>
        {open ? `${describeTool(open)?.label ?? open.name} ...` : `${calls.length} tool calls`}
        {failed > 0 && `, ${failed} failed`}
      </span>
    </div>
  );
}

export function ToolDemo({ detailMode, summaries }: { detailMode: DetailMode; summaries: boolean }) {
  return (
    <ChatMessages
      describeTool={describeTool}
      detailMode={detailMode}
      messages={[...steps, ...research] as Message[]}
      renderTurnSummary={summaries ? (turn) => turn.steps.length === 0 ? null : <WorkSummary turn={turn} /> : undefined}
      running
      toolElapsedThreshold={false}
      working={false}
    />
  );
}
