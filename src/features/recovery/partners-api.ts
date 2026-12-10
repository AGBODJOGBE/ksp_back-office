import type { Page } from '@/lib/use-paged-list';
import { PAGE_SIZE, path, read, send, xof } from './api';
import type { PartnerKind } from './litigation-schemas';
import { type Partner, partnerPageSchema, partnerSchema, type PartnerStatus } from './partner-schemas';

/*
 * Référentiel des partenaires (routes `/api/v1/admin/recovery/partners*`, R-HU-01). La création
 * prévoit `Idempotency-Key` ; la modification n'en prévoit pas.
 */

export interface PartnerQuery {
  kind?: PartnerKind;
  status?: PartnerStatus;
  communeKey?: string;
}

/** Une page de partenaires, filtrée par métier, statut ou commune. */
export function listPartners(filters: PartnerQuery) {
  return async (cursor?: string): Promise<Page<Partner>> => {
    const page = await read(partnerPageSchema, path('partners'), { limit: PAGE_SIZE, ...filters, cursor });
    return { data: page.partners, nextCursor: page.nextCursor };
  };
}

export const getPartner = (id: string): Promise<Partner> => read(partnerSchema, path('partners', id));

/** `RecoveryPartnerInput` (montants des honoraires en F CFA entiers). */
export interface PartnerInput {
  kind: PartnerKind;
  name: string;
  office?: string;
  communeKeys: string[];
  phones: string[];
  email?: string;
  userId?: string;
  fees?: { actType: string; amount: number }[];
}

function inputBody(input: PartnerInput) {
  const { fees, ...rest } = input;
  return {
    ...rest,
    ...(fees ? { fees: fees.map((fee) => ({ actType: fee.actType, amount: xof(fee.amount) })) } : {}),
  };
}

/** Référencer un partenaire : statut « à vérifier » jusqu'à la vérification. */
export const createPartner = (input: PartnerInput, key: string): Promise<Partner> =>
  send(partnerSchema, 'post', path('partners'), inputBody(input), key);

export type PartnerUpdate =
  { input: PartnerInput } | { status: 'active' | 'suspended'; statusReason?: string };

/** Modifier la fiche, activer (après vérification) ou suspendre (motif). */
export function updatePartner(id: string, update: PartnerUpdate): Promise<Partner> {
  const body = 'input' in update ? { input: inputBody(update.input) } : update;
  return send(partnerSchema, 'put', path('partners', id), body);
}
