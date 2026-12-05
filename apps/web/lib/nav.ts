import {
  BadgeCheck,
  BarChart3,
  BookOpen,
  Car,
  ClipboardCheck,
  CreditCard,
  FileClock,
  FileText,
  LayoutDashboard,
  Scale,
  ScanSearch,
  Settings,
  Share2,
  Users,
  Warehouse,
  type LucideIcon,
} from 'lucide-react';

export type Section = {
  slug: string;
  label: string;
  icon: LucideIcon;
  description: string;
  phase: number;
  /** Mise en avant dans le menu : texte blanc traversé par le reflet bleu. */
  highlight?: boolean;
};

/** Navigation particulier (cahier §3.2). `phase` = phase de livraison de l'écran. */
export const APP_SECTIONS: Section[] = [
  { slug: 'dashboard', label: 'Vue d’ensemble', icon: LayoutDashboard, description: '', phase: 2 },
  {
    slug: 'analyze',
    label: 'Analyser un véhicule',
    icon: ScanSearch,
    description: 'Créez un dossier à partir d’une annonce, d’une saisie ou de vos documents.',
    phase: 4,
  },
  {
    slug: 'vehicles',
    label: 'Mes véhicules',
    icon: Car,
    description: 'Retrouvez vos dossiers, favoris et leur statut de suivi.',
    phase: 4,
  },
  {
    slug: 'histovec',
    label: 'HistoVec',
    icon: FileClock,
    description: 'Comparez le rapport HistoVec du vendeur avec l’annonce.',
    phase: 12,
    highlight: true,
  },
  {
    slug: 'compare',
    label: 'Comparateur',
    icon: Scale,
    description: 'Comparez 2 à 4 véhicules, inconnues comprises.',
    phase: 8,
  },
  {
    slug: 'visits',
    label: 'Checklist / visites',
    icon: ClipboardCheck,
    description: 'Préparez et réalisez vos visites sur place.',
    phase: 7,
  },
  {
    slug: 'documents',
    label: 'Documents',
    icon: FileText,
    description: 'Contrôles techniques, factures et rapports HistoVec partagés par le vendeur.',
    phase: 7,
  },
  {
    slug: 'knowledge',
    label: 'Base de connaissances',
    icon: BookOpen,
    description: 'Points de vigilance documentés et sourcés par motorisation.',
    phase: 5,
  },
  {
    slug: 'settings/billing',
    label: 'Abonnement',
    icon: CreditCard,
    description: 'Votre offre, votre consommation et vos factures.',
    phase: 10,
  },
  {
    slug: 'settings',
    label: 'Paramètres',
    icon: Settings,
    description: 'Profil, préférences, confidentialité et abonnement.',
    phase: 3,
  },
];

export const PRO_SECTIONS: Section[] = [
  { slug: '', label: 'Vue générale', icon: LayoutDashboard, description: '', phase: 9 },
  {
    slug: 'fleet',
    label: 'Parc automobile',
    icon: Warehouse,
    description: 'Gérez votre stock et les dossiers de vos véhicules.',
    phase: 9,
  },
  {
    slug: 'shared',
    label: 'Dossiers partagés',
    icon: Share2,
    description: 'Rapports transmis à vos clients, révocables à tout moment.',
    phase: 8,
  },
  {
    slug: 'team',
    label: 'Équipe',
    icon: Users,
    description: 'Invitez vos collaborateurs et attribuez leurs rôles.',
    phase: 3,
  },
  {
    slug: 'stats',
    label: 'Statistiques',
    icon: BarChart3,
    description: 'Véhicules actifs, rapports produits, dossiers incomplets.',
    phase: 9,
  },
  {
    slug: 'billing',
    label: 'Facturation',
    icon: CreditCard,
    description: 'Abonnement, factures et moyens de paiement.',
    phase: 10,
  },
  {
    slug: 'verification',
    label: 'Vérification',
    icon: BadgeCheck,
    description: 'Justificatifs de l’entreprise et fiche publique.',
    phase: 10,
  },
  {
    slug: 'settings',
    label: 'Paramètres',
    icon: Settings,
    description: 'Informations de l’organisation.',
    phase: 9,
  },
];

/** Lien d'administration selon le rôle plateforme (lu en base). */
export function adminHref(roles: string[]) {
  if (roles.includes('admin')) return '/admin';
  if (roles.includes('support')) return '/admin/support';
  if (roles.includes('reviewer')) return '/admin/organizations';
  if (roles.includes('editor')) return '/admin/knowledge';
  return null;
}
