import type { HTMLAttributes, PropsWithChildren } from "react";

type ToastTone = "default" | "success" | "error";

export interface ToastProps extends PropsWithChildren<HTMLAttributes<HTMLDivElement>> {
  title?: string;
  description?: string;
  tone?: ToastTone;
}

export function Toast({
  title,
  description,
  tone = "default",
  className = "",
  children,
  ...props
}: ToastProps) {
  return (
    <div
      role="status"
      className={["ui-toast glass", `ui-toast--${tone}`, className].join(" ")}
      {...props}
    >
      {title ? <p className="ui-toast__title">{title}</p> : null}
      {description ? <p className="ui-toast__description">{description}</p> : null}
      {children}
    </div>
  );
}
