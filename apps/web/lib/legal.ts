/**
 * Textes légaux — version « bêta gratuite éditée par un particulier ».
 * À réviser (et faire valider par un juriste) avant d'ouvrir les abonnements : éditeur professionnel,
 * médiateur de la consommation, rétractation, conditions entre professionnels.
 */
import { CONTACT_EMAIL } from './beta';

export type LegalDoc = { title: string; updated: string; sections: { h: string; p: string[] }[] };

const UPDATED = '5 décembre 2026';

const SUBPROCESSORS = [
  'Supabase (base de données, authentification, fichiers) — données hébergées dans l’Union européenne (Irlande).',
  'Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, États-Unis (hébergement du site et des fonctions serveur, région Dublin).',
  'Groq, Google (Gemini) et OpenAI (lecture de captures, inspection photo, résumé d’analyse) — uniquement le contenu nécessaire à la demande, sans plaque ni identité.',
  'Resend (envoi des e-mails) lorsqu’il est activé. Aucun prestataire de paiement pendant la bêta.',
];

export const LEGAL: Record<string, LegalDoc> = {
  'mentions-legales': {
    title: 'Mentions légales',
    updated: UPDATED,
    sections: [
      {
        h: 'Éditeur',
        p: [
          'Veyro est un service en version bêta, gratuit, édité à titre non professionnel par un particulier. Conformément à la loi pour la confiance dans l’économie numérique (article 6, III, 2), ses coordonnées ont été communiquées à l’hébergeur.',
          `Contact : ${CONTACT_EMAIL}`,
        ],
      },
      {
        h: 'Hébergement',
        p: [
          'Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, États-Unis — https://vercel.com.',
          'Données applicatives : Supabase, région Union européenne (Irlande).',
        ],
      },
      {
        h: 'Propriété intellectuelle',
        p: [
          'Le site, son nom, son logo et ses contenus sont protégés. Les annonces, photos et documents importés restent la propriété de leurs auteurs ; l’utilisateur garantit disposer des droits nécessaires.',
        ],
      },
      {
        h: 'Nature du service',
        p: [
          'Veyro est une aide à la décision pour l’achat d’un véhicule d’occasion. Il ne certifie pas l’état mécanique d’un véhicule, ne consulte ni le SIV ni HistoVec et ne remplace pas une inspection par un professionnel.',
        ],
      },
    ],
  },
  confidentialite: {
    title: 'Politique de confidentialité',
    updated: UPDATED,
    sections: [
      {
        h: 'Responsable du traitement',
        p: [
          `L’éditeur de Veyro (voir les mentions légales). Contact pour toute question sur vos données : ${CONTACT_EMAIL}`,
        ],
      },
      {
        h: 'Données traitées et finalités',
        p: [
          'Compte : e-mail, nom affiché, type de compte, préférences — exécution du contrat (création et gestion du compte).',
          'Dossiers véhicules : caractéristiques, prix, kilométrage, photos, documents, notes, visites, analyses — exécution du contrat.',
          'Comptes professionnels : raison sociale, SIRET, Kbis, coordonnées publiques du garage — vérification de l’entreprise (intérêt légitime : prévenir la fraude).',
          'Support et signalements : messages échangés — exécution du contrat.',
          'Sécurité et supervision : journaux techniques sans contenu des dossiers, compteurs d’usage de l’IA — intérêt légitime.',
          'E-mails produit (bienvenue, rapport prêt) : désactivables dans Paramètres ou par le lien de désinscription. E-mails de sécurité et de support : nécessaires au service.',
        ],
      },
      {
        h: 'Intelligence artificielle',
        p: [
          'Les captures, photos et données du dossier ne sont envoyées à un fournisseur d’IA que lorsque vous lancez la fonction concernée, et seulement le contenu nécessaire. L’IA ne prend aucune décision produisant des effets juridiques : ses résultats sont présentés comme des indices, avec leur provenance.',
          'Fournisseurs utilisés, dans l’ordre : Groq, Google (Gemini), OpenAI. Leurs conditions d’utilisation des contenus envoyés dépendent de l’offre souscrite ; Veyro privilégie les offres qui excluent l’entraînement sur ces contenus.',
        ],
      },
      { h: 'Destinataires et sous-traitants', p: SUBPROCESSORS },
      {
        h: 'Transferts hors UE',
        p: [
          'Certains sous-traitants sont établis aux États-Unis. Les transferts reposent sur les garanties prévues par le RGPD : décision d’adéquation (EU-US Data Privacy Framework) lorsque le prestataire y adhère, ou clauses contractuelles types de la Commission européenne.',
        ],
      },
      {
        h: 'Durées de conservation',
        p: [
          'Compte et dossiers : tant que le compte est actif ; suppression définitive sur demande (au plus tard sous 30 jours).',
          'Compte inactif : après 3 ans sans connexion, un e-mail vous prévient ; sans connexion dans les 30 jours, le compte et ses données sont supprimés.',
          'Liens de partage : jusqu’à leur expiration ou révocation.',
          'Journaux techniques : 12 mois au plus.',
          'Documents de vérification professionnelle (Kbis) : durée de la relation, puis suppression.',
        ],
      },
      {
        h: 'Vos droits',
        p: [
          'Accès, rectification, effacement, limitation, opposition, portabilité, directives post-mortem.',
          'Export immédiat : Paramètres → Mes données → Télécharger mes données. Suppression : Paramètres → Supprimer mon compte (traitée sous 30 jours).',
          `Pour toute autre demande : ${CONTACT_EMAIL}. Vous pouvez aussi adresser une réclamation à la CNIL (www.cnil.fr).`,
        ],
      },
      {
        h: 'Cookies',
        p: [
          'Veyro n’utilise que des cookies nécessaires (session de connexion, organisation active). Aucun cookie publicitaire ni de mesure d’audience tierce.',
        ],
      },
    ],
  },
  cgu: {
    title: 'Conditions générales d’utilisation',
    updated: UPDATED,
    sections: [
      {
        h: 'Objet',
        p: [
          'Les présentes conditions encadrent l’utilisation de Veyro, service gratuit (version bêta) d’organisation et d’aide à l’analyse de projets d’achat de véhicules d’occasion.',
        ],
      },
      {
        h: 'Bêta',
        p: [
          'Le service est fourni gratuitement, en version bêta : des fonctionnalités peuvent évoluer, être interrompues ou présenter des erreurs. Vos retours sont les bienvenus via la page Support.',
        ],
      },
      {
        h: 'Compte',
        p: [
          'Le service est réservé aux personnes majeures. L’utilisateur fournit des informations exactes et protège ses identifiants. Un compte peut être suspendu en cas de fraude, d’usurpation ou de violation des présentes conditions, avec indication du motif.',
        ],
      },
      {
        h: 'Limites du service',
        p: [
          'Les analyses reposent sur les informations fournies par l’utilisateur, les documents importés et des fiches sourcées. Une information inconnue est affichée comme inconnue, jamais comme favorable.',
          'Veyro ne certifie pas l’état d’un véhicule, ne garantit pas l’exactitude des annonces et ne remplace pas un contrôle par un professionnel. Les montants de négociation sont des estimations indicatives.',
        ],
      },
      {
        h: 'Contenus de l’utilisateur',
        p: [
          'L’utilisateur reste propriétaire des contenus importés et garantit en avoir le droit. Il s’interdit d’importer des données personnelles de tiers non nécessaires (masquer plaques et visages si possible). Veyro n’extrait aucune donnée automatiquement des sites d’annonces.',
        ],
      },
      {
        h: 'Partage',
        p: [
          'Un lien de partage donne accès aux seules sections choisies, jusqu’à son expiration ou sa révocation. L’utilisateur est responsable des personnes à qui il le transmet.',
        ],
      },
      {
        h: 'Comptes professionnels',
        p: [
          'Les comptes professionnels sont soumis à vérification (SIRET, Kbis). La mention « vérifié » porte sur l’existence de l’entreprise, pas sur la qualité des véhicules vendus.',
        ],
      },
      {
        h: 'Signalement',
        p: [
          'Tout contenu inexact, frauduleux ou illicite peut être signalé depuis la page concernée ou à ' +
            CONTACT_EMAIL +
            ' ; il est examiné et fait l’objet d’une réponse.',
        ],
      },
      {
        h: 'Responsabilité',
        p: [
          'Veyro est une aide à la décision gratuite : la décision d’achat et les vérifications sur le véhicule restent sous la responsabilité de l’utilisateur. Rien dans les présentes ne limite les droits que la loi accorde aux consommateurs.',
        ],
      },
      { h: 'Droit applicable', p: ['Droit français. Contact : ' + CONTACT_EMAIL + '.'] },
    ],
  },
  cgv: {
    title: 'Conditions générales de vente',
    updated: UPDATED,
    sections: [
      {
        h: 'Pendant la bêta',
        p: [
          'Veyro est entièrement gratuit pendant la bêta : aucun abonnement n’est vendu et aucun moyen de paiement n’est demandé.',
          'Les offres affichées sur la page Tarifs sont indicatives. Des conditions générales de vente complètes (prix, paiement, droit de rétractation, médiation de la consommation) seront publiées avant l’ouverture des abonnements, et rien ne sera facturé sans votre accord explicite.',
        ],
      },
      { h: 'Contact', p: [CONTACT_EMAIL] },
    ],
  },
};
