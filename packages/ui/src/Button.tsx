import type { ButtonHTMLAttributes, PropsWithChildren } from "react";

type ButtonVariant = "primary" | "secondary" | "ghost";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary: "ui-button--primary",
  secondary: "ui-button--secondary",
  ghost: "ui-button--ghost",
};

export function Button({
  variant = "primary",
  className = "",
  type = "button",
  children,
  ...props
}: PropsWithChildren<ButtonProps>) {
  return (
    <button
      type={type}
      className={["ui-button", variantClasses[variant], className].join(" ")}
      {...props}
    >
      {children}
    </button>
  );
}
