import type { Metadata } from 'next';
import { PartnerDetail, partnerTexts } from '@/features/recovery';

export const metadata: Metadata = { title: partnerTexts.title };

/** Fiche d'un partenaire (rendue à la demande ; les données sont lues par le navigateur). */
export default async function RecoveryPartnerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PartnerDetail id={id} />;
}
