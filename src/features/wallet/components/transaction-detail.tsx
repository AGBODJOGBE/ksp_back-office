'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useCallback } from 'react';
import { BackLink } from '@/components/ui/back-link';
import { DescriptionList } from '@/components/ui/description-list';
import { Heading } from '@/components/ui/heading';
import { Panel } from '@/components/ui/panel';
import { ResourceView } from '@/components/ui/resource-view';
import { ApiError, apiErrorText, useSession } from '@/lib/api';
import { formatDateTime, formatXof } from '@/lib/format';
import { useResource } from '@/lib/use-resource';
import {
  type LedgerAccess,
  ledgerAccess,
  readableActivities,
  transactionScope,
} from '@/features/wallet/access';
import { getTransaction, type TransactionScope } from '@/features/wallet/ledger-api';
import { FINANCE_ACTIVITIES, type FinanceTransaction } from '@/features/wallet/ledger-schemas';
import {
  activityName,
  callerName,
  categoryName,
  kindName,
  transactionDetailTexts as t,
} from '@/features/wallet/ledger-texts';
import { walletPaths } from '@/features/wallet/paths';
import { holderKind } from '@/features/wallet/requests-texts';
import { ObjectCell, SignedAmount } from './ledger-parts';
import { TransactionEntries } from './transaction-entries';

const isNotFound = (error: unknown) => error instanceof ApiError && error.status === 404;

/** « 12,5 % » d'un taux en points de base (1 250), tel que le contrat le donne. */
const rateText = (bps: number | null) =>
  bps === null ? null : `${(bps / 100).toLocaleString('fr-BJ', { maximumFractionDigits: 2 })} %`;

const mono = 'font-mono text-sm break-all';

function TransactionRef({ id, activity }: { id: string; activity: string }) {
  return (
    <Link href={walletPaths.transaction(id, activity)} className={`text-accent-ink underline ${mono}`}>
      {id}
    </Link>
  );
}

function TransactionView({ transaction: tx }: { transaction: FinanceTransaction }) {
  const holderLabel = holderKind(tx.holder.type);
  return (
    <div className="grid gap-6">
      <div className="grid gap-2">
        <BackLink href={walletPaths.transactions}>{t.back}</BackLink>
        <Heading as="h1" size="h2">
          {t.title(kindName(tx.kind))}
        </Heading>
        <p className="text-ink-muted">{tx.description}</p>
      </div>
      <Panel title={t.summary} id="transaction-resume">
        <DescriptionList
          items={[
            { term: t.date, value: formatDateTime(tx.createdAt) },
            { term: t.kind, value: kindName(tx.kind) },
            { term: t.activity, value: activityName(tx.activity) },
            { term: t.category, value: categoryName(tx.category) },
            { term: t.amount, value: <span className="tabular-nums">{formatXof(tx.amount)}</span> },
            {
              term: t.gross,
              value: tx.grossAmount ? (
                <span className="tabular-nums">{formatXof(tx.grossAmount)}</span>
              ) : null,
            },
            {
              term: t.commission(rateText(tx.commissionRateBps)),
              value: tx.commission ? <span className="tabular-nums">{formatXof(tx.commission)}</span> : null,
            },
            {
              term: t.revenue,
              value:
                tx.platformRevenue.amount === 0 ? (
                  t.revenueNone
                ) : (
                  <SignedAmount amount={tx.platformRevenue.amount} />
                ),
            },
            {
              term: t.holder,
              value: (
                <span className="grid gap-1">
                  <span>{holderLabel}</span>
                  <span className={mono}>{tx.holder.id}</span>
                  <span className="flex flex-wrap gap-x-4 gap-y-1">
                    <Link
                      href={walletPaths.holder(tx.holder.type, tx.holder.id)}
                      className="text-accent-ink underline"
                    >
                      {t.seeWallet}
                    </Link>
                    <Link
                      href={walletPaths.holderTransactions(tx.holder.type, tx.holder.id)}
                      className="text-accent-ink underline"
                    >
                      {t.seeHolderTransactions}
                    </Link>
                  </span>
                </span>
              ),
            },
            {
              term: t.object,
              value: tx.object ? (
                <span className="grid gap-1">
                  <ObjectCell object={tx.object} />
                  <Link
                    href={walletPaths.objectTransactions(tx.object.objectType, tx.object.objectId)}
                    className="text-accent-ink underline"
                  >
                    {t.objectTransactions}
                  </Link>
                </span>
              ) : (
                t.noObject
              ),
            },
            { term: t.description, value: tx.description },
            { term: t.caller, value: callerName(tx.caller) },
            { term: t.reference, value: <span className={mono}>{tx.reference}</span> },
            { term: t.actor, value: tx.actorId ? <span className={mono}>{tx.actorId}</span> : t.noActor },
            { term: t.payout, value: tx.payoutId ? <span className={mono}>{tx.payoutId}</span> : null },
            {
              term: t.reverses,
              value: tx.reversesTransactionId ? (
                <TransactionRef id={tx.reversesTransactionId} activity={tx.activity} />
              ) : null,
            },
            {
              term: t.reversedBy,
              value: tx.reversedByTransactionId ? (
                <TransactionRef id={tx.reversedByTransactionId} activity={tx.activity} />
              ) : null,
            },
          ]}
        />
      </Panel>
      {tx.entries?.length ? (
        <Panel title={t.entries} id="transaction-ecritures">
          <TransactionEntries entries={tx.entries} />
        </Panel>
      ) : null}
    </div>
  );
}

function Detail({ scope, id }: { scope: TransactionScope; id: string }) {
  const resource = useResource(useCallback(() => getTransaction(scope, id), [scope, id]));
  return (
    <ResourceView
      resource={resource}
      lines={8}
      labels={t}
      describe={(error) => (isNotFound(error) ? t.notFound : apiErrorText(error))}
      retryable={(error) => !isNotFound(error)}
    >
      {(transaction) => <TransactionView transaction={transaction} />}
    </ResourceView>
  );
}

/** Route de lecture : toutes les activités si permis, sinon celle de l'activité de l'adresse. */
function scopeOf(access: LedgerAccess, activityParam: string | null): TransactionScope | null {
  const activity = FINANCE_ACTIVITIES.find((code) => code === activityParam);
  return transactionScope(access, activity ?? readableActivities(access)[0]);
}

/** Fiche d'une transaction : résumé, titulaire, objet payé, annulation, écritures. */
export function TransactionDetail({ id }: { id: string }) {
  const current = useSession();
  const params = useSearchParams();
  if (!current) return null;
  const scope = scopeOf(ledgerAccess(current), params.get('activite'));
  if (!scope) return <p className="text-ink-muted">{t.noAccess}</p>;
  return <Detail key={`${scope}-${id}`} scope={scope} id={id} />;
}
