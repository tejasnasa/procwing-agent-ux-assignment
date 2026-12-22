import Link from "next/link";
import type { MouseEvent } from "react";
import { cx } from "@/lib/format";

export interface EmptyStateAction {
  label: string;
  href?: string;
  onClick?: (e: MouseEvent<HTMLButtonElement>) => void;
  primary?: boolean;
}

export interface EmptyStateProps {
  title?: string;
  body: string;
  actions?: EmptyStateAction[];
  variant?: "default" | "loading" | "error";
  compact?: boolean;
}

function LedgerArt({ tick = false }: { tick?: boolean }) {
  return (
    <svg
      className="pw-empty-state__art"
      viewBox="0 0 96 68"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="18" y="8" width="60" height="52" rx="4" />
      <line x1="18" y1="20" x2="78" y2="20" />
      <line x1="28" y1="31" x2="56" y2="31" />
      <line x1="28" y1="40" x2="52" y2="40" />
      <line x1="28" y1="49" x2="44" y2="49" />
      {tick ? <path className="pw-empty-state__tick" d="M58 40 L62 44 L70 35" /> : null}
    </svg>
  );
}

/** Calm empty / all-clear state with the ticked-ledger drawing. */
export function EmptyState({ title, body, actions = [], variant = "default", compact = false }: EmptyStateProps) {
  const variantClass =
    variant === "loading" ? "pw-empty-state--loading" : variant === "error" ? "pw-empty-state--error" : undefined;
  return (
    <div
      className={cx("pw-empty-state", variantClass, compact && "pw-empty-state--compact")}
      role={variant === "error" ? "alert" : variant === "loading" ? "status" : undefined}
      aria-busy={variant === "loading" ? true : undefined}
    >
      <LedgerArt tick={variant === "default"} />
      {title ? <h4 className="pw-empty-state__title">{title}</h4> : null}
      <p className="pw-empty-state__body">{body}</p>
      {variant === "loading" ? <span className="pw-skeleton pw-skeleton--line pw-skeleton--medium" /> : null}
      {actions.length > 0 ? (
        <div className="pw-empty-state__actions">
          {actions.map((a, i) =>
            a.href ? (
              <Link key={i} className={cx("pw-btn pw-btn--small", a.primary ? "pw-btn--primary" : "pw-btn--secondary")} href={a.href}>
                {a.label}
              </Link>
            ) : (
              <button
                key={i}
                type="button"
                className={cx("pw-btn pw-btn--small", a.primary ? "pw-btn--primary" : "pw-btn--secondary")}
                onClick={a.onClick}
              >
                {a.label}
              </button>
            ),
          )}
        </div>
      ) : null}
    </div>
  );
}
