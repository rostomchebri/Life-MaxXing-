export interface PageHeaderProps {
  eyebrow: string;
  title: string;
  lead: string;
}

/** Shared page heading: eyebrow, serif title and muted lead. */
export function PageHeader({ eyebrow, title, lead }: PageHeaderProps) {
  return (
    <header className="page-header">
      <p className="page-eyebrow">{eyebrow}</p>
      <h1 className="page-title">{title}</h1>
      <p className="page-lead">{lead}</p>
    </header>
  );
}
