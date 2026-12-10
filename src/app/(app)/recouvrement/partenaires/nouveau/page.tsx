import type { Metadata } from 'next';
import { NewPartner, partnerTexts } from '@/features/recovery';

export const metadata: Metadata = { title: partnerTexts.create };

/** Référencer un huissier ou un avocat partenaire. */
export default function RecoveryNewPartnerPage() {
  return <NewPartner />;
}
