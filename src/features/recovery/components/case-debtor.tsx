'use client';

import { ConfirmAction } from '@/components/ui/confirm-action';
import { TextField } from '@/components/ui/field';
import { TextAreaField } from '@/components/ui/select-field';
import { caseExtraTexts } from '@/features/recovery/case-extra-texts';
import type { Case, Debtor, PaymentPlan } from '@/features/recovery/case-schemas';
import { attempt } from '@/features/recovery/errors';
import { renewDebtorLink, reviewDebtorPlan } from '@/features/recovery/litigation-api';
import { confirmLabels, field, idempotent, type OnDone } from './case-action-parts';
import { PlanFields, planTerms } from './case-negotiation';
import { Note, useIdempotencyKey } from './parts';

const r = caseExtraTexts.review;
const l = caseExtraTexts.link;

/**
 * Réponse à une proposition d'échéancier du débiteur (`POST /payment-plans/{id}/review`) : valider,
 * refuser avec un motif montré au débiteur, ou contre-proposer. Idempotent (contrat), une clé par geste.
 */
export function DebtorPlanReview({ item, plan, onDone }: { item: Case; plan: PaymentPlan; onDone: OnDone }) {
  const approveKey = useIdempotencyKey();
  const rejectKey = useIdempotencyKey();
  const counterKey = useIdempotencyKey();
  const note = (data: FormData) => {
    const value = field(data, 'note');
    return value ? { note: value } : {};
  };
  return (
    <section aria-labelledby="echeancier-reponse" className="grid gap-3">
      <h3 id="echeancier-reponse" className="font-semibold">
        {r.title}
      </h3>
      <Note>{r.lead}</Note>
      <div className="flex flex-wrap gap-3">
        <ConfirmAction
          label={r.approve}
          title={r.approveTitle}
          description={r.approveText}
          confirmLabel={r.approve}
          labels={confirmLabels}
          variant="action"
          onConfirm={(data) =>
            attempt(async () => {
              await idempotent(approveKey, (key) =>
                reviewDebtorPlan(plan.id, { decision: 'approve', ...note(data) }, key),
              );
              onDone(r.approved);
            })
          }
        >
          <TextAreaField id="reponse-valider-note" name="note" label={r.note} maxLength={1000} />
        </ConfirmAction>
        <ConfirmAction
          label={r.counter}
          title={r.counterTitle}
          description={r.counterText}
          confirmLabel={r.counter}
          labels={confirmLabels}
          onConfirm={(data) => {
            const terms = planTerms(data);
            if (typeof terms === 'string') return Promise.resolve(terms);
            return attempt(async () => {
              await idempotent(counterKey, (key) =>
                reviewDebtorPlan(plan.id, { decision: 'counter_propose', terms, ...note(data) }, key),
              );
              onDone(r.countered);
            });
          }}
        >
          <PlanFields item={item} prefix="contre-proposition" />
        </ConfirmAction>
        <ConfirmAction
          label={r.reject}
          title={r.rejectTitle}
          description={r.rejectText}
          confirmLabel={r.reject}
          labels={confirmLabels}
          danger
          onConfirm={(data) => {
            const reason = field(data, 'reason');
            if (reason.length < 3 || reason.length > 500) return Promise.resolve(r.reasonLength);
            return attempt(async () => {
              await idempotent(rejectKey, (key) =>
                reviewDebtorPlan(plan.id, { decision: 'reject', reason, ...note(data) }, key),
              );
              onDone(r.rejected);
            });
          }}
        >
          <TextAreaField id="reponse-refus-motif" name="reason" label={r.reason} maxLength={500} />
          <TextAreaField id="reponse-refus-note" name="note" label={r.note} maxLength={1000} />
        </ConfirmAction>
      </div>
    </section>
  );
}

/** Remplacer le lien personnel d'un débiteur : confirmation forte (mot à saisir), raison facultative. */
export function DebtorLinkRenewal({ item, debtor, onDone }: { item: Case; debtor: Debtor; onDone: OnDone }) {
  const id = `lien-${debtor.id}`;
  return (
    <ConfirmAction
      label={l.open}
      accessibleLabel={l.openFor(debtor.displayName)}
      title={l.title}
      description={l.text}
      confirmLabel={l.open}
      labels={confirmLabels}
      danger
      onConfirm={(data) => {
        if (field(data, 'confirm').toUpperCase() !== l.word) return Promise.resolve(l.mismatch);
        return attempt(async () => {
          const renewal = await renewDebtorLink(item.id, debtor.id, field(data, 'reason'));
          onDone(l.done(renewal.previousRevoked));
        });
      }}
    >
      <TextAreaField id={`${id}-raison`} name="reason" label={l.reason} hint={l.reasonHint} maxLength={500} />
      <TextField id={`${id}-confirmation`} name="confirm" label={l.confirm} autoComplete="off" />
    </ConfirmAction>
  );
}
