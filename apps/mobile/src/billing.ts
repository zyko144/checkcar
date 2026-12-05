/**
 * Facturation mobile (ADR-0016). Les achats intégrés ne sont PAS activés : vendre des fonctionnalités numériques
 * dans l'app peut imposer les systèmes de paiement d'Apple / Google. Tant que ces règles ne sont pas validées
 * (docs/billing.md), le seul fournisseur est « web » : l'utilisateur gère son abonnement sur le site.
 */
import { Linking } from 'react-native';
import { WEB_URL } from './supabase';

export interface MobileBillingProvider {
  readonly id: 'web' | 'app_store' | 'google_play';
  /** Ouvre le parcours d'abonnement (jamais d'octroi de droit côté app : le serveur fait foi). */
  manage(): Promise<void>;
}

export const webBilling: MobileBillingProvider = {
  id: 'web',
  manage: async () => {
    await Linking.openURL(`${WEB_URL}/settings/billing`);
  },
};
