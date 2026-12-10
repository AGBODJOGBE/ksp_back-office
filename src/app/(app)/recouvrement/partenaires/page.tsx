import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Heading } from '@/components/ui/heading';
import { PartnersList, partnerTexts } from '@/features/recovery';

export const metadata: Metadata = { title: partnerTexts.title };

/** Huissiers et avocats partenaires ; filtres lus dans l'adresse sous Suspense. */
export default function RecoveryPartnersPage() {
  return (
    <div className="grid gap-6">
      <div>
        <Heading as="h1" size="h2">
          {partnerTexts.title}
        </Heading>
        <p className="text-ink-muted max-w-reading mt-2">{partnerTexts.lead}</p>
      </div>
      <Suspense>
        <PartnersList />
      </Suspense>
    </div>
  );
}
