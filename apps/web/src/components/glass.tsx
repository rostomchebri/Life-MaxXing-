import {
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ComponentProps,
  type HTMLAttributes,
  type PropsWithChildren,
  type ReactNode,
} from "react";
import { Button, Card, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@life-maxxing/ui";

const cx = (...values: Array<string | false | undefined>) => values.filter(Boolean).join(" ");

type ButtonVariant = ComponentProps<typeof Button>["variant"];

/** Base translucent surface with a restrained blur and a solid fallback. */
export function GlassSurface({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx("glass-surface", className)} {...props} />;
}

/** Card-shaped glass surface. Keeps the shared `ui-card` and `rounded-card` hooks. */
export function GlassCard({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <Card className={cx("glass-card", "rounded-card", className)} {...props} />;
}

export interface GlassButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  loading?: boolean;
}

export function GlassButton({ variant = "primary", loading = false, className, children, disabled, ...props }: GlassButtonProps) {
  return (
    <Button
      variant={variant}
      className={cx("glass-button", className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? <span className="glass-spinner" aria-hidden="true" /> : null}
      {children}
    </Button>
  );
}

export interface GlassIconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Accessible name; required because icon-only buttons have no visible text. */
  label: string;
  /** Tooltip text. Defaults to `label` when the action is self-explanatory. */
  tooltip?: string;
  /** Reflects a toggle's on state with `aria-pressed`. */
  active?: boolean;
  loading?: boolean;
}

export function GlassIconButton({
  label,
  tooltip,
  active,
  loading = false,
  className,
  children,
  disabled,
  ...props
}: GlassIconButtonProps) {
  return (
    <button
      type="button"
      className={cx("glass-icon-button", className)}
      aria-label={label}
      aria-pressed={active === undefined ? undefined : active}
      aria-busy={loading || undefined}
      data-tooltip={tooltip ?? label}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? <span className="glass-spinner" aria-hidden="true" /> : children}
    </button>
  );
}

export interface GlassModalProps extends PropsWithChildren {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  className?: string;
}

export function GlassModal({ open, onOpenChange, title, description, className, children }: GlassModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cx("glass-modal", className)}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

export interface GlassPopoverProps extends PropsWithChildren {
  label: string;
  icon: ReactNode;
  align?: "start" | "end";
  className?: string;
}

/** Small accessible popover with Escape/outside-click dismissal. */
export function GlassPopover({ label, icon, align = "end", className, children }: GlassPopoverProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        rootRef.current?.querySelector<HTMLButtonElement>(".glass-icon-button")?.focus();
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  return (
    <div className="glass-popover-root" ref={rootRef}>
      <GlassIconButton
        label={label}
        active={open}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((value) => !value)}
      >
        {icon}
      </GlassIconButton>
      {open ? (
        <div
          className={cx("glass-popover", align === "start" ? "glass-popover--start" : "", className)}
          role="dialog"
          aria-label={label}
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}

/** Navigation landmark with the glass treatment and a single blur layer. */
export function GlassNavigation({ className, ...props }: HTMLAttributes<HTMLElement>) {
  return <nav className={cx("glass-navigation", className)} {...props} />;
}
