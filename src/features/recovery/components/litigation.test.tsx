import { fireEvent, render, screen, within } from '@testing-library/react';
import { session } from '@/lib/api';
import { errorBody, type GatewayCall, stubGateway, xof } from '@/lib/api/gateway.test-utils';
import { sessionBody } from '@/lib/api/session.test-utils';
import { adminCase, CASE_ID, journalPage } from '@/features/recovery/case-fixtures.test-utils';
import { ADMIN, uuid } from '@/features/recovery/fixtures.test-utils';
import {
  assignment,
  feeQuote,
  notice,
  NOTICE_ID,
  partner,
  PARTNER_ID,
} from '@/features/recovery/litigation-fixtures.test-utils';
import { CaseDetail } from './case-detail';

afterEach(() => vi.unstubAllGlobals());

const ok = (body: unknown) => ({ status: 200, body });
const CASE = `${ADMIN}/cases/${CASE_ID}`;
const FILE_ID = uuid('f9f1');

function gateway(routes: Record<string, unknown>, detail: unknown) {
  return stubGateway({
    [`GET ${CASE}`]: ok(detail),
    [`GET ${CASE}/journal`]: ok(journalPage([])),
    ...(routes as Record<string, { status: number; body: unknown }>),
  });
}

/** Ouvre la boîte et renvoie-la. */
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

const suggestions = { suggestions: [{ partner: partner(), rank: 1, coversDebtorArea: true }] };

describe('contentieux du juriste', () => {
  beforeEach(() => session.set(sessionBody(['legal_officer'])));

  it('émet la mise en demeure : délai contrôlé, clé d’idempotence, fiche relue', async () => {
    const { calls } = gateway(
      { [`POST ${CASE}/notices`]: ok(notice()) },
      adminCase({ stage: 'formal_notice' }),
    );
    render(<CaseDetail id={CASE_ID} />);
    await screen.findByRole('heading', { name: 'Contentieux' });
    const dialog = open('Émettre la mise en demeure', 'Émettre la mise en demeure');
    fill(dialog, { 'Délai laissé au débiteur (jours, facultatif)': '5' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Émettre la mise en demeure' }));
    expect(await within(dialog).findByText(/entre 8 et 60/)).toBeInTheDocument();
    fill(dialog, { 'Délai laissé au débiteur (jours, facultatif)': '10' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Émettre la mise en demeure' }));
    expect(await screen.findByText(/Mise en demeure émise/)).toBeInTheDocument();
    const call = posts(calls, '/notices')[0];
    expect(call?.body).toEqual({ deadlineDays: 10 });
    expect(call?.headers['Idempotency-Key']).toBeTruthy();
  });

  it('enregistre la remise : pièce déposée une seule fois, refus métier lisible puis réussite', async () => {
    const { calls } = gateway(
      {
        'POST /api/v1/file/uploads': ok({
          file: { id: FILE_ID, status: 'pending' },
          upload: {
            url: 'https://stockage.test/ksp-files/preuve?signature=test',
            method: 'PUT',
            headers: { 'Content-Type': 'application/pdf' },
            expiresAt: '2026-12-02T10:15:00Z',
          },
        }),
        'PUT /ksp-files/preuve': ok({}),
        [`POST /api/v1/file/files/${FILE_ID}/complete`]: ok({ id: FILE_ID, status: 'available' }),
        [`POST ${CASE}/notices/${NOTICE_ID}/delivery`]: [
          {
            status: 422,
            body: errorBody('RECOVERY_VALIDATION_FAILED', 'Date de remise entre l’émission et maintenant.'),
          },
          ok(notice({ status: 'delivered' })),
        ],
      },
      adminCase({ stage: 'formal_notice', notices: [notice()] }),
    );
    render(<CaseDetail id={CASE_ID} />);
    expect(
      await screen.findByText('Enregistrer la remise de la mise en demeure au débiteur.'),
    ).toBeInTheDocument();
    const dialog = open('Enregistrer la remise', 'Enregistrer la remise de la mise en demeure');
    fill(dialog, { 'Mode de remise': 'registered_mail', 'Date et heure de la remise': '2026-12-02T10:00' });
    const confirmButton = within(dialog).getByRole('button', { name: 'Enregistrer la remise' });
    fireEvent.click(confirmButton);
    expect(await within(dialog).findByText('Joignez la pièce.')).toBeInTheDocument();
    const file = new File(['%PDF-1.4'], 'decharge.pdf', { type: 'application/pdf' });
    fireEvent.change(within(dialog).getByLabelText('Preuve de remise'), { target: { files: [file] } });
    fireEvent.click(confirmButton);
    expect(
      await within(dialog).findByText('Date de remise entre l’émission et maintenant.'),
    ).toBeInTheDocument();
    fireEvent.click(confirmButton);
    expect(await screen.findByText(/Remise enregistrée/)).toBeInTheDocument();
    expect(posts(calls, '/file/uploads')).toHaveLength(1);
    expect(calls.filter((call) => call.method === 'PUT')[0]?.headers).toEqual({
      'Content-Type': 'application/pdf',
    });
    expect(posts(calls, '/delivery').at(-1)?.body).toEqual({
      deliveryMethod: 'registered_mail',
      deliveredAt: '2026-12-02T09:00:00.000Z',
      proofFileId: FILE_ID,
    });
  });

  it('propose l’huissier : partenaires lus à l’ouverture, lignes du devis contrôlées, idempotent', async () => {
    const expired = notice({
      status: 'delivered',
      deliveredAt: '2026-11-01T09:00:00Z',
      deadlineAt: '2026-11-09T09:00:00Z',
    });
    const { calls } = gateway(
      {
        [`GET ${CASE}/partner-suggestions`]: ok(suggestions),
        [`POST ${CASE}/escalations`]: ok({
          feeQuote: feeQuote(),
          decision: {
            id: uuid('a601'),
            kind: 'bailiff_escalation',
            status: 'pending',
            expiresAt: '2030-01-15T10:00:00Z',
          },
        }),
      },
      adminCase({ stage: 'formal_notice', notices: [expired] }),
    );
    render(<CaseDetail id={CASE_ID} />);
    expect(await screen.findByText(/Proposer l’huissier au créancier/)).toBeInTheDocument();
    expect(calls.some((call) => call.path.endsWith('/partner-suggestions'))).toBe(false);
    const dialog = open('Proposer une étape payante', 'Proposer l’huissier ou le judiciaire au créancier');
    expect(
      await within(dialog).findByRole('option', { name: /1\. Étude TEST Huissier/ }),
    ).toBeInTheDocument();
    fill(dialog, {
      'Lignes du devis': 'Commandement de payer 25000',
      'Devis valable jusqu’au': '2030-01-31',
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Proposer une étape payante' }));
    expect(await within(dialog).findByText(/Chaque ligne/)).toBeInTheDocument();
    fill(dialog, { 'Lignes du devis': 'Commandement de payer ; 25 000\nSignification ; 15000' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Proposer une étape payante' }));
    expect(await screen.findByText(/Devis soumis au créancier/)).toBeInTheDocument();
    const call = posts(calls, '/escalations')[0];
    expect(call?.body).toEqual({
      stage: 'bailiff',
      partnerId: PARTNER_ID,
      lines: [
        { label: 'Commandement de payer', amount: xof(25000) },
        { label: 'Signification', amount: xof(15000) },
      ],
      validUntil: '2030-01-31T23:59:00+01:00',
    });
    expect(call?.headers['Idempotency-Key']).toBeTruthy();
  });

  it('assigne puis retire le partenaire (motif obligatoire)', async () => {
    const { calls } = gateway(
      {
        [`GET ${CASE}/partner-suggestions`]: ok(suggestions),
        [`POST ${CASE}/partner`]: ok(assignment()),
      },
      adminCase({ stage: 'bailiff', feeQuotes: [feeQuote()] }),
    );
    const view = render(<CaseDetail id={CASE_ID} />);
    expect(await screen.findByText('Assigner le partenaire du devis accepté.')).toBeInTheDocument();
    const dialog = open('Assigner un partenaire', 'Assigner un huissier ou un avocat');
    await within(dialog).findByRole('option', { name: /Étude TEST Huissier/ });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Assigner un partenaire' }));
    expect(await screen.findByText('Dossier confié à Étude TEST Huissier.')).toBeInTheDocument();
    expect(posts(calls, '/partner')[0]?.body).toEqual({ partnerId: PARTNER_ID });
    view.unmount();

    const withdraw = `${CASE}/partner-assignments/${uuid('a301')}/withdraw`;
    const second = gateway(
      { [`POST ${withdraw}`]: ok(assignment({ status: 'withdrawn' })) },
      adminCase({ stage: 'bailiff', partnerAssignment: assignment() }),
    );
    render(<CaseDetail id={CASE_ID} />);
    expect(await screen.findByText('Commandement de payer')).toBeInTheDocument();
    const retire = open('Retirer le dossier au partenaire', 'Retirer le dossier au partenaire');
    fireEvent.click(within(retire).getByRole('button', { name: 'Retirer le dossier au partenaire' }));
    expect(await within(retire).findByText('Motif de 3 à 1 000 caractères.')).toBeInTheDocument();
    fill(retire, { 'Motif du retrait': 'Aucune nouvelle depuis un mois.' });
    fireEvent.click(within(retire).getByRole('button', { name: 'Retirer le dossier au partenaire' }));
    expect(await screen.findByText('Dossier retiré au partenaire.')).toBeInTheDocument();
    expect(posts(second.calls, '/withdraw')[0]?.body).toEqual({ reason: 'Aucune nouvelle depuis un mois.' });
  });
});

describe('contentieux : droits', () => {
  it('chargé : lecture seule, ni geste du juriste, ni clôture, ni export', async () => {
    session.set(sessionBody(['recovery_agent']));
    gateway({}, adminCase({ stage: 'bailiff', partnerAssignment: assignment() }));
    render(<CaseDetail id={CASE_ID} />);
    expect(await screen.findByRole('heading', { name: 'Contentieux' })).toBeInTheDocument();
    expect(
      screen.queryByRole('button', {
        name: /Retirer le dossier|Proposer une étape|Clôturer|Exporter le journal|partenaire$/,
      }),
    ).not.toBeInTheDocument();
    expect(screen.getByText(/reviennent au juriste/)).toBeInTheDocument();
  });
});
