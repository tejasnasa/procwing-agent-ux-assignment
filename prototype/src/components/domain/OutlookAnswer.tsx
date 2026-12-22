"use client";

import { useMemo, type ReactNode } from "react";
import { inr, inrCompact, plural } from "@/lib/format";
import { outlook } from "@/lib/selectors";
import { useWorkspace } from "@/store/useWorkspace";
import { AnswerBlock } from "./AnswerBlock";
import { SourceLink } from "./SourceLink";

/**
 * The seeded answer to "How much will we collect this month?", recomputed from
 * live state so the figures move as payments are recorded.
 */
export function OutlookAnswer() {
  const state = useWorkspace();
  const o = useMemo(() => outlook(state), [state]);

  const activePromises = state.promises.filter((p) => p.status === "active").length;
  const reviewPhrase =
    o.inReviewCount > 0
      ? `If you clear the ${o.inReviewCount} ${plural(o.inReviewCount, "payment")} waiting in review, that becomes ${inrCompact(o.afterReviewCleared)}.`
      : `Nothing is waiting in review, so that stays at ${inrCompact(o.afterReviewCleared)}.`;

  const direct = (
    <>
      As of this morning, {inrCompact(o.inBank)} is in the bank for December. {reviewPhrase} With firm promises due by 31
      Dec, {inrCompact(o.withPromisedBalance)}.
    </>
  );

  const sources = `From ${state.invoices.length} invoices, ${state.replies.length} replies, ${state.payments.length} bank credits and ${activePromises} active promises · as of 21 Dec, 11:59 pm`;

  const linkList = (ids: string[], href: string): ReactNode =>
    ids.map((id, i) => (
      <span key={id}>
        {i > 0 ? ", " : null}
        <SourceLink href={href}>{id}</SourceLink>
      </span>
    ));

  return (
    <AnswerBlock
      question="How much will we collect this month?"
      direct={direct}
      sources={sources}
      actions={[
        { label: "Open Payments", href: "/payments", primary: true },
        { label: "Show January promises", href: "/ask?q=january-promises" },
      ]}
      followups={[
        { label: "Which promises are broken?", href: "/ask?q=broken-promises" },
        { label: "What's at risk?", href: "/ask?q=at-risk" },
      ]}
    >
      <div className="pw-table-wrap">
        <table className="pw-table">
          <caption>December outlook as of Tue 22 Dec, 9:30 am IST</caption>
          <thead>
            <tr>
              <th scope="col">Bucket</th>
              <th scope="col" className="pw-table__num">
                Figure
              </th>
              <th scope="col">What it is</th>
            </tr>
          </thead>
          <tbody>
            {o.buckets.map((b) => {
              if (b.id === "in_review") {
                return (
                  <tr key="in_review">
                    <td>In review</td>
                    <td className="pw-table__num pw-amount">{inr(o.inReview)}</td>
                    <td>
                      {o.inReviewCount} payments in Needs review · <SourceLink href="/payments">Open Payments</SourceLink>
                    </td>
                  </tr>
                );
              }
              if (b.id === "at_risk") {
                return [
                  <tr key="at_risk">
                    <td>At risk</td>
                    <td className="pw-table__num pw-amount">{inr(o.atRisk)}</td>
                    <td>
                      {b.basis} · {linkList(b.items, "/replies")}
                    </td>
                  </tr>,
                  ...(o.pendingDeduction > 0
                    ? [
                        <tr key="pending_deduction">
                          <td>At risk — pending deduction</td>
                          <td className="pw-table__num pw-amount">{inr(o.pendingDeduction)}</td>
                          <td>
                            Credit note pending · {o.pendingDeductionItems.join(", ")} (counted separately; At risk including it is{" "}
                            {inr(o.atRiskIncludingPending)})
                          </td>
                        </tr>,
                      ]
                    : []),
                ];
              }
              if (b.id === "not_customer_receipt") {
                return (
                  <tr key={b.id}>
                    <td>{b.label}</td>
                    <td className="pw-table__num pw-amount">{inr(b.figure)}</td>
                    <td>
                      {b.basis} · <SourceLink href="/payments?tab=unidentified">Unidentified</SourceLink>
                    </td>
                  </tr>
                );
              }
              return (
                <tr key={b.id}>
                  <td>{b.label}</td>
                  <td className="pw-table__num pw-amount">{inr(b.figure)}</td>
                  <td>{b.basis}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="pw-answer-block__group">
        <p className="pw-eyebrow">What would change it</p>
        <ul className="pw-rail-list">
          {o.inReviewCount > 0 ? (
            <li className="pw-rail-row">
              Clear the {o.inReviewCount} payments in review: <strong>+{inrCompact(o.inReview)}</strong>. That is the move
              from {inrCompact(o.inBank)} to {inrCompact(o.afterReviewCleared)}.
            </li>
          ) : null}
          {o.promisedCount > 0 ? (
            <li className="pw-rail-row">
              Firm promises due by 31 Dec: <strong>+{inrCompact(o.promised)}</strong>, already counted in{" "}
              {inrCompact(o.withPromisedBalance)}.
            </li>
          ) : null}
          {o.likelyCount > 0 ? (
            <li className="pw-rail-row">
              Vague promises ({o.likelyItems.join(", ")}): <strong>+{inrCompact(o.likely)}</strong> upside if the money
              arrives before 1 Jan — not counted as firm.
            </li>
          ) : null}
          {o.atRiskCount > 0 ? (
            <li className="pw-rail-row">
              Resolve any of the {o.atRiskCount} open disputes: up to <strong>{inr(o.atRiskIncludingPending)}</strong> could
              come back in.
            </li>
          ) : null}
        </ul>
      </div>

      <p className="pw-meta">
        The full book is {inr(o.totalBook)}, so {inr(o.outsideThisMonth)} sits outside this month&apos;s figure — some
        promised for January, some in dispute, and most with no promise at all. January already has{" "}
        {inr(o.januaryFirm)} in firm promises.
      </p>
    </AnswerBlock>
  );
}
