import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Heading } from '@/components/ui/heading';
import { PlatformWalletScreen, platformTexts } from '@/features/wallet';
import { WalletNav } from '@/app/(app)/finance/portefeuilles/wallet-nav';

export const metadata: Metadata = { title: platformTexts.title };

/** Portefeuille de la plateforme et son relevé (ADR-065) : coque statique ; période et filtres sous Suspense. */
export default function PlatformWalletPage() {
  return (
    <div className="grid gap-6">
      <WalletNav />
      <div>
        <Heading as="h1" size="h2">
          {platformTexts.title}
        </Heading>
        <p className="text-ink-muted max-w-reading mt-2">{platformTexts.lead}</p>
      </div>
      <Suspense>
        <PlatformWalletScreen />
      </Suspense>
    </div>
  );
}
