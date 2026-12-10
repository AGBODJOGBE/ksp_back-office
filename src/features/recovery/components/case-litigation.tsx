'use client';

import type { RecoveryAccess } from '@/features/recovery/access';
import { nextLitigationAction } from '@/features/recovery/case-logic';
import type { Case } from '@/features/recovery/case-schemas';
import { formatDateTime } from '@/lib/format';
import { litigationTexts } from '@/features/recovery/litigation-action-texts';
import type { OnDone } from './case-action-parts';
import { CaseEscalation } from './case-escalation';
import { CaseNotices } from './case-notices';
import { CasePartner } from './case-partner';
import { CaseProvisions } from './case-provisions';
import { Note, Panel } from './parts';

const t = litigationTexts;

/** Action suivante du contentieux, mise en avant en tête de fiche (indicative). */
export function NextAction({ item }: { item: Case }) {
  const next = nextLitigationAction(item);
  if (!next) return null;
  const text =
    next.action === 'wait_notice' ? t.next.wait_notice(formatDateTime(next.at ?? '')) : t.next[next.action];
  return (
    <section
      aria-labelledby="dossier-action-suivante"
      className="rounded-card border-accent-ink bg-accent-soft grid gap-1 border-l-4 p-4"
    >
      <h2 id="dossier-action-suivante" className="font-semibold">
        {t.next.title}
      </h2>
      <p>{text}</p>
    </section>
  );
}

/**
 * Contentieux du dossier (ADR-060, parties 5 et 8) : mise en demeure, escalade, partenaire,
 * provisions. Les gestes du juriste suivent les rôles du contrat ; le service reste juge.
 */
export function CaseLitigation({
  item,
  access,
  onDone,
}: {
  item: Case;
  access: RecoveryAccess;
  onDone: OnDone;
}) {
  const canAct = access.litigation;
  return (
    <Panel title={t.title} id="dossier-contentieux">
      <p className="text-ink-muted">{t.lead}</p>
      <CaseNotices item={item} canAct={canAct} onDone={onDone} />
      <CaseEscalation item={item} canAct={canAct} onDone={onDone} />
      <CasePartner item={item} canAct={canAct} onDone={onDone} />
      <CaseProvisions item={item} canRefund={access.provisionRefunds} onDone={onDone} />
      <Note>{canAct ? t.mfa : t.reserved}</Note>
    </Panel>
  );
}
