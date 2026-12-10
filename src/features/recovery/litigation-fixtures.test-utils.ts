import { xof } from '@/lib/api/gateway.test-utils';
import { CASE_ID } from './case-fixtures.test-utils';
import { OTHER, staff, uuid } from './fixtures.test-utils';

/*
 * Contentieux, pièces et partenaires TEST au format du contrat `ksp-api.v1.yaml`
 * (`RecoveryFormalNotice`, `RecoveryFeeQuote`, `RecoveryPartnerAssignment`, `RecoveryProvision`,
 * `RecoveryCaseDocument`, `RecoveryPartner`) : aucune donnée réelle.
 */

export const PARTNER_ID = uuid('f001');
export const NOTICE_ID = uuid('a101');

export const notice = (overrides: Record<string, unknown> = {}) => ({
  id: NOTICE_ID,
  documentId: uuid('d101'),
  status: 'issued',
  signedBy: staff(OTHER, 'Juriste TEST'),
  issuedAt: '2026-12-01T09:00:00Z',
  deliveryMethod: null,
  deliveredAt: null,
  proofFileId: null,
  deadlineAt: null,
  ...overrides,
});

const partnerRef = { id: PARTNER_ID, kind: 'bailiff', name: 'Étude TEST Huissier', office: null };

export const feeQuote = (overrides: Record<string, unknown> = {}) => ({
  id: uuid('a201'),
  stage: 'bailiff',
  partner: partnerRef,
  lines: [{ label: 'Commandement de payer', amount: xof(25000) }],
  total: xof(25000),
  provision: xof(25000),
  documentId: null,
  validUntil: '2026-12-31T22:59:00Z',
  ...overrides,
});

export const assignment = (overrides: Record<string, unknown> = {}) => ({
  id: uuid('a301'),
  caseId: CASE_ID,
  caseNumber: 'RC-2026-0001',
  partner: partnerRef,
  status: 'active',
  assignedAt: '2026-12-05T09:00:00Z',
  withdrawnAt: null,
  withdrawalReason: null,
  acts: [
    {
      id: uuid('a311'),
      type: 'summons_to_pay',
      actDate: '2026-12-08',
      cost: xof(20000),
      fileId: null,
      note: null,
      recordedAt: '2026-12-08T10:00:00Z',
      nextStepDate: null,
    },
  ],
  lastUpdateAt: '2026-12-08T10:00:00Z',
  debtorName: null,
  amountDue: null,
  ...overrides,
});

export const provision = (overrides: Record<string, unknown> = {}) => ({
  id: uuid('a401'),
  feeQuoteId: uuid('a201'),
  amount: xof(25000),
  used: xof(20000),
  status: 'paid',
  paidAt: '2026-12-04T09:00:00Z',
  refunded: xof(0),
  ...overrides,
});

export const caseDocument = (overrides: Record<string, unknown> = {}) => ({
  id: uuid('a501'),
  kind: 'evidence',
  fileId: uuid('a511'),
  documentId: null,
  label: 'Facture TEST',
  claimIds: [],
  addedBy: { type: 'creditor', userId: null, displayName: 'SARL TEST Créances' },
  addedAt: '2026-11-02T08:00:00Z',
  visibleToDebtor: true,
  visibleToPartner: false,
  ...overrides,
});

export const partner = (overrides: Record<string, unknown> = {}) => ({
  id: PARTNER_ID,
  kind: 'bailiff',
  name: 'Étude TEST Huissier',
  office: 'Étude TEST',
  communeKeys: ['cotonou'],
  phones: ['+2290197000045'],
  email: null,
  userId: null,
  fees: [{ actType: 'summons_to_pay', amount: xof(25000) }],
  status: 'active',
  verificationFileId: null,
  verifiedBy: staff(OTHER, 'Juriste TEST'),
  verifiedAt: '2026-11-20T09:00:00Z',
  averageDelayDays: 12,
  successRateBps: 4500,
  openAssignments: 3,
  createdAt: '2026-11-15T09:00:00Z',
  ...overrides,
});
