/**
 * Point d'entrée `@/features/wallet/nav` : droits d'affichage et adresses seulement, pour les onglets
 * de la Finance et les sections des portefeuilles (premier chargement du module), sans les écrans ni
 * leurs textes (voir l'index).
 */
export { type LedgerAccess, ledgerAccess, seesTransactions, type WalletAccess, walletAccess } from './access';
export { walletPaths } from './paths';
