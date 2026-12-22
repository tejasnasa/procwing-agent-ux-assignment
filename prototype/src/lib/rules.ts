/**
 * Pure helpers for the Memory screen: category labels, provenance links,
 * usage text, "see where" evidence and the deterministic Test-a-rule matcher.
 * The prototype has no live model; results come from seeded readings plus each
 * active rule's quoted keywords.
 */

import type { Customer, Payment, Reply, Rule, RuleCategory } from "@/data/types";
import { dateDayMonth, daysAgo, inr } from "./format";

export const RULE_CATEGORY_ORDER: RuleCategory[] = ["payment_matching", "customers_contacts", "replies", "follow_ups"];

export const RULE_CATEGORY_LABEL: Record<RuleCategory, string> = {
  payment_matching: "Payment matching",
  customers_contacts: "Customers and contacts",
  replies: "Replies",
  follow_ups: "Follow-ups",
};

export function categoryLabel(category: RuleCategory): string {
  return RULE_CATEGORY_LABEL[category] ?? category;
}

/**
 * Where a rule came from: the reply that created it (R10 → R-40), the payment
 * named in a correction label (TXN90006), or nothing linkable (popover instead).
 */
export function provenanceHref(rule: Rule): string | null {
  if (rule.source.replyId) return `/replies?filter=all&id=${rule.source.replyId}`;
  const txn = rule.source.label.match(/TXN\d+/);
  if (txn) return `/payments/${txn[0]}`;
  return null;
}

/** "Used 2 times · last 4 days ago" / "Not used since 2 Oct". */
export function usageText(rule: Rule): string {
  const { count, lastUsed } = rule.usage;
  if (count === 0 || !lastUsed) {
    if (rule.keepPrompt) return `Not used since 2 Oct`;
    return "Used 0 times · not used yet";
  }
  const ago = daysAgo(lastUsed);
  const when = ago <= 0 ? "today" : ago === 1 ? "yesterday" : ago < 7 ? `${ago} days ago` : dateDayMonth(lastUsed);
  return count === 1 ? `Used 1 time · ${when}` : `Used ${count} times · last ${when}`;
}

export interface RuleEvidenceItem {
  label: string;
  href?: string;
}

/** The payments, replies or invoices where a rule applies, for the "See where" popover. */
export function ruleEvidence(rule: Rule, state: { payments: Payment[]; replies: Reply[] }): RuleEvidenceItem[] {
  const out: RuleEvidenceItem[] = [];
  const seen = new Set<string>();
  const add = (item: RuleEvidenceItem) => {
    const key = `${item.href ?? ""}|${item.label}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push(item);
  };

  for (const p of state.payments) {
    if (p.ruleHint?.ruleId === rule.id) {
      add({ label: `${p.txnId} · ${inr(p.amount)} · ${p.narration}`, href: `/payments/${p.txnId}` });
    }
  }
  if (rule.source.replyId) {
    const r = state.replies.find((x) => x.id === rule.source.replyId);
    add({
      label: r ? `${r.id} · ${r.intentLabel} · ${r.customerName}` : rule.source.replyId,
      href: `/replies?filter=all&id=${rule.source.replyId}`,
    });
  }
  switch (rule.id) {
    case "R1":
      add({ label: "TXN90006 · narration “TRIDENT HW MART”", href: "/payments/TXN90006" });
      break;
    case "R2":
      add({ label: "TXN90003 · narration “MANOJ AGARWAL/BALAJI”", href: "/payments/TXN90003" });
      break;
    case "R3":
      add({ label: "TXN90016 · CASH DEPOSIT-BRANCH 0451-", href: "/payments/TXN90016" });
      break;
    case "R6":
      add({ label: "R-14 · Sai Krishna Textiles “kal tak”", href: "/replies?filter=all&id=R-14" });
      break;
    case "R7":
      add({ label: "INV-126 · Konkan Seafoods", href: "/invoices/INV-126" });
      add({ label: "INV-127 · Konkan Seafoods", href: "/invoices/INV-127" });
      break;
    case "R8":
      add({ label: "R-35 · Eastern Jute auto-reply (ticket EJM-44817)", href: "/replies?filter=all&id=R-35" });
      break;
    case "R9":
      add({ label: "INV-109 · Shree Balaji Polymers", href: "/invoices/INV-109" });
      add({ label: "INV-110 · Shree Balaji Polymers", href: "/invoices/INV-110" });
      add({ label: "INV-111 · Shree Balaji Polymers", href: "/invoices/INV-111" });
      break;
    case "R10":
      add({ label: "Ramesh Yadav · billing.highwayfreight@example.com (Do not email)", href: "/customers/highway-freight-carriers" });
      break;
    default:
      break;
  }
  return out;
}

export interface TestRuleResult {
  /** True when a learned rule fired. */
  matched: boolean;
  /** The one-line reading ProcWing would give. */
  reading: string;
  /** Supporting line: rule statement or a hint. */
  detail?: string;
  rule?: Rule;
  ruleOff?: boolean;
}

export const TEST_RULE_SAMPLES = [
  "CASH DEPOSIT-BRANCH 0451-",
  "NEFT CR-KKBK0000555-KAVERI STEEL-",
  "IMPS/P2A/634512298811/MANOJ AGARWAL/BALAJI",
  "NEFT CR-KKBK0000960-TRIDENT HW MART-",
];

function ruleResult(rule: Rule, reading: string, detail: string): TestRuleResult {
  if (rule.status === "off") {
    return {
      matched: true,
      rule,
      ruleOff: true,
      reading: `Rule ${rule.id} would apply, but it's off — so I'd ask you before acting on it.`,
      detail: `Rule ${rule.id} (off): ${rule.statement}`,
    };
  }
  return { matched: true, rule, reading, detail: `Rule ${rule.id}: ${rule.statement}` };
}

/** Deterministic matcher for the Test a rule sheet. */
export function testRule(input: string, state: { rules: Rule[]; customers: Customer[] }): TestRuleResult {
  const text = input.trim();
  if (!text) {
    return { matched: false, reading: "Type a bank narration or a line from an email to test.", detail: "Nothing is sent anywhere — this runs on the seeded rules only." };
  }
  const upper = text.toUpperCase();

  // 1. Cash deposits and interest credits — R3.
  if (/CASH DEPOSIT|INTEREST CREDIT|INT\.? ?CREDIT/.test(upper)) {
    const rule = state.rules.find((r) => r.id === "R3");
    if (rule) return ruleResult(rule, "Not a customer payment.", rule.statement);
    return { matched: false, reading: "No rule applies yet.", detail: "Rule R3 is not in Memory, so I'd ask you about this credit." };
  }

  // 2. Cheque deposits — R4.
  if (/CHQ\s?DEP/.test(upper)) {
    const rule = state.rules.find((r) => r.id === "R4");
    if (rule) {
      return ruleResult(rule, "A cheque deposit. It counts as a customer payment only once it is cleared and identified.", rule.statement);
    }
  }

  // 3. Rules keyed on quoted keywords (R1, R2, R5 and anything taught with "quotes").
  for (const rule of state.rules) {
    if (rule.id === "R3" || rule.id === "R4") continue;
    const tokens = Array.from(rule.statement.matchAll(/"([^"]{3,})"/g)).map((m) => m[1].toUpperCase());
    if (tokens.length === 0) continue;
    const hit = tokens.find((t) => upper.includes(t));
    if (!hit) continue;
    if (rule.id === "R5") {
      return ruleResult(
        rule,
        "Not Coastal Cold Chain. “CCC LOGISTICS” is a different company, so I wouldn't match this on the name alone.",
        rule.statement,
      );
    }
    const customer = rule.scope.customerId ? state.customers.find((c) => c.id === rule.scope.customerId) : undefined;
    if (customer && rule.category === "payment_matching") {
      return ruleResult(rule, `I'd read this as ${customer.name}. Name match on “${hit}”.`, rule.statement);
    }
    return ruleResult(rule, `Rule ${rule.id} applies: ${rule.statement}`, rule.statement);
  }

  // 4. No learned rule, but a customer alias matches.
  for (const c of state.customers) {
    for (const alias of c.aliases) {
      if (alias.length >= 4 && upper.includes(alias.toUpperCase())) {
        return {
          matched: false,
          reading: `I'd read this as ${c.name}. Name match on “${alias}”. Rules that fired: none.`,
          detail: "No learned rule fired. I'd still ask you before applying it.",
        };
      }
    }
  }

  return {
    matched: false,
    reading: "No rule applies yet.",
    detail: "I'd look at the payer name, the amount, open invoices and past replies, then ask you if it's still unclear. Teach me a rule if you want me to remember this.",
  };
}
