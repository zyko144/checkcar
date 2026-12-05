import type { IconName } from './ui';

/** Écrans accessibles depuis l'accueil ; `phase` = phase de livraison (roadmap). */
export const SECTIONS: Record<
  string,
  { title: string; icon: IconName; description: string; phase: number }
> = {
  analyze: {
    title: 'Analyser une annonce',
    icon: 'pulse',
    description: 'Collez le lien d’une annonce ou saisissez les informations du véhicule.',
    phase: 4,
  },
  visits: {
    title: 'Checklist de visite',
    icon: 'shield-check',
    description: 'Vérifiez le véhicule point par point sur place, même hors ligne.',
    phase: 7,
  },
  compare: {
    title: 'Comparer des véhicules',
    icon: 'scale-balance',
    description: 'Comparez 2 à 4 véhicules, inconnues comprises.',
    phase: 8,
  },
  knowledge: {
    title: 'Nos conseils',
    icon: 'book-open-variant',
    description: 'Points de vigilance documentés et sourcés par motorisation.',
    phase: 5,
  },
  premium: {
    title: 'CheckCar Premium',
    icon: 'crown',
    description: 'Plus d’analyses, rapports PDF, comparateur avancé et historique.',
    phase: 10,
  },
  reports: {
    title: 'Mes rapports',
    icon: 'file-document-outline',
    description: 'Vos rapports d’analyse et de visite.',
    phase: 7,
  },
  notifications: {
    title: 'Notifications',
    icon: 'bell-outline',
    description: 'Rapport prêt, invitations, sécurité.',
    phase: 11,
  },
  help: {
    title: 'Aide & contact',
    icon: 'help-circle-outline',
    description: 'Questions fréquentes et support.',
    phase: 11,
  },
};
