/**
 * Point d'entrée `@/features/payment/nav` : droits d'affichage et adresses seulement, pour les onglets
 * de la Finance (premier chargement de tout le module), sans les écrans ni leurs textes (voir l'index).
 */
export { type PaymentAccess, paymentAccess } from './access';
export { paymentPaths } from './paths';
