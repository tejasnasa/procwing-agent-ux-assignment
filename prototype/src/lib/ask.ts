/**
 * Ask ProcWing routing: maps a typed question or a ?q= slug to one of the
 * seeded answers. Answers themselves are rendered from live state, so the
 * figures move as Meera records payments and resolves replies.
 */

import { IA } from "@/data/ia";
import seedCustomers from "@/data/seed/customers.json";
import type { Customer, Invoice } from "@/data/types";

export type AnswerId =
  | "outlook"
  | "next-week"
  | "open-disputes"
  | "broken-promises"
  | "customer-position"
  | "changed-yesterday"
  | "focus-today"
  | "january-promises"
  | "at-risk"
  | "fallback";

export interface ResolvedQuestion {
  id: AnswerId;
  /** The question shown above the answer. */
  question: string;
  /** Set for customer-position answers. */
  customerId?: string;
  /** Canonical slug for /ask?q=. */
  slug: string;
}

export const SUGGESTED_QUESTIONS: string[] = IA.shell.ask.suggestedQuestions;

interface CatalogEntry {
  id: Exclude<AnswerId, "customer-position" | "fallback">;
  slug: string;
  canonical: string;
  test: RegExp;
}

const CATALOG: CatalogEntry[] = [
  {
    id: "next-week",
    slug: "next-week",
    canonical: "What's due next week?",
    test: /\bnext week\b|\bcoming week\b|\bdue next\b/i,
  },
  {
    id: "january-promises",
    slug: "january-promises",
    canonical: "Which promises are due in January?",
    test: /\bjanuary\b|\bjan\b|\bnext month\b/i,
  },
  {
    id: "open-disputes",
    slug: "open-disputes",
    canonical: "Show open disputes",
    test: /\bdisputes?\b|\boldest\b|who is disputing/i,
  },
  {
    id: "broken-promises",
    slug: "broken-promises",
    canonical: "Which promises are broken?",
    test: /\bbroken\b|missed promise|what'?s broken|promise.*(broke|miss)|broken promise/i,
  },
  {
    id: "at-risk",
    slug: "at-risk",
    canonical: "What's at risk?",
    test: /\bat[ -]?risk\b|\brisky\b|what'?s at risk/i,
  },
  {
    id: "changed-yesterday",
    slug: "changed-yesterday",
    canonical: "What changed since yesterday?",
    test: /changed|since yesterday|\byesterday\b|\bwhat'?s new\b/i,
  },
  {
    id: "focus-today",
    slug: "focus-today",
    canonical: "What should I focus on today?",
    test: /focus|priorit|\bstart with\b|what should i do|\btoday\b/i,
  },
  {
    id: "outlook",
    slug: "outlook",
    canonical: "How much will we collect this month?",
    test: /\bcollect\b|\bthis month\b|december outlook|\boutlook\b|\bcollection/i,
  },
];

const SUGGESTED_SLUG: Record<string, string> = {
  "What's due next week?": "next-week",
  "Show open disputes": "open-disputes",
  "Which promises are broken?": "broken-promises",
  "What's Trident's full position?": "trident-position",
  "What changed since yesterday?": "changed-yesterday",
  "What should I focus on today?": "focus-today",
  "How much will we collect this month?": "outlook",
};

function defaultCustomers(): Customer[] {
  return seedCustomers.customers as Customer[];
}

/** Match a customer by name, first word or alias inside a free-text question. */
export function findCustomer(query: string, customers: Customer[] = defaultCustomers()): Customer | null {
  const q = ` ${query.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `;
  let best: { c: Customer; len: number } | null = null;
  for (const c of customers) {
    const first = c.name.split(" ")[0].toLowerCase();
    const candidates = [c.name.toLowerCase(), first, ...(c.aliases ?? []).map((a) => a.toLowerCase())];
    for (const cand of candidates) {
      if (cand.length < 3) continue;
      if (q.includes(` ${cand} `)) {
        if (!best || cand.length > best.len) best = { c, len: cand.length };
      }
    }
  }
  return best?.c ?? null;
}

function customerSlugPrefix(c: Customer): string {
  return c.id.split("-")[0];
}

function customerPositionQuestion(c: Customer): string {
  const first = c.name.split(" ")[0];
  return `What's ${first}'s full position?`;
}

/** Find an invoice number like INV-132 inside a question. */
export function findInvoiceNo(query: string): string | null {
  const m = query.match(/\bINV-(\d+)\b/i);
  return m ? `INV-${m[1]}` : null;
}

function customerFromSlugPrefix(prefix: string, customers: Customer[]): Customer | null {
  const p = prefix.toLowerCase();
  return customers.find((c) => c.id === p || c.id.startsWith(`${p}-`)) ?? null;
}

/** Resolve a /ask?q= slug (or the literal "outlook"). */
export function resolveSlug(
  slug: string | null | undefined,
  customers: Customer[] = defaultCustomers(),
  invoices: Invoice[] = [],
): ResolvedQuestion | null {
  if (!slug) return null;
  const s = slug.trim().toLowerCase();
  if (!s) return null;
  for (const e of CATALOG) {
    if (e.slug === s) return { id: e.id, question: e.canonical, slug: e.slug };
  }
  const invSlug = s.match(/^inv-(\d+)-position$/);
  if (invSlug) {
    const inv = invoices.find((i) => i.invoiceNo.toLowerCase() === `inv-${invSlug[1]}`);
    const c = inv ? customers.find((x) => x.id === inv.customerId) : null;
    if (c) return { id: "customer-position", question: customerPositionQuestion(c), customerId: c.id, slug: s };
  }
  if (s.endsWith("-position")) {
    const prefix = s.slice(0, -"-position".length);
    const c = customerFromSlugPrefix(prefix, customers);
    if (c) return { id: "customer-position", question: customerPositionQuestion(c), customerId: c.id, slug: `${customerSlugPrefix(c)}-position` };
  }
  return { id: "fallback", question: slug.replace(/-/g, " "), slug: s };
}

/** Resolve a typed or clicked question to a seeded answer. Never invents facts outside the workspace. */
export function resolveQuery(
  query: string,
  customers: Customer[] = defaultCustomers(),
  invoices: Invoice[] = [],
): ResolvedQuestion {
  const raw = query.trim();
  if (!raw) return { id: "fallback", question: "", slug: "" };
  const lower = raw.toLowerCase();
  if (lower === "outlook") return { id: "outlook", question: "How much will we collect this month?", slug: "outlook" };

  for (const e of CATALOG) {
    if (e.test.test(raw)) {
      // "What's Trident's full position?" style questions go to the customer answer even if a keyword also matches.
      if (/position/i.test(raw)) break;
      return { id: e.id, question: raw, slug: e.slug };
    }
  }
  const invoiceNo = findInvoiceNo(raw);
  if (invoiceNo) {
    const inv = invoices.find((i) => i.invoiceNo === invoiceNo);
    if (inv) {
      return {
        id: "customer-position",
        question: raw,
        customerId: inv.customerId,
        slug: `inv-${inv.invoiceNo.replace(/^INV-/, "")}-position`,
      };
    }
  }
  const customer = findCustomer(raw, customers);
  if (customer) {
    return {
      id: "customer-position",
      question: raw,
      customerId: customer.id,
      slug: `${customerSlugPrefix(customer)}-position`,
    };
  }
  return { id: "fallback", question: raw, slug: slugifyFreeText(raw) };
}

export function slugifyFreeText(question: string): string {
  return question
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

/** Slug for a suggested question or follow-up chip, used for /ask?q= links. */
export function slugifyQuestion(
  question: string,
  customers: Customer[] = defaultCustomers(),
  invoices: Invoice[] = [],
): string {
  const q = question.trim();
  if (SUGGESTED_SLUG[q]) return SUGGESTED_SLUG[q];
  if (q.toLowerCase() === "outlook") return "outlook";
  for (const e of CATALOG) {
    if (e.test.test(q) && !/position/i.test(q)) return e.slug;
  }
  const invoiceNo = findInvoiceNo(q);
  if (invoiceNo) {
    const inv = invoices.find((i) => i.invoiceNo === invoiceNo);
    if (inv) return `inv-${inv.invoiceNo.replace(/^INV-/, "")}-position`;
  }
  const customer = findCustomer(q, customers);
  if (customer) return `${customerSlugPrefix(customer)}-position`;
  return slugifyFreeText(q);
}

export function suggestedQuestionHref(question: string): string {
  return `/ask?q=${encodeURIComponent(slugifyQuestion(question))}`;
}
