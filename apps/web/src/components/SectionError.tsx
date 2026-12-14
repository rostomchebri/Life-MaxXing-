import { Button } from "@life-maxxing/ui";
import { tr } from "../lib/i18n";

export interface SectionErrorProps {
  message: string;
  onRetry?: () => void;
}

/** Shared inline error state for module sections. */
export function SectionError({ message, onRetry }: SectionErrorProps) {
  return (
    <div className="section-error" role="alert">
      <span>{message}</span>
      {onRetry ? <Button variant="secondary" onClick={onRetry}>{tr("Retry")}</Button> : null}
    </div>
  );
}
