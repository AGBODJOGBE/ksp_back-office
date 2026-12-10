import type { Case } from './case-schemas';
import type { PaidStage, Provision } from './litigation-schemas';

/*
 * Règles d'affichage du contentieux (aucune décision : le service reste juge et ses refus s'affichent).
 */

/**
 * Étapes payantes qu'un devis peut proposer (R-PR-04) : l'huissier depuis la mise en demeure, le
 * judiciaire depuis l'huissier, ou une provision complémentaire à l'étape payante en cours. Dossier
 * actif seulement. Que le délai de la mise en demeure soit écoulé, le service le vérifie.
 */
export function escalationTargets(item: Pick<Case, 'status' | 'stage'>): PaidStage[] {
  if (item.status !== 'active') return [];
  if (item.stage === 'formal_notice') return ['bailiff'];
  if (item.stage === 'bailiff') return ['litigation', 'bailiff'];
  if (item.stage === 'litigation') return ['litigation'];
  return [];
}

/**
 * Lignes d'un devis saisies une par ligne, « libellé ; montant » (montant entier en F CFA, espaces
 * permis) : 1 à 30 lignes, libellé de 1 à 140 caractères. `null` si une ligne ne convient pas.
 */
export function parseFeeLines(text: string): { label: string; amount: number }[] | null {
  const rows = text
    .split(/\r?\n/)
    .map((row) => row.trim())
    .filter(Boolean);
  if (!rows.length || rows.length > 30) return null;
  const lines: { label: string; amount: number }[] = [];
  for (const row of rows) {
    const cut = row.lastIndexOf(';');
    if (cut < 0) return null;
    const label = row.slice(0, cut).trim();
    const digits = row.slice(cut + 1).replace(/[\s  ]/g, '');
    if (!label || label.length > 140 || !/^\d{1,10}$/.test(digits) || Number(digits) <= 0) return null;
    lines.push({ label, amount: Number(digits) });
  }
  return lines;
}

/** Reste des provisions à rendre au créancier : payé, moins consommé, moins déjà rendu (indicatif). */
export function provisionRemainder(provisions: readonly Provision[]): number {
  return provisions.reduce(
    (sum, row) => sum + Math.max(0, row.amount.amount - row.used.amount - row.refunded.amount),
    0,
  );
}
