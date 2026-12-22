"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, RefreshCw, Search } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type RefObject } from "react";
import { cx } from "@/lib/format";
import { customerName } from "@/lib/selectors";
import { useWorkspace } from "@/store/useWorkspace";

const LAST_REFRESH = "21 Dec, 11:59 pm";
const REFRESH_MS = 600;

function normalise(pathname: string | null): string {
  const p = (pathname || "/").replace(/\/+$/, "");
  return p === "" ? "/" : p;
}

export function pageTitle(pathname: string | null, customerNames: (slug: string) => string, playbookName: string): string {
  const seg = normalise(pathname).split("/").filter(Boolean);
  if (seg.length === 0) return "Today";
  switch (seg[0]) {
    case "today":
      return "Today";
    case "replies":
      return "Replies";
    case "payments":
      return seg[1] ? `Payments › ${seg[1]}` : "Payments";
    case "invoices":
      return seg[1] ? `Invoices › ${seg[1]}` : "Invoices";
    case "customers":
      return seg[1] ? `Customers › ${customerNames(seg[1])}` : "Customers";
    case "followups":
      if (seg[1] === "playbooks" && seg[2]) return `Follow-ups › Playbooks › ${playbookName}`;
      return "Follow-ups";
    case "memory":
      return "Memory";
    case "ask":
      return "Ask ProcWing";
    case "settings":
      return seg[1] === "components" ? "Settings › Component gallery" : "Settings";
    default:
      return "Not in this workspace";
  }
}

export interface TopBarProps {
  askInputRef: RefObject<HTMLInputElement | null>;
}

/** Top bar: page title, Ask input, sync chip, date chip and avatar menu. */
export function TopBar({ askInputRef }: TopBarProps) {
  const pathname = usePathname();
  const state = useWorkspace();
  const openAsk = useWorkspace((s) => s.openAsk);

  const [askValue, setAskValue] = useState("");
  const [syncOpen, setSyncOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [syncResult, setSyncResult] = useState<string | null>(null);
  const [avatarOpen, setAvatarOpen] = useState(false);
  const timerRef = useRef<number | null>(null);
  const syncWrapRef = useRef<HTMLDivElement>(null);
  const avatarWrapRef = useRef<HTMLDivElement>(null);

  const title = pageTitle(
    pathname,
    (slug) => customerName(state, slug),
    state.playbook.name,
  );

  useEffect(() => {
    if (!syncOpen && !avatarOpen) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (syncOpen && syncWrapRef.current && !syncWrapRef.current.contains(target)) setSyncOpen(false);
      if (avatarOpen && avatarWrapRef.current && !avatarWrapRef.current.contains(target)) setAvatarOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSyncOpen(false);
        setAvatarOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [syncOpen, avatarOpen]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const submitAsk = (e: FormEvent) => {
    e.preventDefault();
    const q = askValue.trim();
    openAsk(q.length > 0 ? q : null, askInputRef.current);
    setAskValue("");
    askInputRef.current?.blur();
  };

  const refreshNow = () => {
    if (refreshing) return;
    setRefreshing(true);
    setSyncResult(null);
    timerRef.current = window.setTimeout(() => {
      setRefreshing(false);
      setSyncResult("No new transactions");
      timerRef.current = null;
    }, REFRESH_MS);
  };

  return (
    <header className="pw-topbar">
      <div className="pw-topbar__title" aria-current="page">
        {title}
      </div>

      <form className="pw-topbar__ask" role="search" onSubmit={submitAsk}>
        <Search size={15} aria-hidden="true" className="pw-topbar__ask-icon" />
        <input
          ref={askInputRef}
          className="pw-topbar__ask-input"
          type="text"
          value={askValue}
          onChange={(e) => setAskValue(e.target.value)}
          placeholder="Ask ProcWing or search… ⌘K"
          aria-label="Ask ProcWing or search"
          autoComplete="off"
          spellCheck={false}
        />
      </form>

      <div className="pw-topbar__right">
        <div className="pw-popover-wrap" ref={syncWrapRef}>
          <button
            type="button"
            className={cx("pw-topbar__chip", syncOpen && "is-open")}
            aria-haspopup="dialog"
            aria-expanded={syncOpen}
            onClick={() => {
              setSyncOpen((v) => !v);
              setAvatarOpen(false);
            }}
          >
            <RefreshCw size={13} aria-hidden="true" className={cx(refreshing && "pw-spin")} />
            <span className="pw-topbar__chip-text">
              {refreshing ? "Checking the bank feed…" : `Bank feed updated ${LAST_REFRESH}`}
            </span>
          </button>
          {syncOpen ? (
            <div className="pw-popover pw-popover--right" role="dialog" aria-label="Bank feed sync">
              <p className="pw-eyebrow">Bank feed</p>
              <p className="pw-popover__line">Last refresh: {LAST_REFRESH}</p>
              {syncResult ? (
                <p className="pw-popover__result" role="status">
                  {syncResult}
                </p>
              ) : null}
              <button
                type="button"
                className="pw-btn pw-btn--secondary pw-btn--small"
                onClick={refreshNow}
                disabled={refreshing}
                aria-busy={refreshing}
              >
                {refreshing ? (
                  <>
                    <span className="pw-btn__spinner" aria-hidden="true" />
                    Checking…
                  </>
                ) : (
                  "Refresh now"
                )}
              </button>
            </div>
          ) : null}
        </div>

        <span className="pw-topbar__date" title="Scripted day: Tuesday 22 December 2026">
          <CalendarDays size={14} aria-hidden="true" />
          Tue 22 Dec
        </span>

        <div className="pw-popover-wrap" ref={avatarWrapRef}>
          <button
            type="button"
            className="pw-avatar"
            aria-label="Meera — open settings menu"
            aria-haspopup="menu"
            aria-expanded={avatarOpen}
            onClick={() => {
              setAvatarOpen((v) => !v);
              setSyncOpen(false);
            }}
          >
            M
          </button>
          {avatarOpen ? (
            <div className="pw-menu pw-menu--right" role="menu" aria-label="Account">
              <div className="pw-menu__head">
                <span className="pw-menu__name">Meera</span>
                <span className="pw-meta">Accounts receivable</span>
              </div>
              <Link className="pw-menu__item" role="menuitem" href="/settings" onClick={() => setAvatarOpen(false)}>
                Settings
              </Link>
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}
