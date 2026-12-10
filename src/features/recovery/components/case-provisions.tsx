'use client';

import { ConfirmAction } from '@/components/ui/confirm-action';
import { TextField } from '@/components/ui/field';
import { ResponsiveTable } from '@/components/ui/responsive-table';
import { TextAreaField } from '@/components/ui/select-field';
import { beninDay, formatDateTime, formatXof } from '@/lib/format';
import { caseActionTexts } from '@/features/recovery/case-action-texts';
import type { Case } from '@/features/recovery/case-schemas';
import { attempt } from '@/features/recovery/errors';
import { litigationTexts } from '@/features/recovery/litigation-action-texts';
import { recordProvisionRefund } from '@/features/recovery/litigation-api';
import { provisionRemainder } from '@/features/recovery/litigation-logic';
import { provisionStatusLabel } from '@/features/recovery/litigation-texts';
import { recoveryTexts } from '@/features/recovery/texts';
import { confirmLabels, field, idempotent, type OnDone, positiveAmount } from './case-action-parts';
import { Note, SubSection, useIdempotencyKey } from './parts';

const t = litigationTexts.provisions;
const c = recoveryTexts.common;
const xof = (amount: number) => formatXof({ amount, currency: 'XOF' });
const money = (value: { amount: number; currency: string }) => (
  <span className="tabular-nums">{formatXof(value)}</span>
);

/** Remboursement du reste des provisions (finance, dossier clos) : tracé, idempotent (contrat). */
function RefundAction({ item, remainder, onDone }: { item: Case; remainder: number; onDone: OnDone }) {
  const key = useIdempotencyKey();
  return (
    <ConfirmAction
      label={t.open}
      title={t.dialog}
      description={t.text(xof(remainder))}
      confirmLabel={c.save}
      labels={confirmLabels}
      onConfirm={(data) => {
        const amount = positiveAmount(data, 'amount');
        if (amount === null) return Promise.resolve(c.invalidAmount);
        if (amount > remainder) return Promise.resolve(t.tooHigh);
        const reference = field(data, 'reference');
        if (!reference || reference.length > 100) return Promise.resolve(t.referenceRequired);
        const refundedOn = field(data, 'refundedOn');
        if (!/^\d{4}-\d{2}-\d{2}$/.test(refundedOn) || refundedOn > beninDay(new Date())) {
          return Promise.resolve(t.invalidDate);
        }
        const note = field(data, 'note');
        return attempt(async () => {
          const done = await idempotent(key, (value) =>
            recordProvisionRefund(
              item.id,
              { amount, reference, refundedOn, ...(note ? { note } : {}) },
              value,
            ),
          );
          onDone(t.saved(formatXof(done.remainder)));
        });
      }}
    >
      <TextField
        id="provision-montant"
        name="amount"
        inputMode="numeric"
        label={t.amountField}
        defaultValue={String(remainder)}
      />
      <TextField id="provision-reference" name="reference" label={t.reference} maxLength={100} />
      <TextField id="provision-jour" name="refundedOn" type="date" label={t.refundedOn} />
      <TextAreaField id="provision-note" name="note" label={caseActionTexts.noteOptional} maxLength={1000} />
    </ConfirmAction>
  );
}

/** Provisions payées par le créancier, leur consommation par les actes, et le reste à rendre. */
export function CaseProvisions({
  item,
  canRefund,
  onDone,
}: {
  item: Case;
  canRefund: boolean;
  onDone: OnDone;
}) {
  if (!item.provisions.length) return null;
  const remainder = provisionRemainder(item.provisions);
  return (
    <SubSection id="contentieux-provisions" title={t.title}>
      <ResponsiveTable
        caption={t.caption}
        rows={item.provisions}
        rowKey={(row) => row.id}
        columns={[
          { key: 'amount', header: t.amount, primary: true, cell: (row) => money(row.amount) },
          { key: 'used', header: t.used, cell: (row) => money(row.used) },
          { key: 'refunded', header: t.refunded, cell: (row) => money(row.refunded) },
          { key: 'status', header: t.status, cell: (row) => provisionStatusLabel(row.status) },
          { key: 'paid', header: t.paidAt, cell: (row) => formatDateTime(row.paidAt) },
        ]}
      />
      {remainder > 0 ? <Note>{t.remainder(xof(remainder))}</Note> : null}
      {canRefund && item.status === 'closed' && remainder > 0 ? (
        <div className="grid gap-2">
          <div>
            <RefundAction item={item} remainder={remainder} onDone={onDone} />
          </div>
          <Note>{caseActionTexts.mfa}</Note>
        </div>
      ) : null}
    </SubSection>
  );
}
