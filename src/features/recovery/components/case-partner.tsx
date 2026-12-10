'use client';

import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { ConfirmAction } from '@/components/ui/confirm-action';
import { DescriptionList } from '@/components/ui/description-list';
import { ResponsiveTable } from '@/components/ui/responsive-table';
import { TextAreaField } from '@/components/ui/select-field';
import { formatDate, formatDateTime, formatXof } from '@/lib/format';
import { caseActionTexts } from '@/features/recovery/case-action-texts';
import type { Case } from '@/features/recovery/case-schemas';
import { attempt } from '@/features/recovery/errors';
import { litigationTexts } from '@/features/recovery/litigation-action-texts';
import { assignPartner, withdrawPartner } from '@/features/recovery/litigation-api';
import type { PartnerAssignment } from '@/features/recovery/litigation-schemas';
import { assignmentStatusLabel, legalActLabel, partnerKindLabel } from '@/features/recovery/litigation-texts';
import { confirmLabels, field, isUuid, type OnDone } from './case-action-parts';
import { PartnerChoice } from './case-escalation';
import { Note, SubSection } from './parts';

const t = litigationTexts.partner;
const day = (value: string) => formatDate(`${value}T12:00:00+01:00`);

function Assignment({ assignment }: { assignment: PartnerAssignment }) {
  const partner = assignment.partner;
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold">{partner.name}</span>
        <Badge>{partnerKindLabel(partner.kind)}</Badge>
        <Badge tone={assignment.status === 'active' ? 'action' : 'neutral'} dot>
          {assignmentStatusLabel(assignment.status)}
        </Badge>
      </div>
      <DescriptionList
        items={[
          { term: t.assignedAt, value: formatDateTime(assignment.assignedAt) },
          {
            term: t.lastUpdate,
            value: assignment.lastUpdateAt ? formatDateTime(assignment.lastUpdateAt) : null,
          },
          {
            term: t.withdrawn,
            value: assignment.withdrawnAt ? formatDateTime(assignment.withdrawnAt) : null,
          },
          { term: t.reason, value: assignment.withdrawalReason },
        ]}
      />
      {assignment.acts.length ? (
        <ResponsiveTable
          caption={t.acts}
          rows={assignment.acts}
          rowKey={(row) => row.id}
          columns={[
            { key: 'type', header: t.actType, primary: true, cell: (row) => legalActLabel(row.type) },
            { key: 'date', header: t.actDate, cell: (row) => day(row.actDate) },
            {
              key: 'cost',
              header: t.cost,
              cell: (row) => <span className="tabular-nums">{formatXof(row.cost)}</span>,
            },
            {
              key: 'next',
              header: t.nextStep,
              cell: (row) => (row.nextStepDate ? day(row.nextStepDate) : ''),
            },
          ]}
        />
      ) : null}
    </div>
  );
}

/** Assigner le partenaire (après l'accord du créancier) ; partenaires proposés lus à l'ouverture. */
function AssignAction({ item, onDone }: { item: Case; onDone: OnDone }) {
  const [opened, setOpened] = useState(false);
  const stage = item.stage === 'litigation' ? 'litigation' : 'bailiff';
  return (
    <ConfirmAction
      label={t.assign}
      title={t.assignTitle}
      description={t.assignText}
      confirmLabel={t.assign}
      labels={confirmLabels}
      variant="action"
      onOpen={() => setOpened(true)}
      onConfirm={(data) => {
        const partnerId = field(data, 'partnerId');
        if (!isUuid(partnerId)) return Promise.resolve(litigationTexts.escalation.choose);
        return attempt(async () => {
          const assignment = await assignPartner(item.id, partnerId, field(data, 'note'));
          onDone(t.assigned(assignment.partner.name));
        });
      }}
    >
      {opened ? <PartnerChoice caseId={item.id} stage={stage} /> : null}
      <TextAreaField id="partenaire-note" name="note" label={caseActionTexts.noteOptional} maxLength={1000} />
    </ConfirmAction>
  );
}

function WithdrawAction({
  item,
  assignment,
  onDone,
}: {
  item: Case;
  assignment: PartnerAssignment;
  onDone: OnDone;
}) {
  return (
    <ConfirmAction
      label={t.withdraw}
      title={t.withdrawTitle}
      description={t.withdrawText}
      confirmLabel={t.withdraw}
      labels={confirmLabels}
      danger
      onConfirm={(data) => {
        const reason = field(data, 'reason');
        if (reason.length < 3 || reason.length > 1000) return Promise.resolve(t.reasonLength);
        return attempt(async () => {
          await withdrawPartner(item.id, assignment.id, reason);
          onDone(t.withdrawnDone);
        });
      }}
    >
      <TextAreaField id="partenaire-retrait" name="reason" label={t.withdrawReason} maxLength={1000} />
    </ConfirmAction>
  );
}

/** Mission du partenaire (R-HU-02 à R-HU-07) : assignation, actes enregistrés, retrait motivé. */
export function CasePartner({ item, canAct, onDone }: { item: Case; canAct: boolean; onDone: OnDone }) {
  const assignment = item.partnerAssignment;
  const active = assignment?.status === 'active';
  const paidStage = item.stage === 'bailiff' || item.stage === 'litigation';
  return (
    <SubSection id="contentieux-partenaire" title={t.title}>
      {assignment ? <Assignment assignment={assignment} /> : <Note>{t.none}</Note>}
      {canAct && item.status === 'active' ? (
        <div className="flex flex-wrap gap-3">
          {paidStage && !active ? <AssignAction item={item} onDone={onDone} /> : null}
          {assignment && active ? (
            <WithdrawAction item={item} assignment={assignment} onDone={onDone} />
          ) : null}
        </div>
      ) : null}
    </SubSection>
  );
}
