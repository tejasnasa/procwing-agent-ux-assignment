"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Banknote,
  FileText,
  Inbox,
  MessageCircle,
  Send,
  Sparkles,
  Sun,
  type LucideIcon,
} from "lucide-react";
import { IA } from "@/data/ia";
import { cx } from "@/lib/format";
import { sidebarBadges } from "@/lib/selectors";
import { useWorkspace } from "@/store/useWorkspace";

const ICONS: Record<string, LucideIcon> = {
  Sun,
  Inbox,
  Banknote,
  FileText,
  Send,
  Sparkles,
};

function normalise(pathname: string | null): string {
  const p = (pathname || "/").replace(/\/+$/, "");
  return p === "" ? "/" : p;
}

/** Left sidebar: six work destinations plus the Ask ProcWing entry at the foot. */
export function Sidebar() {
  const pathname = normalise(usePathname());
  const state = useWorkspace();
  const badges = sidebarBadges(state);
  const openAsk = useWorkspace((s) => s.openAsk);

  const badgeFor = (id: string): number => {
    if (id === "replies") return badges.replies;
    if (id === "payments") return badges.payments;
    if (id === "memory") return badges.memory;
    return 0;
  };

  return (
    <aside className="pw-sidebar" aria-label="Workspace navigation">
      <Link className="pw-sidebar__brand" href="/today" aria-label="ProcWing home">
        <span className="pw-sidebar__mark" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 16c4-1 7-4 8-9 2 3 5 4 8 4-2 4-7 7-12 7" />
            <path d="M6 19c3 0 6-1 9-3" />
          </svg>
        </span>
        <span className="pw-sidebar__label pw-sidebar__brand-name">ProcWing</span>
      </Link>

      <nav className="pw-sidebar__nav" aria-label="Work destinations">
        {IA.shell.sidebar.map((item) => {
          const Icon = ICONS[item.icon] ?? Sun;
          const active = pathname === item.route || pathname.startsWith(`${item.route}/`);
          const count = badgeFor(item.id);
          return (
            <Link
              key={item.id}
              href={item.route}
              className={cx("pw-sidebar__item", active && "is-active")}
              aria-current={active ? "page" : undefined}
              title={item.question}
            >
              <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
              <span className="pw-sidebar__label">{item.label}</span>
              {count > 0 ? (
                <span className="pw-sidebar__badge" aria-label={`${count} waiting`}>
                  {count}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      <div className="pw-sidebar__foot">
        <button
          type="button"
          className="pw-sidebar__item pw-sidebar__ask"
          onClick={(e) => openAsk(null, e.currentTarget)}
          title="Ask ProcWing"
        >
          <MessageCircle size={18} strokeWidth={1.75} aria-hidden="true" />
          <span className="pw-sidebar__label">Ask ProcWing</span>
        </button>
      </div>
    </aside>
  );
}
