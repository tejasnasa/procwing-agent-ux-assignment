"use client";

import Link from "next/link";
import { useId, useState, type ReactNode } from "react";

export interface AnswerAction {
  label: string;
  href?: string;
  onClick?: () => void;
  primary?: boolean;
}

export interface AnswerFollowup {
  label: string;
  href?: string;
  onClick?: () => void;
}

export interface AnswerBlockProps {
  question: string;
  direct: ReactNode;
  meta?: ReactNode;
  children?: ReactNode;
  sources?: string;
  actions?: AnswerAction[];
  followups?: AnswerFollowup[];
}

/** A rich Ask ProcWing answer: direct sentence, structure, sources, actions and follow-up chips. */
export function AnswerBlock({ question, direct, meta, children, sources, actions = [], followups = [] }: AnswerBlockProps) {
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const qid = useId();
  const sid = useId();

  return (
    <article className="pw-answer-block" aria-labelledby={qid}>
      <p className="pw-answer-block__question" id={qid}>
        {question}
      </p>
      <p className="pw-answer-block__direct">{direct}</p>
      {meta ? <p className="pw-meta">{meta}</p> : null}
      {children}
      {sources ? (
        <>
          <button
            type="button"
            className="pw-answer-block__disclosure"
            aria-expanded={sourcesOpen}
            aria-controls={sid}
            onClick={() => setSourcesOpen((v) => !v)}
          >
            How I got this
          </button>
          {sourcesOpen ? (
            <p className="pw-answer-block__sources" id={sid}>
              {sources}
            </p>
          ) : null}
        </>
      ) : null}
      {actions.length > 0 ? (
        <div className="pw-answer-block__actions">
          {actions.map((a, i) =>
            a.href ? (
              <Link key={i} className={`pw-btn pw-btn--small ${a.primary ? "pw-btn--primary" : "pw-btn--secondary"}`} href={a.href}>
                {a.label}
              </Link>
            ) : (
              <button
                key={i}
                type="button"
                className={`pw-btn pw-btn--small ${a.primary ? "pw-btn--primary" : "pw-btn--secondary"}`}
                onClick={a.onClick}
              >
                {a.label}
              </button>
            ),
          )}
        </div>
      ) : null}
      {followups.length > 0 ? (
        <div className="pw-answer-block__followups">
          {followups.map((f, i) =>
            f.href ? (
              <Link key={i} className="pw-chip pw-chip--info" href={f.href}>
                {f.label}
              </Link>
            ) : (
              <button key={i} type="button" className="pw-chip pw-chip--info" onClick={f.onClick}>
                {f.label}
              </button>
            ),
          )}
        </div>
      ) : null}
    </article>
  );
}
