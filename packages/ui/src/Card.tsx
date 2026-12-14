import type { HTMLAttributes, PropsWithChildren } from "react";

export type CardProps = PropsWithChildren<HTMLAttributes<HTMLDivElement>>;

export function Card({ className = "", children, ...props }: CardProps) {
  return (
    <div className={["ui-card glass-flat", className].join(" ")} {...props}>
      {children}
    </div>
  );
}
