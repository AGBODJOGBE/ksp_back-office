import { xof } from '@/lib/api/gateway.test-utils';

/*
 * Réponses des routes `/api/v1/admin/finance/*` tirées des exemples du contrat `ksp-api.v1.yaml`
 * (`FinanceTransactionList`, `FinanceTransaction`, `PlatformWallet`, `PlatformWalletStatement`).
 */

export const FINANCE = '/api/v1/admin/finance';

export const IDS = {
  session: '0193a1f0-5b7c-7d3e-9f4a-6b7c8d9e0f21',
  collection: '0193a1e2-11a9-7c44-9d55-6e7f8a9b0c1d',
  reversal: '0193a1e9-0000-7000-8000-00000000c0de',
  user: '0192f1c4-7a2b-7c3d-8e4f-5a6b7c8d9e0f',
  organization: '0192f1c4-0000-7000-8000-00000000a001',
  cleaningSession: '0193a1ee-2c4d-7e5f-8a6b-7c8d9e0f1a2b',
  case: '0193a1aa-0000-7000-8000-0000000ca5e1',
} as const;

/** Paiement d'une séance du Nettoyage (exemple de `FinanceTransactionList`). */
export function sessionPayment(overrides: Record<string, unknown> = {}) {
  return {
    id: IDS.session,
    createdAt: '2026-11-27T09:12:44.512Z',
    kind: 'service_payment',
    activity: 'cleaning',
    category: 'session',
    amount: xof(15000),
    grossAmount: null,
    commission: null,
    commissionRateBps: null,
    platformRevenue: xof(15000),
    holder: { type: 'user', id: IDS.user },
    object: {
      service: 'cleaning',
      objectType: 'cleaning_session',
      objectId: IDS.cleaningSession,
      part: null,
    },
    description: 'Nettoyage — séance 3/15',
    caller: 'cleaning',
    reference: `cleaning_session:${IDS.cleaningSession}`,
    reversesTransactionId: null,
    actorId: IDS.user,
    payoutId: null,
    ...overrides,
  };
}

/** Encaissement du Recouvrement, avec ses écritures (exemple de `FinanceTransaction`). */
export function recoveryCollection(overrides: Record<string, unknown> = {}) {
  return {
    id: IDS.collection,
    createdAt: '2026-11-27T08:57:03.120Z',
    kind: 'collection',
    activity: 'recovery',
    category: 'collection',
    amount: xof(21875),
    grossAmount: xof(25000),
    commission: xof(3125),
    commissionRateBps: 1250,
    platformRevenue: xof(3125),
    holder: { type: 'organization', id: IDS.organization },
    object: null,
    description: 'Échéance 2/6',
    caller: 'recovery',
    reference: 'payment:0193a1e2-0f00-7a00-8b00-000000000042',
    reversesTransactionId: null,
    actorId: null,
    payoutId: null,
    entries: [
      { account: 'ksp:collections', direction: 'debit', amount: xof(25000) },
      { account: `holder:organization:${IDS.organization}`, direction: 'credit', amount: xof(21875) },
      { account: 'ksp:commission', direction: 'credit', amount: xof(3125) },
    ],
    reversedByTransactionId: IDS.reversal,
    ...overrides,
  };
}

export const page = (items: unknown[], nextCursor: string | null = null) => ({
  status: 200,
  body: { data: items, nextCursor },
});

/** `PlatformWallet` (exemple du contrat, réduit à deux activités). */
export function platformWallet(overrides: Record<string, unknown> = {}) {
  return {
    period: { from: '2026-10-31T23:00:00.000Z', to: '2026-11-27T10:15:00.000Z' },
    revenue: xof(1482500),
    totalRevenue: xof(9731250),
    activities: [
      {
        activity: 'cleaning',
        revenue: xof(1215000),
        totalRevenue: xof(8120000),
        categories: [
          { category: 'session', revenue: xof(705000), totalRevenue: xof(4890000), linesCount: 47 },
          { category: 'credit', revenue: xof(-30000), totalRevenue: xof(-145000), linesCount: 2 },
        ],
      },
      {
        activity: 'wallet',
        revenue: xof(-10000),
        totalRevenue: xof(-25000),
        categories: [
          { category: 'manual_credit', revenue: xof(-10000), totalRevenue: xof(-25000), linesCount: 1 },
        ],
      },
    ],
    revenueAccounts: [
      { account: 'ksp:service_revenue', balance: xof(8625000) },
      { account: 'ksp:commission', balance: xof(1106250) },
    ],
    thirdPartyFunds: {
      customerWallets: xof(3240000),
      customerWalletsCount: 412,
      owedToCreditors: xof(5412500),
      creditorsCount: 37,
      recoveryProvisions: xof(150000),
      payoutsInTransit: xof(875000),
      withdrawalsInTransit: xof(25000),
      total: xof(9702500),
    },
    fundsHeld: xof(19433750),
    balanced: true,
    ...overrides,
  };
}

/** Lignes du relevé (exemple de `PlatformWalletStatement`). */
export const statementLines = [
  {
    entryId: '0193a1f0-5b7d-7a11-8c22-3d4e5f6a7b8c',
    transactionId: IDS.session,
    account: 'ksp:service_revenue',
    activity: 'cleaning',
    category: 'session',
    kind: 'service_payment',
    amount: xof(15000),
    balanceAfter: xof(8625000),
    holder: { type: 'user', id: IDS.user },
    object: {
      service: 'cleaning',
      objectType: 'cleaning_session',
      objectId: IDS.cleaningSession,
      part: null,
    },
    description: 'Nettoyage — séance 3/15',
    createdAt: '2026-11-27T09:12:44.512Z',
  },
  {
    entryId: '0193a1e2-11aa-7b22-8c33-4d5e6f7a8b9c',
    transactionId: IDS.collection,
    account: 'ksp:commission',
    activity: 'recovery',
    category: 'commission_deducted',
    kind: 'collection',
    amount: xof(-3125),
    balanceAfter: xof(1106250),
    holder: { type: 'organization', id: IDS.organization },
    object: null,
    description: 'Échéance 2/6',
    createdAt: '2026-11-27T08:57:03.120Z',
  },
];
