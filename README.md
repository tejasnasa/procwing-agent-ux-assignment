# Designing the ProcWing Agent

ProcWing builds AI agents that take over supply-chain back-office work.

## The user

Meera is the accounts receivable executive at a mid-size trading company. About 40 customers owe the company money at any given time. Her day looks like this today:

- She chases customers by email and phone, from an Excel sheet.
- She keeps track of who promised what and when, in her head or in that sheet.
- She reads replies: some say they'll pay Friday, some dispute the invoice, some say they've already paid.
- She checks the bank statement and works out which payment came from which customer and which invoices it covers. That's hard when a customer pays one lump sum for three invoices, deducts tax (TDS), or the bank narration just says "NEFT TRIDENT HW".
- Her manager keeps asking, "how much will we collect this month?"

## What the ProcWing agent does

The ProcWing agent works alongside Meera and takes the routine work off her plate:

- **Chases customers** using the follow-up sequences Meera's company decides on: polite reminder, follow-up, final notice.
- **Reads every reply** and records what the customer said: a promise to pay (when and how much), a dispute (and why), or a claim that they've paid. When it isn't sure what a reply means, it says so and suggests what it thinks.
- **Matches incoming payments** to the right customer and the right invoices.
- **Learns how Meera's company works** from her corrections, so it needs her less over time.
- **Answers her questions** about anything it has seen or done.

Meera stops doing the chasing and the matching. She **decides**: approves what's unclear, handles disputes, changes how follow-ups go, and keeps an eye on the money.

## Your task

Design the experience of Meera working with the ProcWing agent. It should cover:

1. Starting her day: what needs her today.
2. Starting follow-ups for an invoice, a customer or a group.
3. Changing how follow-ups go: steps, timing, tone.
4. Seeing what customers replied: promises, disputes, "already paid", and replies the agent isn't sure about.
5. Working out whose payment came into the bank.
6. Splitting a payment across invoices: part payments, tax deducted, advances.
7. Seeing and managing what the agent has learned from her.
8. Asking the agent questions: payments due next week, open disputes, broken promises, one customer's full position, what changed since yesterday, what to focus on today.

`examples.xlsx` has example invoices, customer replies and bank payments you can use in your designs.

## Submit

A clickable mockup of the experience. It doesn't need to work, and any tool is fine.

## Next round

A deep dive into your submission. You'll walk us through the experience and why you designed it this way.

---

## Running the prototype

The clickable mockup lives in `prototype/` (Next.js 16, React 19, TypeScript, Tailwind CSS v4 tokens + hand-written component CSS, Zustand). Everything runs on one scripted day: **Tuesday 22 December 2026, 9:30 am IST**.

A hosted copy of the static export is at **https://procwing-agent-ux.vercel.app/today?fresh=1**; the commands below run it locally.

```bash
cd prototype
npm install        # once
npm run dev        # http://localhost:3000 → redirects to /today
```

To build and serve the static export (what the `out/` folder contains):

```bash
cd prototype
npm run build      # static export → prototype/out/
npx serve out      # or any static file server pointed at out/
```

**Fresh start.** Append `?fresh=1` to any URL (for example `http://localhost:3000/today?fresh=1`) to clear the saved demo state and begin from the seed. **Avatar menu → Reset demo** does the same inside the app. State is kept in `localStorage` under `procwing-demo-v1`.

### The nine-step demo path

1. **Today** — "6 things need you today, worth ₹6,97,470 in payments and promises", with 7 more payments, 3 unidentified credits, 10 disputes and requests, and 3 final notices awaiting OK.
2. **Trident split** — Today → *Review split* → record the recommended exact match: ₹1,67,610 = INV-133 ₹35,950 + INV-134 ₹1,31,660.
3. **Ganga TDS and Bharat Glass credit note** — record ₹40,670 + ₹830 TDS on INV-119; record ₹3,85,180 with a ₹35,000 credit-note deduction pending document on INV-135.
4. **Unidentified credits** — Payments › Unidentified: Shree Enterprises ₹75,000, a cash deposit ₹35,000, a UPI credit ₹12,500; mark the cash deposit as not a customer receipt (rule R3 applies).
5. **Replies** — Konkan's "Ok" (Not sure), Deccan's two installments, Indus's payment-vs-dispute conflict, and the Kaveri thread.
6. **Follow-ups** — start a follow-up from Ganga Fertilisers' page (INV-119 excluded, INV-120 with the vague-promise warning and real-value preview); for a group, tick invoices in **Invoices** (row checkboxes or the select-all-matching header checkbox) and open *Start follow-up (n)* — the pre-flight table shows Will start / Excluded with reason / Paused, allows explicit overrides with a named-risk confirmation, and starts one run per invoice. In the playbook editor move Final notice from Day 7 to Day 5, switch its tone to Firm, check the diff and impact panel, and save v4 with "Update future steps only".
7. **Memory** — the rule learned from the Trident correction, suggestions SUG-1/SUG-2, toggle R7, and *Test a rule*.
8. **Ask** — top-bar Ask or `/ask`: "What's due next week?", "Show open disputes", "Which promises are broken?", "What's Trident's full position?", "What changed since yesterday?", "What should I focus on today?", "How much will we collect this month?" — answers update as the workspace changes.
9. **Back to Today** — the queue is shorter (6 → 3 cards) and the outlook is higher.

### What is simulated

All interactions and state changes are real in the browser, but confidence bands, reply readings and rule tests are seeded rather than inferred by a model. Emails are never sent and bank sync is a simulated refresh; the reply composer, follow-up sheet and Ask footer say so.

### Where the thinking is

- `plan.md` — the full plan and decision log.
- `docs/data-notes.md` — dataset choices, arithmetic and reconciliations (prototype build decisions in §16).
- `docs/deep-dive.md` — narrative, timed walkthrough, trade-offs, anticipated questions and known gaps.
- `docs/behaviour-model.md`, `docs/information-architecture.md`, `docs/design-system.md` — the behaviour, IA and visual system behind the build.
- `prototype/design/gallery.html` (and `/settings/components`) — the component gallery.
