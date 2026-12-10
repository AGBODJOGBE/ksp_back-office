'use client';

import Link from 'next/link';
import { useCallback } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PagedListState } from '@/components/ui/paged-list-state';
import { ResponsiveTable, type TableColumn } from '@/components/ui/responsive-table';
import { apiErrorText, useSession } from '@/lib/api';
import { formatDateTime, formatXof } from '@/lib/format';
import { usePagedList } from '@/lib/use-paged-list';
import {
  type LedgerAccess,
  ledgerAccess,
  readableActivities,
  transactionScope,
} from '@/features/wallet/access';
import {
  listTransactions,
  type TransactionFilters,
  type TransactionScope,
} from '@/features/wallet/ledger-api';
import type { FinanceTransaction } from '@/features/wallet/ledger-schemas';
import { kindName, transactionTexts as t } from '@/features/wallet/ledger-texts';
import { walletPaths } from '@/features/wallet/paths';
import { ActivityCell, SignedAmount } from './ledger-parts';
import { HolderCell } from './list-filters';
import { TransactionExport } from './transaction-export';
import { SelectionChips, TransactionFilterFields, useTransactionFilters } from './transaction-filters';

const columns: TableColumn<FinanceTransaction>[] = [
  {
    key: 'transaction',
    header: t.columns.transaction,
    primary: true,
    cell: (row) => (
      <span className="grid gap-0.5">
        <Link
          href={walletPaths.transaction(row.id, row.activity)}
          aria-label={t.open(kindName(row.kind), formatDateTime(row.createdAt))}
          className="stretched-link hover:underline"
        >
          {kindName(row.kind)}
        </Link>
        <span className="text-small text-ink-muted font-normal">{row.description}</span>
        {row.reversesTransactionId ? (
          <Badge tone="neutral" className="justify-self-start">
            {t.cancelled}
          </Badge>
        ) : null}
      </span>
    ),
  },
  { key: 'date', header: t.columns.date, cell: (row) => formatDateTime(row.createdAt) },
  {
    key: 'activity',
    header: t.columns.activity,
    cell: (row) => <ActivityCell activity={row.activity} category={row.category} />,
  },
  {
    key: 'holder',
    header: t.columns.holder,
    cell: (row) => <HolderCell holder={row.holder} className="relative z-[1]" />,
  },
  {
    key: 'amount',
    header: t.columns.amount,
    className: 'tabular-nums font-semibold whitespace-nowrap',
    cell: (row) => formatXof(row.amount),
  },
  {
    key: 'revenue',
    header: t.columns.revenue,
    cell: (row) =>
      row.platformRevenue.amount === 0 ? (
        <span className="text-small text-ink-muted">{t.noRevenue}</span>
      ) : (
        <SignedAmount amount={row.platformRevenue.amount} />
      ),
  },
];

function Transactions({
  scope,
  filters,
  filtered,
}: {
  scope: TransactionScope;
  filters: TransactionFilters;
  filtered: boolean;
}) {
  const { activity, category, kind, caller, from, to, holder, object } = filters;
  const load = useCallback(
    (cursor?: string) =>
      listTransactions(scope, { activity, category, kind, caller, from, to, holder, object }, cursor),
    [scope, activity, category, kind, caller, from, to, holder, object],
  );
  const list = usePagedList(load, apiErrorText);
  return (
    <PagedListState
      list={list}
      labels={t}
      empty={<p className="text-small text-ink-muted">{filtered ? t.emptyFiltered : t.empty}</p>}
    >
      <ResponsiveTable caption={t.caption} columns={columns} rows={list.items} rowKey={(row) => row.id} />
    </PagedListState>
  );
}

function Screen({ access }: { access: LedgerAccess }) {
  const activities = readableActivities(access);
  const { filters, filtered, update, clear } = useTransactionFilters(activities, access.allTransactions);
  const scope = transactionScope(access, filters.activity);
  if (!scope) return <p className="text-ink-muted">{t.noAccess}</p>;
  return (
    <div className="grid gap-5">
      <TransactionFilterFields
        activities={activities}
        allActivities={access.allTransactions}
        filters={filters}
        update={update}
      />
      <SelectionChips filters={filters} update={update} />
      <div className="flex flex-wrap items-start justify-between gap-4">
        {filtered ? (
          <Button variant="ghost" onClick={clear}>
            {t.filters.clear}
          </Button>
        ) : (
          <span />
        )}
        {access.exportTransactions ? <TransactionExport filters={filters} /> : null}
      </div>
      <Transactions key={JSON.stringify(filters)} scope={scope} filters={filters} filtered={filtered} />
    </div>
  );
}

/**
 * Historique des transactions du grand livre, filtré dans l'adresse. La route lue suit les droits :
 * toutes les activités (`wallet.transactions.read`), sinon celle du Nettoyage ou du Recouvrement.
 */
export function TransactionsList() {
  const current = useSession();
  if (!current) return null;
  return <Screen access={ledgerAccess(current)} />;
}
