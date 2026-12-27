import { cn } from "./ui/cn";
import { ActivityIndicator } from "./working/ActivityIndicator";
import type { ActivityScene } from "./working/kit";

export interface WorkingScenesProps {
  /** Follows the surrounding font size, for small status fields. */
  compact?: boolean;
  /** Text for screen readers, default "Working ...". */
  label?: string;
  /** The scenes to play; default: `defaultActivityScenes`. */
  scenes?: Record<string, ActivityScene>;
}

/** The activity indicator with its own label for screen readers, for status fields outside the transcript. */
export function WorkingScenes({ label = "Working ...", compact = false, scenes }: WorkingScenesProps) {
  return (
    <span
      aria-label={label}
      className={cn("qsl:inline-flex qsl:items-center", compact ? "qsl:h-[1em] qsl:[&>canvas]:h-[0.75em] qsl:[&>canvas]:w-[2.5em]" : "qsl:h-[18px]")}
      data-chat="working"
      role="status"
    >
      <ActivityIndicator scenes={scenes} />
    </span>
  );
}
