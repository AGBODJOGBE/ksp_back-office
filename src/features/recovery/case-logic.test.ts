import { recoveryAccess } from './access';
import { caseSteps, estimatePlan, nextLitigationAction, readCaseFilters, stageTargets } from './case-logic';
import { recoveryCase } from './case-fixtures.test-utils';
import { feeQuote, notice as rawNotice } from './litigation-fixtures.test-utils';
import { feeQuoteSchema, formalNoticeSchema } from './litigation-schemas';
import { type Case, caseSchema } from './case-schemas';
import { uuid } from './fixtures.test-utils';
import { recoveryPaths } from './paths';

const params = (search: string) => new URLSearchParams(search);
const scale = recoveryCase().planScale as Parameters<typeof estimatePlan>[1];

describe('file des dossiers : filtres lus dans l’adresse', () => {
  it('traduit les paramètres en français vers les noms du contrat', () => {
    const agent = uuid('9e01');
    expect(
      readCaseFilters(
        params(
          `statut=under_review&etape=amicable&offre=b2c&charge=${agent}&commune=cotonou&inactifs=7&prescription=true`,
        ),
      ),
    ).toEqual({
      status: 'under_review',
      stage: 'amicable',
      kind: 'b2c',
      agentId: agent,
      communeKey: 'cotonou',
      idleDays: 7,
      prescriptionNear: true,
    });
  });

  it('ignore les valeurs hors contrat', () => {
    expect(
      readCaseFilters(params('statut=ouvert&etape=x&charge=abc&inactifs=400&prescription=oui&recherche=ab')),
    ).toEqual({});
    expect(readCaseFilters(params('inactifs=0'))).toEqual({});
  });

  it('les raccourcis du tableau de bord sont relus à l’identique', () => {
    const link = recoveryPaths.casesWith({ idleDays: 7, prescriptionNear: true });
    expect(readCaseFilters(params(link.split('?')[1] ?? ''))).toEqual({
      idleDays: 7,
      prescriptionNear: true,
    });
  });
});

describe('étapes de la fiche', () => {
  const step = (status: Case['status'], stage: Case['stage'], feeQuotes: Case['feeQuotes'] = []) => ({
    status,
    stage,
    feeQuotes,
  });

  it('recevabilité en cours tant que le dossier est à l’examen', () => {
    expect(caseSteps(step('under_review', null))).toMatchObject({ review: 'current', notice: 'upcoming' });
    expect(caseSteps(step('awaiting_fee', null)).review).toBe('upcoming');
  });

  it('ordre du métier : amiable, mise en demeure, escalade, partenaire, clôture', () => {
    expect(caseSteps(step('active', 'payment_plan'))).toEqual({
      review: 'done',
      notice: 'done',
      payment_plan: 'current',
      amicable: 'upcoming',
      formal_notice: 'upcoming',
      escalation: 'upcoming',
      partner: 'upcoming',
      closure: 'upcoming',
    });
    expect(caseSteps(step('active', 'formal_notice')).formal_notice).toBe('current');
    const quoted = caseSteps(step('active', 'formal_notice', [feeQuoteSchema.parse(feeQuote())]));
    expect(quoted).toMatchObject({ formal_notice: 'done', escalation: 'current', partner: 'upcoming' });
    expect(caseSteps(step('active', 'bailiff'))).toMatchObject({ escalation: 'done', partner: 'current' });
  });

  it('dossier clos : étapes atteintes faites, les autres sans objet, clôture faite', () => {
    expect(caseSteps(step('closed', 'amicable'))).toMatchObject({
      amicable: 'done',
      formal_notice: 'skipped',
      partner: 'skipped',
      closure: 'done',
    });
  });

  it('changement d’étape : vers l’avant seulement, jusqu’à la mise en demeure', () => {
    expect(stageTargets({ status: 'active', stage: 'notice' })).toEqual(['payment_plan', 'amicable']);
    expect(stageTargets({ status: 'active', stage: 'payment_plan' })).toEqual(['amicable']);
    expect(stageTargets({ status: 'active', stage: 'amicable' })).toEqual(['formal_notice']);
    expect(stageTargets({ status: 'active', stage: 'formal_notice' })).toEqual([]);
    expect(stageTargets({ status: 'suspended', stage: 'notice' })).toEqual([]);
  });
});

describe('action suivante du contentieux', () => {
  const notice = (overrides: Record<string, unknown> = {}) => formalNoticeSchema.parse(rawNotice(overrides));
  const now = new Date('2026-12-10T10:00:00Z');
  const base = {
    status: 'active' as Case['status'],
    stage: 'formal_notice' as Case['stage'],
    notices: [] as Case['notices'],
    partnerAssignment: null as Case['partnerAssignment'],
    nextDeadline: null as Case['nextDeadline'],
  };

  it('de la relance amiable à la mise en demeure, puis sa remise et son délai', () => {
    expect(nextLitigationAction({ ...base, stage: 'amicable' }, now)?.action).toBe('to_formal_notice');
    expect(nextLitigationAction(base, now)?.action).toBe('issue_notice');
    expect(nextLitigationAction({ ...base, notices: [notice()] }, now)?.action).toBe('record_delivery');
    const delivered = notice({ status: 'delivered', deadlineAt: '2026-12-20T10:00:00Z' });
    expect(nextLitigationAction({ ...base, notices: [delivered] }, now)).toEqual({
      action: 'wait_notice',
      at: '2026-12-20T10:00:00Z',
    });
    const expired = notice({ status: 'delivered', deadlineAt: '2026-12-01T10:00:00Z' });
    expect(nextLitigationAction({ ...base, notices: [expired] }, now)?.action).toBe('escalate_bailiff');
  });

  it('décision du créancier attendue, partenaire, clôture ; rien avant le contentieux', () => {
    const waiting = { kind: 'creditor_decision' as const, dueAt: '2026-12-24T10:00:00Z' };
    expect(nextLitigationAction({ ...base, nextDeadline: waiting }, now)?.action).toBe('wait_creditor');
    expect(nextLitigationAction({ ...base, stage: 'bailiff' }, now)?.action).toBe('assign_partner');
    expect(nextLitigationAction({ ...base, stage: 'litigation' }, now)?.action).toBe('assign_partner');
    expect(nextLitigationAction({ ...base, status: 'closed' }, now)?.action).toBe('closed');
    expect(nextLitigationAction({ ...base, stage: 'notice' }, now)).toBeNull();
    expect(nextLitigationAction({ ...base, status: 'suspended' }, now)).toBeNull();
  });
});

describe('estimation d’un échéancier (indicative)', () => {
  const today = '2026-11-25';

  it('dans le barème : reste, échéance arrondie à l’unité supérieure, dernière échéance', () => {
    const estimate = estimatePlan(
      400000,
      scale,
      { firstAmount: 100000, firstDueDate: '2026-11-30', rhythm: 'monthly', installmentsCount: 3 },
      today,
    );
    expect(estimate).toMatchObject({
      rest: 300000,
      installment: 100000,
      lastDueDate: '2027-02-28',
      issues: [],
    });
  });

  it('hors barème : premier versement, échéance minimale et durée signalés', () => {
    const estimate = estimatePlan(
      400000,
      scale,
      { firstAmount: 10000, firstDueDate: '2026-12-20', rhythm: 'weekly', installmentsCount: 52 },
      today,
    );
    expect(estimate.firstMinimum).toBe(40000);
    expect(estimate.installment).toBe(7500);
    expect(estimate.issues).toEqual(['first_payment', 'installment_minimum', 'duration']);
  });
});

describe('fiche et droits', () => {
  it('le schéma relit un dossier du contrat (champs non lus ignorés)', () => {
    const parsed = caseSchema.parse(recoveryCase());
    expect(parsed.amounts.due.amount).toBe(400000);
    expect('priorEffort' in parsed).toBe(false);
  });

  it('actions réservées aux rôles du contrat', () => {
    expect(recoveryAccess(['recovery_agent'])).toMatchObject({
      work: true,
      assess: false,
      stage: false,
      disputes: false,
    });
    expect(recoveryAccess(['recovery_supervisor'])).toMatchObject({
      assess: true,
      stage: true,
      disputes: false,
    });
    expect(recoveryAccess(['legal_officer'])).toMatchObject({
      assess: false,
      stage: true,
      disputes: true,
      litigation: true,
      close: false,
      journalExport: true,
      debtorRelations: false,
      partnersManage: true,
    });
    expect(recoveryAccess(['finance_officer'])).toMatchObject({
      work: false,
      offlinePayments: true,
      cases: true,
      documents: true,
      provisionRefunds: true,
      litigation: false,
      partnersRead: false,
    });
    expect(recoveryAccess(['recovery_agent'])).toMatchObject({
      debtorRelations: true,
      documents: true,
      litigation: false,
      close: false,
      journalExport: false,
      partnersRead: false,
    });
    expect(recoveryAccess(['recovery_supervisor'])).toMatchObject({
      close: true,
      journalExport: true,
      partnersRead: true,
      partnersManage: false,
    });
  });
});
