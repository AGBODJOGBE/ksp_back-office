import { FinanceHome } from './finance-home';

/**
 * `/finance` (entrée du menu) ouvre le premier onglet que les droits de la session permettent (les
 * factures pour la plupart des rôles, les transactions pour l'administrateur du Recouvrement).
 */
export default function FinancePage() {
  return <FinanceHome />;
}
