import { billingAccess } from '@/features/billing/nav';
import { paymentAccess } from '@/features/payment/nav';
import { ledgerAccess, walletAccess } from '@/features/wallet/nav';
import { fromRoles } from '@/lib/grants';
import { financeTabs } from './finance-tabs';

const tabs = (roles: string[], permissions: string[] | null = null) =>
  financeTabs(
    billingAccess(roles),
    paymentAccess(roles),
    walletAccess(roles),
    ledgerAccess(permissions ? { roles, permissions } : fromRoles(roles)),
  );
const labels = (roles: string[], permissions: string[] | null = null) =>
  tabs(roles, permissions).map((tab) => tab.label);

describe('onglets de la Finance', () => {
  it('suivent les rôles du contrat', () => {
    const finance = [
      'Factures',
      'Avoirs',
      'Paiements en ligne',
      'Transactions',
      'Portefeuilles',
      'Reversements',
      'Réglages',
    ];
    expect(labels(['super_admin'])).toEqual(finance);
    expect(labels(['finance_officer'])).toEqual(finance);
    expect(labels(['cleaning_admin'])).toEqual([
      'Factures',
      'Paiements en ligne',
      'Transactions',
      'Réglages',
    ]);
    expect(labels(['cleaning_supervisor'])).toEqual(['Factures']);
    expect(labels(['recovery_admin'])).toEqual(['Transactions']);
    expect(labels(['support_agent'])).toEqual([]);
  });

  it('suivent les permissions du jeton (ADR-057) pour le grand livre', () => {
    // Rôle créé au back-office : la permission seule ouvre l'onglet.
    expect(labels(['auditeur'], ['wallet.transactions.read_recovery'])).toEqual(['Transactions']);
    expect(labels(['finance_officer'], [])).not.toContain('Transactions');
    // Portefeuille de la plateforme sans les portefeuilles des titulaires : l'onglet y mène directement.
    const platformOnly = tabs(['auditeur'], ['wallet.platform_wallet.read']);
    expect(platformOnly).toEqual([
      {
        href: '/finance/portefeuilles/plateforme',
        label: 'Portefeuilles',
        match: ['/finance/portefeuilles'],
      },
    ]);
  });
});
