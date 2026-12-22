"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { RuleCard } from "@/components/domain/RuleCard";
import { SourceLink } from "@/components/domain/SourceLink";
import { EmptyState } from "@/components/ui/EmptyState";
import { Sheet } from "@/components/ui/Sheet";
import { Tabs, type TabItem } from "@/components/ui/Tabs";
import type { ActivityEvent, Rule, RuleCategory } from "@/data/types";
import { NOW_DATE, cx, dateDayMonth, dateShort, timeIst } from "@/lib/format";
import {
  RULE_CATEGORY_LABEL,
  RULE_CATEGORY_ORDER,
  TEST_RULE_SAMPLES,
  categoryLabel,
  testRule,
} from "@/lib/rules";
import { useWorkspace } from "@/store/useWorkspace";

const VALID_TABS = ["all", ...RULE_CATEGORY_ORDER, "suggestions", "activity"] as const;
type MemoryTab = (typeof VALID_TABS)[number];

function activityTypeLabel(type: string): string {
  switch (type) {
    case "payment_applied":
      return "Payment applied";
    case "followup_sent":
      return "Follow-up sent";
    case "reply_recorded":
      return "Reply recorded";
    case "rule_learned":
      return "Rule learned";
    case "suggestion_raised":
      return "Suggestion raised";
    case "rule_toggled":
      return "Rule toggled";
    case "rule_edited":
      return "Rule edited";
    case "rule_deleted":
      return "Rule deleted";
    case "suggestion_dismissed":
      return "Suggestion dismissed";
    case "draft_sent":
      return "Reply sent";
    case "task_created":
      return "Task created";
    case "payment_excluded":
      return "Not a payment";
    case "payment_parked":
      return "Parked";
    default:
      return type.replace(/_/g, " ");
  }
}

function ActivityRefs({ event }: { event: ActivityEvent }) {
  const links: { label: string; href: string }[] = [];
  if (event.refs.txnId) links.push({ label: event.refs.txnId, href: `/payments/${event.refs.txnId}` });
  if (event.refs.invoiceNo) links.push({ label: event.refs.invoiceNo, href: `/invoices/${event.refs.invoiceNo}` });
  if (event.refs.replyId) links.push({ label: event.refs.replyId, href: `/replies?filter=all&id=${event.refs.replyId}` });
  if (event.refs.ruleId) links.push({ label: `Rule ${event.refs.ruleId}`, href: `/memory?highlight=${event.refs.ruleId}` });
  if (event.refs.suggestionId) links.push({ label: event.refs.suggestionId, href: `/memory?tab=suggestions` });
  if (links.length === 0) return null;
  return (
    <span className="pw-activity__refs">
      {links.map((l, i) => (
        <span key={`${l.href}-${i}`}>
          {i > 0 ? " · " : ""}
          <SourceLink href={l.href}>{l.label}</SourceLink>
        </span>
      ))}
    </span>
  );
}

/** Memory: 10 seeded rules + session rules, 2 suggestions, activity log, Test a rule and Teach ProcWing. */
export function MemoryScreen() {
  const state = useWorkspace();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const highlightParam = searchParams.get("highlight");
  const rawTab = searchParams.get("tab");
  const tab: MemoryTab = highlightParam
    ? "all"
    : (VALID_TABS as readonly string[]).includes(rawTab ?? "")
      ? (rawTab as MemoryTab)
      : "all";

  const [query, setQuery] = useState("");
  const [flashId, setFlashId] = useState<string | null>(null);
  const flashTimer = useRef<number | null>(null);

  const [testOpen, setTestOpen] = useState(false);
  const [testInput, setTestInput] = useState("");

  const [teachOpen, setTeachOpen] = useState(false);
  const [teachText, setTeachText] = useState("");
  const [teachCategory, setTeachCategory] = useState<RuleCategory>("payment_matching");
  const [teachScope, setTeachScope] = useState<"all" | "customer">("all");
  const [teachCustomer, setTeachCustomer] = useState("");

  const effectiveCustomer = teachCustomer || state.customers[0]?.id || "";

  const flashRule = (ruleId: string) => {
    setFlashId(ruleId);
    window.setTimeout(() => {
      document.getElementById(`rule-card-${ruleId}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 70);
    if (flashTimer.current) window.clearTimeout(flashTimer.current);
    flashTimer.current = window.setTimeout(() => setFlashId(null), 2000);
  };

  // ?highlight=R11 opens the All tab, scrolls the card into view and highlights it for 2 s.
  useEffect(() => {
    if (!highlightParam) return;
    flashRule(highlightParam);
    return () => {
      if (flashTimer.current) window.clearTimeout(flashTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [highlightParam]);

  useEffect(() => {
    return () => {
      if (flashTimer.current) window.clearTimeout(flashTimer.current);
    };
  }, []);

  const setTab = (next: MemoryTab) => {
    const params = new URLSearchParams();
    if (next !== "all") params.set("tab", next);
    const qs = params.toString();
    router.replace(`${pathname}${qs ? `?${qs}` : ""}`, { scroll: false });
  };

  const q = query.trim().toLowerCase();
  const matchesQuery = (rule: Rule) =>
    !q ||
    [rule.statement, rule.scopeLabel, categoryLabel(rule.category), rule.id, rule.source.label]
      .join(" ")
      .toLowerCase()
      .includes(q);

  const filteredRules = useMemo(() => state.rules.filter((r) => matchesQuery(r)), [state.rules, q]);

  const rulesByCategory = useMemo(() => {
    const out = {} as Record<RuleCategory, Rule[]>;
    for (const c of RULE_CATEGORY_ORDER) out[c] = filteredRules.filter((r) => r.category === c);
    return out;
  }, [filteredRules]);

  const newRules = filteredRules.filter((r) => r.learnedOn === NOW_DATE);
  const oldRules = filteredRules.filter((r) => r.learnedOn !== NOW_DATE);

  const events = useMemo(() => {
    return state.activity
      .map((e, i) => ({ e, i }))
      .sort((a, b) => (a.e.at === b.e.at ? b.i - a.i : a.e.at < b.e.at ? 1 : -1))
      .map((x) => x.e)
      .filter((e) => {
        if (!q) return true;
        return [e.text, e.type, e.actor, ...Object.values(e.refs)].join(" ").toLowerCase().includes(q);
      });
  }, [state.activity, q]);

  const tabItems: TabItem[] = [
    { id: "all", label: "All", count: String(state.rules.length) },
    ...RULE_CATEGORY_ORDER.map((c) => ({
      id: c,
      label: RULE_CATEGORY_LABEL[c],
      count: String(state.rules.filter((r) => r.category === c).length),
    })),
    { id: "suggestions", label: "Suggestions", count: String(state.suggestions.length) },
    { id: "activity", label: "Activity", count: String(state.activity.length) },
  ];

  const testResult = useMemo(
    () => (testInput.trim() ? testRule(testInput, { rules: state.rules, customers: state.customers }) : null),
    [testInput, state.rules, state.customers],
  );

  const goHighlight = (ruleId: string) => {
    setTestOpen(false);
    setTeachOpen(false);
    // Navigate and flash; if the URL already carries this highlight, flash directly.
    if (highlightParam === ruleId) flashRule(ruleId);
    else router.replace(`${pathname}?highlight=${ruleId}`, { scroll: false });
  };

  const saveTeach = () => {
    const text = teachText.trim();
    if (!text) return;
    const id = useWorkspace.getState().addRule({
      statement: text,
      category: teachCategory,
      scope: teachScope,
      customerId: teachScope === "customer" ? effectiveCustomer : undefined,
    });
    if (!id) return;
    setTeachOpen(false);
    setTeachText("");
    setTab("all");
    window.setTimeout(() => flashRule(id), 60);
  };

  const searchField = (
    <label className="pw-field pw-memory__search">
      <span className="pw-field__label">Search</span>
      <input
        className="pw-input"
        type="search"
        placeholder={tab === "activity" ? "Search activity" : "Search rules by words, scope or ID"}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        aria-label="Search Memory"
      />
    </label>
  );

  const renderRuleList = (rules: Rule[]) => (
    <div className="pw-memory__list">
      {rules.map((r) => (
        <RuleCard key={r.id} rule={r} highlighted={flashId === r.id} />
      ))}
    </div>
  );

  return (
    <div className="pw-page pw-memory">
      <header className="pw-page-head">
        <div>
          <p className="pw-eyebrow">Learned rules · as of Tue 22 Dec</p>
          <h1 className="pw-page-title">Memory</h1>
          <p className="pw-page-caption pw-memory__subtitle">
            What I&apos;ve learned from you and your team. Turn anything off, change it, or teach me something new.
          </p>
        </div>
        <div className="pw-memory__actions">
          <button type="button" className="pw-btn pw-btn--primary" onClick={() => setTeachOpen(true)}>
            Teach ProcWing
          </button>
          <button type="button" className="pw-btn pw-btn--secondary" onClick={() => setTestOpen(true)}>
            Test a rule
          </button>
        </div>
      </header>

      <div className="pw-memory__toolbar">
        <Tabs items={tabItems} value={tab} onChange={(id) => setTab(id as MemoryTab)} ariaLabel="Memory" idPrefix="memory" />
        {searchField}
      </div>

      {/* ---- All / category tabs ---- */}
      {(tab === "all" || (RULE_CATEGORY_ORDER as readonly string[]).includes(tab)) && (
        <div role="tabpanel" id={`memory-panel-${tab}`} aria-labelledby={`memory-tab-${tab}`}>
          {state.rules.length === 0 ? (
            <EmptyState
              title="I haven't learned anything yet."
              body="When you correct me — a different customer, a different allocation, a reply I misread — I'll write the lesson here so you can see it."
              actions={[{ label: "Teach ProcWing", primary: true, onClick: () => setTeachOpen(true) }]}
            />
          ) : filteredRules.length === 0 ? (
            <EmptyState
              compact
              title={`No rules match “${query.trim()}”.`}
              body="You can teach me one, or clear the search to see every rule."
              actions={[
                { label: "Teach ProcWing", primary: true, onClick: () => setTeachOpen(true) },
                { label: "Clear search", onClick: () => setQuery("") },
              ]}
            />
          ) : tab === "all" ? (
            <>
              {state.suggestions.length > 0 && !q ? (
                <div className="pw-callout pw-callout--amber pw-memory__sug-callout">
                  <p>
                    <strong>
                      {state.suggestions.length} {state.suggestions.length === 1 ? "suggestion is" : "suggestions are"} waiting for your approval.
                    </strong>{" "}
                    I won&apos;t apply them until you say so.
                  </p>
                  <button type="button" className="pw-btn pw-btn--secondary pw-btn--small" onClick={() => setTab("suggestions")}>
                    Review suggestions
                  </button>
                </div>
              ) : null}

              {newRules.length > 0 ? (
                <section className="pw-memory__group" aria-labelledby="memory-new-title">
                  <h2 id="memory-new-title" className="pw-memory__group-title">
                    New this session <span>{newRules.length}</span>
                  </h2>
                  {renderRuleList(newRules)}
                </section>
              ) : null}

              {RULE_CATEGORY_ORDER.map((c) => {
                const rules = oldRules.filter((r) => r.category === c);
                if (rules.length === 0) return null;
                return (
                  <section key={c} className="pw-memory__group" aria-labelledby={`memory-group-${c}`}>
                    <h2 id={`memory-group-${c}`} className="pw-memory__group-title">
                      {RULE_CATEGORY_LABEL[c]} <span>{rules.length}</span>
                    </h2>
                    {renderRuleList(rules)}
                  </section>
                );
              })}
            </>
          ) : (
            <section className="pw-memory__group" aria-labelledby={`memory-group-${tab}`}>
              <h2 id={`memory-group-${tab}`} className="pw-memory__group-title">
                {RULE_CATEGORY_LABEL[tab as RuleCategory]} <span>{rulesByCategory[tab as RuleCategory].length}</span>
              </h2>
              {renderRuleList(rulesByCategory[tab as RuleCategory])}
            </section>
          )}
        </div>
      )}

      {/* ---- Suggestions tab ---- */}
      {tab === "suggestions" && (
        <div role="tabpanel" id="memory-panel-suggestions" aria-labelledby="memory-tab-suggestions">
          {state.suggestions.length === 0 ? (
            <EmptyState
              compact
              title="No suggestions waiting."
              body="I'll only ask when a pattern repeats across payments or replies. Answering one adds a rule you can see, edit or turn off."
              actions={[{ label: "See all rules", onClick: () => setTab("all") }]}
            />
          ) : (
            <div className="pw-memory__list">
              {state.suggestions.map((s) => (
                <article key={s.id} className="pw-rule-card pw-suggestion-card" aria-labelledby={`sug-${s.id}-statement`}>
                  <p className="pw-rule-card__statement" id={`sug-${s.id}-statement`}>
                    {s.statement}
                  </p>
                  <div className="pw-rule-card__meta">
                    <span className="pw-chip">{s.id === "SUG-1" ? "Payment matching" : "Replies"}</span>
                    <span className="pw-chip">All customers</span>
                    <span className="pw-chip pw-chip--unsure">Waiting for your approval</span>
                    <span className="pw-chip pw-mono-pill">{s.id}</span>
                  </div>
                  <p className="pw-rule-card__provenance">Raised {dateDayMonth(s.raisedOn)} · suggestion {s.id}</p>
                  <p className="pw-rule-card__usage">
                    <strong>Why:</strong> {s.reason}
                  </p>
                  <p className="pw-rule-card__usage">
                    <strong>What would change:</strong> {s.impact}
                  </p>
                  <div className="pw-suggestion__options">
                    {s.options.map((o, i) => (
                      <button
                        key={o.id}
                        type="button"
                        className={cx(
                          "pw-btn pw-btn--small",
                          i === 0 ? "pw-btn--primary" : o.id === "no" ? "pw-btn--ghost" : "pw-btn--secondary",
                        )}
                        onClick={() => useWorkspace.getState().decideSuggestion(s.id, o.id)}
                      >
                        {o.label}
                      </button>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ---- Activity tab ---- */}
      {tab === "activity" && (
        <div role="tabpanel" id="memory-panel-activity" aria-labelledby="memory-tab-activity">
          {events.length === 0 ? (
            <EmptyState
              compact
              title={q ? `No activity matches “${query.trim()}”.` : "No activity yet."}
              body="Rules learned, suggestions answered, and corrections you make will show up here, newest first."
              actions={q ? [{ label: "Clear search", onClick: () => setQuery("") }] : []}
            />
          ) : (
            <ol className="pw-activity" aria-label="Learning and correction activity">
              {events.map((e) => (
                <li key={e.id} className="pw-activity__row">
                  <span className="pw-activity__when">
                    {dateShort(e.at.slice(0, 10))} · {timeIst(e.at)}
                  </span>
                  <span className={cx("pw-chip", e.actor === "meera" ? "pw-chip--brand" : "")}>
                    {e.actor === "meera" ? "Meera" : "ProcWing"}
                  </span>
                  <span className="pw-activity__type">{activityTypeLabel(e.type as string)}</span>
                  <p className="pw-activity__text">
                    {e.text} <ActivityRefs event={e} />
                  </p>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}

      {/* ---- Test a rule sheet ---- */}
      <Sheet
        open={testOpen}
        title="Test a rule"
        eyebrow="Memory"
        onClose={() => setTestOpen(false)}
        footer={
          <div className="pw-row">
            <button type="button" className="pw-btn pw-btn--secondary pw-btn--small" onClick={() => setTestInput("")}>
              Clear
            </button>
            <button type="button" className="pw-btn pw-btn--primary pw-btn--small" onClick={() => setTestOpen(false)}>
              Done
            </button>
          </div>
        }
      >
        <p className="pw-meta">
          Paste a bank narration or a line from an email. This runs on the seeded rules only — nothing leaves the page.
        </p>
        <label className="pw-field">
          <span className="pw-field__label">Narration or email text</span>
          <textarea
            className="pw-input pw-memory__test-input"
            rows={3}
            value={testInput}
            onChange={(e) => setTestInput(e.target.value)}
            placeholder="e.g. CASH DEPOSIT-BRANCH 0451-"
          />
        </label>
        <div className="pw-row pw-memory__samples" aria-label="Sample inputs">
          {TEST_RULE_SAMPLES.map((s) => (
            <button key={s} type="button" className="pw-chip" onClick={() => setTestInput(s)}>
              {s}
            </button>
          ))}
        </div>
        {testResult ? (
          <div
            className={cx(
              "pw-test-result",
              testResult.matched && !testResult.ruleOff ? "pw-test-result--hit" : testResult.matched ? "pw-test-result--off" : "pw-test-result--none",
            )}
            role="status"
          >
            <p className="pw-eyebrow">What I&apos;d read</p>
            <p className="pw-test-result__reading">{testResult.reading}</p>
            {testResult.detail ? <p className="pw-meta">{testResult.detail}</p> : null}
            {testResult.rule ? (
              <p className="pw-meta">
                Rule that fired:{" "}
                <button type="button" className="pw-link-btn pw-source-link" onClick={() => goHighlight(testResult.rule!.id)}>
                  {testResult.rule.id}
                </button>
                {testResult.ruleOff ? " (turned off)" : ""}
              </p>
            ) : null}
          </div>
        ) : (
          <p className="pw-meta">Pick a sample or type your own to see how I&apos;d read it.</p>
        )}
      </Sheet>

      {/* ---- Teach ProcWing sheet ---- */}
      <Sheet
        open={teachOpen}
        title="Teach ProcWing"
        eyebrow="Memory"
        onClose={() => setTeachOpen(false)}
        footer={
          <div className="pw-row">
            <button type="button" className="pw-btn pw-btn--ghost pw-btn--small" onClick={() => setTeachOpen(false)}>
              Cancel
            </button>
            <button type="button" className="pw-btn pw-btn--primary pw-btn--small" disabled={!teachText.trim()} onClick={saveTeach}>
              Save rule
            </button>
          </div>
        }
      >
        <p className="pw-meta">
          Write the lesson in plain English, the way you&apos;d explain it to a colleague. Put keywords in “quotes” if you want
          Test a rule to match them.
        </p>
        <label className="pw-field">
          <span className="pw-field__label">When this happens, what should I remember?</span>
          <textarea
            className="pw-input pw-memory__test-input"
            rows={4}
            value={teachText}
            onChange={(e) => setTeachText(e.target.value)}
            placeholder={'e.g. When a narration mentions "GREENLEAF TRADERS", it is Greenleaf Traders Pvt Ltd.'}
          />
        </label>
        <label className="pw-field">
          <span className="pw-field__label">Category</span>
          <select className="pw-input" value={teachCategory} onChange={(e) => setTeachCategory(e.target.value as RuleCategory)}>
            {RULE_CATEGORY_ORDER.map((c) => (
              <option key={c} value={c}>
                {RULE_CATEGORY_LABEL[c]}
              </option>
            ))}
          </select>
        </label>
        <label className="pw-field">
          <span className="pw-field__label">Scope</span>
          <select
            className="pw-input"
            value={teachScope === "all" ? "all" : `customer:${effectiveCustomer}`}
            onChange={(e) => {
              const v = e.target.value;
              if (v === "all") setTeachScope("all");
              else {
                setTeachScope("customer");
                setTeachCustomer(v.replace("customer:", ""));
              }
            }}
          >
            <option value="all">All customers</option>
            {state.customers.map((c) => (
              <option key={c.id} value={`customer:${c.id}`}>
                Only {c.name} ({c.name.split(" ")[0]} only)
              </option>
            ))}
          </select>
        </label>
        {teachScope === "all" ? (
          <p className="pw-callout pw-callout--amber pw-meta">
            This applies to every customer. If it turns out wrong, turn it off or delete it here.
          </p>
        ) : null}
      </Sheet>

    </div>
  );
}
