import Link from "next/link";

export default function NotFound() {
  return (
    <div className="pw-placeholder">
      <div className="pw-empty-state">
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
        </svg>
        <h4 className="pw-empty-state__title">Not in this workspace.</h4>
        <p className="pw-empty-state__body">
          That page isn&apos;t part of the ProcWing prototype for Tue 22 Dec. Nothing is broken — head back to Today.
        </p>
        <div className="pw-empty-state__actions">
          <Link className="pw-btn pw-btn--primary pw-btn--small" href="/today">
            Back to Today
          </Link>
        </div>
      </div>
    </div>
  );
}
