import { caseDetailTexts } from '@/features/recovery/case-detail-texts';
import { caseSteps, STEP_IDS, type StepId, type StepState } from '@/features/recovery/case-logic';
import type { Case } from '@/features/recovery/case-schemas';
import { cn } from '@/lib/cn';

const t = caseDetailTexts.steps;

/** Section de la fiche qui porte chaque étape (`null` : section absente, aucun lien). */
const ANCHORS: Record<StepId, string> = {
  review: '#dossier-recevabilite',
  notice: '#dossier-amiable',
  payment_plan: '#dossier-echeancier',
  amicable: '#dossier-amiable',
  formal_notice: '#dossier-contentieux',
  escalation: '#dossier-contentieux',
  partner: '#dossier-contentieux',
  closure: '#dossier-cloture',
};
const LITIGATION_STEPS: readonly StepId[] = ['formal_notice', 'escalation', 'partner'];

const DOT: Record<StepState, string> = {
  done: 'bg-action-strong border-action-strong',
  current: 'bg-accent-soft border-accent-ink',
  upcoming: 'bg-surface border-line-control',
  skipped: 'bg-surface-muted border-line',
};

/**
 * Étapes du dossier dans l'ordre du métier (ADR-060, décision 3) : recevabilité, notification,
 * échéancier, relance amiable, mise en demeure, escalade, partenaire, clôture. L'étape en cours porte
 * `aria-current` ; une étape mène à sa section quand la fiche l'affiche.
 */
export function CaseSteps({
  item,
  litigationShown,
  closureShown,
}: {
  item: Case;
  litigationShown: boolean;
  closureShown: boolean;
}) {
  const steps = caseSteps(item);
  return (
    <nav aria-label={t.label}>
      <ol className="grid gap-2 sm:grid-cols-4">
        {STEP_IDS.map((id, index) => {
          const state = steps[id];
          const hidden =
            (LITIGATION_STEPS.includes(id) && !litigationShown) || (id === 'closure' && !closureShown);
          const anchor = hidden ? null : ANCHORS[id];
          const label = (
            <>
              <span aria-hidden className={cn('size-3 shrink-0 rounded-full border-2', DOT[state])} />
              <span className="grid">
                <span
                  className={cn('font-semibold', state !== 'done' && state !== 'current' && 'text-ink-muted')}
                >
                  {index + 1}. {t[id]}
                </span>
                <span className="text-small text-ink-muted">{t[state]}</span>
              </span>
            </>
          );
          const classes = 'flex min-h-11 items-center gap-3 rounded-control px-2 py-1';
          return (
            <li key={id} aria-current={state === 'current' ? 'step' : undefined}>
              {anchor ? (
                <a href={anchor} className={cn(classes, 'hover:bg-surface-muted')}>
                  {label}
                </a>
              ) : (
                <span className={classes}>{label}</span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
