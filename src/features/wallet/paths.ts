import type { HolderType } from './api';

/**
 * Adresses des écrans des portefeuilles et des transactions, à part des textes : les onglets de la
 * Finance (premier chargement de tout le module) ne lisent qu'elles.
 */

/** Segment d'adresse (en français) de chaque type de titulaire. */
const SLUGS: Record<HolderType, string> = { user: 'particulier', organization: 'entreprise' };

/** Type de titulaire d'un segment d'adresse, ou `null` s'il est inconnu (page introuvable). */
export function holderTypeOf(slug: string): HolderType | null {
  const entry = Object.entries(SLUGS).find(([, value]) => value === slug);
  return entry ? (entry[0] as HolderType) : null;
}

/** Segment d'adresse d'un type de titulaire (`particulier`, `entreprise`). */
export const holderSlug = (type: HolderType) => SLUGS[type];

/** Filtre d'une liste sur un titulaire (`?type=particulier&titulaire=<id>`). */
const byHolder = (path: string, type: HolderType, id: string) =>
  `${path}?type=${SLUGS[type]}&titulaire=${encodeURIComponent(id)}`;

const TRANSACTIONS = '/finance/transactions';

export const walletPaths = {
  overview: '/finance/portefeuilles',
  holder: (type: HolderType, id: string) => `/finance/portefeuilles/${SLUGS[type]}/${encodeURIComponent(id)}`,
  withdrawals: '/finance/portefeuilles/retraits',
  creditRequests: '/finance/portefeuilles/demandes-de-credit',
  payouts: '/finance/portefeuilles/reversements',
  /** Portefeuille de la plateforme (ce que KSP a gagné) et son relevé. */
  platform: '/finance/portefeuilles/plateforme',
  holderWithdrawals: (type: HolderType, id: string) => byHolder('/finance/portefeuilles/retraits', type, id),
  holderPayouts: (type: HolderType, id: string) => byHolder('/finance/portefeuilles/reversements', type, id),
  /** Historique des transactions du grand livre. */
  transactions: TRANSACTIONS,
  /** Transactions d'un titulaire. */
  holderTransactions: (type: HolderType, id: string) => byHolder(TRANSACTIONS, type, id),
  /** Transactions d'un objet payé (facture, dossier…). */
  objectTransactions: (objectType: string, id: string) =>
    `${TRANSACTIONS}?objet-type=${encodeURIComponent(objectType)}&objet=${encodeURIComponent(id)}`,
  /**
   * Fiche d'une transaction. L'activité (`?activite=`) choisit la route de lecture de qui n'a que la
   * permission d'une activité (Nettoyage ou Recouvrement).
   */
  transaction: (id: string, activity?: string) =>
    `${TRANSACTIONS}/${encodeURIComponent(id)}${activity ? `?activite=${encodeURIComponent(activity)}` : ''}`,
} as const;
