/**
 * Textes légaux — PROJETS à faire valider par un juriste avant toute commercialisation.
 * Les éléments entre crochets [À COMPLÉTER] dépendent de la structure juridique de l'éditeur.
 */
export type LegalDoc = { title: string; updated: string; sections: { h: string; p: string[] }[] };

const TBD = '[À COMPLÉTER]';
const UPDATED = '5 décembre 2026';

const SUBPROCESSORS = [
  'Supabase (base de données, authentification, fichiers) — données hébergées dans l’Union européenne (Irlande).',
  'Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, États-Unis (hébergement du site et des fonctions serveur, région Dublin).',
  'Google (Gemini), Groq, OpenAI (lecture de captures, inspection photo, résumé d’analyse) — uniquement le contenu nécessaire à la demande, sans plaque ni identité.',
  'Stripe (paiement des abonnements), Resend (envoi des e-mails) — lorsqu’ils sont activés.',
];

export const LEGAL: Record<string, LegalDoc> = {
  'mentions-legales': {
    title: 'Mentions légales',
    updated: UPDATED,
    sections: [
      {
        h: 'Éditeur',
        p: [
          `${TBD} : dénomination, forme juridique, capital, adresse du siège, SIREN/RCS, numéro de TVA, directeur de la publication, e-mail de contact.`,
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
          'Le site, sa marque, son logo et ses contenus sont protégés. Les annonces, photos et documents importés restent la propriété de leurs auteurs ; l’utilisateur garantit disposer des droits nécessaires.',
        ],
      },
      {
        h: 'Nature du service',
        p: [
          'CheckCar est une aide à la décision pour l’achat d’un véhicule d’occasion. Il ne certifie pas l’état mécanique d’un véhicule, ne consulte ni le SIV ni HistoVec et ne remplace pas une inspection par un professionnel.',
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
          `${TBD} (voir les mentions légales). Contact : ${TBD} (adresse e-mail dédiée aux données personnelles).`,
        ],
      },
      {
        h: 'Données traitées et finalités',
        p: [
          'Compte : e-mail, nom affiché, type de compte, préférences — exécution du contrat (création et gestion du compte).',
          'Dossiers véhicules : caractéristiques, prix, kilométrage, photos, documents, notes, visites, analyses — exécution du contrat.',
          'Comptes professionnels : raison sociale, SIRET, Kbis, coordonnées publiques du garage — vérification de l’entreprise (intérêt légitime : prévenir la fraude).',
          'Abonnement : statut, factures (les données de carte sont traitées par Stripe, jamais par CheckCar) — exécution du contrat et obligations comptables.',
          'Support et signalements : messages échangés — exécution du contrat.',
          'Sécurité et supervision : journaux techniques sans contenu des dossiers, compteurs d’usage de l’IA — intérêt légitime.',
          'E-mails produit (bienvenue, rapport prêt) : désactivables dans Paramètres ou par le lien de désinscription. E-mails de sécurité, d’abonnement et de support : nécessaires au service.',
        ],
      },
      {
        h: 'Intelligence artificielle',
        p: [
          'Les captures, photos et données du dossier ne sont envoyées à un fournisseur d’IA que lorsque vous lancez la fonction concernée. L’IA ne prend aucune décision produisant des effets juridiques : ses résultats sont présentés comme des indices, avec leur provenance.',
          `Fournisseurs d’IA utilisés et conditions de réutilisation des données par ces fournisseurs : ${TBD} (à confirmer avec des offres payantes qui excluent l’entraînement sur les contenus envoyés).`,
        ],
      },
      { h: 'Destinataires et sous-traitants', p: SUBPROCESSORS },
      {
        h: 'Transferts hors UE',
        p: [
          'Certains sous-traitants sont établis aux États-Unis. Les transferts reposent sur les garanties prévues par le RGPD (décision d’adéquation EU-US Data Privacy Framework lorsque le prestataire y adhère, ou clauses contractuelles types).',
          `${TBD} : vérifier et lister la garantie applicable à chaque prestataire.`,
        ],
      },
      {
        h: 'Durées de conservation',
        p: [
          'Compte et dossiers : tant que le compte est actif ; suppression définitive sur demande (au plus tard sous 30 jours).',
          'Compte inactif : après 3 ans sans connexion, un e-mail vous prévient ; sans connexion dans les 30 jours, le compte et ses données sont supprimés (sauf abonnement en cours).',
          'Liens de partage : jusqu’à leur expiration ou révocation.',
          'Factures : 10 ans (obligation comptable).',
          'Journaux techniques : 12 mois au plus.',
          'Documents de vérification professionnelle (Kbis) : durée de la relation, puis suppression.',
        ],
      },
      {
        h: 'Vos droits',
        p: [
          'Accès, rectification, effacement, limitation, opposition, portabilité, directives post-mortem.',
          'Export immédiat : Paramètres → Mes données → Télécharger mes données. Suppression : Paramètres → Supprimer mon compte (traitée sous 30 jours).',
          'Réclamation possible auprès de la CNIL (www.cnil.fr).',
        ],
      },
      {
        h: 'Cookies',
        p: [
          'CheckCar n’utilise que des cookies nécessaires (session de connexion, organisation active). Aucun cookie publicitaire ni de mesure d’audience tierce.',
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
          'Les présentes conditions encadrent l’utilisation de CheckCar, service d’organisation et d’aide à l’analyse de projets d’achat de véhicules d’occasion.',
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
          'CheckCar ne certifie pas l’état d’un véhicule, ne garantit pas l’exactitude des annonces et ne remplace pas un contrôle par un professionnel. Les montants de négociation sont des estimations indicatives.',
        ],
      },
      {
        h: 'Contenus de l’utilisateur',
        p: [
          'L’utilisateur reste propriétaire des contenus importés et garantit en avoir le droit. Il s’interdit d’importer des données personnelles de tiers non nécessaires (plaques et visages doivent être masqués si possible). CheckCar n’extrait aucune donnée automatiquement des sites d’annonces.',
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
          'Tout contenu inexact, frauduleux ou illicite peut être signalé depuis la page concernée ; l’équipe CheckCar l’examine et répond au signalement.',
        ],
      },
      {
        h: 'Responsabilité',
        p: [
          `${TBD} : clause de limitation de responsabilité conforme au droit de la consommation (validation juridique requise).`,
        ],
      },
      {
        h: 'Droit applicable',
        p: [
          'Droit français. Le consommateur peut recourir gratuitement à un médiateur de la consommation : ' +
            TBD +
            ' (nom et coordonnées du médiateur).',
        ],
      },
    ],
  },
  cgv: {
    title: 'Conditions générales de vente',
    updated: UPDATED,
    sections: [
      {
        h: 'Offres',
        p: [
          'Les offres, leurs prix TTC et leurs limites sont décrits sur la page Tarifs. Les prix peuvent évoluer ; le changement s’applique à la période suivante après information préalable.',
        ],
      },
      {
        h: 'Souscription et paiement',
        p: [
          'L’abonnement est souscrit sur le site et payé par carte via Stripe. Il est mensuel, renouvelé tacitement et résiliable à tout moment depuis l’espace Abonnement ; la résiliation prend effet en fin de période payée.',
        ],
      },
      {
        h: 'Droit de rétractation',
        p: [
          `Le consommateur dispose de 14 jours pour se rétracter. ${TBD} : recueil de la demande expresse d’exécution immédiate et de la renonciation, ou remboursement au prorata (article L221-28 du Code de la consommation — validation juridique requise).`,
        ],
      },
      {
        h: 'Abonnements professionnels',
        p: [
          'Réservés aux organisations vérifiées. ' +
            TBD +
            ' : conditions spécifiques entre professionnels (facturation, durée, responsabilité).',
        ],
      },
      { h: 'Factures', p: ['Les factures sont disponibles dans l’espace Abonnement.'] },
      {
        h: 'Réclamations et médiation',
        p: ['Support : page Support de l’application. Médiateur de la consommation : ' + TBD + '.'],
      },
    ],
  },
};
