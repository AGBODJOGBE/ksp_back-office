import * as z from 'zod/mini';
import { actorSchema, moneySchema } from './schemas';

/*
 * Contentieux et pièces d'un dossier (contrat `ksp-api.v1.yaml` : `RecoveryFormalNotice`,
 * `RecoveryFeeQuote`, `RecoveryPartnerAssignment`, `RecoveryProvision`, `RecoveryCaseDocument`,
 * `RecoveryDownloadUrl`…), champ par champ pour ce que lit la fiche ; un champ ajouté est ignoré.
 * Référentiel des partenaires : `partner-schemas.ts`.
 */

const nullableString = z.nullable(z.string());

export const DELIVERY_METHODS = ['hand_delivery', 'registered_mail', 'bailiff', 'email'] as const;
export const PAID_STAGES = ['bailiff', 'litigation'] as const;
export const PARTNER_KINDS = ['bailiff', 'lawyer'] as const;
export const DOCUMENT_KINDS = [
  'evidence',
  'mandate',
  'payment_plan',
  'formal_notice',
  'notice_delivery_proof',
  'settlement_certificate',
  'fee_quote',
  'legal_act',
  'evidence_log',
  'receipt',
  'statement',
  'dispute_evidence',
] as const;
export const LEGAL_ACT_TYPES = [
  'summons_to_pay',
  'service',
  'conservatory_measure',
  'seizure',
  'injunction_request',
  'injunction_order',
  'hearing',
  'judgment',
  'enforcement',
  'insolvency_report',
  'other',
] as const;
/** Motifs de clôture du contrat (`RecoveryCloseCaseRequest`, `RecoveryClosure`). */
export const CLOSURE_REASONS = [
  'paid',
  'settlement_executed',
  'dispute_upheld',
  'abandoned_by_creditor',
  'unrecoverable',
  'prescribed',
] as const;

export type DeliveryMethod = (typeof DELIVERY_METHODS)[number];
export type PaidStage = (typeof PAID_STAGES)[number];
export type PartnerKind = (typeof PARTNER_KINDS)[number];
export type ClosureReason = (typeof CLOSURE_REASONS)[number];

/** `RecoveryFormalNotice` : mise en demeure émise, puis remise au débiteur. */
export const formalNoticeSchema = z.object({
  id: z.string(),
  documentId: z.string(),
  status: z.enum(['issued', 'delivered']),
  signedBy: actorSchema,
  issuedAt: z.string(),
  deliveryMethod: z.nullable(z.enum(DELIVERY_METHODS)),
  deliveredAt: nullableString,
  proofFileId: nullableString,
  deadlineAt: nullableString,
});
export type FormalNotice = z.infer<typeof formalNoticeSchema>;

/** `RecoveryPartnerRef`. */
export const partnerRefSchema = z.object({
  id: z.string(),
  kind: z.enum(PARTNER_KINDS),
  name: z.string(),
  office: nullableString,
});

/** `RecoveryFeeQuote` : devis d'une étape payante soumis au créancier, avec la provision demandée. */
export const feeQuoteSchema = z.object({
  id: z.string(),
  stage: z.enum(PAID_STAGES),
  partner: partnerRefSchema,
  lines: z.array(z.object({ label: z.string(), amount: moneySchema })),
  total: moneySchema,
  provision: moneySchema,
  documentId: nullableString,
  validUntil: z.string(),
});
export type FeeQuote = z.infer<typeof feeQuoteSchema>;

const legalActSchema = z.object({
  id: z.string(),
  type: z.enum(LEGAL_ACT_TYPES),
  actDate: z.string(),
  cost: moneySchema,
  fileId: nullableString,
  note: nullableString,
  recordedAt: z.string(),
  nextStepDate: nullableString,
});

/** `RecoveryPartnerAssignment` : mission confiée à un huissier ou un avocat. */
export const partnerAssignmentSchema = z.object({
  id: z.string(),
  partner: partnerRefSchema,
  status: z.enum(['active', 'withdrawn', 'completed']),
  assignedAt: z.string(),
  withdrawnAt: nullableString,
  withdrawalReason: nullableString,
  acts: z.array(legalActSchema),
  lastUpdateAt: nullableString,
});
export type PartnerAssignment = z.infer<typeof partnerAssignmentSchema>;

/** `RecoveryProvision` : provision payée par le créancier, consommée par les actes, reste rendu. */
export const provisionSchema = z.object({
  id: z.string(),
  feeQuoteId: z.string(),
  amount: moneySchema,
  used: moneySchema,
  status: z.enum(['paid', 'settled', 'refunded']),
  paidAt: z.string(),
  refunded: moneySchema,
});
export type Provision = z.infer<typeof provisionSchema>;

/** `RecoveryCaseDocument` : pièce du dossier ; montrée au partenaire pièce par pièce. */
export const caseDocumentSchema = z.object({
  id: z.string(),
  kind: z.enum(DOCUMENT_KINDS),
  fileId: nullableString,
  documentId: nullableString,
  label: z.string(),
  addedBy: actorSchema,
  addedAt: z.string(),
  visibleToDebtor: z.boolean(),
  visibleToPartner: z.boolean(),
});
export type CaseDocument = z.infer<typeof caseDocumentSchema>;

/** `RecoveryClosure`. */
export const closureSchema = z.object({
  reason: z.enum(CLOSURE_REASONS),
  note: nullableString,
  closedAt: z.string(),
  closedBy: actorSchema,
  settlementCertificateDocumentId: nullableString,
});

/** `RecoveryDownloadUrl` : adresse de lecture signée, de courte durée. */
export const downloadUrlSchema = z.object({ url: z.string(), expiresAt: z.string() });
export type DownloadUrl = z.infer<typeof downloadUrlSchema>;

/** `RecoveryEscalationRequested` : le devis et la décision ouverte chez le créancier (champs lus). */
export const escalationRequestedSchema = z.object({
  feeQuote: feeQuoteSchema,
  decision: z.object({ id: z.string(), status: z.string(), expiresAt: z.string() }),
});

/** `RecoveryJournalExport` : document du journal de preuve produit (lu ensuite par son adresse). */
export const journalExportSchema = z.object({ documentId: z.string() });

/** `RecoveryProvisionRefundRecorded` (champs lus). */
export const provisionRefundRecordedSchema = z.object({
  refund: z.object({ id: z.string(), amount: moneySchema, reference: z.string(), refundedOn: z.string() }),
  provisions: z.array(provisionSchema),
  remainder: moneySchema,
});

/** `RecoveryDebtorLinkRenewal`. */
export const linkRenewalSchema = z.object({
  debtorId: z.string(),
  renewedAt: z.string(),
  previousRevoked: z.boolean(),
});
