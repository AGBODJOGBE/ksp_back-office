import { fireEvent, render, screen, within } from '@testing-library/react';
import { session } from '@/lib/api';
import { stubGateway } from '@/lib/api/gateway.test-utils';
import { sessionBody } from '@/lib/api/session.test-utils';
import { formatXof } from '@/lib/format';
import {
  FINANCE,
  IDS,
  page,
  platformWallet,
  statementLines,
} from '@/features/wallet/ledger-fixtures.test-utils';
import { PlatformWalletScreen } from './platform-wallet';

let search = '';
const replace = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace }),
  usePathname: () => '/finance/portefeuilles/plateforme',
  useSearchParams: () => new URLSearchParams(search),
}));

const WALLET = `${FINANCE}/platform-wallet`;
const STATEMENT = `${FINANCE}/platform-wallet/statement`;
/** Montant tel que lu à l'écran (espaces insécables ramenées à des espaces, comme Testing Library). */
const shown = (text: string) => text.replace(/\s+/g, ' ');

beforeEach(() => {
  search = '';
  replace.mockReset();
  session.set(sessionBody(['finance_officer']));
});

afterEach(() => vi.unstubAllGlobals());

describe('portefeuille de la plateforme', () => {
  it('lit la période de l’adresse et affiche gains, postes, comptes de produit et argent de tiers', async () => {
    search = 'du=2026-11-01&au=2026-11-30';
    const { calls } = stubGateway({
      [`GET ${WALLET}`]: { status: 200, body: platformWallet() },
      [`GET ${STATEMENT}`]: page(statementLines),
    });
    render(<PlatformWalletScreen />);

    expect(await screen.findByText('Gain sur la période')).toBeInTheDocument();
    const wallet = calls.find((call) => call.path === WALLET);
    expect(decodeURIComponent(wallet?.search ?? '')).toBe(
      '?from=2026-10-31T23:00:00.000Z&to=2026-11-30T23:00:00.000Z',
    );
    expect(screen.getByText(shown(`+ ${formatXof(1482500)}`))).toBeInTheDocument();
    expect(screen.getByText('Les totaux se recoupent avec les comptes du grand livre.')).toBeInTheDocument();
    const cleaning = within(screen.getByRole('table', { name: 'Postes de l’activité Nettoyage' }));
    expect(cleaning.getByText('Avoir, geste ou remboursement')).toBeInTheDocument();
    expect(cleaning.getByText(shown(`− ${formatXof(30000)}`))).toBeInTheDocument();
    expect(cleaning.getByText('47 lignes')).toBeInTheDocument();
    const accounts = within(screen.getByRole('table', { name: 'Soldes des comptes de produit de KSP' }));
    expect(accounts.getByText('Commissions de KSP')).toBeInTheDocument();
    expect(screen.getByText('412 clients')).toBeInTheDocument();
    expect(screen.getByText(shown(formatXof(9702500)))).toBeInTheDocument();
  });

  it('signale un écart quand les totaux ne se recoupent pas', async () => {
    stubGateway({
      [`GET ${WALLET}`]: { status: 200, body: platformWallet({ balanced: false }) },
      [`GET ${STATEMENT}`]: page([]),
    });
    render(<PlatformWalletScreen />);
    expect(await screen.findByRole('alert')).toHaveTextContent(/Écart : les totaux ne se recoupent pas/);
  });

  it('relevé : filtres dans l’adresse, montants signés, lien vers la transaction', async () => {
    search = 'activite=recovery&poste=commission_deducted';
    const { calls } = stubGateway({
      [`GET ${WALLET}`]: { status: 200, body: platformWallet() },
      [`GET ${STATEMENT}`]: page(statementLines),
    });
    render(<PlatformWalletScreen />);

    const table = within(
      await screen.findByRole('table', { name: 'Relevé du portefeuille de la plateforme' }),
    );
    const statement = calls.find((call) => call.path === STATEMENT);
    expect(statement?.search).toBe('?limit=20&activity=recovery&category=commission_deducted');
    expect(table.getByText(shown(`+ ${formatXof(15000)}`))).toBeInTheDocument();
    expect(table.getByText(shown(`− ${formatXof(3125)}`))).toBeInTheDocument();
    expect(table.getAllByRole('link', { name: 'Paiement d’un service' })[0]).toHaveAttribute(
      'href',
      `/finance/transactions/${IDS.session}?activite=cleaning`,
    );

    fireEvent.change(screen.getByLabelText('Activité'), { target: { value: 'cleaning' } });
    expect(replace).toHaveBeenCalledWith('/finance/portefeuilles/plateforme?activite=cleaning', {
      scroll: false,
    });
  });

  it('une catégorie hors contrat dans le relevé donne « Réponse inattendue »', async () => {
    stubGateway({
      [`GET ${WALLET}`]: { status: 200, body: platformWallet() },
      [`GET ${STATEMENT}`]: page([{ ...statementLines[0], category: 'bonus' }]),
    });
    render(<PlatformWalletScreen />);
    expect(await screen.findByText(/Réponse inattendue du serveur/)).toBeInTheDocument();
  });

  it('sans la permission du portefeuille de la plateforme : rien n’est lu', () => {
    session.set(sessionBody(['cleaning_admin']));
    const { calls } = stubGateway({});
    render(<PlatformWalletScreen />);
    expect(
      screen.getByText('Votre rôle ne permet pas de lire le portefeuille de la plateforme.'),
    ).toBeInTheDocument();
    expect(calls).toHaveLength(0);
  });

  it('permission seule (jeton ADR-057) : lit le portefeuille, sans lien vers des transactions illisibles', async () => {
    session.set(sessionBody(['auditeur'], ['wallet.platform_wallet.read']));
    stubGateway({
      [`GET ${WALLET}`]: { status: 200, body: platformWallet() },
      [`GET ${STATEMENT}`]: page(statementLines),
    });
    render(<PlatformWalletScreen />);
    const table = within(
      await screen.findByRole('table', { name: 'Relevé du portefeuille de la plateforme' }),
    );
    expect(table.queryByRole('link')).not.toBeInTheDocument();
    expect(table.getByText('Paiement d’un service')).toBeInTheDocument();
  });
});
