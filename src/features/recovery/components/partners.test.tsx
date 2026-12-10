import { fireEvent, render, screen, within } from '@testing-library/react';
import { session } from '@/lib/api';
import { errorBody, type GatewayCall, stubGateway, xof } from '@/lib/api/gateway.test-utils';
import { sessionBody } from '@/lib/api/session.test-utils';
import { ADMIN } from '@/features/recovery/fixtures.test-utils';
import { partner, PARTNER_ID } from '@/features/recovery/litigation-fixtures.test-utils';
import { partnerPhone } from '@/features/recovery/partner-form';
import { NewPartner, PartnerDetail } from './partner-detail';
import { PartnersList } from './partners-list';

let search = '';
const replace = vi.fn();
const push = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace, push }),
  usePathname: () => '/recouvrement/partenaires',
  useSearchParams: () => new URLSearchParams(search),
}));

beforeEach(() => {
  search = '';
  replace.mockReset();
  push.mockReset();
  session.set(sessionBody(['legal_officer']));
});
afterEach(() => vi.unstubAllGlobals());

const ok = (body: unknown) => ({ status: 200, body });
const PARTNERS = `${ADMIN}/partners`;
const posts = (calls: GatewayCall[], method = 'POST') => calls.filter((call) => call.method === method);

describe('référentiel des partenaires', () => {
  it('liste filtrée dans l’adresse (métier, statut, commune), lien vers la fiche', async () => {
    search = 'metier=bailiff&statut=active&commune=cotonou&inconnu=1';
    const { calls } = stubGateway({
      [`GET ${PARTNERS}`]: ok({ partners: [partner()], nextCursor: null }),
    });
    render(<PartnersList />);
    expect(await screen.findByRole('link', { name: 'Étude TEST Huissier' })).toHaveAttribute(
      'href',
      `/recouvrement/partenaires/${PARTNER_ID}`,
    );
    expect(calls[0]?.search).toBe('?limit=20&kind=bailiff&status=active&communeKey=cotonou');
    expect(screen.getByText('45 %')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Référencer un partenaire' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Statut'), { target: { value: 'suspended' } });
    expect(replace).toHaveBeenCalledWith(
      '/recouvrement/partenaires?metier=bailiff&statut=suspended&commune=cotonou&inconnu=1',
    );
  });

  it('superviseur : lecture seule, sans bouton de référencement ; liste vide', async () => {
    session.set(sessionBody(['recovery_supervisor']));
    stubGateway({ [`GET ${PARTNERS}`]: ok({ partners: [], nextCursor: null }) });
    render(<PartnersList />);
    expect(await screen.findByText('Aucun partenaire ne répond à ces filtres.')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Référencer un partenaire' })).not.toBeInTheDocument();
  });

  it('création : contrôles locaux, numéros du Bénin, honoraires, clé d’idempotence, fiche ouverte', async () => {
    const { calls } = stubGateway({
      [`POST ${PARTNERS}`]: ok(partner({ status: 'pending_verification' })),
    });
    render(<NewPartner />);
    fireEvent.click(await screen.findByRole('button', { name: 'Référencer le partenaire' }));
    expect(await screen.findByText('Nom de 2 à 200 caractères.')).toBeInTheDocument();
    expect(screen.getByText('Au moins une commune, 100 au plus, 60 caractères chacune.')).toBeInTheDocument();
    expect(posts(calls)).toHaveLength(0);
    fireEvent.change(screen.getByLabelText('Nom'), { target: { value: 'Étude TEST Huissier' } });
    fireEvent.change(screen.getByLabelText('Communes couvertes'), {
      target: { value: 'cotonou, porto-novo' },
    });
    fireEvent.change(screen.getByLabelText('Téléphones (facultatif)'), {
      target: { value: '01 97 00 00 45' },
    });
    fireEvent.change(screen.getByLabelText('Conventions d’honoraires (facultatif)'), {
      target: { value: 'seizure ; 50 000' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Référencer le partenaire' }));
    await vi.waitFor(() => expect(push).toHaveBeenCalledWith(`/recouvrement/partenaires/${PARTNER_ID}`));
    const call = posts(calls)[0];
    expect(call?.body).toEqual({
      kind: 'bailiff',
      name: 'Étude TEST Huissier',
      communeKeys: ['cotonou', 'porto-novo'],
      phones: ['+2290197000045'],
      fees: [{ actType: 'seizure', amount: xof(50000) }],
    });
    expect(call?.headers['Idempotency-Key']).toBeTruthy();
  });

  it('suspension : motif exigé, refus de la gateway lisible, puis réussite', async () => {
    const { calls } = stubGateway({
      [`GET ${PARTNERS}/${PARTNER_ID}`]: [ok(partner()), ok(partner({ status: 'suspended' }))],
      [`PUT ${PARTNERS}/${PARTNER_ID}`]: [
        {
          status: 422,
          body: errorBody('RECOVERY_INVALID_TRANSITION', 'Changement de statut refusé pour le moment.'),
        },
        ok(partner({ status: 'suspended' })),
      ],
    });
    render(<PartnerDetail id={PARTNER_ID} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Suspendre le partenaire' }));
    const dialog = screen.getByRole('dialog', { name: 'Suspendre le partenaire' });
    const confirmButton = within(dialog).getByRole('button', { name: 'Suspendre le partenaire' });
    fireEvent.click(confirmButton);
    expect(await within(dialog).findByText('Motif de 3 à 500 caractères.')).toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText('Motif'), { target: { value: 'Plaintes répétées.' } });
    fireEvent.click(confirmButton);
    expect(
      await within(dialog).findByText('Changement de statut refusé pour le moment.'),
    ).toBeInTheDocument();
    fireEvent.click(confirmButton);
    expect(await screen.findByText('Partenaire suspendu.')).toBeInTheDocument();
    expect(posts(calls, 'PUT').at(-1)?.body).toEqual({
      status: 'suspended',
      statusReason: 'Plaintes répétées.',
    });
    expect(await screen.findByRole('button', { name: 'Activer le partenaire' })).toBeInTheDocument();
  });

  it('numéros : format du Bénin à 10 chiffres, international tel quel, le reste refusé', () => {
    expect(partnerPhone('+229 97 00 00 45')).toBe('+2290197000045');
    expect(partnerPhone('0197000045')).toBe('+2290197000045');
    expect(partnerPhone('+33 6 12 34 56 78')).toBe('+33612345678');
    expect(partnerPhone('12345')).toBeNull();
  });
});
