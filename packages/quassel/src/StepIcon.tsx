import { SparklesIcon, WrenchIcon } from "lucide-react";
import { cn } from "./ui/cn";
import type { ToolDescription } from "./options";
import type { Message } from "./types";

/** Sparkles for thinking, the host icon of a described tool, otherwise the wrench. */
export function StepIcon({ message, description, size, className, errorClassName = className }: {
  message: Message;
  description: ToolDescription | undefined;
  size: number;
  className?: string;
  errorClassName?: string;
}) {
  if (message.role === "thinking") return <SparklesIcon className={className} size={size} />;
  const classes = message.tool?.isError ? errorClassName : className;
  if (description?.icon === undefined) return <WrenchIcon className={classes} size={size} />;
  return (
    <span aria-hidden="true" className={cn(classes, "qsl:inline-flex qsl:items-center qsl:justify-center qsl:[&_svg]:size-full")} data-step-icon=""
      style={{ width: size, height: size, fontSize: size }}>
      {description.icon}
    </span>
  );
}
