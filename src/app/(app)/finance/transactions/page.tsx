import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Heading } from '@/components/ui/heading';
import { TransactionsList, transactionTexts } from '@/features/wallet';

export const metadata: Metadata = { title: transactionTexts.title };

/** Transactions du grand livre (ADR-065) : coque statique ; les filtres sont lus dans l'adresse sous Suspense. */
export default function TransactionsPage() {
  return (
    <div className="grid gap-6">
      <div>
        <Heading as="h1" size="h2">
          {transactionTexts.title}
        </Heading>
        <p className="text-ink-muted max-w-reading mt-2">{transactionTexts.lead}</p>
      </div>
      <Suspense>
        <TransactionsList />
      </Suspense>
    </div>
  );
}
