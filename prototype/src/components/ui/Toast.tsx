"use client";

import Link from "next/link";
import { useEffect } from "react";
import { cx } from "@/lib/format";
import { useWorkspace, type ToastMessage } from "@/store/useWorkspace";

const AUTO_DISMISS_MS = 6000;

function ToastIcon({ kind }: { kind: ToastMessage["kind"] }) {
  const d =
    kind === "learned"
      ? "M8 2v4M8 10v4M2 8h4M10 8h4"
      : kind === "success"
        ? "M3 8l3 3 7-7"
        : "M3 8h10";
  return (
    <svg className="pw-icon pw-toast__icon" viewBox="0 0 16 16" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

/** Bottom-left confirmation: one line, up to two links, 6 s auto-dismiss. */
export function Toast({ toast }: { toast: ToastMessage }) {
  const dismissToast = useWorkspace((s) => s.dismissToast);
  const reversePayment = useWorkspace((s) => s.reversePayment);
  const toggleRule = useWorkspace((s) => s.toggleRule);
  const cancelStartedSequences = useWorkspace((s) => s.cancelStartedSequences);
  const undoFinalNotice = useWorkspace((s) => s.undoFinalNotice);
  const undoPlaybookSave = useWorkspace((s) => s.undoPlaybookSave);

  useEffect(() => {
    const timer = window.setTimeout(() => dismissToast(toast.id), AUTO_DISMISS_MS);
    return () => window.clearTimeout(timer);
  }, [toast.id, dismissToast]);

  const kindClass = toast.kind === "success" ? "pw-toast--success" : toast.kind === "learned" ? "pw-toast--learned" : undefined;

  return (
    <div className={cx("pw-toast", kindClass)} role="status">
      <ToastIcon kind={toast.kind} />
      <div className="pw-toast__body">
        <p className="pw-toast__message">{toast.message}</p>
        {toast.links.length > 0 ? (
          <div className="pw-toast__links">
            {toast.links.slice(0, 2).map((link, i) =>
              link.action === "undo" && link.txnId ? (
                <button
                  key={i}
                  type="button"
                  className="pw-toast__link"
                  onClick={() => {
                    dismissToast(toast.id);
                    reversePayment(link.txnId as string);
                  }}
                >
                  {link.label}
                </button>
              ) : link.action === "undo-rule" && link.ruleId ? (
                <button
                  key={i}
                  type="button"
                  className="pw-toast__link"
                  onClick={() => {
                    dismissToast(toast.id);
                    toggleRule(link.ruleId as string);
                  }}
                >
                  {link.label}
                </button>
              ) : link.action === "undo-sequence" && link.payload ? (
                <button
                  key={i}
                  type="button"
                  className="pw-toast__link"
                  onClick={() => {
                    dismissToast(toast.id);
                    cancelStartedSequences(link.payload!.split(",").filter(Boolean));
                  }}
                >
                  {link.label}
                </button>
              ) : link.action === "undo-approval" && link.payload ? (
                <button
                  key={i}
                  type="button"
                  className="pw-toast__link"
                  onClick={() => {
                    dismissToast(toast.id);
                    undoFinalNotice(link.payload!);
                  }}
                >
                  {link.label}
                </button>
              ) : link.action === "undo-playbook" ? (
                <button
                  key={i}
                  type="button"
                  className="pw-toast__link"
                  onClick={() => {
                    dismissToast(toast.id);
                    undoPlaybookSave();
                  }}
                >
                  {link.label}
                </button>
              ) : link.href ? (
                <Link key={i} className="pw-toast__link" href={link.href} onClick={() => dismissToast(toast.id)}>
                  {link.label}
                </Link>
              ) : (
                <button key={i} type="button" className="pw-toast__link" onClick={() => dismissToast(toast.id)}>
                  {link.label}
                </button>
              ),
            )}
          </div>
        ) : null}
      </div>
      <button type="button" className="pw-toast__dismiss" aria-label="Dismiss notification" onClick={() => dismissToast(toast.id)}>
        ×
      </button>
    </div>
  );
}
