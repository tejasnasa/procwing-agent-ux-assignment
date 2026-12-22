"use client";

import { useRef, type KeyboardEvent } from "react";
import { cx } from "@/lib/format";

export interface TabItem {
  id: string;
  label: string;
  /** Right-aligned count / total shown in muted numerals. */
  count?: string;
}

export interface TabsProps {
  items: TabItem[];
  value: string;
  onChange: (id: string) => void;
  ariaLabel: string;
  idPrefix: string;
  className?: string;
}

/** Row of tabs with counts and totals; arrow keys move between tabs. */
export function Tabs({ items, value, onChange, ariaLabel, idPrefix, className }: TabsProps) {
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft" && e.key !== "Home" && e.key !== "End") return;
    e.preventDefault();
    const idx = Math.max(0, items.findIndex((t) => t.id === value));
    let next = idx;
    if (e.key === "ArrowRight") next = (idx + 1) % items.length;
    else if (e.key === "ArrowLeft") next = (idx - 1 + items.length) % items.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = items.length - 1;
    const target = items[next];
    if (target) {
      onChange(target.id);
      refs.current[target.id]?.focus();
    }
  };

  return (
    <div className={cx("pw-tabs", className)} role="tablist" aria-label={ariaLabel} onKeyDown={onKeyDown}>
      {items.map((t) => {
        const selected = t.id === value;
        return (
          <button
            key={t.id}
            ref={(el) => {
              refs.current[t.id] = el;
            }}
            type="button"
            className={cx("pw-tab", selected && "pw-tab--selected")}
            role="tab"
            id={`${idPrefix}-tab-${t.id}`}
            aria-selected={selected}
            aria-controls={`${idPrefix}-panel-${t.id}`}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(t.id)}
          >
            {t.label}
            {t.count ? <span className="pw-tab__count">{t.count}</span> : null}
          </button>
        );
      })}
    </div>
  );
}
