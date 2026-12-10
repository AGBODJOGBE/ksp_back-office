'use client';

import { useCallback } from 'react';
import { FormMessage } from '@/components/ui/field';
import { Panel } from '@/components/ui/panel';
import { ResourceView } from '@/components/ui/resource-view';
import { ResponsiveTable, type TableColumn } from '@/components/ui/responsive-table';
import { apiErrorText } from '@/lib/api';
import { formatDateTime, formatXof } from '@/lib/format';
import { useResource } from '@/lib/use-resource';
import { type DayPeriod, getPlatformWallet } from '@/features/wallet/ledger-api';
import type { PlatformWallet } from '@/features/wallet/ledger-schemas';
import { accountName, activityName, categoryName, platformTexts as t } from '@/features/wallet/ledger-texts';
import { SignedAmount, signedXof } from './ledger-parts';

type Activity = PlatformWallet['activities'][number];
type Category = Activity['categories'][number];
type Account = PlatformWallet['revenueAccounts'][number];

const categoryColumns: TableColumn<Category>[] = [
  { key: 'category', header: t.category, primary: true, cell: (row) => categoryName(row.category) },
  {
    key: 'revenue',
    header: t.periodRevenue,
    className: 'md:text-right',
    cell: (row) => <SignedAmount amount={row.revenue.amount} />,
  },
  {
    key: 'total',
    header: t.sinceOrigin,
    className: 'tabular-nums whitespace-nowrap md:text-right',
    cell: (row) => signedXof(row.totalRevenue.amount),
  },
  {
    key: 'lines',
    header: t.lines,
    className: 'tabular-nums md:text-right',
    cell: (row) => t.linesCount(row.linesCount),
  },
];

const accountColumns: TableColumn<Account>[] = [
  {
    key: 'account',
    header: t.account,
    primary: true,
    cell: (row) => (
      <span className="grid gap-0.5">
        <span>{accountName(row.account)}</span>
        <span className="text-small text-ink-muted font-mono font-normal">{row.account}</span>
      </span>
    ),
  },
  {
    key: 'balance',
    header: t.balance,
    className: 'tabular-nums whitespace-nowrap md:text-right',
    cell: (row) => formatXof(row.balance),
  },
];

function Figure({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-card border-line bg-surface-muted grid content-start gap-1 border p-4">
      <dt className="text-small text-ink-muted font-medium">{label}</dt>
      <dd className="font-display text-h3 text-ink font-semibold break-words tabular-nums">{value}</dd>
      {hint ? <dd className="text-small text-ink-muted">{hint}</dd> : null}
    </div>
  );
}

function ThirdParty({ funds }: { funds: PlatformWallet['thirdPartyFunds'] }) {
  const rows = [
    { label: t.customerWallets, value: funds.customerWallets, hint: t.customers(funds.customerWalletsCount) },
    { label: t.owedToCreditors, value: funds.owedToCreditors, hint: t.creditors(funds.creditorsCount) },
    { label: t.recoveryProvisions, value: funds.recoveryProvisions },
    { label: t.payoutsInTransit, value: funds.payoutsInTransit },
    { label: t.withdrawalsInTransit, value: funds.withdrawalsInTransit },
  ];
  return (
    <dl className="grid gap-2">
      {rows.map((row) => (
        <div key={row.label} className="border-line flex flex-wrap justify-between gap-x-4 border-b pb-2">
          <dt className="text-ink">
            {row.label}
            {row.hint ? <span className="text-small text-ink-muted block">{row.hint}</span> : null}
          </dt>
          <dd className="tabular-nums">{formatXof(row.value)}</dd>
        </div>
      ))}
      <div className="flex flex-wrap justify-between gap-x-4 pt-1">
        <dt className="text-ink font-semibold">{t.thirdPartyTotal}</dt>
        <dd className="font-semibold tabular-nums">{formatXof(funds.total)}</dd>
      </div>
    </dl>
  );
}

function Summary({ wallet }: { wallet: PlatformWallet }) {
  return (
    <div className="grid gap-5">
      <p className="text-small text-ink-muted">
        {t.periodShown(formatDateTime(wallet.period.from), formatDateTime(wallet.period.to))}
      </p>
      <dl className="grid gap-3 sm:grid-cols-3">
        <Figure label={t.revenue} value={signedXof(wallet.revenue.amount)} />
        <Figure label={t.totalRevenue} value={signedXof(wallet.totalRevenue.amount)} />
        <Figure label={t.fundsHeld} value={formatXof(wallet.fundsHeld)} hint={t.fundsHeldHint} />
      </dl>
      <div className="relative">
        {wallet.balanced ? (
          <FormMessage tone="success">{t.balanced}</FormMessage>
        ) : (
          <FormMessage>{t.unbalanced}</FormMessage>
        )}
      </div>
      <Panel title={t.byActivity} id="plateforme-activites">
        {wallet.activities.length ? (
          <div className="grid gap-5">
            {wallet.activities.map((activity) => (
              <div key={activity.activity} className="grid gap-2">
                <h3 className="text-ink flex flex-wrap items-baseline justify-between gap-x-4 font-semibold">
                  <span>{activityName(activity.activity)}</span>
                  <SignedAmount amount={activity.revenue.amount} />
                </h3>
                <ResponsiveTable
                  caption={t.activityCaption(activityName(activity.activity))}
                  columns={categoryColumns}
                  rows={activity.categories}
                  rowKey={(row) => row.category}
                />
              </div>
            ))}
          </div>
        ) : (
          <p className="text-small text-ink-muted">{t.noActivity}</p>
        )}
      </Panel>
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title={t.accounts} id="plateforme-comptes">
          <ResponsiveTable
            caption={t.accountsCaption}
            columns={accountColumns}
            rows={wallet.revenueAccounts}
            rowKey={(row) => row.account}
          />
        </Panel>
        <Panel title={t.thirdParty} id="plateforme-tiers">
          <ThirdParty funds={wallet.thirdPartyFunds} />
        </Panel>
      </div>
    </div>
  );
}

/** Portefeuille de la plateforme sur la période choisie (par défaut : le mois en cours, selon le service). */
export function PlatformSummary({ period }: { period: DayPeriod }) {
  const { from, to } = period;
  const resource = useResource(useCallback(() => getPlatformWallet({ from, to }), [from, to]));
  return (
    <ResourceView resource={resource} lines={6} labels={t} describe={apiErrorText}>
      {(wallet) => <Summary wallet={wallet} />}
    </ResourceView>
  );
}
