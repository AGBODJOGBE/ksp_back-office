'use client';

import { Badge } from '@/components/ui/badge';
import { ConfirmAction } from '@/components/ui/confirm-action';
import { DescriptionList } from '@/components/ui/description-list';
import { TextField } from '@/components/ui/field';
import { SelectField } from '@/components/ui/select-field';
import { beninInputToIso, formatDateTime } from '@/lib/format';
import type { Case } from '@/features/recovery/case-schemas';
import { attempt } from '@/features/recovery/errors';
import { litigationTexts } from '@/features/recovery/litigation-action-texts';
import { issueNotice, recordDelivery } from '@/features/recovery/litigation-api';
import {
  DELIVERY_METHODS,
  type DeliveryMethod,
  type FormalNotice,
} from '@/features/recovery/litigation-schemas';
import { deliveryMethodLabel, noticeStatusLabel } from '@/features/recovery/litigation-texts';
import { actorName } from '@/features/recovery/texts';
import { confirmLabels, field, idempotent, type OnDone } from './case-action-parts';
import { DocumentLink } from './document-link';
import { EvidenceField, fileProblemText, useEvidence } from './evidence-field';
import { Note, SubSection, useIdempotencyKey } from './parts';

const t = litigationTexts.notices;

/** Enregistrer la remise : mode, date (heure du Bénin), preuve déposée au service file. */
function Delivery({ item, notice, onDone }: { item: Case; notice: FormalNotice; onDone: OnDone }) {
  const evidence = useEvidence();
  const id = `remise-${notice.id}`;
  return (
    <ConfirmAction
      label={t.deliver}
      title={t.deliverTitle}
      description={t.deliverText}
      confirmLabel={t.deliver}
      labels={confirmLabels}
      variant="action"
      onConfirm={(data) => {
        const deliveredAt = beninInputToIso(field(data, 'deliveredAt'));
        if (!deliveredAt) return Promise.resolve(t.invalidDate);
        const file = evidence.file();
        if (!file) return Promise.resolve(litigationTexts.file.required);
        const problem = fileProblemText(file);
        if (problem) return Promise.resolve(problem);
        return attempt(async () => {
          const proofFileId = await evidence.upload(file);
          await recordDelivery(item.id, notice.id, {
            deliveryMethod: field(data, 'deliveryMethod') as DeliveryMethod,
            deliveredAt,
            proofFileId,
          });
          evidence.reset();
          onDone(t.delivered);
        });
      }}
    >
      <SelectField id={`${id}-mode`} name="deliveryMethod" label={t.method} defaultValue="hand_delivery">
        {DELIVERY_METHODS.map((value) => (
          <option key={value} value={value}>
            {deliveryMethodLabel(value)}
          </option>
        ))}
      </SelectField>
      <TextField
        id={`${id}-date`}
        name="deliveredAt"
        type="datetime-local"
        label={t.deliveredAtField}
        hint={t.deliveredAtHint}
      />
      <EvidenceField id={`${id}-preuve`} label={t.proof} hint={t.proofHint} evidence={evidence} />
    </ConfirmAction>
  );
}

function NoticeCard({
  item,
  notice,
  canAct,
  onDone,
}: {
  item: Case;
  notice: FormalNotice;
  canAct: boolean;
  onDone: OnDone;
}) {
  const delivered = notice.status === 'delivered';
  return (
    <li className="border-line grid gap-3 border-t pt-4 first:border-t-0 first:pt-0">
      <Badge tone={delivered ? 'success' : 'warning'} dot>
        {noticeStatusLabel(notice.status)}
      </Badge>
      <DescriptionList
        items={[
          { term: t.issuedAt, value: formatDateTime(notice.issuedAt) },
          { term: t.signedBy, value: actorName(notice.signedBy) },
          {
            term: t.method,
            value: notice.deliveryMethod ? deliveryMethodLabel(notice.deliveryMethod) : null,
          },
          { term: t.deliveredAt, value: notice.deliveredAt ? formatDateTime(notice.deliveredAt) : null },
          { term: t.deadline, value: notice.deadlineAt ? formatDateTime(notice.deadlineAt) : null },
        ]}
      />
      <div className="flex flex-wrap items-start gap-3">
        <DocumentLink
          caseId={item.id}
          documentId={notice.documentId}
          label={t.documentName}
          openLabel={t.document}
        />
        {!delivered && canAct ? <Delivery item={item} notice={notice} onDone={onDone} /> : null}
      </div>
    </li>
  );
}

/** Mise en demeure (UC-RC-19) : émission signée par le juriste, puis remise au débiteur. */
export function CaseNotices({ item, canAct, onDone }: { item: Case; canAct: boolean; onDone: OnDone }) {
  const key = useIdempotencyKey();
  const canIssue = canAct && item.status === 'active' && item.stage === 'formal_notice';
  return (
    <SubSection id="contentieux-mise-en-demeure" title={t.title}>
      {item.notices.length ? (
        <ul className="grid gap-4">
          {item.notices.map((notice) => (
            <NoticeCard key={notice.id} item={item} notice={notice} canAct={canAct} onDone={onDone} />
          ))}
        </ul>
      ) : (
        <Note>{t.none}</Note>
      )}
      {canIssue && !item.notices.length ? (
        <div>
          <ConfirmAction
            label={t.issue}
            title={t.issue}
            description={t.issueText}
            confirmLabel={t.issue}
            labels={confirmLabels}
            variant="action"
            onConfirm={(data) => {
              const raw = field(data, 'deadlineDays');
              const days = raw ? Number(raw) : undefined;
              if (days !== undefined && (!/^\d{1,2}$/.test(raw) || days < 8 || days > 60)) {
                return Promise.resolve(t.invalidDays);
              }
              return attempt(async () => {
                await idempotent(key, (value) => issueNotice(item.id, days, value));
                onDone(t.issued);
              });
            }}
          >
            <TextField
              id="mise-en-demeure-delai"
              name="deadlineDays"
              inputMode="numeric"
              label={t.deadlineDays}
              hint={t.deadlineHint}
            />
          </ConfirmAction>
        </div>
      ) : null}
    </SubSection>
  );
}
