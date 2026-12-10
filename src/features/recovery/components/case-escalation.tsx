'use client';

import { useCallback, useState } from 'react';
import { ConfirmAction } from '@/components/ui/confirm-action';
import { TextField } from '@/components/ui/field';
import { ResponsiveTable } from '@/components/ui/responsive-table';
import { SelectField, TextAreaField } from '@/components/ui/select-field';
import { beninDay, formatDate, formatDateTime, formatXof } from '@/lib/format';
import { useResource } from '@/lib/use-resource';
import { caseActionTexts } from '@/features/recovery/case-action-texts';
import type { Case } from '@/features/recovery/case-schemas';
import { attempt, loadErrorText } from '@/features/recovery/errors';
import { litigationTexts } from '@/features/recovery/litigation-action-texts';
import { getPartnerSuggestions, requestEscalation } from '@/features/recovery/litigation-api';
import { escalationTargets, parseFeeLines } from '@/features/recovery/litigation-logic';
import type { PaidStage } from '@/features/recovery/litigation-schemas';
import { paidStageLabel, partnerKindLabel } from '@/features/recovery/litigation-texts';
import { confirmLabels, field, idempotent, isUuid, type OnDone } from './case-action-parts';
import { LoadingBlock, Note, SubSection, useIdempotencyKey } from './parts';

const t = litigationTexts.escalation;
const money = (value: { amount: number; currency: string }) => (
  <span className="tabular-nums">{formatXof(value)}</span>
);

/** Partenaires proposés par le service, lus à l'ouverture de la boîte seulement. */
export function PartnerChoice({ caseId, stage }: { caseId: string; stage: PaidStage }) {
  const load = useCallback(() => getPartnerSuggestions(caseId), [caseId]);
  const resource = useResource(load);
  if (resource.state.status === 'loading') return <LoadingBlock lines={2} />;
  if (resource.state.status === 'error') return <Note>{loadErrorText(resource.state.error)}</Note>;
  const rows = resource.state.data.suggestions.filter(
    (row) => row.partner.status === 'active' && (stage === 'litigation' || row.partner.kind === 'bailiff'),
  );
  if (!rows.length) return <Note>{t.noPartner}</Note>;
  return (
    <SelectField id="escalade-partenaire" name="partnerId" label={t.choosePartner} hint={t.partnerHint}>
      {rows.map((row) => (
        <option key={row.partner.id} value={row.partner.id}>
          {t.rank(
            row.rank,
            `${row.partner.name} — ${partnerKindLabel(row.partner.kind)}`,
            row.coversDebtorArea,
          )}
        </option>
      ))}
    </SelectField>
  );
}

/** Proposer une étape payante : devis (lignes, validité), partenaire, note ; idempotent (contrat). */
function EscalationAction({ item, onDone }: { item: Case; onDone: OnDone }) {
  const key = useIdempotencyKey();
  const targets = escalationTargets(item);
  const [stage, setStage] = useState<PaidStage>(targets[0] ?? 'bailiff');
  const [opened, setOpened] = useState(false);
  if (!targets.length) return null;
  return (
    <ConfirmAction
      label={t.open}
      title={t.dialog}
      description={t.text}
      confirmLabel={t.open}
      labels={confirmLabels}
      onOpen={() => setOpened(true)}
      onConfirm={(data) => {
        const partnerId = field(data, 'partnerId');
        if (!isUuid(partnerId)) return Promise.resolve(t.choose);
        const lines = parseFeeLines(field(data, 'lines'));
        if (!lines) return Promise.resolve(t.invalidLines);
        const validUntil = field(data, 'validUntil');
        if (!/^\d{4}-\d{2}-\d{2}$/.test(validUntil) || validUntil <= beninDay(new Date())) {
          return Promise.resolve(t.invalidValidUntil);
        }
        const note = field(data, 'note');
        return attempt(async () => {
          const done = await idempotent(key, (value) =>
            requestEscalation(
              item.id,
              { stage, partnerId, lines, validUntil: `${validUntil}T23:59:00+01:00`, note },
              value,
            ),
          );
          onDone(t.sent(formatDateTime(done.decision.expiresAt)));
        });
      }}
    >
      <SelectField
        id="escalade-etape"
        name="stage"
        label={t.target}
        value={stage}
        onChange={(event) => setStage(event.target.value as PaidStage)}
      >
        {targets.map((value) => (
          <option key={value} value={value}>
            {paidStageLabel(value)}
          </option>
        ))}
      </SelectField>
      {opened ? <PartnerChoice caseId={item.id} stage={stage} /> : null}
      <TextAreaField id="escalade-lignes" name="lines" label={t.lines} hint={t.linesHint} rows={4} />
      <TextField id="escalade-validite" name="validUntil" type="date" label={t.validUntilField} />
      <TextAreaField id="escalade-note" name="note" label={caseActionTexts.noteOptional} maxLength={1000} />
    </ConfirmAction>
  );
}

/** Devis soumis au créancier (R-PR-04) et proposition d'une étape payante. */
export function CaseEscalation({ item, canAct, onDone }: { item: Case; canAct: boolean; onDone: OnDone }) {
  return (
    <SubSection id="contentieux-escalade" title={t.title}>
      {item.feeQuotes.length ? (
        <ResponsiveTable
          caption={t.caption}
          rows={item.feeQuotes}
          rowKey={(row) => row.id}
          columns={[
            { key: 'stage', header: t.stage, primary: true, cell: (row) => paidStageLabel(row.stage) },
            { key: 'partner', header: t.partner, cell: (row) => row.partner.name },
            { key: 'total', header: t.total, cell: (row) => money(row.total) },
            { key: 'provision', header: t.provision, cell: (row) => money(row.provision) },
            { key: 'valid', header: t.validUntil, cell: (row) => formatDate(row.validUntil) },
          ]}
        />
      ) : (
        <Note>{t.none}</Note>
      )}
      {canAct ? (
        <div>
          <EscalationAction item={item} onDone={onDone} />
        </div>
      ) : null}
    </SubSection>
  );
}
