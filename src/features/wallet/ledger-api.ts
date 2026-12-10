import { api, type DownloadedFile, parseResponse } from '@/lib/api';
import { beninInputToIso } from '@/lib/format';
import type { HolderType } from './api';
import {
  type FinanceActivity,
  type FinanceCaller,
  type FinanceCategory,
  type FinanceKind,
  type FinanceTransaction,
  type FinanceTransactionList,
  financeTransactionListSchema,
  financeTransactionSchema,
  type PlatformStatement,
  platformStatementSchema,
  type PlatformWallet,
  platformWalletSchema,
} from './ledger-schemas';

/**
 * Grand livre vu par la finance (routes `/api/v1/admin/finance/*`, ADR-065) : historique des transactions
 * (toutes les activités, ou celles du Nettoyage ou du Recouvrement seulement), détail, export CSV ;
 * portefeuille de la plateforme et son relevé. Lecture seule.
 */
const FINANCE = '/api/v1/admin/finance';

export const LEDGER_PAGE_SIZE = 20;

/**
 * Route de lecture des transactions : toutes (`wallet.transactions.read`), ou une seule activité
 * (`wallet.transactions.read_cleaning`, `wallet.transactions.read_recovery`). Choisie par `access.ts`.
 */
export type TransactionScope = 'all' | 'cleaning' | 'recovery';

const transactionsPath = (scope: TransactionScope) =>
  scope === 'all' ? `${FINANCE}/transactions` : `${FINANCE}/${scope}/transactions`;

/** Période en jours du Bénin (`AAAA-MM-JJ`), bornes incluses à l'écran. */
export interface DayPeriod {
  from?: string;
  to?: string;
}

/** Filtres cumulés de l'historique (paramètres du contrat), sans la période. */
export interface TransactionFilters extends DayPeriod {
  activity?: FinanceActivity;
  category?: FinanceCategory;
  kind?: FinanceKind;
  caller?: FinanceCaller;
  holder?: { type: HolderType; id: string };
  object?: { type: string; id: string };
}

const DAY_MS = 86_400_000;

/** Début du jour du Bénin (inclus). */
const dayStart = (day: string) => beninInputToIso(`${day}T00:00`) ?? undefined;
/** Lendemain du dernier jour (fin exclue du contrat). */
function dayEnd(day: string): string | undefined {
  const start = dayStart(day);
  return start ? new Date(Date.parse(start) + DAY_MS).toISOString() : undefined;
}

/** Période de l'écran → `from` (inclus) et `to` (exclu) en ISO 8601. */
export function periodQuery({ from, to }: DayPeriod) {
  return { from: from ? dayStart(from) : undefined, to: to ? dayEnd(to) : undefined };
}

/** Paramètres de la gateway ; l'activité n'est envoyée qu'à la route de toutes les activités. */
function filterQuery(scope: TransactionScope, filters: TransactionFilters) {
  return {
    activity: scope === 'all' ? filters.activity : undefined,
    category: filters.category,
    kind: filters.kind,
    caller: filters.caller,
    holderType: filters.holder?.type,
    holderId: filters.holder?.id,
    objectType: filters.object?.type,
    objectId: filters.object?.id,
    ...periodQuery(filters),
  };
}

export async function listTransactions(
  scope: TransactionScope,
  filters: TransactionFilters,
  cursor?: string,
): Promise<FinanceTransactionList> {
  return parseResponse(
    financeTransactionListSchema,
    await api.get(transactionsPath(scope), {
      query: { limit: LEDGER_PAGE_SIZE, cursor, ...filterQuery(scope, filters) },
    }),
  );
}

export async function getTransaction(scope: TransactionScope, id: string): Promise<FinanceTransaction> {
  return parseResponse(
    financeTransactionSchema,
    await api.get(`${transactionsPath(scope)}/${encodeURIComponent(id)}`),
  );
}

/**
 * Export CSV (`wallet.transactions.export`) : période obligatoire (93 jours au plus, vérifié par le
 * service), mêmes filtres que la liste. Une seule route : le service limite lui-même les activités de
 * qui n'a pas `wallet.transactions.read`.
 */
export async function exportTransactions(
  filters: TransactionFilters & Required<DayPeriod>,
): Promise<DownloadedFile> {
  return api.download(`${FINANCE}/transactions/export`, 'text/csv', {
    query: filterQuery('all', filters),
  });
}

export async function getPlatformWallet(period: DayPeriod): Promise<PlatformWallet> {
  return parseResponse(
    platformWalletSchema,
    await api.get(`${FINANCE}/platform-wallet`, { query: periodQuery(period) }),
  );
}

/** Filtres du relevé : activité, poste, période. */
export interface StatementFilters extends DayPeriod {
  activity?: FinanceActivity;
  category?: FinanceCategory;
}

export async function listPlatformStatement(
  filters: StatementFilters,
  cursor?: string,
): Promise<PlatformStatement> {
  return parseResponse(
    platformStatementSchema,
    await api.get(`${FINANCE}/platform-wallet/statement`, {
      query: {
        limit: LEDGER_PAGE_SIZE,
        cursor,
        activity: filters.activity,
        category: filters.category,
        ...periodQuery(filters),
      },
    }),
  );
}
