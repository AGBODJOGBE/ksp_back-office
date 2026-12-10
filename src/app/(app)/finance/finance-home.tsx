'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { LoadingBlock } from '@/components/ui/loading-block';
import { useSession } from '@/lib/api';
import { billingAccess } from '@/features/billing/nav';
import { paymentAccess } from '@/features/payment/nav';
import { ledgerAccess, walletAccess } from '@/features/wallet/nav';
import { financeTabs } from './finance-tabs';

/** Redirige vers le premier onglet de la Finance ouvert à la session (affichage seulement). */
export function FinanceHome() {
  const current = useSession();
  const { replace } = useRouter();
  const first = current
    ? financeTabs(
        billingAccess(current.roles),
        paymentAccess(current.roles),
        walletAccess(current.roles),
        ledgerAccess(current),
      )[0]?.href
    : undefined;
  useEffect(() => {
    if (first) replace(first);
  }, [first, replace]);
  return first ? <LoadingBlock lines={3} label="Chargement…" /> : null;
}
