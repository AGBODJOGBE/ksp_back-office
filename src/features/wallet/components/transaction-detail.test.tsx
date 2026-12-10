import { render, screen, within } from '@testing-library/react';
import { session } from '@/lib/api';
import { errorBody, stubGateway, xof } from '@/lib/api/gateway.test-utils';
import { sessionBody } from '@/lib/api/session.test-utils';
import {
  FINANCE,
  IDS,
  recoveryCollection,
  sessionPayment,
} from '@/features/wallet/ledger-fixtures.test-utils';
import { TransactionDetail } from './transaction-detail';

let search = '';
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn() }),
  usePathname: () => '/finance/transactions/x',
  useSearchParams: () => new URLSearchParams(search),
}));

const INVOICE = '0193b000-0000-7000-8000-00000000f001';

beforeEach(() => {
  search = '';
  session.set(sessionBody(['finance_officer']));
});

afterEach(() => vi.unstubAllGlobals());

describe('fiche d’une transaction', () => {
  it('affiche le résumé, les écritures par sens et les liens (titulaire, annulation)', async () => {
    search = 'activite=recovery';
    const { calls } = stubGateway({
      [`GET ${FINANCE}/transactions/${IDS.collection}`]: { status: 200, body: recoveryCollection() },
    });
    render(<TransactionDetail id={IDS.collection} />);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Transaction · Encaissement' }),
    ).toBeVisible();
    // Permission sur toutes les activités : route globale, même avec une activité dans l'adresse.
    expect(calls[0]?.path).toBe(`${FINANCE}/transactions/${IDS.collection}`);
    expect(screen.getByText('Commission de KSP (12,5 %)')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Voir son portefeuille' })).toHaveAttribute(
      'href',
      `/finance/portefeuilles/entreprise/${IDS.organization}`,
    );
    expect(screen.getByRole('link', { name: 'Ses transactions' })).toHaveAttribute(
      'href',
      `/finance/transactions?type=entreprise&titulaire=${IDS.organization}`,
    );
    expect(screen.getByRole('link', { name: IDS.reversal })).toHaveAttribute(
      'href',
      `/finance/transactions/${IDS.reversal}?activite=recovery`,
    );
    const entries = within(screen.getByRole('table', { name: 'Écritures de la transaction' }));
    const rows = entries.getAllByRole('row').slice(1);
    expect(rows).toHaveLength(3);
    expect(within(rows[0] as HTMLElement).getByText('Fonds encaissés')).toBeInTheDocument();
    expect(within(rows[1] as HTMLElement).getByText('Fonds dus au titulaire')).toBeInTheDocument();
    expect(within(rows[2] as HTMLElement).getByText('Commissions de KSP')).toBeInTheDocument();
    // Débit dans la 2e colonne, crédit dans la 3e (vides de l'autre côté).
    expect(within(rows[0] as HTMLElement).getAllByRole('cell')[2]).toBeEmptyDOMElement();
    expect(within(rows[1] as HTMLElement).getAllByRole('cell')[1]).toBeEmptyDOMElement();
  });

  it('admin du Nettoyage : route du Nettoyage ; objet sans écran sans lien, avec ses transactions', async () => {
    session.set(sessionBody(['cleaning_admin']));
    search = 'activite=cleaning';
    const { calls } = stubGateway({
      [`GET ${FINANCE}/cleaning/transactions/${IDS.session}`]: { status: 200, body: sessionPayment() },
    });
    render(<TransactionDetail id={IDS.session} />);

    expect(await screen.findByText('Séance du Nettoyage')).toBeInTheDocument();
    expect(calls[0]?.path).toBe(`${FINANCE}/cleaning/transactions/${IDS.session}`);
    expect(screen.queryByRole('link', { name: 'Séance du Nettoyage' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Transactions de cet objet' })).toHaveAttribute(
      'href',
      `/finance/transactions?objet-type=cleaning_session&objet=${IDS.cleaningSession}`,
    );
  });

  it('ouvre l’écran de l’objet payé quand il existe (facture, dossier du Recouvrement)', async () => {
    stubGateway({
      [`GET ${FINANCE}/transactions/${IDS.session}`]: {
        status: 200,
        body: sessionPayment({
          category: 'customer_invoice',
          object: { service: 'billing', objectType: 'billing_invoice', objectId: INVOICE, part: null },
        }),
      },
      [`GET ${FINANCE}/transactions/${IDS.collection}`]: {
        status: 200,
        body: recoveryCollection({
          kind: 'service_payment',
          category: 'case_fee',
          platformRevenue: xof(20000),
          object: { service: 'recovery', objectType: 'recovery_case_fee', objectId: IDS.case, part: null },
        }),
      },
    });
    const { unmount } = render(<TransactionDetail id={IDS.session} />);
    expect(await screen.findByRole('link', { name: 'Facture' })).toHaveAttribute(
      'href',
      `/finance/factures/${INVOICE}`,
    );
    unmount();
    render(<TransactionDetail id={IDS.collection} />);
    expect(await screen.findByRole('link', { name: 'Frais de dossier du Recouvrement' })).toHaveAttribute(
      'href',
      `/recouvrement/dossiers/${IDS.case}`,
    );
  });

  it('transaction introuvable : message clair, sans « Réessayer »', async () => {
    session.set(sessionBody(['recovery_admin']));
    stubGateway({
      [`GET ${FINANCE}/recovery/transactions/${IDS.session}`]: {
        status: 404,
        body: errorBody('WALLET_TRANSACTION_NOT_FOUND', 'Transaction introuvable.'),
      },
    });
    render(<TransactionDetail id={IDS.session} />);
    expect(await screen.findByText(/Cette transaction est introuvable/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Réessayer' })).not.toBeInTheDocument();
  });

  it('sans permission de lecture : l’écran l’explique', () => {
    session.set(sessionBody(['support_agent']));
    render(<TransactionDetail id={IDS.session} />);
    expect(screen.getByText('Votre rôle ne permet pas de lire cette transaction.')).toBeInTheDocument();
  });
});
