import Link from "next/link";
import type { ReactNode } from "react";

export interface SourceLinkProps {
  href?: string;
  children: ReactNode;
  title?: string;
}

/** Inline link to an entity (invoice, payment, reply, rule). Muted when it has no target. */
export function SourceLink({ href, children, title }: SourceLinkProps) {
  if (!href) {
    return (
      <span className="pw-source-link pw-source-link--disabled" aria-disabled="true" title={title ?? "Not in this workspace"}>
        {children}
      </span>
    );
  }
  return (
    <Link className="pw-source-link" href={href} title={title}>
      {children}
    </Link>
  );
}
