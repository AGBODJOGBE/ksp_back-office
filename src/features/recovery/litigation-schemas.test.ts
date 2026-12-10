import { xof } from '@/lib/api/gateway.test-utils';
import { offlinePayment, plan, recoveryCase } from './case-fixtures.test-utils';
import { adminCaseSchema, caseSchema, paymentPlanSchema } from './case-schemas';
import { OTHER, staff, uuid } from './fixtures.test-utils';
import { parseFeeLines, provisionRemainder } from './litigation-logic';
import {
  assignment,
  caseDocument,
  feeQuote,
  notice,
  partner,
  provision,
} from './litigation-fixtures.test-utils';
import { CLOSURE_REASONS, DOCUMENT_KINDS, LEGAL_ACT_TYPES, provisionSchema } from './litigation-schemas';
import { offlinePaymentSchema } from './offline-schemas';
import { partnerPageSchema } from './partner-schemas';
import { CASE_STAGES } from './schemas';

/** Dossier au contentieux, toutes les parties lues par la fiche remplies. */
const litigationCase = (overrides: Record<string, unknown> = {}) =>
  recoveryCase({
    stage: 'litigation',
    notices: [
      notice({ status: 'delivered', deliveryMethod: 'bailiff', deliveredAt: '2026-12-02T09:00:00Z' }),
    ],
    feeQuotes: [feeQuote(), feeQuote({ id: uuid('a202'), stage: 'litigation' })],
    partnerAssignment: assignment(),
    provisions: [provision()],
    documents: DOCUMENT_KINDS.map((kind, index) => caseDocument({ id: uuid(`b5${index}`), kind })),
    ...overrides,
  });

describe('schémas du contentieux (contrat actuel)', () => {
  it('relit un dossier au contentieux : mise en demeure, devis, partenaire, provisions, pièces', () => {
    const parsed = caseSchema.parse(litigationCase());
    expect(parsed.notices[0]?.deliveryMethod).toBe('bailiff');
    expect(parsed.feeQuotes.map((quote) => quote.stage)).toEqual(['bailiff', 'litigation']);
    expect(parsed.partnerAssignment?.acts[0]?.type).toBe('summons_to_pay');
    expect(parsed.documents).toHaveLength(DOCUMENT_KINDS.length);
    expect(parsed.provisions[0]?.refunded.amount).toBe(0);
  });

  it('toutes les étapes, motifs de clôture et actes du contrat sont acceptés', () => {
    for (const stage of CASE_STAGES) expect(caseSchema.parse(recoveryCase({ stage })).stage).toBe(stage);
    for (const reason of CLOSURE_REASONS) {
      const closure = {
        reason,
        note: null,
        closedAt: '2026-12-09T10:00:00Z',
        closedBy: staff(OTHER, 'Superviseur TEST'),
        settlementCertificateDocumentId: reason === 'paid' ? uuid('d801') : null,
      };
      expect(caseSchema.parse(recoveryCase({ status: 'closed', closure })).closure?.reason).toBe(reason);
    }
    const acts = LEGAL_ACT_TYPES.map((type, index) => ({
      ...assignment().acts[0],
      id: uuid(`c3${index}`),
      type,
    }));
    const parsed = caseSchema.parse(litigationCase({ partnerAssignment: assignment({ acts }) }));
    expect(parsed.partnerAssignment?.acts).toHaveLength(LEGAL_ACT_TYPES.length);
  });

  it('échéancier : qui doit agir, contre-proposition et motif de refus (facultatifs au contrat)', () => {
    for (const awaiting of ['agent', 'supervisor', 'creditor', 'debtor_signature', null]) {
      expect(paymentPlanSchema.parse(plan({ awaiting })).awaiting).toBe(awaiting);
    }
    const counter = paymentPlanSchema.parse(plan({ counterProposalOf: uuid('b009'), rejectionReason: null }));
    expect(counter.counterProposalOf).toBe(uuid('b009'));
    expect(paymentPlanSchema.parse(plan()).awaiting).toBeUndefined();
  });

  it('paiement hors ligne d’un partenaire : date limite de son virement', () => {
    const parsed = offlinePaymentSchema.parse(
      offlinePayment({ source: 'partner', transferBy: '2026-12-17' }),
    );
    expect(parsed.transferBy).toBe('2026-12-17');
  });

  it('une valeur hors contrat reste refusée (« Réponse inattendue »)', () => {
    expect(() => caseSchema.parse(litigationCase({ notices: [notice({ status: 'lost' })] }))).toThrow();
    expect(() =>
      adminCaseSchema.parse({
        case: recoveryCase({ stage: 'auction' }),
        scoreFactors: [],
        injunctionEligible: false,
      }),
    ).toThrow();
    expect(() =>
      partnerPageSchema.parse({ partners: [partner({ kind: 'notary' })], nextCursor: null }),
    ).toThrow();
  });
});

describe('règles d’affichage du contentieux', () => {
  it('lignes d’un devis : « libellé ; montant », 1 à 30 lignes, montants entiers positifs', () => {
    expect(parseFeeLines('Commandement ; 25 000\n\nGreffe ; 5000')).toEqual([
      { label: 'Commandement', amount: 25000 },
      { label: 'Greffe', amount: 5000 },
    ]);
    expect(parseFeeLines('Commandement 25000')).toBeNull();
    expect(parseFeeLines('Commandement ; 0')).toBeNull();
    expect(parseFeeLines('Commandement ; 12,5')).toBeNull();
    expect(parseFeeLines('')).toBeNull();
    expect(parseFeeLines(Array.from({ length: 31 }, () => 'Acte ; 1').join('\n'))).toBeNull();
  });

  it('reste des provisions : payé moins consommé moins rendu, jamais négatif', () => {
    const rows = [
      provisionSchema.parse(provision()),
      provisionSchema.parse(provision({ id: uuid('a402'), used: xof(30000) })),
      provisionSchema.parse(
        provision({ id: uuid('a403'), amount: xof(10000), used: xof(0), refunded: xof(4000) }),
      ),
    ];
    expect(provisionRemainder(rows)).toBe(5000 + 0 + 6000);
  });
});
