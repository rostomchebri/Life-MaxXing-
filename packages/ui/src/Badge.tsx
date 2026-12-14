import type { HTMLAttributes, PropsWithChildren } from "react";

type Accent = "brass" | "sage" | "blue" | "terracotta" | "champagne" | "olive";

export interface BadgeProps extends PropsWithChildren<HTMLAttributes<HTMLSpanElement>> {
  accent?: Accent;
}

const accentDot: Record<Accent, string> = {
  brass: "bg-brass",
  sage: "bg-sage",
  blue: "bg-blue",
  terracotta: "bg-terracotta",
  champagne: "bg-champagne",
  olive: "bg-olive",
};

export function Badge({ accent = "brass", className = "", children, ...props }: BadgeProps) {
  return (
    <span className={["ui-badge", className].join(" ")} {...props}>
      <span className={["ui-badge__dot", accentDot[accent]].join(" ")} aria-hidden />
      {children}
    </span>
  );
}
