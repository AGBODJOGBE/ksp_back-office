'use client';

import { useCallback, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { ConfirmAction } from '@/components/ui/confirm-action';
import { DescriptionList } from '@/components/ui/description-list';
import { FormMessage } from '@/components/ui/field';
import { Heading } from '@/components/ui/heading';
import { ResponsiveTable } from '@/components/ui/responsive-table';
import { TextAreaField } from '@/components/ui/select-field';
import { formatDateTime, formatXof } from '@/lib/format';
import { useResource } from '@/lib/use-resource';
import { attempt } from '@/features/recovery/errors';
import { partnerKindLabel, partnerStatusLabel } from '@/features/recovery/litigation-texts';
import type { Partner } from '@/features/recovery/partner-schemas';
import { partnerTexts } from '@/features/recovery/partner-texts';
import { getPartner, updatePartner } from '@/features/recovery/partners-api';
import { recoveryPaths } from '@/features/recovery/paths';
import { actorName, formatBps } from '@/features/recovery/texts';
import { confirmLabels, field } from './case-action-parts';
import { PartnerForm } from './partner-editor';
import { partnerStatusTone } from './partners-list';
import { BackLink, Note, Panel, ResourceView, useRecoveryAccess } from './parts';

const t = partnerTexts;
const d = partnerTexts.detail;
const s = partnerTexts.status;

function PartnerSummary({ partner }: { partner: Partner }) {
  const list = (values: string[]) => (values.length ? values.join(', ') : d.none);
  return (
    <Panel title={partnerTexts.form.title} id="partenaire-fiche">
      <DescriptionList
        items={[
          { term: d.office, value: partner.office ?? d.none },
          { term: d.communes, value: list(partner.communeKeys) },
          { term: d.phones, value: list(partner.phones) },
          { term: d.email, value: partner.email ?? d.none },
          { term: d.account, value: partner.userId ?? d.none },
          { term: d.openAssignments, value: String(partner.openAssignments) },
          {
            term: d.delay,
            value: partner.averageDelayDays === null ? null : d.days(partner.averageDelayDays),
          },
          { term: d.rate, value: partner.successRateBps === null ? null : formatBps(partner.successRateBps) },
          { term: d.verified, value: partner.verifiedAt ? formatDateTime(partner.verifiedAt) : null },
          { term: d.verifiedBy, value: partner.verifiedBy ? actorName(partner.verifiedBy) : null },
          { term: d.created, value: formatDateTime(partner.createdAt) },
        ]}
      />
      {partner.fees.length ? (
        <ResponsiveTable
          caption={d.feesCaption}
          rows={partner.fees}
          rowKey={(row) => row.actType}
          columns={[
            { key: 'act', header: d.actType, primary: true, cell: (row) => row.actType },
            {
              key: 'amount',
              header: d.amount,
              cell: (row) => <span className="tabular-nums">{formatXof(row.amount)}</span>,
            },
          ]}
        />
      ) : null}
    </Panel>
  );
}

/** Activer (après vérification) ou suspendre (motif) : confirmés. */
function StatusActions({ partner, onDone }: { partner: Partner; onDone: (message: string) => void }) {
  const activate = partner.status !== 'active';
  return (
    <ConfirmAction
      label={activate ? s.activate : s.suspend}
      title={activate ? s.activate : s.suspend}
      description={activate ? s.activateText : s.suspendText}
      confirmLabel={activate ? s.activate : s.suspend}
      labels={confirmLabels}
      variant={activate ? 'action' : undefined}
      danger={!activate}
      onConfirm={(data) => {
        const reason = field(data, 'statusReason');
        if (!activate && (reason.length < 3 || reason.length > 500)) return Promise.resolve(s.reasonRequired);
        if (reason.length > 500) return Promise.resolve(s.reasonRequired);
        return attempt(async () => {
          await updatePartner(partner.id, {
            status: activate ? 'active' : 'suspended',
            ...(reason ? { statusReason: reason } : {}),
          });
          onDone(activate ? s.activated : s.suspended);
        });
      }}
    >
      <TextAreaField
        id="partenaire-statut-motif"
        name="statusReason"
        label={activate ? s.reasonOptional : s.reason}
        maxLength={500}
      />
    </ConfirmAction>
  );
}

/** Fiche d'un partenaire (`GET /recovery/partners/{id}`) : lecture, modification, activation, suspension. */
export function PartnerDetail({ id }: { id: string }) {
  const access = useRecoveryAccess();
  const load = useCallback(() => getPartner(id), [id]);
  const resource = useResource(load);
  const [notice, setNotice] = useState<string | null>(null);
  const done = (message: string) => {
    setNotice(message);
    resource.refresh();
  };
  return (
    <div className="grid gap-6">
      <BackLink href={recoveryPaths.partners}>{t.back}</BackLink>
      <ResourceView resource={resource} lines={6}>
        {(partner) => (
          <div className="grid gap-6">
            <header className="grid gap-3">
              <Heading as="h1" size="h2">
                {d.title(partner.name)}
              </Heading>
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={partnerStatusTone(partner.status)} dot>
                  {partnerStatusLabel(partner.status)}
                </Badge>
                <Badge>{partnerKindLabel(partner.kind)}</Badge>
              </div>
            </header>
            <FormMessage tone="success">{notice}</FormMessage>
            {access?.partnersManage ? (
              <div className="grid gap-2">
                <div>
                  <StatusActions partner={partner} onDone={done} />
                </div>
                <Note>{s.mfa}</Note>
              </div>
            ) : (
              <Note>{s.reserved}</Note>
            )}
            <PartnerSummary partner={partner} />
            {access?.partnersManage ? (
              <Panel title={partnerTexts.form.save} id="partenaire-modifier">
                <PartnerForm key={partner.id} partner={partner} onSaved={() => resource.refresh()} />
              </Panel>
            ) : null}
          </div>
        )}
      </ResourceView>
    </div>
  );
}

/** Référencer un partenaire (`POST /recovery/partners`). */
export function NewPartner() {
  const access = useRecoveryAccess();
  return (
    <div className="grid gap-6">
      <BackLink href={recoveryPaths.partners}>{t.back}</BackLink>
      <Heading as="h1" size="h2">
        {t.create}
      </Heading>
      {access && !access.partnersManage ? <Note>{s.reserved}</Note> : <PartnerForm />}
    </div>
  );
}
