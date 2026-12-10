import { ResponsiveTable, type TableColumn } from '@/components/ui/responsive-table';
import { formatXof } from '@/lib/format';
import type { FinanceTransaction } from '@/features/wallet/ledger-schemas';
import { accountName, transactionDetailTexts as t } from '@/features/wallet/ledger-texts';

type Entry = NonNullable<FinanceTransaction['entries']>[number];

/** Montant dans la colonne de son sens (débit ou crédit), l'autre reste vide. */
const amountIf = (entry: Entry, direction: Entry['direction']) =>
  entry.direction === direction ? formatXof(entry.amount) : '';

const columns: TableColumn<Entry>[] = [
  {
    key: 'account',
    header: t.account,
    primary: true,
    cell: (entry) => (
      <span className="grid gap-0.5">
        <span>{accountName(entry.account)}</span>
        <span className="text-small text-ink-muted font-mono font-normal break-all">{entry.account}</span>
      </span>
    ),
  },
  {
    key: 'debit',
    header: t.debit,
    className: 'tabular-nums whitespace-nowrap md:text-right max-md:empty:hidden',
    cell: (entry) => amountIf(entry, 'debit'),
  },
  {
    key: 'credit',
    header: t.credit,
    className: 'tabular-nums whitespace-nowrap md:text-right max-md:empty:hidden',
    cell: (entry) => amountIf(entry, 'credit'),
  },
];

/** Écritures d'une transaction : comptes débités et crédités, montants entiers XOF selon leur sens. */
export function TransactionEntries({ entries }: { entries: readonly Entry[] }) {
  return (
    <div className="grid gap-3">
      <p className="text-small text-ink-muted">{t.entriesLead}</p>
      <ResponsiveTable
        caption={t.entriesCaption}
        columns={columns}
        rows={entries}
        rowKey={(entry) => `${entry.direction}-${entry.account}-${entry.amount.amount}`}
      />
    </div>
  );
}
