/*
 * Textes du grand livre vu par la finance : transactions, portefeuille de la plateforme et relevé.
 * Aucun appel de fonction au niveau du module : il reste « pur » et sort du premier chargement du module
 * Finance quand seuls les titres de page en sont lus (index de la fonctionnalité).
 */

const labelOf = (map: Record<string, string>, code: string) => map[code] ?? code;

const ACTIVITIES: Record<string, string> = {
  cleaning: 'Nettoyage',
  recovery: 'Recouvrement',
  wallet: 'Hors métier (recharges, retraits, crédits)',
};
export const activityName = (code: string) => labelOf(ACTIVITIES, code);

const CATEGORIES: Record<string, string> = {
  visit_fee: 'Frais de visite',
  session: 'Séance payée par un particulier',
  organization_invoice: 'Facture payée par une entreprise',
  customer_invoice: 'Facture payée par un particulier',
  credit: 'Avoir, geste ou remboursement',
  commission_deducted: 'Commission retenue à l’encaissement',
  commission_invoiced: 'Commission facturée',
  case_fee: 'Frais de dossier',
  study_fee: 'Forfait d’étude',
  provision: 'Provision du créancier',
  collection: 'Encaissement pour un créancier',
  payout: 'Reversement au créancier',
  top_up: 'Recharge',
  withdrawal: 'Retrait',
  manual_credit: 'Crédit saisi par la finance',
  other: 'Autre (non classé)',
};
export const categoryName = (code: string) => labelOf(CATEGORIES, code);

/** Postes de chaque activité (ADR-065) : le filtre « Poste » suit l'activité choisie. */
export const CATEGORIES_BY_ACTIVITY: Record<string, readonly string[]> = {
  cleaning: ['visit_fee', 'session', 'organization_invoice', 'customer_invoice', 'credit'],
  recovery: [
    'commission_deducted',
    'commission_invoiced',
    'case_fee',
    'study_fee',
    'credit',
    'provision',
    'collection',
    'payout',
  ],
  wallet: ['top_up', 'withdrawal', 'manual_credit', 'other'],
};

const KINDS: Record<string, string> = {
  collection: 'Encaissement',
  reversal: 'Annulation d’un encaissement',
  payout_hold: 'Reversement retenu',
  payout_settlement: 'Reversement effectué',
  payout_release: 'Reversement en échec, montant rendu',
  top_up: 'Recharge',
  service_payment: 'Paiement d’un service',
  refund: 'Remboursement',
  service_credit: 'Crédit décidé par un service',
  withdrawal_hold: 'Retrait retenu',
  withdrawal_settlement: 'Retrait viré',
  withdrawal_release: 'Retrait rendu',
};
export const kindName = (code: string) => labelOf(KINDS, code);

const CALLERS: Record<string, string> = {
  cleaning: 'Nettoyage',
  billing: 'Facturation',
  recovery: 'Recouvrement',
  wallet: 'Portefeuilles',
};
export const callerName = (code: string) => labelOf(CALLERS, code);

const ACCOUNTS: Record<string, string> = {
  'ksp:service_revenue': 'Produits des services',
  'ksp:commission': 'Commissions de KSP',
  'ksp:collections': 'Fonds encaissés',
  'ksp:payouts_in_transit': 'Reversements en cours',
  'ksp:prepaid_funds': 'Recharges reçues',
  'ksp:prepaid_withdrawals_in_transit': 'Retraits en cours',
  'ksp:recovery_provisions': 'Provisions du Recouvrement',
};
const HOLDER_ACCOUNTS: Record<string, string> = {
  holder: 'Fonds dus au titulaire',
  prepaid: 'Portefeuille prépayé',
};
/** Compte du grand livre : compte interne de KSP, ou `holder:<type>:<id>` / `prepaid:<type>:<id>`. */
export function accountName(code: string): string {
  const prefix = code.split(':')[0] ?? '';
  return ACCOUNTS[code] ?? HOLDER_ACCOUNTS[prefix] ?? code;
}

const OBJECTS: Record<string, string> = {
  cleaning_session: 'Séance du Nettoyage',
  cleaning_request: 'Dossier du Nettoyage',
  cleaning_claim: 'Réclamation du Nettoyage',
  cleaning_mission: 'Mission du Nettoyage',
  billing_invoice: 'Facture',
  billing_commission_invoice: 'Facture de commission',
  recovery_case_fee: 'Frais de dossier du Recouvrement',
  recovery_study_fee: 'Forfait d’étude du Recouvrement',
  recovery_provision: 'Provision du Recouvrement',
  wallet_top_up: 'Recharge du portefeuille',
};
const PARTS: Record<string, string> = {
  deposit: 'acompte',
  balance: 'solde',
  visit_fee: 'frais de visite',
  credit: 'avoir',
};
/** « Facture », « Mission du Nettoyage, acompte » : objet payé ; code brut s'il est inconnu. */
export function ledgerObjectName(object: { objectType: string; part: string | null }): string {
  const base = labelOf(OBJECTS, object.objectType);
  return object.part ? `${base}, ${labelOf(PARTS, object.part)}` : base;
}

const plural = (count: number, one: string, many: string) => `${count} ${count > 1 ? many : one}`;

const common = {
  loading: 'Chargement…',
  retry: 'Réessayer',
  loadMore: 'Afficher plus',
  loadingMore: 'Chargement de la suite…',
  all: 'Toutes',
  allMasc: 'Tous',
};

export const transactionTexts = {
  ...common,
  title: 'Transactions',
  lead: 'Toutes les transactions du grand livre, les plus récentes d’abord : encaissements, paiements, recharges, retraits, reversements et crédits, avec ce que chacune a rapporté à KSP.',
  caption: 'Transactions du grand livre',
  empty: 'Aucune transaction pour le moment.',
  emptyFiltered: 'Aucune transaction ne correspond à ces filtres.',
  noAccess: 'Votre rôle ne permet pas de lire les transactions.',
  filters: {
    title: 'Filtres',
    activity: 'Activité',
    category: 'Poste',
    kind: 'Sorte',
    caller: 'Écrite par',
    from: 'Du',
    to: 'Au (inclus)',
    clear: 'Effacer les filtres',
    byHolder: 'Titulaire sélectionné',
    byObject: 'Objet sélectionné',
    remove: 'Retirer',
    removeHolder: 'Retirer le filtre « Titulaire sélectionné »',
    removeObject: 'Retirer le filtre « Objet sélectionné »',
  },
  columns: {
    transaction: 'Transaction',
    date: 'Date',
    activity: 'Activité et poste',
    holder: 'Titulaire',
    amount: 'Montant',
    revenue: 'Produit KSP',
  },
  open: (label: string, date: string) => `Ouvrir la transaction « ${label} » du ${date}`,
  noRevenue: 'Argent de tiers',
  cancelled: 'Annulée ou remboursée',
  export: {
    open: 'Exporter (CSV)',
    pending: 'Préparation du fichier…',
    needPeriod:
      'Pour exporter, choisissez une période (du … au …) de 93 jours au plus : l’export suit les filtres affichés.',
    done: (name: string) => `Fichier « ${name} » téléchargé.`,
    fileName: (from: string, to: string) => `transactions-${from}-${to}.csv`,
  },
};

export const transactionDetailTexts = {
  ...common,
  back: 'Transactions',
  title: (kind: string) => `Transaction · ${kind}`,
  notFound: 'Cette transaction est introuvable (ou n’appartient pas à une activité que vous pouvez lire).',
  noAccess: 'Votre rôle ne permet pas de lire cette transaction.',
  summary: 'Résumé',
  date: 'Date',
  kind: 'Sorte',
  activity: 'Activité',
  category: 'Poste',
  amount: 'Montant pour le titulaire',
  gross: 'Montant brut',
  commission: (rate: string | null) => (rate ? `Commission de KSP (${rate})` : 'Commission de KSP'),
  revenue: 'Produit pour KSP',
  revenueNone: 'Aucun : argent de tiers',
  holder: 'Titulaire',
  seeWallet: 'Voir son portefeuille',
  seeHolderTransactions: 'Ses transactions',
  object: 'Objet payé',
  noObject: 'Aucun',
  openObject: 'Ouvrir',
  objectTransactions: 'Transactions de cet objet',
  description: 'Libellé',
  caller: 'Écrite par',
  reference: 'Référence',
  actor: 'Auteur',
  noActor: 'Aucun (opération automatique)',
  payout: 'Reversement concerné',
  reverses: 'Annule ou rembourse',
  reversedBy: 'Annulée ou remboursée par',
  openTransaction: 'Ouvrir la transaction',
  entries: 'Écritures',
  entriesLead: 'Comptes débités et crédités : la somme des débits égale toujours celle des crédits.',
  entriesCaption: 'Écritures de la transaction',
  account: 'Compte',
  debit: 'Débit',
  credit: 'Crédit',
};

export const platformTexts = {
  ...common,
  title: 'Portefeuille de la plateforme',
  noAccess: 'Votre rôle ne permet pas de lire le portefeuille de la plateforme.',
  lead: 'Ce que KSP a gagné, par activité et par poste, et à part l’argent que KSP détient sans qu’il lui appartienne. Lecture seule.',
  period: 'Période',
  periodHint: 'Par défaut, du premier jour du mois en cours à maintenant.',
  periodShown: (from: string, to: string) => `Du ${from} au ${to} (exclu)`,
  revenue: 'Gain sur la période',
  totalRevenue: 'Gain depuis l’origine',
  fundsHeld: 'Fonds détenus par KSP',
  fundsHeldHint: 'Chez le prestataire de paiement ou en banque : gains plus argent de tiers.',
  balanced: 'Les totaux se recoupent avec les comptes du grand livre.',
  unbalanced:
    'Écart : les totaux ne se recoupent pas avec les comptes internes du grand livre. Signalez-le à l’équipe technique.',
  byActivity: 'Par activité et par poste',
  activityCaption: (activity: string) => `Postes de l’activité ${activity}`,
  noActivity: 'Aucun gain sur la période.',
  category: 'Poste',
  periodRevenue: 'Période',
  sinceOrigin: 'Depuis l’origine',
  lines: 'Lignes',
  linesCount: (count: number) => plural(count, 'ligne', 'lignes'),
  accounts: 'Comptes de produit',
  accountsCaption: 'Soldes des comptes de produit de KSP',
  account: 'Compte',
  balance: 'Solde',
  thirdParty: 'Argent de tiers (jamais compté comme un gain)',
  customerWallets: 'Portefeuilles prépayés des clients',
  customers: (count: number) => plural(count, 'client', 'clients'),
  owedToCreditors: 'Dû aux créanciers du Recouvrement',
  creditors: (count: number) => plural(count, 'créancier', 'créanciers'),
  recoveryProvisions: 'Provisions des créanciers',
  payoutsInTransit: 'Reversements en cours',
  withdrawalsInTransit: 'Retraits en cours',
  thirdPartyTotal: 'Total de l’argent de tiers',
};

export const statementTexts = {
  ...common,
  title: 'Relevé des comptes de produit',
  lead: 'Lignes des comptes de produit de KSP, les plus récentes d’abord : positives quand KSP gagne, négatives quand un produit est rendu.',
  caption: 'Relevé du portefeuille de la plateforme',
  empty: 'Aucune ligne pour le moment.',
  emptyFiltered: 'Aucune ligne ne correspond à ces filtres.',
  date: 'Date',
  line: 'Ligne',
  activity: 'Activité et poste',
  account: 'Compte',
  amount: 'Montant',
  balanceAfter: 'Solde après',
};
