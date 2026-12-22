"use client";

import Link from "next/link";
import { X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type MouseEvent } from "react";
import { AskAnswer } from "@/components/domain/AskAnswers";
import { SUGGESTED_QUESTIONS, slugifyQuestion } from "@/lib/ask";
import { cx } from "@/lib/format";
import { useWorkspace } from "@/store/useWorkspace";

/**
 * Right-hand Ask panel. Keeps the session's conversation thread, clamps the
 * latest answer with "Open full answer", and returns focus to the trigger on close.
 */
export function AskPanel() {
  const ask = useWorkspace((s) => s.ask);
  const askThread = useWorkspace((s) => s.askThread);
  const customers = useWorkspace((s) => s.customers);
  const invoices = useWorkspace((s) => s.invoices);
  const askQuestion = useWorkspace((s) => s.askQuestion);
  const clearAskThread = useWorkspace((s) => s.clearAskThread);
  const closeAsk = useWorkspace((s) => s.closeAsk);
  const closeRef = useRef<HTMLButtonElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const wasOpen = useRef(false);
  const bodyRef = useRef<HTMLDivElement>(null);
  const [value, setValue] = useState("");

  useEffect(() => {
    if (ask.open && !wasOpen.current) {
      wasOpen.current = true;
      previousFocus.current =
        useWorkspace.getState().askTrigger ?? (document.activeElement as HTMLElement | null) ?? null;
      window.setTimeout(() => closeRef.current?.focus(), 0);
    } else if (!ask.open && wasOpen.current) {
      wasOpen.current = false;
      const target = previousFocus.current;
      previousFocus.current = null;
      if (target && document.contains(target)) target.focus();
    }
  }, [ask.open]);

  useEffect(() => {
    if (!ask.open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        closeAsk();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [ask.open, closeAsk]);

  const thread = askThread ?? [];
  const threadLen = thread.length;

  useEffect(() => {
    if (!ask.open) return;
    const el = bodyRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [ask.open, threadLen]);

  if (!ask.open) return null;

  const last = thread[threadLen - 1];
  const lastSlug = last ? slugifyQuestion(last.query, customers, invoices) : null;
  const fullHref = lastSlug ? `/ask?q=${encodeURIComponent(lastSlug)}` : "/ask";

  const askInPlace = (q: string) => {
    const text = q.trim();
    if (!text) return;
    askQuestion(text);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const v = value.trim();
    if (!v) return;
    askQuestion(v);
    setValue("");
  };

  // Following a link inside an answer closes the panel so the destination is visible.
  const onBodyClick = (e: MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("a")) closeAsk();
  };

  const alreadyAsked = new Set(thread.map((t) => t.query.trim().toLowerCase()));
  const moreSuggestions = SUGGESTED_QUESTIONS.filter((q) => !alreadyAsked.has(q.toLowerCase()));

  return (
    <>
      <div className="pw-ask-backdrop" onClick={closeAsk} aria-hidden="true" />
      <aside className="pw-ask-panel" role="dialog" aria-modal="true" aria-label="Ask ProcWing">
        <header className="pw-ask-panel__head">
          <div>
            <p className="pw-eyebrow">ProcWing</p>
            <h2 className="pw-ask-panel__title">Ask ProcWing</h2>
          </div>
          <button ref={closeRef} type="button" className="pw-icon-btn" aria-label="Close Ask panel" onClick={closeAsk}>
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <div className="pw-ask-panel__body" ref={bodyRef} onClick={onBodyClick}>
          {threadLen === 0 ? (
            <div className="pw-answer-block">
              <p className="pw-answer-block__direct">
                Ask me about anything in this workspace — invoices, replies, payments, promises, follow-ups or what
                I&apos;ve learned. Pick a suggested question or type your own.
              </p>
              <p className="pw-eyebrow pw-ask-panel__list-title">Suggested questions</p>
              <div className="pw-answer-block__followups">
                {SUGGESTED_QUESTIONS.map((q) => (
                  <button key={q} type="button" className="pw-chip pw-chip--info" onClick={() => askInPlace(q)}>
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            thread.map((item, i) => (
              <div
                key={item.id}
                className={cx("pw-ask-thread__item", i === threadLen - 1 && "pw-ask-thread__item--latest")}
                data-ask-item={i}
              >
                <AskAnswer query={item.query} onAsk={askInPlace} />
              </div>
            ))
          )}

          {threadLen > 0 && moreSuggestions.length > 0 ? (
            <div className="pw-ask-panel__more">
              <p className="pw-eyebrow pw-ask-panel__list-title">Ask another</p>
              <div className="pw-answer-block__followups">
                {moreSuggestions.slice(0, 4).map((q) => (
                  <button key={q} type="button" className="pw-chip" onClick={() => askInPlace(q)}>
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        <form className="pw-ask-panel__form" onSubmit={submit} role="search">
          <input
            className="pw-input pw-ask-panel__input"
            type="text"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="Ask a follow-up… e.g. What's at risk?"
            aria-label="Ask ProcWing a question"
          />
          <button type="submit" className="pw-btn pw-btn--primary pw-btn--small">
            Ask
          </button>
        </form>

        <footer className="pw-ask-panel__foot">
          <span className="pw-meta">Answers come only from this workspace&apos;s data.</span>
          <div className="pw-row">
            {threadLen > 0 ? (
              <button
                type="button"
                className="pw-btn pw-btn--ghost pw-btn--small"
                onClick={() => {
                  clearAskThread();
                  setValue("");
                }}
              >
                New question
              </button>
            ) : null}
            <Link className="pw-btn pw-btn--secondary pw-btn--small" href={fullHref} onClick={closeAsk}>
              Open full answer
            </Link>
          </div>
        </footer>
      </aside>
    </>
  );
}
