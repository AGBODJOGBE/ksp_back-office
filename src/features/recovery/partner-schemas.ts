import * as z from 'zod/mini';
import { PARTNER_KINDS } from './litigation-schemas';
import { actorSchema, moneySchema } from './schemas';

/*
 * Référentiel des huissiers et avocats partenaires (contrat `ksp-api.v1.yaml` : `RecoveryPartner`,
 * `RecoveryPartnerPage`), champ par champ.
 */

const nullableString = z.nullable(z.string());

export const PARTNER_STATUSES = ['pending_verification', 'active', 'suspended'] as const;
export type PartnerStatus = (typeof PARTNER_STATUSES)[number];

/** `RecoveryPartnerFee` : convention d'honoraires (type d'acte, `hourly` ou `flat_case`). */
const partnerFeeSchema = z.object({ actType: z.string(), amount: moneySchema });

/** `RecoveryPartner`. */
export const partnerSchema = z.object({
  id: z.string(),
  kind: z.enum(PARTNER_KINDS),
  name: z.string(),
  office: nullableString,
  communeKeys: z.array(z.string()),
  phones: z.array(z.string()),
  email: nullableString,
  userId: nullableString,
  fees: z.array(partnerFeeSchema),
  status: z.enum(PARTNER_STATUSES),
  verificationFileId: nullableString,
  verifiedBy: z.nullable(actorSchema),
  verifiedAt: nullableString,
  averageDelayDays: z.nullable(z.int()),
  successRateBps: z.nullable(z.int()),
  openAssignments: z.int(),
  createdAt: z.string(),
});
export type Partner = z.infer<typeof partnerSchema>;

/** `RecoveryPartnerPage`. */
export const partnerPageSchema = z.object({
  partners: z.array(partnerSchema),
  nextCursor: nullableString,
});
