import { fireEvent, render, screen, within } from '@testing-library/react';
import { session } from '@/lib/api';
import { errorBody, type GatewayCall, stubGateway, xof } from '@/lib/api/gateway.test-utils';
import { sessionBody } from '@/lib/api/session.test-utils';
import {
  adminCase,
  CASE_ID,
  DEBTOR_ID,
  journalPage,
  plan,
  recoveryCase,
} from '@/features/recovery/case-fixtures.test-utils';
import { ADMIN, uuid } from '@/features/recovery/fixtures.test-utils';
import { caseDocument, provision } from '@/features/recovery/litigation-fixtures.test-utils';
import { CaseDetail } from './case-detail';

afterEach(() => vi.unstubAllGlobals());

const ok = (body: unknown) => ({ status: 200, body });
const CASE = `${ADMIN}/cases/${CASE_ID}`;
const LINK = 'https://stockage.test/ksp-files/piece?signature=test';

function gateway(routes: Record<string, unknown>, detail: unknown = adminCase()) {
  return stubGateway({
    [`GET ${CASE}`]: ok(detail),
    [`GET ${CASE}/journal`]: ok(journalPage([])),
    ...(routes as Record<string, { status: number; body: unknown }>),
  });
}

function open(button: string, title: string) {
  fireEvent.click(screen.getByRole('button', { name: button }));
  return screen.getByRole('dialog', { name: title });
}

const fill = (dialog: HTMLElement, values: Record<string, string>) => {
  for (const [label, value] of Object.entries(values)) {
    fireEvent.change(within(dialog).getByLabelText(label), { target: { value } });
  }
};

const posts = (calls: GatewayCall[], suffix: string) =>
  calls.filter((call) => call.method === 'POST' && call.path.endsWith(suffix));

describe('clôture et journal de preuve (superviseur)', () => {
  beforeEach(() => session.set(sessionBody(['recovery_supervisor'])));

  it('clôture : motifs du back-office, refus métier lisible, puis réussite', async () => {
    const { calls } = gateway({
      [`POST ${CASE}/close`]: [
        {
          status: 422,
          body: errorBody('RECOVERY_INVALID_TRANSITION', 'La date de prescription n’est pas atteinte'),
        },
        ok(recoveryCase({ status: 'closed' })),
      ],
    });
    render(<CaseDetail id={CASE_ID} />);
    await screen.findByRole('heading', { name: 'Clôture et journal de preuve' });
    const dialog = open('Clôturer le dossier', 'Clôturer le dossier');
    const reasons = within(dialog)
      .getAllByRole('option')
      .map((option) => option.textContent);
    expect(reasons).toEqual(['Abandon par le créancier', 'Irrécouvrable', 'Prescrit']);
    fill(dialog, { 'Motif de clôture': 'prescribed' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Clôturer le dossier' }));
    expect(await within(dialog).findByText('La date de prescription n’est pas atteinte')).toBeInTheDocument();
    fill(dialog, { 'Motif de clôture': 'unrecoverable', 'Note (facultatif)': 'Six mois sans contact.' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Clôturer le dossier' }));
    expect(await screen.findByText('Dossier clôturé.')).toBeInTheDocument();
    expect(posts(calls, '/close').at(-1)?.body).toEqual({
      reason: 'unrecoverable',
      note: 'Six mois sans contact.',
    });
  });

  it('export du journal : idempotent, puis lien signé demandé sur action explicite', async () => {
    const documentId = uuid('d901');
    const { calls } = gateway({
      [`POST ${CASE}/journal/export`]: ok({ documentId }),
      [`GET ${CASE}/documents/${documentId}/download-url`]: ok({
        url: LINK,
        expiresAt: '2099-01-01T10:00:00Z',
      }),
    });
    render(<CaseDetail id={CASE_ID} />);
    await screen.findByRole('heading', { name: 'Clôture et journal de preuve' });
    const dialog = open('Exporter le journal de preuve', 'Exporter le journal de preuve');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Exporter le journal de preuve' }));
    expect(await screen.findByText(/Journal de preuve exporté/)).toBeInTheDocument();
    expect(posts(calls, '/journal/export')[0]?.headers['Idempotency-Key']).toBeTruthy();
    expect(calls.some((call) => call.path.endsWith('/download-url'))).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Ouvrir le journal de preuve exporté' }));
    const link = await screen.findByRole('link', { name: 'Ouvrir le journal de preuve exporté' });
    expect(link).toHaveAttribute('href', LINK);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });
});

describe('pièces du dossier', () => {
  it('lien signé seulement au clic ; le juriste montre la pièce au partenaire', async () => {
    session.set(sessionBody(['legal_officer']));
    const piece = caseDocument();
    const { calls } = gateway(
      {
        [`GET ${CASE}/documents/${piece.id}/download-url`]: ok({
          url: LINK,
          expiresAt: '2099-01-01T10:00:00Z',
        }),
        [`POST ${CASE}/documents/${piece.id}/partner-visibility`]: ok({ ...piece, visibleToPartner: true }),
      },
      adminCase({ documents: [piece] }),
    );
    render(<CaseDetail id={CASE_ID} />);
    await screen.findByRole('heading', { name: 'Pièces du dossier' });
    expect(calls.some((call) => call.path.endsWith('/download-url'))).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Obtenir le lien de Facture TEST' }));
    expect(await screen.findByRole('link', { name: 'Ouvrir Facture TEST' })).toHaveAttribute('href', LINK);
    const dialog = open('Montrer au partenaire : Facture TEST', 'Montrer la pièce au partenaire');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Montrer au partenaire' }));
    expect(await screen.findByText('« Facture TEST » est montrée au partenaire.')).toBeInTheDocument();
    expect(posts(calls, '/partner-visibility')[0]?.body).toEqual({ visible: true });
  });

  it('finance : lecture des pièces, sans geste sur leur visibilité', async () => {
    session.set(sessionBody(['finance_officer']));
    gateway({}, adminCase({ documents: [caseDocument()] }));
    render(<CaseDetail id={CASE_ID} />);
    expect(
      await screen.findByRole('button', { name: 'Obtenir le lien de Facture TEST' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /au partenaire/ })).not.toBeInTheDocument();
  });
});

describe('reste des provisions (finance)', () => {
  it('jamais plus que le reste ; corps du contrat et clé d’idempotence', async () => {
    session.set(sessionBody(['finance_officer']));
    const closed = adminCase({ status: 'closed', stage: 'bailiff', provisions: [provision()] });
    const { calls } = gateway(
      {
        [`POST ${CASE}/provision-refunds`]: ok({
          refund: { id: uuid('a701'), amount: xof(5000), reference: 'VIR-TEST-1', refundedOn: '2026-12-09' },
          provisions: [provision({ refunded: xof(5000), status: 'refunded' })],
          remainder: xof(0),
        }),
      },
      closed,
    );
    render(<CaseDetail id={CASE_ID} />);
    expect(await screen.findByText(/Reste à rendre au créancier : 5\s000/)).toBeInTheDocument();
    const dialog = open(
      'Enregistrer le remboursement du reste',
      'Enregistrer le remboursement du reste des provisions',
    );
    fill(dialog, { 'Montant rendu (F CFA)': '6000' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
    expect(await within(dialog).findByText('Jamais plus que le reste des provisions.')).toBeInTheDocument();
    fill(dialog, {
      'Montant rendu (F CFA)': '5000',
      'Référence du virement ou du transfert': 'VIR-TEST-1',
      'Jour du remboursement': '2026-12-09',
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByText(/Remboursement enregistré/)).toBeInTheDocument();
    const call = posts(calls, '/provision-refunds')[0];
    expect(call?.body).toEqual({ amount: xof(5000), reference: 'VIR-TEST-1', refundedOn: '2026-12-09' });
    expect(call?.headers['Idempotency-Key']).toBeTruthy();
  });
});

describe('débiteur : proposition d’échéancier et lien personnel (chargé)', () => {
  beforeEach(() => session.set(sessionBody(['recovery_agent'])));

  it('refuse (motif montré au débiteur) puis contre-propose ; idempotent', async () => {
    const proposal = plan({ proposedBy: 'debtor', awaiting: 'agent' });
    const review = `${ADMIN}/payment-plans/${proposal.id}/review`;
    const { calls } = gateway(
      { [`POST ${review}`]: ok(plan({ status: 'rejected', awaiting: null })) },
      adminCase({ stage: 'payment_plan', currentPlan: proposal }),
    );
    render(<CaseDetail id={CASE_ID} />);
    expect(await screen.findByText('Proposition du débiteur à valider par le chargé')).toBeInTheDocument();
    const reject = open('Refuser la proposition', 'Refuser la proposition du débiteur');
    fireEvent.click(within(reject).getByRole('button', { name: 'Refuser la proposition' }));
    expect(await within(reject).findByText('Motif de 3 à 500 caractères.')).toBeInTheDocument();
    fill(reject, { 'Motif montré au débiteur': 'Premier versement trop faible.' });
    fireEvent.click(within(reject).getByRole('button', { name: 'Refuser la proposition' }));
    expect(await screen.findByText(/Proposition refusée/)).toBeInTheDocument();
    expect(posts(calls, '/review')[0]?.body).toEqual({
      decision: 'reject',
      reason: 'Premier versement trop faible.',
    });
    expect(posts(calls, '/review')[0]?.headers['Idempotency-Key']).toBeTruthy();

    const counter = open('Contre-proposer', 'Contre-proposer un échéancier au débiteur');
    fill(counter, {
      'Premier versement (F CFA)': '120000',
      'Date du premier versement': '2026-12-20',
      'Nombre d’échéances après le premier versement': '4',
    });
    fireEvent.click(within(counter).getByRole('button', { name: 'Contre-proposer' }));
    expect(await screen.findByText(/Contre-proposition envoyée/)).toBeInTheDocument();
    expect(posts(calls, '/review')[1]?.body).toEqual({
      decision: 'counter_propose',
      terms: {
        firstAmount: xof(120000),
        firstDueDate: '2026-12-20',
        rhythm: 'monthly',
        installmentsCount: 4,
      },
    });
  });

  it('remplace le lien personnel du débiteur après une confirmation forte', async () => {
    const { calls } = gateway({
      [`POST ${CASE}/debtor-link-renewals`]: ok({
        debtorId: DEBTOR_ID,
        renewedAt: '2026-12-10T09:00:00Z',
        previousRevoked: true,
      }),
    });
    render(<CaseDetail id={CASE_ID} />);
    const dialog = open(
      (
        await screen.findByRole('button', { name: 'Remplacer le lien personnel de Débiteur TEST SARL' })
      ).getAttribute('aria-label') ?? '',
      'Remplacer le lien personnel du débiteur',
    );
    fill(dialog, { 'Raison du remplacement (facultatif)': 'Lien transféré par erreur.' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Remplacer le lien personnel' }));
    expect(await within(dialog).findByText('Saisissez REMPLACER pour confirmer.')).toBeInTheDocument();
    expect(posts(calls, '/debtor-link-renewals')).toHaveLength(0);
    fill(dialog, { 'Pour confirmer, saisissez REMPLACER': 'remplacer' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Remplacer le lien personnel' }));
    expect(await screen.findByText(/l’ancien est révoqué/)).toBeInTheDocument();
    expect(posts(calls, '/debtor-link-renewals')[0]?.body).toEqual({
      debtorId: DEBTOR_ID,
      reason: 'Lien transféré par erreur.',
    });
  });
});
