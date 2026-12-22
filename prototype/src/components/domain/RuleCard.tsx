"use client";

import Link from "next/link";
import { useState } from "react";
import type { Rule } from "@/data/types";
import { cx, dateFull } from "@/lib/format";
import { categoryLabel, provenanceHref, ruleEvidence, usageText } from "@/lib/rules";
import { useWorkspace } from "@/store/useWorkspace";

export interface RuleCardProps {
  rule: Rule;
  /** True for the two-second highlight after `?highlight=` or a new rule. */
  highlighted?: boolean;
}

function toggleLabel(rule: Rule): string {
  const short = rule.statement.length > 56 ? `${rule.statement.slice(0, 53).trimEnd()}…` : rule.statement;
  return `${rule.status === "on" ? "Turn off" : "Turn on"} rule: ${short}`;
}

/**
 * One learned rule in Memory: plain-English statement, scope, provenance,
 * usage and controls (gallery markup `pw-rule-card*`). Toggling off keeps the
 * card visible muted so Meera can turn it back on.
 */
export function RuleCard({ rule, highlighted = false }: RuleCardProps) {
  const toggleRule = useWorkspace((s) => s.toggleRule);
  const editRule = useWorkspace((s) => s.editRule);
  const deleteRule = useWorkspace((s) => s.deleteRule);
  const payments = useWorkspace((s) => s.payments);
  const replies = useWorkspace((s) => s.replies);

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(rule.statement);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [openPopover, setOpenPopover] = useState<"provenance" | "where" | null>(null);
  const [keepDismissed, setKeepDismissed] = useState(false);

  const isOff = rule.status === "off";
  const provHref = provenanceHref(rule);
  const evidence = openPopover === "where" ? ruleEvidence(rule, { payments, replies }) : [];

  const startEdit = () => {
    setDraft(rule.statement);
    setEditing(true);
    setConfirmDelete(false);
    setOpenPopover(null);
  };

  const saveEdit = () => {
    if (!draft.trim()) return;
    editRule(rule.id, draft);
    setEditing(false);
  };

  return (
    <article
      id={`rule-card-${rule.id}`}
      className={cx(
        "pw-rule-card",
        isOff && "pw-rule-card--off",
        highlighted && "pw-rule-card--highlighted",
      )}
      aria-labelledby={`rc-${rule.id}-statement`}
      data-rule-id={rule.id}
    >
      {editing ? (
        <div className="pw-rule-edit">
          <label className="pw-field">
            <span className="pw-field__label">Rule statement</span>
            <textarea
              className="pw-input pw-rule-edit__input"
              value={draft}
              rows={3}
              onChange={(e) => setDraft(e.target.value)}
              aria-label={`Edit rule ${rule.id}`}
            />
          </label>
          <div className="pw-row">
            <button type="button" className="pw-btn pw-btn--primary pw-btn--small" onClick={saveEdit} disabled={!draft.trim()}>
              Save rule
            </button>
            <button type="button" className="pw-btn pw-btn--ghost pw-btn--small" onClick={() => setEditing(false)}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <p className="pw-rule-card__statement" id={`rc-${rule.id}-statement`}>
          {rule.statement}
        </p>
      )}

      <div className="pw-rule-card__meta">
        <span className="pw-chip">{categoryLabel(rule.category)}</span>
        <span className="pw-chip">{rule.scopeLabel}</span>
        {isOff ? (
          <>
            <span className="pw-chip">Off</span>
            <span className="pw-chip">Off since today</span>
          </>
        ) : (
          <span className="pw-chip pw-chip--brand">On</span>
        )}
        <span className="pw-chip pw-mono-pill">{rule.id}</span>
      </div>

      <p className="pw-rule-card__provenance">
        {rule.source.label}
        {" · "}
        {provHref ? (
          <Link className="pw-source-link" href={provHref}>
            Where this came from
          </Link>
        ) : (
          <button
            type="button"
            className="pw-link-btn pw-source-link"
            aria-expanded={openPopover === "provenance"}
            onClick={() => setOpenPopover(openPopover === "provenance" ? null : "provenance")}
          >
            Where this came from
          </button>
        )}
      </p>

      {openPopover === "provenance" ? (
        <div className="pw-callout pw-callout--neutral pw-rule-card__pop" role="note">
          <p>
            <strong>{rule.source.label}</strong> · learned {dateFull(rule.learnedOn)}
          </p>
          <p className="pw-meta">
            Source type: {rule.source.type}. Nothing else is linked in this workspace for this rule.
          </p>
        </div>
      ) : null}

      <p className="pw-rule-card__usage">
        {usageText(rule)}
        {" · "}
        <button
          type="button"
          className="pw-link-btn pw-source-link"
          aria-expanded={openPopover === "where"}
          onClick={() => setOpenPopover(openPopover === "where" ? null : "where")}
        >
          See where
        </button>
      </p>

      {openPopover === "where" ? (
        <div className="pw-callout pw-callout--neutral pw-rule-card__pop" role="note">
          {evidence.length === 0 ? (
            <p className="pw-meta">Nothing in this workspace is linked to this rule yet.</p>
          ) : (
            <ul className="pw-rule-card__where-list">
              {evidence.map((item) => (
                <li key={`${item.href ?? ""}-${item.label}`}>
                  {item.href ? <Link className="pw-source-link" href={item.href}>{item.label}</Link> : item.label}
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}

      {isOff && rule.consequenceNote ? (
        <p className="pw-rule-card__consequence" role="note">
          {rule.consequenceNote}
        </p>
      ) : null}

      {isOff && rule.id === "R10" ? (
        <p className="pw-meta">
          This contact is also marked Do not email in Contacts. Change that on the{" "}
          <Link className="pw-source-link" href="/customers/highway-freight-carriers">
            customer page
          </Link>
          .
        </p>
      ) : null}

      {!isOff && rule.keepPrompt && !keepDismissed && rule.id === "R4" ? (
        <div className="pw-rule-card__keep">
          <span className="pw-chip pw-chip--attention">Not used since October. Keep?</span>
          <button type="button" className="pw-btn pw-btn--ghost pw-btn--small" onClick={() => setKeepDismissed(true)}>
            Keep
          </button>
        </div>
      ) : null}

      {confirmDelete ? (
        <div className="pw-callout pw-callout--amber" role="alert">
          <p>
            <strong>Forget rule {rule.id}?</strong> {rule.statement}
          </p>
          <p className="pw-meta">I&apos;ll go back to asking you about cases like this. The deletion is logged in Activity.</p>
          <div className="pw-row">
            <button
              type="button"
              className="pw-btn pw-btn--danger pw-btn--small"
              onClick={() => {
                setConfirmDelete(false);
                deleteRule(rule.id);
              }}
            >
              Delete rule
            </button>
            <button type="button" className="pw-btn pw-btn--ghost pw-btn--small" onClick={() => setConfirmDelete(false)}>
              Cancel
            </button>
          </div>
        </div>
      ) : null}

      <div className="pw-rule-card__controls">
        <button
          type="button"
          className="pw-toggle pw-rule-card__toggle"
          role="switch"
          aria-checked={!isOff}
          aria-label={toggleLabel(rule)}
          onClick={() => toggleRule(rule.id)}
        />
        <button type="button" className="pw-btn pw-btn--secondary pw-btn--small" onClick={startEdit}>
          Edit
        </button>
        <button
          type="button"
          className="pw-btn pw-btn--ghost pw-btn--small"
          onClick={() => {
            setConfirmDelete(true);
            setEditing(false);
            setOpenPopover(null);
          }}
        >
          Delete
        </button>
      </div>
    </article>
  );
}
