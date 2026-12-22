"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useWorkspace } from "@/store/useWorkspace";
import type { DecisionCardModel } from "@/lib/selectors";
import { cx } from "@/lib/format";
import { AgentNote } from "./AgentNote";
import { ConfidencePill } from "./ConfidencePill";
import { EvidenceChip, type EvidenceIconKind } from "./EvidenceChip";

export interface DecisionCardProps {
  model: DecisionCardModel;
  /** Gallery mode hides the overflow menu so the example never mutates the live queue. */
  gallery?: boolean;
}

function chipIcon(label: string, index: number): EvidenceIconKind {
  const lower = label.toLowerCase();
  if (lower.startsWith("bank")) return "bank";
  if (lower.startsWith("reply") || lower.startsWith("call")) return "reply";
  if (lower.startsWith("₹") || lower.startsWith("promise")) return "amount";
  return index === 2 ? "amount" : "doc";
}

function strengthChipClass(strength: string): string {
  const s = strength.toLowerCase();
  if (s === "strong") return "pw-chip pw-chip--brand";
  if (s === "medium") return "pw-chip pw-chip--attention";
  if (s === "negative") return "pw-chip pw-chip--conflict";
  if (s === "unclear") return "pw-chip pw-chip--unsure";
  return "pw-chip";
}

/**
 * The unit of Today's queue: one decision with its evidence, explanation and
 * actions. The whole card opens the primary action; the overflow menu carries
 * "Not today" and "Why am I seeing this?".
 */
export function DecisionCard({ model, gallery = false }: DecisionCardProps) {
  const router = useRouter();
  const snoozeDecision = useWorkspace((s) => s.snoozeDecision);
  const [expanded, setExpanded] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [whyOpen, setWhyOpen] = useState(false);
  const [radio, setRadio] = useState(model.radios?.find((r) => r.recommended)?.id ?? model.radios?.[0]?.id ?? "");
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const variantClass =
    model.variant === "conflict"
      ? "pw-decision-card--conflict"
      : model.variant === "broken-promise"
        ? "pw-decision-card--broken-promise"
        : model.variant === "not-sure"
          ? "pw-decision-card--not-sure"
          : "";

  const titleId = `dc-${model.cardId}-title`;
  const visibleChips = model.evidence.slice(0, 3);
  const moreCount = Math.max(0, model.evidenceRows.length - visibleChips.length);

  return (
    <article
      id={`card-${model.cardId}`}
      className={cx("pw-decision-card", variantClass)}
      aria-labelledby={titleId}
      tabIndex={-1}
      data-card-id={model.cardId}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("a,button,input,label,select,textarea")) return;
        router.push(model.primaryHref);
      }}
    >
      <div className="pw-decision-card__head">
        <span className="pw-decision-card__eyebrow">{model.eyebrow}</span>
        <span className="pw-row">
          <ConfidencePill band={model.band} conflict={model.conflict} />
          {model.conflict ? <span className="pw-chip pw-chip--conflict">Conflicting signals</span> : null}
        </span>
      </div>

      <h4 className="pw-decision-card__title" id={titleId}>
        <Link href={model.primaryHref}>{model.title}</Link>
      </h4>

      <div className="pw-decision-card__meta">
        <span className="pw-decision-card__amount">{model.amountLabel}</span>
        <span className="pw-meta">{model.meta}</span>
      </div>

      <AgentNote band={model.band}>{model.note}</AgentNote>

      {model.radios && model.radios.length > 0 ? (
        <ul className="pw-decision-card__radios" role="radiogroup" aria-label="What the reply could mean">
          {model.radios.map((r) => (
            <li key={r.id} className={cx("pw-decision-card__radio", r.recommended && "pw-decision-card__radio--recommended")}>
              <input
                type="radio"
                name={`reading-${model.cardId}`}
                id={`${model.cardId}-${r.id}`}
                checked={radio === r.id}
                onChange={() => setRadio(r.id)}
              />
              <label htmlFor={`${model.cardId}-${r.id}`}>
                {r.label}
                {r.recommended ? " — recommended" : ""}
                <span className="pw-decision-card__radio-reason">{r.reason}</span>
              </label>
            </li>
          ))}
        </ul>
      ) : null}

      {visibleChips.length > 0 ? (
        <ul className="pw-evidence-chip-list" role="list">
          {visibleChips.map((chip, i) => (
            <li key={`${chip.label}-${i}`}>
              <EvidenceChip fact={chip.label} href={chip.href} icon={chipIcon(chip.label, i)} />
            </li>
          ))}
          {moreCount > 0 ? (
            <li>
              <button
                type="button"
                className="pw-evidence-chip pw-evidence-chip--more"
                aria-expanded={expanded}
                onClick={() => setExpanded((v) => !v)}
              >
                {expanded ? "Show fewer" : `+${moreCount} more`}
              </button>
            </li>
          ) : null}
        </ul>
      ) : null}

      {expanded && model.evidenceRows.length > 0 ? (
        <ul className="pw-evidence-list">
          {model.evidenceRows.map((row, i) => (
            <li key={i} className="pw-evidence-list__row">
              <span className="pw-evidence-list__signal">{row.signal}</span>
              <span>{row.finding}</span>
              <span className={strengthChipClass(row.strength)}>{row.strength}</span>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="pw-decision-card__actions">
        <Link className="pw-btn pw-btn--primary pw-btn--small" href={model.primaryHref}>
          {model.primaryAction}
        </Link>
        {model.secondaryAction ? (
          model.secondaryIsWhy ? (
            <button
              type="button"
              className="pw-btn pw-btn--secondary pw-btn--small"
              aria-expanded={whyOpen}
              onClick={() => setWhyOpen((v) => !v)}
            >
              {model.secondaryAction}
            </button>
          ) : model.secondaryHref ? (
            <Link className="pw-btn pw-btn--secondary pw-btn--small" href={model.secondaryHref}>
              {model.secondaryAction}
            </Link>
          ) : null
        ) : null}

        {!gallery ? (
          <div className="pw-card-menu-wrap" ref={menuRef}>
            <button
              type="button"
              className="pw-btn pw-btn--ghost pw-btn--small pw-decision-card__menu"
              aria-label={`More actions for: ${model.title}`}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((v) => !v)}
            >
              ⋯
            </button>
            {menuOpen ? (
              <div className="pw-menu" role="menu">
                <button
                  type="button"
                  role="menuitem"
                  className="pw-menu__item"
                  onClick={() => {
                    setMenuOpen(false);
                    snoozeDecision(model.cardId);
                  }}
                >
                  Not today
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="pw-menu__item"
                  onClick={() => {
                    setMenuOpen(false);
                    setWhyOpen(true);
                  }}
                >
                  Why am I seeing this?
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      {whyOpen ? (
        <p className="pw-why" role="note">
          <span className="pw-why__label">Why am I seeing this?</span> {model.why}
        </p>
      ) : null}
    </article>
  );
}
