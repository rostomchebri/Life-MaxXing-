import type { HTMLAttributes } from "react";

type Accent = "brass" | "sage" | "blue" | "terracotta" | "champagne" | "olive";

export interface StatProps extends HTMLAttributes<HTMLDivElement> {
  label: string;
  value: string;
  delta?: string;
  accent?: Accent;
}

const accentClass: Record<Accent, string> = {
  brass: "ui-stat--brass",
  sage: "ui-stat--sage",
  blue: "ui-stat--blue",
  terracotta: "ui-stat--terracotta",
  champagne: "ui-stat--champagne",
  olive: "ui-stat--olive",
};

export function Stat({ label, value, delta, accent = "brass", className = "", ...props }: StatProps) {
  return (
    <div className={["ui-stat", accentClass[accent], className].join(" ")} {...props}>
      <p className="ui-stat__label">{label}</p>
      <p className="ui-stat__value">{value}</p>
      {delta ? <p className="ui-stat__delta">{delta}</p> : null}
    </div>
  );
}
