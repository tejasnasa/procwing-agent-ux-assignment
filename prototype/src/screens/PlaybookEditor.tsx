"use client";

import { Copy, GripVertical, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Modal } from "@/components/ui/Modal";
import type { Customer, Invoice, Playbook, PlaybookStep, Tone } from "@/data/types";
import { cx, dateDayMonth, dateShort, inr, plural } from "@/lib/format";
import {
  TONES,
  TONE_LABEL,
  PREVIEW_INVOICE,
  countWordChanges,
  diffWords,
  hasBlockingIssue,
  isCustomWording,
  playbookImpact,
  renderTemplate,
  runStatus,
  stepIssues,
  templateVars,
  toneVariantFor,
  type PlaybookImpact,
  type StepIssue,
} from "@/lib/followups";
import { isLiveRun } from "@/lib/followups";
import { useWorkspace } from "@/store/useWorkspace";

interface EditorStep extends PlaybookStep {
  key: string;
}

interface SuggestedWording {
  tone: Tone;
  subject: string;
  body: string;
}

let stepKeySeq = 0;
function nextStepKey(): string {
  stepKeySeq += 1;
  return `step-${stepKeySeq}`;
}

function withKeys(steps: PlaybookStep[]): EditorStep[] {
  return steps.map((s) => ({ ...s, key: nextStepKey() }));
}

function plain(steps: EditorStep[]): PlaybookStep[] {
  return steps.map(({ key: _key, ...s }) => s);
}

function signature(steps: PlaybookStep[]): string {
  return JSON.stringify(
    steps.map((s) => ({
      name: s.name.trim(),
      day: Number.isFinite(s.day) ? s.day : "blank",
      subject: s.subject,
      body: s.body,
      tone: s.tone,
    })),
  );
}

function variableNames(text: string): string[] {
  const out: string[] = [];
  const re = /\{([a-z_][a-z0-9_]*)\}/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (!out.includes(m[1])) out.push(m[1]);
  }
  return out;
}

const KNOWN = new Set(["contact_name", "invoice_no", "amount_inr", "due_date"]);

const NEW_STEP_BODY =
  "Dear {contact_name},\n\nA short note about invoice {invoice_no} for Rs {amount_inr}, due on {due_date}.\n\nRegards,\nAccounts Receivable";

export function PlaybookEditor({ id }: { id: string }) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const copyId = searchParams.get("copy");
  const state = useWorkspace();
  const copies = state.playbookCopies ?? [];
  const copy = copyId ? copies.find((c) => c.id === copyId) : undefined;
  const editingCopy = !!copyId;
  const missingCopy = editingCopy && !copy;
  const pb: Playbook = copy ?? state.playbook;

  const [name, setName] = useState(pb.name);
  const [presetTone, setPresetTone] = useState<Tone>(pb.tone);
  const [steps, setSteps] = useState<EditorStep[]>(() => withKeys(pb.steps));
  const [diffs, setDiffs] = useState<Record<string, SuggestedWording>>({});
  const [confirmRewrite, setConfirmRewrite] = useState<string | null>(null);
  const [presetDiff, setPresetDiff] = useState<{
    tone: Tone;
    items: { key: string; label: string; beforeSubject: string; beforeBody: string; beforeTone: Tone; subject: string; body: string }[];
  } | null>(null);
  const [previewInvoiceNo, setPreviewInvoiceNo] = useState(PREVIEW_INVOICE);
  const [previewStep, setPreviewStep] = useState(0);
  const [showUnresolved, setShowUnresolved] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [saveChoice, setSaveChoice] = useState<"future" | "active" | "copy">("future");

  // Reload the draft whenever the saved playbook changes (save, undo, restore, switching to a copy).
  const pbVersion = pb.version;
  const pbId = pb.id;
  useEffect(() => {
    const current = copy ?? useWorkspace.getState().playbook;
    setName(current.name);
    setPresetTone(current.tone);
    setSteps(withKeys(current.steps));
    setDiffs({});
    setConfirmRewrite(null);
    setPresetDiff(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pbId, pbVersion, copyId]);

  const plainSteps = useMemo(() => plain(steps), [steps]);
  const issues = useMemo(() => stepIssues(plainSteps), [plainSteps]);
  const blocked = hasBlockingIssue(plainSteps) || !name.trim();
  const dirty = name.trim() !== pb.name || presetTone !== pb.tone || signature(plainSteps) !== signature(pb.steps);
  const impact: PlaybookImpact = useMemo(
    () =>
      playbookImpact(
        pb,
        plainSteps,
        editingCopy ? [] : state.sequences.activeRuns,
        state.invoices,
        state.customers,
      ),
    [pb, plainSteps, editingCopy, state.sequences.activeRuns, state.invoices, state.customers],
  );

  const liveRuns = state.sequences.activeRuns.filter((r) => isLiveRun(r));
  const nonPausedLive = liveRuns.filter((r) => runStatus(r) !== "paused");
  const nextVersion = pb.version + 1;

  const previewInvoice: Invoice | undefined =
    state.invoices.find((i) => i.invoiceNo === previewInvoiceNo) ??
    state.invoices.find((i) => i.invoiceNo === PREVIEW_INVOICE) ??
    state.invoices[0];
  const previewCustomer: Customer | undefined = previewInvoice
    ? state.customers.find((c) => c.id === previewInvoice.customerId)
    : undefined;
  const vars = previewInvoice ? templateVars(previewInvoice, previewCustomer) : null;
  const previewIdx = Math.min(previewStep, Math.max(0, plainSteps.length - 1));
  const previewStepModel = plainSteps[previewIdx];

  // ---- Step editing -------------------------------------------------------

  const patchStep = (key: string, patch: Partial<PlaybookStep>) => {
    setSteps((list) => list.map((s) => (s.key === key ? { ...s, ...patch } : s)));
  };

  // Remember which tone the confirm prompt is about.
  const [confirmTone, setConfirmTone] = useState<Record<string, Tone>>({});

  const changeTone = (key: string, index: number, tone: Tone) => {
    const step = steps[index];
    if (!step) return;
    if (step.tone === tone && !diffs[key]) return;
    const variant = toneVariantFor(pb, index, tone);
    if (!variant) {
      // No seeded wording for this tone at this position: only the tone tag changes.
      patchStep(key, { tone });
      setDiffs(({ [key]: _drop, ...rest }) => rest);
      setConfirmRewrite(null);
      return;
    }
    const custom = isCustomWording(step, index, pb, pb.steps);
    if (custom && (step.body !== variant.body || step.subject !== variant.subject)) {
      setConfirmTone((m) => ({ ...m, [key]: tone }));
      setConfirmRewrite(key);
      return;
    }
    setConfirmRewrite(null);
    setDiffs((d) => ({ ...d, [key]: { tone, subject: variant.subject, body: variant.body } }));
  };

  const confirmRewriteNow = (key: string, index: number) => {
    const tone = confirmTone[key];
    const variant = tone ? toneVariantFor(pb, index, tone) : null;
    setConfirmRewrite(null);
    if (!tone || !variant) return;
    setDiffs((d) => ({ ...d, [key]: { tone, subject: variant.subject, body: variant.body } }));
  };

  const addStepAfter = (index: number) => {
    setSteps((list) => {
      const prev = list[index];
      const day = prev ? Math.max(0, (Number.isFinite(prev.day) ? prev.day : 0) + 2) : 0;
      const next: EditorStep = {
        key: nextStepKey(),
        step: index + 2,
        name: "New step",
        day,
        subject: "About invoice {invoice_no}",
        body: NEW_STEP_BODY,
        tone: "standard",
      };
      const out = [...list];
      out.splice(index + 1, 0, next);
      return out;
    });
  };

  const addStepAtEnd = () => {
    setSteps((list) => {
      const last = list[list.length - 1];
      const day = last ? Math.max(0, (Number.isFinite(last.day) ? last.day : 0) + 2) : 0;
      return [
        ...list,
        {
          key: nextStepKey(),
          step: list.length + 1,
          name: "New step",
          day,
          subject: "About invoice {invoice_no}",
          body: NEW_STEP_BODY,
          tone: "standard" as Tone,
        },
      ];
    });
  };

  const duplicateStep = (index: number) => {
    setSteps((list) => {
      const src = list[index];
      if (!src) return list;
      const dup: EditorStep = {
        ...src,
        key: nextStepKey(),
        name: `${src.name || "Step"} copy`,
        day: Math.max(0, (Number.isFinite(src.day) ? src.day : 0) + 1),
      };
      const out = [...list];
      out.splice(index + 1, 0, dup);
      return out;
    });
  };

  const deleteStep = (index: number) => {
    setSteps((list) => list.filter((_, i) => i !== index));
  };

  // ---- Tone preset for all steps -----------------------------------------

  const proposePreset = (tone: Tone) => {
    if (tone === presetTone) return;
    const items: NonNullable<typeof presetDiff>["items"] = [];
    steps.forEach((s, i) => {
      if (s.tone === tone) return;
      const variant = toneVariantFor(pb, i, tone);
      if (!variant) return;
      if (s.subject === variant.subject && s.body === variant.body) return;
      items.push({
        key: s.key,
        label: s.name || `Step ${i + 1}`,
        beforeSubject: s.subject,
        beforeBody: s.body,
        beforeTone: s.tone,
        subject: variant.subject,
        body: variant.body,
      });
    });
    setPresetDiff({ tone, items });
  };

  const applyPreset = () => {
    if (!presetDiff) return;
    const { tone, items } = presetDiff;
    const byKey = new Map(items.map((it) => [it.key, it]));
    setSteps((list) =>
      list.map((s) => {
        const it = byKey.get(s.key);
        return it ? { ...s, tone, subject: it.subject, body: it.body } : { ...s, tone };
      }),
    );
    setPresetTone(tone);
    setDiffs({});
    setPresetDiff(null);
  };

  const keepPresetWording = () => {
    if (!presetDiff) return;
    const { tone } = presetDiff;
    setSteps((list) => list.map((s) => ({ ...s, tone })));
    setPresetTone(tone);
    setDiffs({});
    setPresetDiff(null);
  };

  // ---- Saving -------------------------------------------------------------

  const openSave = () => {
    if (blocked || !dirty) return;
    if (editingCopy && copy) {
      state.updatePlaybookCopy(copy.id, { name, tone: presetTone, steps: plainSteps });
      setDiffs({});
      return;
    }
    setSaveChoice("future");
    setSaveOpen(true);
  };

  const confirmSave = () => {
    setSaveOpen(false);
    setDiffs({});
    if (saveChoice === "copy") {
      const copyNameInput = name.trim() === pb.name ? `${pb.name} copy` : name.trim();
      const newId = state.savePlaybookCopy({ baseId: pb.id, name: copyNameInput, tone: presetTone, steps: plainSteps });
      router.push(`/followups/playbooks/${pb.id}?copy=${encodeURIComponent(newId)}`);
      return;
    }
    state.savePlaybook({ name, tone: presetTone, steps: plainSteps, choice: saveChoice });
  };

  const impactDirection = impact.affected[0]?.direction ?? "earlier";
  const impactStepName = impact.affected[0]?.stepName.toLowerCase() ?? "final notice";
  const impactCount = impact.affected.length;
  const copyName = name.trim() === pb.name ? `${pb.name} copy` : name.trim() || `${pb.name} copy`;
  const lastVersion = pb.versions[pb.versions.length - 1];

  return (
    <div className="pw-page pw-pb-editor">
      <header className="pw-page-head pw-pb-editor__head">
        <div className="pw-pb-editor__title-block">
          <p className="pw-eyebrow">
            <Link className="pw-link" href="/followups?tab=playbooks">
              Follow-ups
            </Link>{" "}
            / {editingCopy ? "Playbook copy" : "Playbook"}
            {editingCopy ? (
              <>
                {" "}
                ·{" "}
                <Link className="pw-link" href={`/followups/playbooks/${state.playbook.id}`}>
                  Edit the default instead
                </Link>
              </>
            ) : null}
          </p>
          <div className="pw-row">
            <label className="pw-sr-only" htmlFor="pb-name">
              Playbook name
            </label>
            <input
              id="pb-name"
              className="pw-input pw-pb-editor__name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={!name.trim()}
            />
            {pb.isDefault && !editingCopy ? <span className="pw-chip pw-chip--brand">Default</span> : null}
            {editingCopy ? <span className="pw-chip">Copy</span> : null}
          </div>
          <p className="pw-meta">
            v{pb.version} · edited {lastVersion ? dateDayMonth(lastVersion.savedAt.slice(0, 10)) : "2 Dec"} by{" "}
            {lastVersion?.savedBy ?? "Meera"}
            {dirty ? <span className="pw-chip pw-chip--attention pw-pb-editor__dirty">Unsaved changes</span> : null}
          </p>
          {!name.trim() ? (
            <p className="pw-error-line" role="alert">
              A blank name falls back to “Untitled playbook” — give it a name before saving.
            </p>
          ) : null}
        </div>
        <div className="pw-row">
          <button type="button" className="pw-btn pw-btn--secondary pw-btn--small" onClick={() => setPreviewOpen(true)}>
            Preview as customer
          </button>
          <button
            type="button"
            className="pw-btn pw-btn--primary pw-btn--small"
            disabled={!dirty || blocked}
            onClick={openSave}
          >
            Save changes
          </button>
        </div>
      </header>

      {missingCopy ? (
        <p className="pw-callout pw-callout--amber">
          That playbook copy isn&apos;t in this workspace any more, so you&apos;re looking at the default playbook.
        </p>
      ) : null}

      <div className="pw-pb-editor__grid">
        <div className="pw-pb-editor__steps">
          <div className="pw-row pw-pb-editor__preset">
            <span className="pw-eyebrow">Tone for all steps</span>
            <div className="pw-segmented" role="group" aria-label="Tone preset for the playbook">
              {TONES.map((t) => (
                <button
                  key={t}
                  type="button"
                  className={cx("pw-segmented__btn", presetTone === t && "is-selected")}
                  aria-pressed={presetTone === t}
                  onClick={() => proposePreset(t)}
                >
                  {TONE_LABEL[t]}
                </button>
              ))}
            </div>
            <span className="pw-meta">Changing the preset shows the wording diff before anything is rewritten.</span>
          </div>

          <ol className="pw-pb-steps" aria-label="Playbook steps">
            {steps.map((s, i) => (
              <li key={s.key}>
                <StepCard
                  step={s}
                  index={i}
                  total={steps.length}
                  issue={issues[i]}
                  diff={diffs[s.key]}
                  confirming={confirmRewrite === s.key}
                  onPatch={(patch) => patchStep(s.key, patch)}
                  onTone={(tone) => changeTone(s.key, i, tone)}
                  onDelete={() => deleteStep(i)}
                  onDuplicate={() => duplicateStep(i)}
                  onInsertAfter={() => addStepAfter(i)}
                  onUseWording={() => {
                    const d = diffs[s.key];
                    if (!d) return;
                    patchStep(s.key, { tone: d.tone, subject: d.subject, body: d.body });
                    setDiffs(({ [s.key]: _drop, ...rest }) => rest);
                  }}
                  onKeepWording={() => {
                    const d = diffs[s.key];
                    if (!d) return;
                    patchStep(s.key, { tone: d.tone });
                    setDiffs(({ [s.key]: _drop, ...rest }) => rest);
                  }}
                  onKeepOriginal={() => {
                    setDiffs(({ [s.key]: _drop, ...rest }) => rest);
                    setConfirmRewrite(null);
                  }}
                  onConfirmRewrite={() => confirmRewriteNow(s.key, i)}
                  onCancelRewrite={() => setConfirmRewrite(null)}
                />
              </li>
            ))}
          </ol>

          <div className="pw-row">
            <button type="button" className="pw-btn pw-btn--secondary pw-btn--small" onClick={addStepAtEnd}>
              <Plus size={14} aria-hidden="true" /> Add step
            </button>
            {blocked && dirty ? (
              <span className="pw-error-line" role="alert">
                Fix the highlighted steps before saving.
              </span>
            ) : null}
          </div>

          <section className="pw-card" aria-labelledby="pb-history-heading">
            <h2 id="pb-history-heading" className="pw-card__title">
              Version history
            </h2>
            <p className="pw-meta">
              Restoring an old version saves it as a new version — nothing is rolled back destructively.
            </p>
            <ol className="pw-playbook-card__versions">
              {[...pb.versions].reverse().map((v) => (
                <li key={v.version} className="pw-playbook-card__version">
                  <strong>v{v.version}</strong>
                  <span className="pw-meta">
                    {dateDayMonth(v.savedAt.slice(0, 10))} · {v.savedBy}
                  </span>
                  <span>{v.summary}</span>
                  {v.version === pb.version ? (
                    <span className="pw-chip pw-chip--brand">Current</span>
                  ) : !editingCopy ? (
                    <button
                      type="button"
                      className="pw-link-btn"
                      onClick={() => state.restorePlaybookVersion(v.version)}
                    >
                      Restore v{v.version}
                    </button>
                  ) : null}
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="pw-pb-editor__side">
          <section className="pw-card pw-pb-impact" aria-labelledby="pb-impact-heading">
            <h2 id="pb-impact-heading" className="pw-card__title">
              What changes
            </h2>
            {!dirty || !impact.hasChanges ? (
              <p className="pw-meta">
                No changes yet. Edit a step or a tone and I&apos;ll list exactly who is affected before you save.
              </p>
            ) : (
              <>
                <ul className="pw-pb-impact__changes">
                  {impact.changes.map((c, i) => (
                    <li key={i}>
                      <span className="pw-chip pw-chip--info">{c.text}</span>
                    </li>
                  ))}
                </ul>
                {impact.lines.map((line, i) => (
                  <p key={i} className={cx("pw-pb-impact__line", i === 0 && "pw-pb-impact__line--lead")}>
                    {line}
                  </p>
                ))}
              </>
            )}
          </section>

          <section className="pw-card pw-pb-preview" aria-labelledby="pb-preview-heading">
            <h2 id="pb-preview-heading" className="pw-card__title">
              Live preview
            </h2>
            <div className="pw-field">
              <label className="pw-field__label" htmlFor="pb-preview-invoice">
                Preview with
              </label>
              <select
                id="pb-preview-invoice"
                className="pw-input"
                value={previewInvoice?.invoiceNo ?? ""}
                onChange={(e) => setPreviewInvoiceNo(e.target.value)}
              >
                {state.invoices.map((i) => (
                  <option key={i.invoiceNo} value={i.invoiceNo}>
                    {i.invoiceNo} · {state.customers.find((c) => c.id === i.customerId)?.name ?? i.customerName} ·{" "}
                    {inr(i.amount)} · due {dateShort(i.dueDate)}
                  </option>
                ))}
              </select>
            </div>
            <div className="pw-segmented" role="tablist" aria-label="Preview step">
              {plainSteps.map((s, i) => (
                <button
                  key={i}
                  type="button"
                  role="tab"
                  aria-selected={previewIdx === i}
                  className={cx("pw-segmented__btn", previewIdx === i && "is-selected")}
                  onClick={() => setPreviewStep(i)}
                >
                  {i + 1}. {s.name || `Step ${i + 1}`}
                </button>
              ))}
            </div>
            {previewStepModel ? (
              <EmailCard
                subject={previewStepModel.subject}
                body={previewStepModel.body}
                invoice={previewInvoice}
                customer={previewCustomer}
                highlight={showUnresolved}
              />
            ) : null}
            <label className="pw-row pw-pb-preview__toggle">
              <input
                type="checkbox"
                checked={showUnresolved}
                onChange={(e) => setShowUnresolved(e.target.checked)}
              />
              <span>Show unresolved variables</span>
            </label>
            {previewInvoice ? (
              <p className="pw-meta">
                Rendered with {previewInvoice.invoiceNo} · {previewCustomer?.name ?? previewInvoice.customerName} ·{" "}
                {inr(previewInvoice.amount)} · due {dateShort(previewInvoice.dueDate)}.
              </p>
            ) : null}
          </section>
        </aside>
      </div>

      {/* Tone preset diff */}
      <Modal
        open={!!presetDiff}
        onClose={() => setPresetDiff(null)}
        eyebrow="Tone for all steps"
        title={
          presetDiff && presetDiff.items.length > 0
            ? `Rewrite ${presetDiff.items.length} ${plural(presetDiff.items.length, "step")} in ${TONE_LABEL[presetDiff.tone]} tone?`
            : `Switch the tone preset to ${presetDiff ? TONE_LABEL[presetDiff.tone] : ""}?`
        }
        footer={
          <>
            <span className="pw-meta">Nothing changes until you choose. Hand-edited wording is never replaced silently.</span>
            <div className="pw-row">
              <button type="button" className="pw-btn pw-btn--ghost pw-btn--small" onClick={() => setPresetDiff(null)}>
                Cancel
              </button>
              <button type="button" className="pw-btn pw-btn--secondary pw-btn--small" onClick={keepPresetWording}>
                Keep my wording
              </button>
              <button type="button" className="pw-btn pw-btn--primary pw-btn--small" onClick={applyPreset}>
                Use this wording
              </button>
            </div>
          </>
        }
      >
        {presetDiff && presetDiff.items.length === 0 ? (
          <p className="pw-meta">
            No seeded wording differs for {TONE_LABEL[presetDiff.tone]} at these steps — only the tone tag will change.
          </p>
        ) : null}
        {presetDiff?.items.map((it) => (
          <div key={it.key} className="pw-pb-editor__preset-item">
            <p className="pw-eyebrow">{it.label}</p>
            <DiffColumns
              beforeSubject={it.beforeSubject}
              beforeBody={it.beforeBody}
              afterSubject={it.subject}
              afterBody={it.body}
              fromLabel={TONE_LABEL[it.beforeTone]}
              toLabel={TONE_LABEL[presetDiff.tone]}
            />
          </div>
        ))}
      </Modal>

      {/* Preview as customer */}
      <Modal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        eyebrow="Preview as customer"
        title={previewInvoice ? `${previewInvoice.contactName} would see this` : "Customer preview"}
        footer={
          <>
            <span className="pw-meta">Simulated preview — nothing is sent.</span>
            <button type="button" className="pw-btn pw-btn--secondary pw-btn--small" onClick={() => setPreviewOpen(false)}>
              Close
            </button>
          </>
        }
      >
        {previewStepModel ? (
          <EmailCard
            subject={previewStepModel.subject}
            body={previewStepModel.body}
            invoice={previewInvoice}
            customer={previewCustomer}
            highlight={showUnresolved}
            large
          />
        ) : null}
      </Modal>

      {/* Save choice */}
      <Modal
        open={saveOpen}
        onClose={() => setSaveOpen(false)}
        eyebrow={`${pb.name} · v${pb.version} → v${nextVersion}`}
        title={`Save v${nextVersion} of ${name.trim() || "Untitled playbook"}?`}
        footer={
          <>
            <span className="pw-meta">{impact.summary}</span>
            <div className="pw-row">
              <button type="button" className="pw-btn pw-btn--ghost pw-btn--small" onClick={() => setSaveOpen(false)}>
                Cancel
              </button>
              <button type="button" className="pw-btn pw-btn--primary pw-btn--small" onClick={confirmSave}>
                {saveChoice === "copy" ? "Save as new playbook" : `Save v${nextVersion}`}
              </button>
            </div>
          </>
        }
      >
        <div className="pw-radio-cards" role="radiogroup" aria-label="Who the new version applies to">
          <label className={cx("pw-radio-card", saveChoice === "future" && "pw-radio-card--selected")}>
            <input
              type="radio"
              name="pb-save-choice"
              checked={saveChoice === "future"}
              onChange={() => setSaveChoice("future")}
            />
            <span className="pw-radio-card__body">
              <span className="pw-radio-card__label">
                Update future steps only <span className="pw-chip pw-chip--brand">Recommended</span>
              </span>
              <span className="pw-radio-card__reason">
                {nonPausedLive.length} active {plural(nonPausedLive.length, "sequence")} finish on v{pb.version}; new
                follow-ups use v{nextVersion}.
              </span>
            </span>
          </label>
          <label className={cx("pw-radio-card", saveChoice === "active" && "pw-radio-card--selected")}>
            <input
              type="radio"
              name="pb-save-choice"
              checked={saveChoice === "active"}
              onChange={() => setSaveChoice("active")}
            />
            <span className="pw-radio-card__body">
              <span className="pw-radio-card__label">Also update active sequences</span>
              <span className="pw-radio-card__reason">
                {nonPausedLive.length} active {plural(nonPausedLive.length, "sequence")} move to v{nextVersion} (paused
                sequences pick up v{nextVersion} when they resume);{" "}
                {impactCount > 0
                  ? `${impactCount} ${impactStepName}${impactCount === 1 ? "" : "s"} shift ${impactDirection}`
                  : "no scheduled steps move"}
                .
              </span>
            </span>
          </label>
          <label className={cx("pw-radio-card", saveChoice === "copy" && "pw-radio-card--selected")}>
            <input
              type="radio"
              name="pb-save-choice"
              checked={saveChoice === "copy"}
              onChange={() => setSaveChoice("copy")}
            />
            <span className="pw-radio-card__body">
              <span className="pw-radio-card__label">Save as a new playbook</span>
              <span className="pw-radio-card__reason">
                Keep {pb.name} v{pb.version} untouched; saves this draft as “{copyName}”.
              </span>
            </span>
          </label>
        </div>
      </Modal>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Step card
// ---------------------------------------------------------------------------

interface StepCardProps {
  step: EditorStep;
  index: number;
  total: number;
  issue?: StepIssue;
  diff?: SuggestedWording;
  confirming: boolean;
  onPatch: (patch: Partial<PlaybookStep>) => void;
  onTone: (tone: Tone) => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onInsertAfter: () => void;
  onUseWording: () => void;
  onKeepWording: () => void;
  onKeepOriginal: () => void;
  onConfirmRewrite: () => void;
  onCancelRewrite: () => void;
}

function StepCard({
  step,
  index,
  total,
  issue,
  diff,
  confirming,
  onPatch,
  onTone,
  onDelete,
  onDuplicate,
  onInsertAfter,
  onUseWording,
  onKeepWording,
  onKeepOriginal,
  onConfirmRewrite,
  onCancelRewrite,
}: StepCardProps) {
  const selectedTone = diff?.tone ?? step.tone;
  const vars = variableNames(`${step.subject}\n${step.body}`);
  // Auto-grow: count visual lines, allowing for wrapping in the ~64-character textarea.
  const visualLines = step.body
    .split("\n")
    .reduce((n, line) => n + Math.max(1, Math.ceil(line.length / 64)), 0);
  const rows = Math.min(26, Math.max(6, visualLines + 1));
  const label = step.name.trim() || `Step ${index + 1}`;

  return (
    <article className={cx("pw-card pw-pb-step", issue?.error && "pw-pb-step--error")} aria-label={`Step ${index + 1}: ${label}`}>
      <header className="pw-pb-step__head">
        <span className="pw-pb-step__grip" aria-hidden="true" title="Steps stay in day order">
          <GripVertical size={16} />
        </span>
        <span className="pw-pb-step__num">Step {index + 1}</span>
        <label className="pw-field pw-pb-step__name">
          <span className="pw-field__label">Name</span>
          <input
            className="pw-input"
            value={step.name}
            onChange={(e) => onPatch({ name: e.target.value })}
            aria-label={`Step ${index + 1} name`}
          />
        </label>
        <label className="pw-field pw-pb-step__day">
          <span className="pw-field__label">Day</span>
          <input
            className="pw-input"
            type="number"
            min={0}
            inputMode="numeric"
            value={Number.isFinite(step.day) ? step.day : ""}
            onChange={(e) =>
              onPatch({ day: e.target.value === "" ? NaN : Math.max(0, Math.floor(Number(e.target.value))) })
            }
            aria-label={`Day offset for ${label}`}
          />
        </label>
        <div className="pw-pb-step__tools">
          <button type="button" className="pw-icon-btn" onClick={onDuplicate} aria-label={`Duplicate ${label}`} title="Duplicate">
            <Copy size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="pw-icon-btn"
            onClick={onDelete}
            disabled={total <= 1}
            aria-label={`Delete ${label}`}
            title={total <= 1 ? "Keep at least one step" : "Delete"}
          >
            <Trash2 size={15} aria-hidden="true" />
          </button>
        </div>
      </header>

      <div className="pw-row pw-pb-step__tone">
        <span className="pw-eyebrow">Tone</span>
        <div className="pw-segmented" role="group" aria-label={`Tone for ${label}`}>
          {TONES.map((t) => (
            <button
              key={t}
              type="button"
              className={cx("pw-segmented__btn", selectedTone === t && "is-selected")}
              aria-pressed={selectedTone === t}
              onClick={() => onTone(t)}
            >
              {TONE_LABEL[t]}
            </button>
          ))}
        </div>
        <span className="pw-meta">Day {Number.isFinite(step.day) ? step.day : "—"} from the start of the run</span>
      </div>

      <label className="pw-field">
        <span className="pw-field__label">Subject</span>
        <input
          className="pw-input"
          value={step.subject}
          onChange={(e) => onPatch({ subject: e.target.value })}
          aria-label={`Subject for ${label}`}
        />
      </label>

      <label className="pw-field">
        <span className="pw-field__label">Message</span>
        <textarea
          className="pw-input pw-pb-step__body"
          value={step.body}
          rows={rows}
          onChange={(e) => onPatch({ body: e.target.value })}
          aria-label={`Message body for ${label}`}
        />
      </label>

      <div className="pw-pb-step__vars">
        <span className="pw-eyebrow">Variables</span>
        {vars.length === 0 ? (
          <span className="pw-meta">None yet — add {"{invoice_no}"} so the customer knows which invoice this is about.</span>
        ) : (
          vars.map((v) => (
            <span key={v} className={KNOWN.has(v) ? "pw-mono-pill" : "pw-chip pw-chip--attention"} title={KNOWN.has(v) ? `Filled from the invoice` : "Unknown field — will be left blank"}>
              {`{${v}}`}
              {KNOWN.has(v) ? "" : " · unknown field — left blank"}
            </span>
          ))
        )}
      </div>

      {issue?.error ? (
        <p className="pw-error-line" role="alert">
          {issue.error}
        </p>
      ) : null}
      {issue?.hint ? <p className="pw-callout pw-callout--amber">{issue.hint}</p> : null}

      {confirming ? (
        <div className="pw-confirm" role="alertdialog" aria-label="Rewrite this step?">
          <p>
            <strong>Rewrite this step?</strong> Your edits will be replaced with the seeded wording for the new tone.
          </p>
          <div className="pw-confirm__actions">
            <button type="button" className="pw-btn pw-btn--danger pw-btn--small" onClick={onConfirmRewrite}>
              Rewrite
            </button>
            <button type="button" className="pw-btn pw-btn--secondary pw-btn--small" onClick={onCancelRewrite}>
              Cancel
            </button>
          </div>
        </div>
      ) : null}

      {diff ? (
        <div className="pw-pb-step__diff">
          <DiffView
            beforeSubject={step.subject}
            beforeBody={step.body}
            afterSubject={diff.subject}
            afterBody={diff.body}
            fromLabel={TONE_LABEL[step.tone]}
            toLabel={TONE_LABEL[diff.tone]}
            label={`Tone rewrite diff for ${label}`}
            actions={
              <>
                <button type="button" className="pw-btn pw-btn--primary pw-btn--small" onClick={onUseWording}>
                  Use this wording
                </button>
                <button type="button" className="pw-btn pw-btn--secondary pw-btn--small" onClick={onKeepWording}>
                  Keep my wording
                </button>
                <button type="button" className="pw-btn pw-btn--ghost pw-btn--small" onClick={onKeepOriginal}>
                  Keep original
                </button>
              </>
            }
          />
        </div>
      ) : null}

      <footer className="pw-pb-step__foot">
        <button type="button" className="pw-link-btn" onClick={onInsertAfter}>
          <Plus size={13} aria-hidden="true" /> Insert step after
        </button>
      </footer>
    </article>
  );
}

// ---------------------------------------------------------------------------
// Diff rendering
// ---------------------------------------------------------------------------

function DiffTokens({ before, after, side }: { before: string; after: string; side: "before" | "after" }) {
  const tokens = diffWords(before, after);
  return (
    <>
      {tokens.map((tok, i) => {
        if (tok.t === "same") return <span key={i}>{tok.text}</span>;
        if (side === "before" && tok.t === "del") {
          return (
            <del key={i} className="pw-diff-view__del">
              <span className="pw-sr-only">Removed: </span>
              {tok.text}
            </del>
          );
        }
        if (side === "after" && tok.t === "ins") {
          return (
            <ins key={i} className="pw-diff-view__ins">
              <span className="pw-sr-only">Added: </span>
              {tok.text}
            </ins>
          );
        }
        return null;
      })}
    </>
  );
}

function DiffColumns({
  beforeSubject,
  beforeBody,
  afterSubject,
  afterBody,
  fromLabel,
  toLabel,
}: {
  beforeSubject: string;
  beforeBody: string;
  afterSubject: string;
  afterBody: string;
  fromLabel: string;
  toLabel: string;
}) {
  const changes = countWordChanges(beforeSubject, afterSubject) + countWordChanges(beforeBody, afterBody);
  const noChanges = changes === 0;
  return (
    <div className={cx("pw-diff-view", noChanges && "pw-diff-view--no-changes")}>
      <div className="pw-diff-view__columns">
        <div>
          <p className="pw-diff-view__col-title">Current wording · {fromLabel}</p>
          <p className="pw-diff-view__body">
            <strong>
              <DiffTokens before={beforeSubject} after={afterSubject} side="before" />
            </strong>
            {"\n\n"}
            <DiffTokens before={beforeBody} after={afterBody} side="before" />
          </p>
        </div>
        <div>
          <p className="pw-diff-view__col-title">Suggested wording · {toLabel}</p>
          <p className="pw-diff-view__body">
            <strong>
              <DiffTokens before={beforeSubject} after={afterSubject} side="after" />
            </strong>
            {"\n\n"}
            <DiffTokens before={beforeBody} after={afterBody} side="after" />
          </p>
        </div>
      </div>
      <div className="pw-diff-view__legend">
        <span>
          <del className="pw-diff-view__del">− removed</del>
        </span>
        <span>
          <ins className="pw-diff-view__ins">+ added</ins>
        </span>
        <span>
          {noChanges ? "No wording changes" : `${changes} ${plural(changes, "change")}`}
        </span>
      </div>
    </div>
  );
}

function DiffView({
  beforeSubject,
  beforeBody,
  afterSubject,
  afterBody,
  fromLabel,
  toLabel,
  label,
  actions,
}: {
  beforeSubject: string;
  beforeBody: string;
  afterSubject: string;
  afterBody: string;
  fromLabel: string;
  toLabel: string;
  label: string;
  actions: ReactNode;
}) {
  return (
    <div role="group" aria-label={label}>
      <DiffColumns
        beforeSubject={beforeSubject}
        beforeBody={beforeBody}
        afterSubject={afterSubject}
        afterBody={afterBody}
        fromLabel={fromLabel}
        toLabel={toLabel}
      />
      <div className="pw-diff-view__actions pw-pb-step__diff-actions">{actions}</div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Email rendering
// ---------------------------------------------------------------------------

function EmailBody({
  text,
  vars,
  highlight,
}: {
  text: string;
  vars: ReturnType<typeof templateVars> | null;
  highlight: boolean;
}) {
  return (
    <>
      {renderTemplate(text, vars).map((part, i) => {
        if (part.kind === "text") return <span key={i}>{part.text}</span>;
        if (part.unknown) {
          return (
            <span key={i} className="pw-chip pw-chip--attention" title="Unknown field — will be left blank">
              {`{${part.key}}`}
            </span>
          );
        }
        return highlight ? (
          <mark key={i} className="pw-pb-var" title={`{${part.key}}`}>
            {part.value}
          </mark>
        ) : (
          <span key={i}>{part.value}</span>
        );
      })}
    </>
  );
}

function EmailCard({
  subject,
  body,
  invoice,
  customer,
  highlight,
  large,
}: {
  subject: string;
  body: string;
  invoice: Invoice | undefined;
  customer: Customer | undefined;
  highlight: boolean;
  large?: boolean;
}) {
  const vars = invoice ? templateVars(invoice, customer) : null;
  return (
    <div className={cx("pw-email pw-pb-email", large && "pw-pb-email--large")}>
      <span className="pw-email__meta">
        Accounts Receivable &lt;ar@yourcompany.example&gt;
        {invoice ? (
          <>
            {" "}
            → {invoice.contactName} &lt;{invoice.contactEmail}&gt;
          </>
        ) : null}
      </span>
      <strong className="pw-pb-email__subject">
        <EmailBody text={subject} vars={vars} highlight={highlight} />
      </strong>
      <div className="pw-pb-email__body">
        <EmailBody text={body} vars={vars} highlight={highlight} />
      </div>
    </div>
  );
}
