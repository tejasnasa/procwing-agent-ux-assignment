import Link from "next/link";
import type { ReactNode } from "react";
import { cx } from "@/lib/format";

export interface TimelineItem {
  id: string;
  /** ISO timestamp or YYYY-MM-DD. */
  at: string;
  actor: "procwing" | "meera" | "customer" | "system";
  kind: "reply" | "payment" | "promise" | "activity" | "sequence" | "task";
  text: ReactNode;
  linkLabel?: string;
  linkHref?: string;
}

export interface TimelineUpcomingItem {
  id: string;
  text: ReactNode;
  meta?: string;
}

export interface TimelineProps {
  events: TimelineItem[];
  upcoming?: TimelineUpcomingItem[];
  emptyText?: string;
  /** Formats an ISO timestamp for display. */
  formatWhen: (iso: string) => string;
  className?: string;
}

const KIND_ICON: Record<TimelineItem["kind"], string> = {
  reply: "✉",
  payment: "₹",
  promise: "✓",
  activity: "•",
  sequence: "➤",
  task: "☐",
};

const ACTOR_LABEL: Record<TimelineItem["actor"], string> = {
  procwing: "ProcWing",
  meera: "Meera",
  customer: "Customer",
  system: "ProcWing",
};

/** Chronological list of events on an invoice, customer or reply thread. */
export function Timeline({ events, upcoming = [], emptyText = "No events yet.", formatWhen, className }: TimelineProps) {
  return (
    <div className={className}>
      {events.length > 0 ? (
        <ol className="pw-timeline">
          {events.map((e) => (
            <li
              key={e.id}
              className={cx(
                "pw-timeline__item",
                e.actor === "meera" ? "pw-timeline__item--meera" : "pw-timeline__item--auto",
              )}
            >
              <span className="pw-timeline__icon" aria-hidden="true">
                {e.actor === "meera" ? "M" : KIND_ICON[e.kind]}
              </span>
              <div className="pw-timeline__body">
                <div className="pw-timeline__meta">
                  <span className="pw-timeline__actor">{ACTOR_LABEL[e.actor]}</span>
                  <span>{formatWhen(e.at)}</span>
                </div>
                <p className="pw-timeline__text">
                  {e.text}
                  {e.linkLabel && e.linkHref ? (
                    <>
                      {" "}
                      <Link className="pw-source-link" href={e.linkHref}>
                        {e.linkLabel}
                      </Link>
                    </>
                  ) : null}
                </p>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="pw-timeline__empty">{emptyText}</p>
      )}
      {upcoming.length > 0 ? (
        <>
          <div className="pw-timeline__divider">Coming up</div>
          <ol className="pw-timeline">
            {upcoming.map((u) => (
              <li key={u.id} className="pw-timeline__item pw-timeline__item--upcoming">
                <span className="pw-timeline__icon" aria-hidden="true">
                  {u.id === "closed" ? "✓" : "◷"}
                </span>
                <div className="pw-timeline__body">
                  {u.meta ? (
                    <div className="pw-timeline__meta">
                      <span>{u.meta}</span>
                    </div>
                  ) : null}
                  <p className="pw-timeline__text">{u.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </>
      ) : null}
    </div>
  );
}
