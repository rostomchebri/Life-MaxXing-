import type { HTMLAttributes } from "react";

export type SkeletonProps = HTMLAttributes<HTMLDivElement>;

export function Skeleton({ className = "", ...props }: SkeletonProps) {
  return (
    <div
      className={["ui-skeleton animate-pulse", className].join(" ")}
      aria-hidden
      {...props}
    />
  );
}
