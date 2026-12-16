import { CheckIcon, XIcon } from "lucide-react";
import { useQuasselComponents } from "./QuasselProvider";
import { defaultTexts } from "./texts";
import type { PendingAction } from "./types";

const resultText = (result: unknown): string =>
  typeof result === "string" ? result : result === null || result === undefined ? "" : JSON.stringify(result);

function dismissalReason(result: unknown) {
  const reason = result && typeof result === "object" && "reason" in result ? result.reason : result;
  return typeof reason === "string" ? reason.trim() : "";
}

/** Generic action when the owner does not supply a form. */
export function PendingActionCard({
  text,
  action,
  waitingLabel,
  dismissLabel,
  dismissedLabel,
  approvedLabel = defaultTexts.actionApproved,
  onDismiss,
}: {
  text: string;
  action: PendingAction;
  waitingLabel: string;
  dismissLabel: string;
  dismissedLabel: string;
  approvedLabel?: string;
  onDismiss?: () => void;
}) {
  const { Button } = useQuasselComponents();
  const approved = action.status === "approved";
  const label = approved ? approvedLabel : dismissedLabel;
  const result = approved ? resultText(action.result) : dismissalReason(action.result);
  const Icon = approved ? CheckIcon : XIcon;
  return (
    <div className="qsl:flex qsl:flex-col qsl:gap-[4px] qsl:text-body qsl:text-foreground qsl:[overflow-wrap:anywhere]"
      data-quassel="" data-action={action.status ?? "open"}>
      <div className={action.status && "qsl:text-muted-foreground"}>{text}</div>
      {action.status ? (
        <div className="qsl:flex qsl:items-start qsl:gap-[8px]" data-action="resolved">
          <Icon aria-hidden={result ? undefined : true} aria-label={result ? label : undefined} role={result ? "img" : undefined}
            className="qsl:h-[1lh] qsl:flex-none" size={12} />
          <span>{result || label}</span>
        </div>
      ) : (
        <div className="qsl:flex qsl:flex-wrap qsl:items-center qsl:gap-[8px]">
          <span className="qsl:text-small qsl:text-muted-foreground" data-action="waiting">{waitingLabel}</span>
          {onDismiss && (
            <Button className="qsl:rounded-[4px]" onClick={onDismiss} size="sm" variant="outline">{dismissLabel}</Button>
          )}
        </div>
      )}
    </div>
  );
}
