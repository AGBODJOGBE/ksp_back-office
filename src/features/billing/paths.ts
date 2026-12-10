/**
 * Adresses des écrans de la facturation, à part des textes : les onglets de la Finance (premier
 * chargement de tout le module) ne lisent qu'elles.
 */
export const billingPaths = {
  invoices: '/finance/factures',
  invoice: (id: string) => `/finance/factures/${encodeURIComponent(id)}`,
  settings: '/finance/reglages',
  creditNotes: '/finance/avoirs',
} as const;
