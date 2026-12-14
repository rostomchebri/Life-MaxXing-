import { Card, Skeleton, Stat } from "@life-maxxing/ui";

type Accent = "brass" | "sage" | "blue" | "terracotta" | "champagne" | "olive";

export interface StatCardProps {
  label: string;
  value: string;
  delta?: string;
  accent?: Accent;
  loading?: boolean;
}

/** One glass stat tile, reused by every module's stats row. */
export function StatCard({ label, value, delta, accent = "brass", loading = false }: StatCardProps) {
  return (
    <Card>
      {loading ? (
        <Skeleton className="h-16 w-full" />
      ) : (
        <Stat label={label} value={value} {...(delta ? { delta } : {})} accent={accent} />
      )}
    </Card>
  );
}
