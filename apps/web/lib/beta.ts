/**
 * Bêta gratuite : tant que `NEXT_PUBLIC_PAYMENTS_ENABLED` ne vaut pas « true », aucun paiement n'est possible
 * (boutons d'achat remplacés, route de paiement refusée). À activer seulement une fois le statut d'entreprise,
 * le médiateur et les CGV en place.
 */
export const paymentsEnabled = () => process.env.NEXT_PUBLIC_PAYMENTS_ENABLED === 'true';
export const CONTACT_EMAIL = 'veyrocontactt@gmail.com';
