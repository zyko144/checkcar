/**
 * Présentation de chaque section, affichée une seule fois par compte à la première ouverture.
 * Les mots entre **…** sont mis en avant (texte blanc lumineux bleu).
 * Clé = chemin de la page (sans le slash final).
 */
export type Intro = { title: string; lines: string[] };

export const INTROS: Record<string, Intro> = {
  '/dashboard': {
    title: 'Bienvenue sur Veyro',
    lines: [
      'Votre **vue d’ensemble** : dossiers en cours, favoris et visites prévues.',
      'Suivez vos **premiers pas** : chaque étape se coche toute seule quand vous l’avez faite.',
    ],
  },
  '/analyze': {
    title: 'Analyser un véhicule',
    lines: [
      'Collez le **lien de l’annonce**, son texte ou des **captures d’écran** : les informations visibles sont lues pour vous.',
      'Vous **confirmez chaque champ** avant de l’enregistrer. Rien n’est inventé.',
    ],
  },
  '/vehicles': {
    title: 'Mes véhicules',
    lines: [
      'Tous vos **dossiers** au même endroit, avec leur **statut de suivi**.',
      'Ouvrez un dossier pour lancer l’**analyse**, préparer la **visite** ou **partager** un rapport.',
    ],
  },
  '/histovec': {
    title: 'HistoVec',
    lines: [
      'HistoVec est le service **officiel et gratuit** de l’État qui retrace l’**historique** d’une voiture.',
      'Demandez le **lien** au vendeur, importez des **captures** du rapport : Veyro le compare avec l’annonce.',
      'Il repère un **kilométrage qui baisse**, un **gage**, une **opposition**, un **vol** ou des **sinistres**.',
    ],
  },
  '/compare': {
    title: 'Comparateur',
    lines: [
      'Comparez **2 à 4 véhicules** côte à côte.',
      'Les informations **inconnues** restent visibles : aucune n’est cachée ni comptée comme positive.',
    ],
  },
  '/visits': {
    title: 'Checklist et visites',
    lines: [
      'Une **checklist pas à pas** à suivre sur place, sur votre téléphone.',
      'Photos et notes sont gardées **même sans réseau**, puis envoyées automatiquement.',
    ],
  },
  '/documents': {
    title: 'Documents',
    lines: [
      'Rangez **contrôles techniques**, **factures** et rapports du vendeur.',
      'Ils restent **privés** : vous seul y avez accès, sauf si vous partagez un dossier.',
    ],
  },
  '/knowledge': {
    title: 'Base de connaissances',
    lines: [
      'Des fiches **sourcées** sur les règles à connaître et les **points de vigilance**.',
      'Chaque fiche cite ses **sources officielles**.',
    ],
  },
  '/settings/billing': {
    title: 'Abonnement',
    lines: [
      'Veyro est **gratuit pendant la bêta**.',
      'Demandez à être **prévenu** à l’ouverture des offres depuis la page Tarifs.',
    ],
  },
  '/settings': {
    title: 'Paramètres',
    lines: [
      'Votre **profil**, la **double authentification** et vos **préférences e-mail**.',
      'Vous pouvez **télécharger vos données** ou **supprimer votre compte** à tout moment.',
    ],
  },
  '/pro': {
    title: 'Espace professionnel',
    lines: [
      'Pilotez votre **parc**, votre **équipe** et vos **rapports clients**.',
      'Les indicateurs sont calculés sur vos **vraies données**.',
    ],
  },
  '/pro/fleet': {
    title: 'Parc automobile',
    lines: [
      'Votre **stock** et les dossiers de chaque véhicule.',
      'Filtrez, **affectez** un collaborateur ou **importez** un fichier CSV.',
    ],
  },
  '/pro/shared': {
    title: 'Dossiers partagés',
    lines: [
      'Les **rapports transmis** à vos clients.',
      'Chaque lien est **révocable** à tout moment.',
    ],
  },
  '/pro/team': {
    title: 'Équipe',
    lines: ['Invitez vos **collaborateurs** et donnez-leur le bon **rôle**.'],
  },
  '/pro/stats': {
    title: 'Statistiques',
    lines: ['L’**activité** de votre organisation : dossiers, analyses et partages.'],
  },
  '/pro/billing': {
    title: 'Abonnement pro',
    lines: [
      'Les offres pro sont réservées aux **entreprises vérifiées** et seront ouvertes après la **bêta**.',
    ],
  },
  '/pro/verification': {
    title: 'Vérification',
    lines: [
      'Envoyez votre **SIRET** et votre **Kbis** : une fois vérifiée, votre entreprise obtient une **fiche publique**.',
    ],
  },
  '/pro/settings': {
    title: 'Paramètres pro',
    lines: ['Le **nom** de votre organisation et la **matrice des rôles**.'],
  },
};

/** Découpe une ligne en segments, `strong` pour les mots entre **…**. */
export function introSegments(line: string) {
  return line.split(/\*\*(.+?)\*\*/g).map((text, i) => ({ text, strong: i % 2 === 1 }));
}
