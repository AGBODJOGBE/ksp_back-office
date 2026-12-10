import type { WalletFinancePermission } from '@/config/permissions';
import { fromRoles, type Grants, hasPermission } from '@/lib/grants';
import type { TransactionScope } from './ledger-api';
import type { FinanceActivity } from './ledger-schemas';

/**
 * Rôles des portefeuilles, tels que le contrat les attache aux routes `/api/v1/admin/wallet/*`
 * (`x-ksp-roles`, ADR-042 et ADR-046). Affichage seulement : la gateway et le service wallet restent
 * seuls juges, et un refus (403) s'affiche proprement.
 */
export const WALLET_ROLES = ['finance_officer', 'super_admin'] as const;

/** Rôles de la recherche d'un compte par son numéro (`POST /api/v1/admin/identity/accounts/lookup`). */
const LOOKUP_ROLES = ['cleaning_admin', 'super_admin'] as const;

export interface WalletAccess {
  /** Vue d'ensemble, portefeuille et relevé d'un titulaire, crédit manuel. */
  wallets: boolean;
  /** Recherche d'un particulier par son numéro (identity). */
  searchByPhone: boolean;
}

export function walletAccess(roles: readonly string[]): WalletAccess {
  const any = (list: readonly string[]) => list.some((role) => roles.includes(role));
  return { wallets: any(WALLET_ROLES), searchByPhone: any(LOOKUP_ROLES) };
}

/*
 * Grand livre vu par la finance (`/api/v1/admin/finance/*`, ADR-065) : chaque route déclare une
 * permission (`x-ksp-permission`, ADR-057). Jeton qui porte des permissions : elles seules décident ;
 * sinon repli sur les rôles qui les portent par défaut (`x-ksp-default-roles`).
 */
const FINANCE_DEFAULT_ROLES = {
  'wallet.transactions.read': ['finance_officer', 'super_admin'],
  'wallet.transactions.read_cleaning': ['finance_officer', 'cleaning_admin', 'super_admin'],
  'wallet.transactions.read_recovery': ['finance_officer', 'recovery_admin', 'super_admin'],
  'wallet.transactions.export': ['finance_officer', 'super_admin'],
  'wallet.platform_wallet.read': ['finance_officer', 'super_admin'],
} as const satisfies Record<WalletFinancePermission, readonly string[]>;

export interface LedgerAccess {
  /** Toutes les transactions, toutes activités (`wallet.transactions.read`). */
  allTransactions: boolean;
  /** Transactions du Nettoyage seulement. */
  cleaningTransactions: boolean;
  /** Transactions du Recouvrement seulement. */
  recoveryTransactions: boolean;
  /** Export CSV. */
  exportTransactions: boolean;
  /** Portefeuille de la plateforme et son relevé. */
  platformWallet: boolean;
}

/** Droits de la session (ou rôles seuls, repli d'un jeton émis avant ADR-057) → écrans du grand livre. */
export function ledgerAccess(grants: Grants | readonly string[]): LedgerAccess {
  const given: Grants = Array.isArray(grants) ? fromRoles(grants) : (grants as Grants);
  const can = (permission: WalletFinancePermission) =>
    hasPermission(given, permission, FINANCE_DEFAULT_ROLES[permission]);
  return {
    allTransactions: can('wallet.transactions.read'),
    cleaningTransactions: can('wallet.transactions.read_cleaning'),
    recoveryTransactions: can('wallet.transactions.read_recovery'),
    exportTransactions: can('wallet.transactions.export'),
    platformWallet: can('wallet.platform_wallet.read'),
  };
}

/** L'onglet « Transactions » s'ouvre-t-il ? (au moins une des trois lectures) */
export const seesTransactions = (access: LedgerAccess) =>
  access.allTransactions || access.cleaningTransactions || access.recoveryTransactions;

/**
 * Activités proposées au filtre : toutes avec `wallet.transactions.read`, sinon seulement celles dont la
 * session a la permission (le Nettoyage et le Recouvrement ont chacun leur route).
 */
export function readableActivities(access: LedgerAccess): FinanceActivity[] {
  if (access.allTransactions) return ['cleaning', 'recovery', 'wallet'];
  return [
    ...(access.cleaningTransactions ? (['cleaning'] as const) : []),
    ...(access.recoveryTransactions ? (['recovery'] as const) : []),
  ];
}

/**
 * Route à lire pour une activité choisie (ou aucune) : celle de toutes les activités quand la session en
 * a la permission, sinon celle de l'activité ; `null` quand rien n'est lisible.
 */
export function transactionScope(access: LedgerAccess, activity?: FinanceActivity): TransactionScope | null {
  if (access.allTransactions) return 'all';
  if (activity === 'cleaning' && access.cleaningTransactions) return 'cleaning';
  if (activity === 'recovery' && access.recoveryTransactions) return 'recovery';
  return null;
}
