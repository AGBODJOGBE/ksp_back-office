import * as z from 'zod/mini';
import { path, read, send, xof } from './api';
import { type Case, caseSchema, type PaymentPlan, paymentPlanSchema, type PlanRhythm } from './case-schemas';
import {
  type CaseDocument,
  caseDocumentSchema,
  type ClosureReason,
  type DeliveryMethod,
  type DownloadUrl,
  downloadUrlSchema,
  escalationRequestedSchema,
  type FormalNotice,
  formalNoticeSchema,
  journalExportSchema,
  linkRenewalSchema,
  type PaidStage,
  type PartnerAssignment,
  partnerAssignmentSchema,
  provisionRefundRecordedSchema,
} from './litigation-schemas';
import { partnerSchema } from './partner-schemas';

/*
 * Contentieux et compléments d'un dossier (routes `/api/v1/admin/recovery/cases/{id}/…` et
 * `/payment-plans/{id}/review`). Les routes qui prévoient `Idempotency-Key` la reçoivent de l'écran
 * (clé gardée tant que l'issue est inconnue) ; les autres n'en envoient pas.
 */

/** Émettre la mise en demeure (juriste) ; délai laissé au débiteur après réception, 8 à 60 jours. */
export const issueNotice = (
  id: string,
  deadlineDays: number | undefined,
  key: string,
): Promise<FormalNotice> =>
  send(formalNoticeSchema, 'post', path('cases', id, 'notices'), deadlineDays ? { deadlineDays } : {}, key);

export interface DeliveryInput {
  deliveryMethod: DeliveryMethod;
  deliveredAt: string;
  proofFileId: string;
}

/** Enregistrer la remise de la mise en demeure (décharge, accusé de réception, acte d'huissier). */
export const recordDelivery = (id: string, noticeId: string, body: DeliveryInput): Promise<FormalNotice> =>
  send(formalNoticeSchema, 'post', path('cases', id, 'notices', noticeId, 'delivery'), body);

export interface EscalationInput {
  stage: PaidStage;
  partnerId: string;
  lines: { label: string; amount: number }[];
  validUntil: string;
  note?: string;
}

/** Proposer l'huissier ou le judiciaire au créancier : devis et provision soumis à son accord. */
export function requestEscalation(id: string, input: EscalationInput, key: string) {
  const { lines, note, ...rest } = input;
  const body = {
    ...rest,
    lines: lines.map((line) => ({ label: line.label, amount: xof(line.amount) })),
    ...(note ? { note } : {}),
  };
  return send(escalationRequestedSchema, 'post', path('cases', id, 'escalations'), body, key);
}

/** `RecoveryPartnerSuggestions` : partenaires du ressort du débiteur, classés par le service. */
export const partnerSuggestionsSchema = z.object({
  suggestions: z.array(z.object({ partner: partnerSchema, rank: z.int(), coversDebtorArea: z.boolean() })),
});
export type PartnerSuggestions = z.infer<typeof partnerSuggestionsSchema>;

export const getPartnerSuggestions = (id: string): Promise<PartnerSuggestions> =>
  read(partnerSuggestionsSchema, path('cases', id, 'partner-suggestions'));

/** Assigner un huissier ou un avocat, après l'accord du créancier sur le devis. */
export const assignPartner = (id: string, partnerId: string, note: string): Promise<PartnerAssignment> =>
  send(partnerAssignmentSchema, 'post', path('cases', id, 'partner'), {
    partnerId,
    ...(note ? { note } : {}),
  });

/** Retirer le dossier au partenaire (motif obligatoire, l'historique reste). */
export const withdrawPartner = (id: string, assignmentId: string, reason: string) =>
  send(partnerAssignmentSchema, 'post', path('cases', id, 'partner-assignments', assignmentId, 'withdraw'), {
    reason,
  });

/** Montrer (true) ou cacher (false) une pièce au partenaire assigné. */
export const setPartnerVisibility = (
  id: string,
  documentId: string,
  visible: boolean,
): Promise<CaseDocument> =>
  send(caseDocumentSchema, 'post', path('cases', id, 'documents', documentId, 'partner-visibility'), {
    visible,
  });

/** Adresse de lecture d'une pièce (de courte durée, chaque lecture est tracée). */
export const getDocumentUrl = (id: string, documentId: string): Promise<DownloadUrl> =>
  read(downloadUrlSchema, path('cases', id, 'documents', documentId, 'download-url'));

export interface CloseInput {
  reason: ClosureReason;
  note?: string;
  proofFileId?: string;
}

/** Clôturer un dossier (R-PR-10). */
export const closeCase = (id: string, body: CloseInput): Promise<Case> =>
  send(caseSchema, 'post', path('cases', id, 'close'), body);

/** Exporter le journal de preuve : renvoie le document produit, lu ensuite par son adresse. */
export const exportJournal = (id: string, key: string) =>
  send(journalExportSchema, 'post', path('cases', id, 'journal', 'export'), undefined, key);

export interface ProvisionRefundInput {
  amount: number;
  reference: string;
  refundedOn: string;
  note?: string;
}

/** Remboursement du reste des provisions, fait à la main par la finance (dossier clos). */
export function recordProvisionRefund(id: string, input: ProvisionRefundInput, key: string) {
  const { amount, ...rest } = input;
  return send(
    provisionRefundRecordedSchema,
    'post',
    path('cases', id, 'provision-refunds'),
    { ...rest, amount: xof(amount) },
    key,
  );
}

/** Remplacer le lien personnel du débiteur : l'ancien est révoqué avec ses sessions. */
export const renewDebtorLink = (id: string, debtorId: string, reason: string) =>
  send(linkRenewalSchema, 'post', path('cases', id, 'debtor-link-renewals'), {
    debtorId,
    ...(reason ? { reason } : {}),
  });

export type PlanReview =
  | { decision: 'approve'; note?: string }
  | { decision: 'reject'; reason: string; note?: string }
  | {
      decision: 'counter_propose';
      terms: { firstAmount: number; firstDueDate: string; rhythm: PlanRhythm; installmentsCount: number };
      note?: string;
    };

/** Répondre à une proposition d'échéancier du débiteur : valider, refuser (motif), contre-proposer. */
export function reviewDebtorPlan(planId: string, review: PlanReview, key: string): Promise<PaymentPlan> {
  const body =
    review.decision === 'counter_propose'
      ? { ...review, terms: { ...review.terms, firstAmount: xof(review.terms.firstAmount) } }
      : review;
  return send(paymentPlanSchema, 'post', path('payment-plans', planId, 'review'), body, key);
}
