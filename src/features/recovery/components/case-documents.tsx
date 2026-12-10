'use client';

import { Badge } from '@/components/ui/badge';
import { ConfirmAction } from '@/components/ui/confirm-action';
import { ResponsiveTable } from '@/components/ui/responsive-table';
import { formatDateTime } from '@/lib/format';
import type { RecoveryAccess } from '@/features/recovery/access';
import { caseExtraTexts } from '@/features/recovery/case-extra-texts';
import type { Case } from '@/features/recovery/case-schemas';
import { attempt } from '@/features/recovery/errors';
import { setPartnerVisibility } from '@/features/recovery/litigation-api';
import type { CaseDocument } from '@/features/recovery/litigation-schemas';
import { documentKindLabel } from '@/features/recovery/litigation-texts';
import { actorName, recoveryTexts } from '@/features/recovery/texts';
import { confirmLabels, type OnDone } from './case-action-parts';
import { DocumentLink } from './document-link';
import { Note, Panel } from './parts';

const t = caseExtraTexts.documents;

/** Montrer ou cacher une pièce au partenaire assigné (juriste), confirmé et tracé. */
function VisibilityAction({
  item,
  document,
  onDone,
}: {
  item: Case;
  document: CaseDocument;
  onDone: OnDone;
}) {
  const show = !document.visibleToPartner;
  return (
    <ConfirmAction
      label={show ? t.show : t.hide}
      accessibleLabel={`${show ? t.show : t.hide} : ${document.label}`}
      title={show ? t.showTitle : t.hideTitle}
      description={show ? t.showText : t.hideText}
      confirmLabel={show ? t.show : t.hide}
      labels={confirmLabels}
      onConfirm={() =>
        attempt(async () => {
          await setPartnerVisibility(item.id, document.id, show);
          onDone(show ? t.shownDone(document.label) : t.hiddenDone(document.label));
        })
      }
    />
  );
}

/**
 * Pièces du dossier : lecture par un lien signé demandé sur action explicite (jamais dans l'adresse),
 * pièce montrée ou cachée au partenaire par le juriste (R-AR-02).
 */
export function CaseDocuments({
  item,
  access,
  onDone,
}: {
  item: Case;
  access: RecoveryAccess;
  onDone: OnDone;
}) {
  if (!access.documents) return null;
  return (
    <Panel title={t.title} id="dossier-pieces">
      {item.documents.length ? (
        <ResponsiveTable
          caption={t.caption}
          rows={item.documents}
          rowKey={(row) => row.id}
          columns={[
            { key: 'label', header: t.label, primary: true, cell: (row) => row.label },
            { key: 'kind', header: t.kind, cell: (row) => documentKindLabel(row.kind) },
            { key: 'added', header: t.addedAt, cell: (row) => formatDateTime(row.addedAt) },
            { key: 'by', header: t.by, cell: (row) => actorName(row.addedBy) },
            {
              key: 'partner',
              header: t.partner,
              cell: (row) => (
                <Badge tone={row.visibleToPartner ? 'action' : 'neutral'}>
                  {row.visibleToPartner ? t.shown : t.hidden}
                </Badge>
              ),
            },
            {
              key: 'actions',
              header: recoveryTexts.common.actions,
              cell: (row) => (
                <div className="flex flex-wrap items-start gap-2">
                  <DocumentLink caseId={item.id} documentId={row.id} label={row.label} />
                  {access.litigation ? <VisibilityAction item={item} document={row} onDone={onDone} /> : null}
                </div>
              ),
            },
          ]}
        />
      ) : (
        <Note>{t.none}</Note>
      )}
    </Panel>
  );
}
