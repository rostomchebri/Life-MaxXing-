"use client";

import * as ProgressPrimitive from "@radix-ui/react-progress";

export interface ProgressProps {
  value?: number;
  max?: number;
  className?: string;
}

export function Progress({ value = 0, max = 100, className = "" }: ProgressProps) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <ProgressPrimitive.Root
      value={value}
      max={max}
      className={["ui-progress", className].join(" ")}
    >
      <ProgressPrimitive.Indicator
        className="ui-progress__indicator"
        style={{ transform: `translateX(-${100 - pct}%)` }}
      />
    </ProgressPrimitive.Root>
  );
}
