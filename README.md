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
