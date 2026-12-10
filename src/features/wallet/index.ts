/**
 * Portefeuilles (service wallet, ADR-042, ADR-046, ADR-048, ADR-055) : vue d'ensemble, portefeuille d'un
 * titulaire, crédit ; retraits, demandes de crédit et reversements des titulaires. Grand livre vu par la
 * finance (ADR-065) : transactions, portefeuille de la plateforme et son relevé.
 */
export { type LedgerAccess, ledgerAccess, seesTransactions, type WalletAccess, walletAccess } from './access';
export type { HolderType } from './api';
// Écrans chargés à la demande (voir components/lazy.tsx).
export {
  CreditRequestsList,
  HolderWallet,
  WalletPayoutsList,
  WalletsOverview,
  WithdrawalsList,
} from './components/lazy';
export { PlatformWalletScreen, TransactionDetail, TransactionsList } from './components/ledger-lazy';
export { platformTexts, transactionTexts } from './ledger-texts';
export { creditRequestTexts, walletPayoutTexts, withdrawalTexts } from './requests-texts';
export { holderTypeOf, walletPaths } from './paths';
export { walletTexts } from './texts';
