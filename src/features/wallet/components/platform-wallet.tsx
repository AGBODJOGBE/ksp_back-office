'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback } from 'react';
import { TextField } from '@/components/ui/field';
import { Heading } from '@/components/ui/heading';
import { PagedListState } from '@/components/ui/paged-list-state';
import { ResponsiveTable, type TableColumn } from '@/components/ui/responsive-table';
import { SelectField } from '@/components/ui/select-field';
import { apiErrorText, useSession } from '@/lib/api';
import { formatDateTime, formatXof } from '@/lib/format';
import { usePagedList } from '@/lib/use-paged-list';
import { type LedgerAccess, ledgerAccess, transactionScope } from '@/features/wallet/access';
import { listPlatformStatement, type StatementFilters } from '@/features/wallet/ledger-api';
import {
  FINANCE_ACTIVITIES,
  FINANCE_CATEGORIES,
  type PlatformStatementLine,
} from '@/features/wallet/ledger-schemas';
import {
  accountName,
  activityName,
  CATEGORIES_BY_ACTIVITY,
  categoryName,
  kindName,
  platformTexts,
  statementTexts as s,
  transactionTexts,
} from '@/features/wallet/ledger-texts';
import { walletPaths } from '@/features/wallet/paths';
import { ActivityCell, SignedAmount } from './ledger-parts';
import { PlatformSummary } from './platform-summary';

const f = transactionTexts.filters;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const PARAMS = { from: 'du', to: 'au', activity: 'activite', category: 'poste' } as const;
type ParamKey = keyof typeof PARAMS;

function columns(access: LedgerAccess): TableColumn<PlatformStatementLine>[] {
  return [
    {
      key: 'line',
      header: s.line,
      primary: true,
      cell: (line) => (
        <span className="grid gap-0.5">
          {transactionScope(access, line.activity) ? (
            <Link
              href={walletPaths.transaction(line.transactionId, line.activity)}
              className="stretched-link hover:underline"
            >
              {kindName(line.kind)}
            </Link>
          ) : (
            <span>{kindName(line.kind)}</span>
          )}
          <span className="text-small text-ink-muted font-normal">{line.description}</span>
        </span>
      ),
    },
    { key: 'date', header: s.date, cell: (line) => formatDateTime(line.createdAt) },
    {
      key: 'activity',
      header: s.activity,
      cell: (line) => <ActivityCell activity={line.activity} category={line.category} />,
    },
    { key: 'account', header: s.account, cell: (line) => accountName(line.account) },
    { key: 'amount', header: s.amount, cell: (line) => <SignedAmount amount={line.amount.amount} /> },
    {
      key: 'balance',
      header: s.balanceAfter,
      className: 'tabular-nums whitespace-nowrap',
      cell: (line) => formatXof(line.balanceAfter),
    },
  ];
}

function Statement({ filters, access }: { filters: StatementFilters; access: LedgerAccess }) {
  const { activity, category, from, to } = filters;
  const load = useCallback(
    (cursor?: string) => listPlatformStatement({ activity, category, from, to }, cursor),
    [activity, category, from, to],
  );
  const list = usePagedList(load, apiErrorText);
  const filtered = Boolean(activity || category || from || to);
  return (
    <PagedListState
      list={list}
      labels={s}
      empty={<p className="text-small text-ink-muted">{filtered ? s.emptyFiltered : s.empty}</p>}
    >
      <ResponsiveTable
        caption={s.caption}
        columns={columns(access)}
        rows={list.items}
        rowKey={(line) => line.entryId}
      />
    </PagedListState>
  );
}

/**
 * Portefeuille de la plateforme (`wallet.platform_wallet.read`) : ce que KSP a gagné sur la période et
 * depuis l'origine, l'argent de tiers à part, puis le relevé des comptes de produit. Période, activité
 * et poste lus dans l'adresse (`?du=`, `?au=`, `?activite=`, `?poste=`).
 */
export function PlatformWalletScreen() {
  const current = useSession();
  const params = useSearchParams();
  const pathname = usePathname();
  const { replace } = useRouter();
  if (!current) return null;
  const access = ledgerAccess(current);
  if (!access.platformWallet) return <p className="text-ink-muted">{platformTexts.noAccess}</p>;

  const read = (key: ParamKey) => params.get(PARAMS[key]) ?? '';
  const date = (key: ParamKey) => (DATE.test(read(key)) ? read(key) : undefined);
  const activity = FINANCE_ACTIVITIES.find((code) => code === read('activity'));
  const category = FINANCE_CATEGORIES.find((code) => code === read('category'));
  const period = { from: date('from'), to: date('to') };
  const categories = activity ? (CATEGORIES_BY_ACTIVITY[activity] ?? []) : FINANCE_CATEGORIES;

  function update(changes: Partial<Record<ParamKey, string>>) {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(changes) as Array<[ParamKey, string]>) {
      if (value) next.set(PARAMS[key], value);
      else next.delete(PARAMS[key]);
    }
    const query = next.toString();
    replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  return (
    <div className="grid gap-8">
      <fieldset className="grid gap-3 sm:grid-cols-2 lg:max-w-2xl">
        <legend className="text-ink mb-2 font-semibold">{platformTexts.period}</legend>
        <TextField
          id="plateforme-du"
          type="date"
          label={f.from}
          value={period.from ?? ''}
          max={period.to}
          hint={platformTexts.periodHint}
          onChange={(event) => update({ from: event.target.value })}
        />
        <TextField
          id="plateforme-au"
          type="date"
          label={f.to}
          value={period.to ?? ''}
          min={period.from}
          onChange={(event) => update({ to: event.target.value })}
        />
      </fieldset>
      <PlatformSummary key={`${period.from}-${period.to}`} period={period} />
      <section aria-labelledby="releve-plateforme" className="grid gap-4">
        <div>
          <Heading as="h2" size="h3" id="releve-plateforme">
            {s.title}
          </Heading>
          <p className="text-ink-muted max-w-reading mt-1">{s.lead}</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:max-w-2xl">
          <SelectField
            id="releve-activite"
            label={f.activity}
            value={activity ?? ''}
            onChange={(event) => update({ activity: event.target.value, category: '' })}
          >
            <option value="">{s.all}</option>
            {FINANCE_ACTIVITIES.map((code) => (
              <option key={code} value={code}>
                {activityName(code)}
              </option>
            ))}
          </SelectField>
          <SelectField
            id="releve-poste"
            label={f.category}
            value={category ?? ''}
            onChange={(event) => update({ category: event.target.value })}
          >
            <option value="">{s.allMasc}</option>
            {categories.map((code) => (
              <option key={code} value={code}>
                {categoryName(code)}
              </option>
            ))}
          </SelectField>
        </div>
        <Statement
          key={`${activity}-${category}-${period.from}-${period.to}`}
          filters={{ activity, category, ...period }}
          access={access}
        />
      </section>
    </div>
  );
}
