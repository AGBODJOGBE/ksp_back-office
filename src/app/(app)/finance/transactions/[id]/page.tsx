import { Suspense } from 'react';
import { TransactionDetail } from '@/features/wallet';

/**
 * Fiche d'une transaction (rendue à la demande ; les données sont lues par le navigateur). L'activité de
 * l'adresse (`?activite=`) est lue sous Suspense.
 */
export default async function TransactionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense>
      <TransactionDetail id={id} />
    </Suspense>
  );
}
