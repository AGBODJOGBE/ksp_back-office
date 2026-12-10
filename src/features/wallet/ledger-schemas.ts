import * as z from 'zod/mini';

/*
 * Grand livre vu par la finance (contrat `ksp-api.v1.yaml`, routes `/api/v1/admin/finance/*`, ADR-065) :
 * transactions, portefeuille de la plateforme et son relevé, champ par champ. Énumérations strictes,
 * comme le contrat : une valeur nouvelle s'ajoute ici (sinon « Réponse inattendue »). `zod/mini` : lu
 * dans le navigateur.
 */

/** `FinanceActivity`. */
export const FINANCE_ACTIVITIES = ['cleaning', 'recovery', 'wallet'] as const;

/** `FinanceCategory` : liste fermée, rangée par activité (ADR-065). */
export const FINANCE_CATEGORIES = [
  'visit_fee',
  'session',
  'organization_invoice',
  'customer_invoice',
  'credit',
  'commission_deducted',
  'commission_invoiced',
  'case_fee',
  'study_fee',
  'provision',
  'collection',
  'payout',
  'top_up',
  'withdrawal',
  'manual_credit',
  'other',
] as const;

/** `FinanceTransactionKind`. */
export const FINANCE_KINDS = [
  'collection',
  'reversal',
  'payout_hold',
  'payout_settlement',
  'payout_release',
  'top_up',
  'service_payment',
  'refund',
  'service_credit',
  'withdrawal_hold',
  'withdrawal_settlement',
  'withdrawal_release',
] as const;

/** Paramètre `caller` : service qui a écrit la transaction. */
export const FINANCE_CALLERS = ['cleaning', 'billing', 'recovery', 'wallet'] as const;

/** Comptes de produit de KSP. */
export const REVENUE_ACCOUNTS = ['ksp:service_revenue', 'ksp:commission'] as const;

export type FinanceActivity = (typeof FINANCE_ACTIVITIES)[number];
export type FinanceCategory = (typeof FINANCE_CATEGORIES)[number];
export type FinanceKind = (typeof FINANCE_KINDS)[number];
export type FinanceCaller = (typeof FINANCE_CALLERS)[number];

/** `Money` : entiers de FCFA. */
const moneySchema = z.object({ amount: z.int(), currency: z.literal('XOF') });

/** `WalletHolder`. */
const holderSchema = z.object({ type: z.enum(['user', 'organization']), id: z.string() });

/** `WalletObjectReference` : objet payé, chez le service qui a écrit la transaction. */
const objectSchema = z.object({
  service: z.string(),
  objectType: z.string(),
  objectId: z.string(),
  part: z.nullable(z.string()),
});

/** `FinanceLedgerEntry` : écriture (compte, sens, montant). */
const entrySchema = z.object({
  account: z.string(),
  direction: z.enum(['debit', 'credit']),
  amount: moneySchema,
});

/** `FinanceTransaction` : `entries` et `reversedByTransactionId` seulement au détail. */
export const financeTransactionSchema = z.object({
  id: z.string(),
  createdAt: z.string(),
  kind: z.enum(FINANCE_KINDS),
  activity: z.enum(FINANCE_ACTIVITIES),
  category: z.enum(FINANCE_CATEGORIES),
  amount: moneySchema,
  grossAmount: z.nullable(moneySchema),
  commission: z.nullable(moneySchema),
  commissionRateBps: z.nullable(z.int()),
  platformRevenue: moneySchema,
  holder: holderSchema,
  object: z.nullable(objectSchema),
  description: z.string(),
  caller: z.string(),
  reference: z.string(),
  reversesTransactionId: z.nullable(z.string()),
  actorId: z.nullable(z.string()),
  payoutId: z.nullable(z.string()),
  entries: z.optional(z.array(entrySchema)),
  reversedByTransactionId: z.optional(z.nullable(z.string())),
});

export const financeTransactionListSchema = z.object({
  data: z.array(financeTransactionSchema),
  nextCursor: z.nullable(z.string()),
});

/** `PlatformWalletCategory`. */
const platformCategorySchema = z.object({
  category: z.enum(FINANCE_CATEGORIES),
  revenue: moneySchema,
  totalRevenue: moneySchema,
  linesCount: z.int(),
});

/** `PlatformWallet` : ce que KSP a gagné, et à part l'argent qui n'est pas à KSP. */
export const platformWalletSchema = z.object({
  period: z.object({ from: z.string(), to: z.string() }),
  revenue: moneySchema,
  totalRevenue: moneySchema,
  activities: z.array(
    z.object({
      activity: z.enum(FINANCE_ACTIVITIES),
      revenue: moneySchema,
      totalRevenue: moneySchema,
      categories: z.array(platformCategorySchema),
    }),
  ),
  revenueAccounts: z.array(z.object({ account: z.enum(REVENUE_ACCOUNTS), balance: moneySchema })),
  thirdPartyFunds: z.object({
    customerWallets: moneySchema,
    customerWalletsCount: z.int(),
    owedToCreditors: moneySchema,
    creditorsCount: z.int(),
    recoveryProvisions: moneySchema,
    payoutsInTransit: moneySchema,
    withdrawalsInTransit: moneySchema,
    total: moneySchema,
  }),
  fundsHeld: moneySchema,
  balanced: z.boolean(),
});

/** `PlatformWalletStatementLine` : montant signé (positif : KSP gagne). */
export const platformStatementLineSchema = z.object({
  entryId: z.string(),
  transactionId: z.string(),
  account: z.enum(REVENUE_ACCOUNTS),
  activity: z.enum(FINANCE_ACTIVITIES),
  category: z.enum(FINANCE_CATEGORIES),
  kind: z.enum(FINANCE_KINDS),
  amount: moneySchema,
  balanceAfter: moneySchema,
  holder: holderSchema,
  object: z.nullable(objectSchema),
  description: z.string(),
  createdAt: z.string(),
});

export const platformStatementSchema = z.object({
  data: z.array(platformStatementLineSchema),
  nextCursor: z.nullable(z.string()),
});

export type FinanceTransaction = z.infer<typeof financeTransactionSchema>;
export type FinanceTransactionList = z.infer<typeof financeTransactionListSchema>;
export type PlatformWallet = z.infer<typeof platformWalletSchema>;
export type PlatformStatementLine = z.infer<typeof platformStatementLineSchema>;
export type PlatformStatement = z.infer<typeof platformStatementSchema>;
export type LedgerObject = z.infer<typeof objectSchema>;
