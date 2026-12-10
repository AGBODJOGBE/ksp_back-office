/**
 * Permissions du RBAC dynamique (ADR-057) exigées par les routes du back-office (`x-ksp-permission`
 * du contrat). Le Nettoyage v2 (routes `/api/v1/admin/cleaning/*`) et la finance du grand livre
 * (`/api/v1/admin/finance/*`) les déclarent ; les autres routes décident encore par rôle (`x-ksp-roles`)
 * et n'ont pas de permission ici.
 *
 * Les permissions de l'application de l'agent (`cleaning.visit.perform`, `cleaning.session.perform`)
 * n'ouvrent aucun écran du back-office.
 */
export const CLEANING_BACKOFFICE_PERMISSIONS = [
  'cleaning.catalog.read',
  'cleaning.catalog.manage',
  'cleaning.zone.manage',
  'cleaning.request.read',
  'cleaning.request.process',
  'cleaning.quote.manage',
  'cleaning.quote.adjust_price',
  'cleaning.planning.manage',
  'cleaning.agent.manage',
  'cleaning.program.read',
  'cleaning.program.manage',
  'cleaning.claim.manage',
  'cleaning.settings.manage',
] as const;

export type CleaningPermission = (typeof CLEANING_BACKOFFICE_PERMISSIONS)[number];

/**
 * Permissions des routes de la finance `/api/v1/admin/finance/*` (service wallet, ADR-065) : historique
 * des transactions (toutes, ou une seule activité), export, portefeuille de la plateforme.
 */
export const WALLET_FINANCE_PERMISSIONS = [
  'wallet.transactions.read',
  'wallet.transactions.read_cleaning',
  'wallet.transactions.read_recovery',
  'wallet.transactions.export',
  'wallet.platform_wallet.read',
] as const;

export type WalletFinancePermission = (typeof WALLET_FINANCE_PERMISSIONS)[number];
