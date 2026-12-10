/**
 * Adresses des écrans des paiements en ligne, à part des textes : les onglets de la Finance (premier
 * chargement de tout le module) ne lisent qu'elles.
 */
export const paymentPaths = {
  list: '/finance/paiements',
  /** Paiements d'un objet (mission ou facture), depuis sa fiche. */
  forSubject: (id: string) => `/finance/paiements?objet=${encodeURIComponent(id)}`,
  /** Écarts de montant pas encore traités (`underReview=true`). */
  toReview: '/finance/paiements?a-examiner=1',
  /** Reversements par Mobile Money (ADR-041). */
  payouts: '/finance/reversements',
} as const;
