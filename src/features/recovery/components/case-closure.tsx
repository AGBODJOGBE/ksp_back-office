'use client';

import { useState } from 'react';
import { ConfirmAction } from '@/components/ui/confirm-action';
import { DescriptionList } from '@/components/ui/description-list';
import { FormMessage } from '@/components/ui/field';
import { SelectField, TextAreaField } from '@/components/ui/select-field';
import { formatDateTime } from '@/lib/format';
import type { RecoveryAccess } from '@/features/recovery/access';
import { caseExtraTexts } from '@/features/recovery/case-extra-texts';
import type { Case } from '@/features/recovery/case-schemas';
import { closureLabel } from '@/features/recovery/case-texts';
import { attempt } from '@/features/recovery/errors';
import { closeCase, exportJournal } from '@/features/recovery/litigation-api';
import { actorName } from '@/features/recovery/texts';
import { confirmLabels, field, idempotent, type OnDone } from './case-action-parts';
import { DocumentLink } from './document-link';
import { EvidenceField, fileProblemText, useEvidence } from './evidence-field';
import { Note, Panel, useIdempotencyKey } from './parts';

const t = caseExtraTexts.closure;

/**
 * Motifs proposés à la clôture manuelle : les trois que le service accepte (R-PR-10, « à valider »).
 * « Payé », « remise exécutée » et « contestation fondée » se posent par leur propre chemin.
 */
const MANUAL_REASONS = ['abandoned_by_creditor', 'unrecoverable', 'prescribed'] as const;
type ManualReason = (typeof MANUAL_REASONS)[number];

function CloseAction({ item, onDone }: { item: Case; onDone: OnDone }) {
  const evidence = useEvidence();
  const [reason, setReason] = useState<ManualReason>('abandoned_by_creditor');
  return (
    <ConfirmAction
      label={t.open}
      title={t.dialog}
      description={t.text}
      confirmLabel={t.open}
      labels={confirmLabels}
      danger
      onConfirm={(data) => {
        const note = field(data, 'note');
        const file = evidence.file();
        const problem = file ? fileProblemText(file) : null;
        if (problem) return Promise.resolve(problem);
        return attempt(async () => {
          const proofFileId = file ? await evidence.upload(file) : undefined;
          await closeCase(item.id, {
            reason,
            ...(note ? { note } : {}),
            ...(proofFileId ? { proofFileId } : {}),
          });
          evidence.reset();
          onDone(t.closed);
        });
      }}
    >
      <SelectField
        id="cloture-motif"
        name="reason"
        label={t.reason}
        hint={t.reasonHint[reason]}
        value={reason}
        onChange={(event) => setReason(event.target.value as ManualReason)}
      >
        {MANUAL_REASONS.map((value) => (
          <option key={value} value={value}>
            {closureLabel(value)}
          </option>
        ))}
      </SelectField>
      <TextAreaField id="cloture-note" name="note" label={t.note} maxLength={2000} />
      <EvidenceField id="cloture-piece" label={t.proof} hint={t.proofHint} evidence={evidence} />
    </ConfirmAction>
  );
}

/** Export du journal de preuve (PDF tracé), puis lecture du document produit sur action explicite. */
function JournalExport({ item }: { item: Case }) {
  const key = useIdempotencyKey();
  const [documentId, setDocumentId] = useState<string | null>(null);
  return (
    <div className="grid justify-items-start gap-3">
      <ConfirmAction
        label={t.export}
        title={t.exportTitle}
        description={t.exportText}
        confirmLabel={t.export}
        labels={confirmLabels}
        onConfirm={() =>
          attempt(async () => {
            const done = await idempotent(key, (value) => exportJournal(item.id, value));
            setDocumentId(done.documentId);
          })
        }
      />
      {documentId ? (
        <>
          <FormMessage tone="success">{t.exported}</FormMessage>
          <DocumentLink
            caseId={item.id}
            documentId={documentId}
            label={t.exportName}
            openLabel={t.openExport}
          />
        </>
      ) : null}
    </div>
  );
}

/** Clôture du dossier (R-PR-10) et export du journal de preuve (R-PR-08). */
export function CaseClosure({
  item,
  access,
  onDone,
}: {
  item: Case;
  access: RecoveryAccess;
  onDone: OnDone;
}) {
  const open = item.status === 'active' || item.status === 'suspended';
  const closure = item.closure;
  return (
    <Panel title={t.title} id="dossier-cloture">
      {closure ? (
        <DescriptionList
          items={[
            { term: t.reason, value: closureLabel(closure.reason) },
            { term: t.closedAt, value: formatDateTime(closure.closedAt) },
            { term: t.by, value: actorName(closure.closedBy) },
            { term: t.note, value: closure.note },
          ]}
        />
      ) : (
        <p className="text-ink-muted">{t.lead}</p>
      )}
      {closure?.settlementCertificateDocumentId ? (
        <DocumentLink
          caseId={item.id}
          documentId={closure.settlementCertificateDocumentId}
          label={t.certificateName}
          openLabel={t.certificate}
        />
      ) : null}
      <div className="flex flex-wrap items-start gap-3">
        {open && access.close ? <CloseAction item={item} onDone={onDone} /> : null}
        {access.journalExport ? <JournalExport item={item} /> : null}
      </div>
      {open && !access.close ? <Note>{t.reserved}</Note> : null}
    </Panel>
  );
}
