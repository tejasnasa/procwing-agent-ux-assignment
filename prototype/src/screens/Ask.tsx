"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { AskAnswer } from "@/components/domain/AskAnswers";
import { SUGGESTED_QUESTIONS, slugifyQuestion } from "@/lib/ask";
import { useWorkspace } from "@/store/useWorkspace";

/**
 * Full-page Ask ProcWing: a centred conversation column. Keeps the session
 * thread and deep-links any seeded answer through ?q=.
 */
export function AskScreen() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const q = searchParams.get("q");
  const askThread = useWorkspace((s) => s.askThread);
  const customers = useWorkspace((s) => s.customers);
  const invoices = useWorkspace((s) => s.invoices);
  const askQuestion = useWorkspace((s) => s.askQuestion);
  const clearAskThread = useWorkspace((s) => s.clearAskThread);
  const [value, setValue] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  const thread = askThread ?? [];
  const last = thread[thread.length - 1];
  const lastSlug = last ? slugifyQuestion(last.query, customers, invoices) : null;
  // A deep link (?q=outlook) that is not already the latest thread item is shown as an extra answer.
  const extraSlug = q && q !== lastSlug ? q : null;

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [thread.length, extraSlug]);

  const ask = (query: string) => {
    const text = query.trim();
    if (!text) return;
    askQuestion(text);
    router.replace(`/ask?q=${encodeURIComponent(slugifyQuestion(text, customers, invoices))}`, { scroll: false });
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const v = value.trim();
    if (!v) return;
    ask(v);
    setValue("");
  };

  const newQuestion = () => {
    clearAskThread();
    setValue("");
    router.replace("/ask", { scroll: false });
  };

  const empty = thread.length === 0 && !extraSlug;

  return (
    <div className="pw-ask-page">
      <header className="pw-ask-page__head">
        <p className="pw-eyebrow">ProcWing</p>
        <h1 className="pw-ask-page__title">Ask ProcWing</h1>
        <p className="pw-meta">Answers come only from this workspace&apos;s data. Sending and actions are simulated.</p>
      </header>

      {empty ? (
        <section aria-labelledby="ask-suggested-heading" className="pw-ask-page__suggested">
          <h2 id="ask-suggested-heading" className="pw-ask-page__section-title">
            Suggested questions
          </h2>
          <ul className="pw-suggested">
            {SUGGESTED_QUESTIONS.map((question) => (
              <li key={question}>
                <button type="button" className="pw-suggested__item" onClick={() => ask(question)}>
                  <span className="pw-suggested__q">{question}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="pw-ask-page__thread" aria-live="polite">
        {thread.map((item, i) => (
          <div key={item.id} className="pw-ask-page__answer" data-ask-item={i}>
            <AskAnswer query={item.query} onAsk={ask} />
          </div>
        ))}
        {extraSlug ? (
          <div className="pw-ask-page__answer" data-ask-extra={extraSlug}>
            <AskAnswer query={extraSlug} asSlug onAsk={ask} />
          </div>
        ) : null}
        <div ref={endRef} />
      </div>

      {!empty ? (
        <div className="pw-ask-page__chips">
          <span className="pw-eyebrow">Suggested</span>
          {SUGGESTED_QUESTIONS.map((question) => (
            <button key={question} type="button" className="pw-chip pw-chip--info" onClick={() => ask(question)}>
              {question}
            </button>
          ))}
        </div>
      ) : null}

      <form className="pw-ask-page__form" onSubmit={submit} role="search">
        <input
          className="pw-input pw-ask-page__input"
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Ask about this workspace… e.g. What's due next week?"
          aria-label="Ask ProcWing"
        />
        <button type="submit" className="pw-btn pw-btn--primary">
          Ask
        </button>
        {thread.length > 0 ? (
          <button type="button" className="pw-btn pw-btn--ghost" onClick={newQuestion}>
            New question
          </button>
        ) : null}
      </form>
    </div>
  );
}
