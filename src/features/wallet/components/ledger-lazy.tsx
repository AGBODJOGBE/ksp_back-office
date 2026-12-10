'use client';

import dynamic from 'next/dynamic';
import { LoadingBlock } from '@/components/ui/loading-block';

/*
 * Écrans du grand livre (transactions, portefeuille de la plateforme), chargés à la demande : le module
 * Finance est au bord de son budget de poids. Aucun texte importé ici (libellé de chargement en dur),
 * pour que la coque de la page n'emporte pas les textes des écrans.
 */

const loading = () => <LoadingBlock lines={4} label="Chargement…" />;

export const TransactionsList = dynamic(() => import('./transactions-list').then((m) => m.TransactionsList), {
  loading,
});
export const TransactionDetail = dynamic(
  () => import('./transaction-detail').then((m) => m.TransactionDetail),
  { loading },
);
export const PlatformWalletScreen = dynamic(
  () => import('./platform-wallet').then((m) => m.PlatformWalletScreen),
  { loading },
);
