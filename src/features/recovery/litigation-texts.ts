import { names } from './texts';

/** Libellés du contentieux et des pièces (valeurs du contrat). Un code inconnu retombe sur sa valeur brute. */

export const deliveryMethodLabel = names({
  hand_delivery: 'Remise en main propre (décharge)',
  registered_mail: 'Lettre recommandée (accusé de réception)',
  bailiff: 'Signification par huissier',
  email: 'Courriel',
});

export const noticeStatusLabel = names({ issued: 'Émise, remise à enregistrer', delivered: 'Remise' });

export const partnerKindLabel = names({ bailiff: 'Huissier de justice', lawyer: 'Avocat' });

export const partnerStatusLabel = names({
  pending_verification: 'À vérifier',
  active: 'Actif',
  suspended: 'Suspendu',
});

export const assignmentStatusLabel = names({
  active: 'En cours',
  withdrawn: 'Retirée',
  completed: 'Terminée',
});

export const paidStageLabel = names({ bailiff: 'Huissier', litigation: 'Procédure judiciaire' });

export const provisionStatusLabel = names({
  paid: 'Payée',
  settled: 'Consommée',
  refunded: 'Reste rendu',
});

export const documentKindLabel = names({
  evidence: 'Justificatif',
  mandate: 'Mandat',
  payment_plan: 'Protocole d’échéancier',
  formal_notice: 'Mise en demeure',
  notice_delivery_proof: 'Preuve de remise',
  settlement_certificate: 'Attestation de solde',
  fee_quote: 'Devis',
  legal_act: 'Acte du partenaire',
  evidence_log: 'Journal de preuve',
  receipt: 'Reçu',
  statement: 'Relevé',
  dispute_evidence: 'Pièce de contestation',
});

export const legalActLabel = names({
  summons_to_pay: 'Commandement de payer',
  service: 'Signification',
  conservatory_measure: 'Mesure conservatoire',
  seizure: 'Saisie',
  injunction_request: 'Requête en injonction de payer',
  injunction_order: 'Ordonnance d’injonction de payer',
  hearing: 'Audience',
  judgment: 'Jugement',
  enforcement: 'Exécution forcée',
  insolvency_report: 'Constat d’insolvabilité',
  other: 'Autre acte',
});

export const planAwaitingLabel = names({
  agent: 'Proposition du débiteur à valider par le chargé',
  supervisor: 'Validation du superviseur attendue (hors barème)',
  creditor: 'Décision du créancier attendue',
  debtor_signature: 'Signature du débiteur attendue',
});
