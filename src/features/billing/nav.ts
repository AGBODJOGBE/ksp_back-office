/**
 * Point d'entrée `@/features/billing/nav` : droits d'affichage et adresses seulement, pour les onglets
 * de la Finance (premier chargement de tout le module). L'index emporte les écrans chargés à la demande
 * (`dynamic()` au niveau du module, donc jamais retirés du paquet) et leurs textes.
 */
export { type BillingAccess, billingAccess } from './access';
export { billingPaths } from './paths';
