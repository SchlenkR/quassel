import { useState, type ReactNode } from "react";
import { useQuasselComponents, type PendingAction } from "@schlenkr/quassel";
import { ChoiceCard } from "./ChoiceCard";
import "./widgets.css";

export interface WidgetProps {
  action: PendingAction;
  text: string;
  onResolve: (result: string) => void;
  onDismiss: () => void;
}

interface Day {
  name: string;
  times: string[];
}

function ScheduleWidget({ action, text, onResolve }: WidgetProps) {
  const { days } = action.payload as { days: Day[] };
  return (
    <div className="widget">
      <div>{text}</div>
      <div className="widget-days">
        {days.map(({ name, times }) => (
          <div key={name}>
            <span>{name}</span>
            {times.map((time) => <button key={time} onClick={() => onResolve(`${name}, ${time}`)} type="button">{time}</button>)}
          </div>
        ))}
      </div>
    </div>
  );
}

function ShareWidget({ action, text, onResolve }: WidgetProps) {
  const { Button } = useQuasselComponents();
  const [share, setShare] = useState((action.payload as { share: number }).share);
  return (
    <div className="widget">
      <label className="widget-share">
        <span>{text}</span>
        <strong>{share}%</strong>
        <input max={100} min={5} onChange={(event) => setShare(Number(event.target.value))} step={5} type="range" value={share} />
      </label>
      <div className="widget-buttons">
        <Button onClick={() => onResolve(`${share}% of users`)}>Start</Button>
      </div>
    </div>
  );
}

function ApprovalWidget({ text, onResolve, onDismiss }: WidgetProps) {
  const { Button } = useQuasselComponents();
  return (
    <div className="widget">
      <div>{text}</div>
      <div className="widget-buttons">
        <Button onClick={() => onResolve("Published")}>Approve</Button>
        <Button onClick={onDismiss} variant="secondary">Keep draft</Button>
      </div>
    </div>
  );
}

const widgets: Record<string, { label: string; render: (props: WidgetProps) => ReactNode }> = {
  choice: { label: "Question", render: ({ onResolve, ...props }) => <ChoiceCard {...props} onChoose={onResolve} /> },
  schedule: { label: "Date", render: (props) => <ScheduleWidget {...props} /> },
  share: { label: "Rollout", render: (props) => <ShareWidget {...props} /> },
  approval: { label: "Approval", render: (props) => <ApprovalWidget {...props} /> },
};

export const describeWidget = ({ owner }: PendingAction) => owner !== null && widgets[owner] ? { label: widgets[owner].label } : undefined;

export function renderWidget(props: WidgetProps): ReactNode | undefined {
  const { owner, status } = props.action;
  return owner === null || status ? undefined : widgets[owner]?.render(props);
}
