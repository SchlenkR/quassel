import type { TimestampOptions } from "./options";

export function messageDate(at: string | undefined): Date | undefined {
  if (!at) return undefined;
  const date = new Date(at);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

function clockFormatter(options: TimestampOptions, now: number): (date: Date) => string {
  if ((!options.format || options.format === "time") && !options.locale && !options.timeZone) {
    return (date) => `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
  }
  if (options.format === "relative") {
    const formatter = new Intl.RelativeTimeFormat(options.locale, { numeric: "auto" });
    const units: readonly [Intl.RelativeTimeFormatUnit, number][] = [
      ["year", 365 * 86400], ["month", 30 * 86400], ["day", 86400], ["hour", 3600], ["minute", 60],
    ];
    return (date) => {
      const seconds = (date.getTime() - now) / 1000;
      const [unit, divisor] = units.find(([, value]) => Math.abs(seconds) >= value) ?? ["second", 1];
      return formatter.format(Math.round(seconds / divisor), unit);
    };
  }
  return new Intl.DateTimeFormat(options.locale, {
    timeZone: options.timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    ...(options.format === "date-time" ? { year: "numeric", month: "2-digit", day: "2-digit" } as const : {}),
  }).format;
}

export function timestampLabel(date: Date, options: TimestampOptions = {}, now = Date.now()): string {
  return clockFormatter(options, now)(date);
}

const dayFormatter = (timeZone?: string) => new Intl.DateTimeFormat("en-CA", {
  timeZone, year: "numeric", month: "2-digit", day: "2-digit",
});

function dayLabel(date: Date, options: TimestampOptions) {
  return options.dayLabel?.(date) ?? new Intl.DateTimeFormat(options.locale, {
    timeZone: options.timeZone, dateStyle: "long",
  }).format(date);
}

export function timestampDay(date: Date, options: TimestampOptions = {}): { key: string; label: string } {
  return { key: dayFormatter(options.timeZone).format(date), label: dayLabel(date, options) };
}

export type Timestamp = { date: Date; label: string; reveal: boolean };

export function createTimeline(enabled: boolean, options: TimestampOptions = {}, now = Date.now()) {
  const turns = enabled && options.show !== "all";
  const calendar = turns || options.showDaySeparators ? dayFormatter(options.timeZone) : undefined;
  const clock = enabled ? clockFormatter(options, now) : undefined;
  const hint = turns && options.format === "relative" ? clockFormatter({ ...options, format: "time" }, now) : undefined;
  let previousDay: string | undefined;
  let previousTime: number | undefined;

  return (at: string | undefined, startsTurn: boolean) => {
    if (startsTurn) previousTime = undefined;
    const date = enabled || calendar ? messageDate(at) : undefined;
    if (!date) return {};

    const key = calendar?.format(date);
    const newDay = key !== previousDay;
    previousDay = key;
    const day = options.showDaySeparators && newDay && key ? { key, label: dayLabel(date, options) } : undefined;
    if (!clock) return { day };

    const reveal = turns && !newDay && previousTime !== undefined && date.getTime() - previousTime < (options.pauseAfter ?? 300_000);
    previousTime = date.getTime();
    const label = reveal && hint ? hint(date) : clock(date);
    return { day, time: { date, label, reveal } };
  };
}
