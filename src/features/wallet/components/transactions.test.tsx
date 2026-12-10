import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { session } from '@/lib/api';
import { errorBody, stubGateway } from '@/lib/api/gateway.test-utils';
import { sessionBody } from '@/lib/api/session.test-utils';
import { formatXof } from '@/lib/format';
import {
  FINANCE,
  IDS,
  page,
  recoveryCollection,
  sessionPayment,
} from '@/features/wallet/ledger-fixtures.test-utils';
import { TransactionsList } from './transactions-list';

let search = '';
const replace = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace }),
  usePathname: () => '/finance/transactions',
  useSearchParams: () => new URLSearchParams(search),
}));

const ALL = `${FINANCE}/transactions`;
/** Montant tel que lu à l'écran (espaces insécables ramenées à des espaces, comme Testing Library). */
const shown = (text: string) => text.replace(/\s+/g, ' ');
const EXPORT = `${FINANCE}/transactions/export`;

beforeEach(() => {
  search = '';
  replace.mockReset();
  session.set(sessionBody(['finance_officer']));
});

afterEach(() => vi.unstubAllGlobals());

describe('historique des transactions', () => {
  it('lit les filtres de l’adresse, appelle la route de toutes les activités et affiche les montants signés', async () => {
    search = `activite=recovery&poste=collection&sorte=collection&du=2026-11-01&au=2026-11-30&type=entreprise&titulaire=${IDS.organization}`;
    const { calls } = stubGateway({ [`GET ${ALL}`]: page([recoveryCollection({ entries: undefined })]) });
    render(<TransactionsList />);

    const link = await screen.findByRole('link', { name: /Ouvrir la transaction « Encaissement »/ });
    expect(link).toHaveAttribute('href', `/finance/transactions/${IDS.collection}?activite=recovery`);
    expect(decodeURIComponent(calls[0]?.search ?? '')).toBe(
      `?limit=20&activity=recovery&category=collection&kind=collection&holderType=organization` +
        `&holderId=${IDS.organization}&from=2026-10-31T23:00:00.000Z&to=2026-11-30T23:00:00.000Z`,
    );
    expect(screen.getByText(shown(`+ ${formatXof(3125)}`))).toBeInTheDocument();
    expect(screen.getByText(shown(formatXof(21875)))).toBeInTheDocument();
    expect(within(screen.getByRole('table')).getByText('Encaissement pour un créancier')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Retirer le filtre « Titulaire sélectionné »' }));
    expect(replace).toHaveBeenCalledWith(
      '/finance/transactions?activite=recovery&poste=collection&sorte=collection&du=2026-11-01&au=2026-11-30',
      { scroll: false },
    );
  });

  it('change d’activité dans l’adresse et retire le poste ; l’argent de tiers ne rapporte rien', async () => {
    search = 'poste=session';
    stubGateway({
      [`GET ${ALL}`]: page([sessionPayment({ platformRevenue: { amount: 0, currency: 'XOF' } })]),
    });
    render(<TransactionsList />);
    expect(await screen.findByText('Argent de tiers')).toBeInTheDocument();
    const activity = screen.getByLabelText('Activité');
    expect(
      within(activity)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['Toutes', 'Nettoyage', 'Recouvrement', 'Hors métier (recharges, retraits, crédits)']);
    fireEvent.change(activity, { target: { value: 'cleaning' } });
    expect(replace).toHaveBeenCalledWith('/finance/transactions?activite=cleaning', { scroll: false });
  });

  it('admin du Nettoyage : route du Nettoyage, sans choix d’activité ni export', async () => {
    session.set(sessionBody(['cleaning_admin']));
    search = 'activite=recovery&sorte=service_payment';
    const { calls } = stubGateway({ [`GET ${FINANCE}/cleaning/transactions`]: page([sessionPayment()]) });
    render(<TransactionsList />);
    expect(await screen.findByText('Nettoyage — séance 3/15')).toBeInTheDocument();
    expect(calls[0]?.search).toBe('?limit=20&kind=service_payment');
    expect(screen.queryByLabelText('Activité')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Exporter (CSV)' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Ouvrir la transaction/ })).toHaveAttribute(
      'href',
      `/finance/transactions/${IDS.session}?activite=cleaning`,
    );
  });

  it('admin du Recouvrement : route du Recouvrement, quelle que soit l’activité demandée', async () => {
    session.set(sessionBody(['recovery_admin']));
    search = 'activite=cleaning';
    const { calls } = stubGateway({ [`GET ${FINANCE}/recovery/transactions`]: page([]) });
    render(<TransactionsList />);
    expect(await screen.findByText('Aucune transaction pour le moment.')).toBeInTheDocument();
    expect(calls[0]?.path).toBe(`${FINANCE}/recovery/transactions`);
  });

  it('permissions du jeton : les deux activités lisibles, chacune par sa route', async () => {
    session.set(
      sessionBody(['auditeur'], ['wallet.transactions.read_cleaning', 'wallet.transactions.read_recovery']),
    );
    search = 'activite=recovery';
    const { calls } = stubGateway({ [`GET ${FINANCE}/recovery/transactions`]: page([]) });
    render(<TransactionsList />);
    const activity = await screen.findByLabelText('Activité');
    expect(
      within(activity)
        .getAllByRole<HTMLOptionElement>('option')
        .map((option) => option.value),
    ).toEqual(['cleaning', 'recovery']);
    await waitFor(() => expect(calls[0]?.path).toBe(`${FINANCE}/recovery/transactions`));
  });

  it('sans aucune permission de lecture, l’écran l’explique sans appeler la gateway', () => {
    session.set(sessionBody(['cleaning_supervisor']));
    const { calls } = stubGateway({});
    render(<TransactionsList />);
    expect(screen.getByText('Votre rôle ne permet pas de lire les transactions.')).toBeInTheDocument();
    expect(calls).toHaveLength(0);
  });

  it('une valeur hors énumération du contrat donne « Réponse inattendue »', async () => {
    stubGateway({ [`GET ${ALL}`]: page([sessionPayment({ kind: 'mystery' })]) });
    render(<TransactionsList />);
    expect(await screen.findByText(/Réponse inattendue du serveur/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Réessayer' })).toBeInTheDocument();
  });
});

describe('export CSV des transactions', () => {
  it('demande une période avant d’exporter', async () => {
    stubGateway({ [`GET ${ALL}`]: page([]) });
    render(<TransactionsList />);
    const button = await screen.findByRole('button', { name: 'Exporter (CSV)' });
    expect(button).toBeDisabled();
    expect(button).toHaveAccessibleDescription(/choisissez une période/);
  });

  it('télécharge le fichier avec les filtres affichés, puis affiche un refus du service', async () => {
    search = 'activite=cleaning&du=2026-11-01&au=2026-11-30';
    const createObjectURL = vi.fn(() => 'blob:transactions');
    Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    const { calls } = stubGateway({
      [`GET ${ALL}`]: page([]),
      [`GET ${EXPORT}`]: [
        {
          status: 200,
          text: 'date;transaction\r\n',
          headers: { 'Content-Type': 'text/csv; charset=utf-8' },
        },
        {
          status: 400,
          body: errorBody('WALLET_VALIDATION_FAILED', 'La période dépasse 93 jours.', { field: 'to' }),
        },
      ],
    });
    render(<TransactionsList />);
    fireEvent.click(await screen.findByRole('button', { name: 'Exporter (CSV)' }));

    expect(
      await screen.findByText('Fichier « transactions-2026-11-01-2026-11-30.csv » téléchargé.'),
    ).toBeInTheDocument();
    const exported = calls.find((call) => call.path === EXPORT);
    expect(decodeURIComponent(exported?.search ?? '')).toBe(
      '?activity=cleaning&from=2026-10-31T23:00:00.000Z&to=2026-11-30T23:00:00.000Z',
    );
    expect(exported?.headers.Accept).toBe('text/csv');
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(click).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Exporter (CSV)' }));
    expect(await screen.findByText('La période dépasse 93 jours.')).toBeInTheDocument();
    click.mockRestore();
  });
});
