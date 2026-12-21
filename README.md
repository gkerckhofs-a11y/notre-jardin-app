# Notre Jardin — bêta connectée
Application PWA à deux, avec Firebase Auth et Firestore. Le dépôt public ne contient aucune configuration réelle de production.
Le frontend de démonstration existant n'est pas remplacé.

## Déploiement
Utiliser le workflow GitHub décrit plus bas. Le frontend de production doit être compilé avec `npm ci && npm run build`.
Ne pas utiliser le mode test de Firestore. La base Firestore doit rester fermée aux comptes non autorisés.

## Validation avant tout contenu intime
Ouvrir l'URL de Hosting retournée par la CLI. Les deux personnes se connectent chacune avec leur compte Google prévu. Une seule génère une clé de 256 bits et la transmet à l'autre par un canal sûr, hors application. Garder une copie dans un gestionnaire de mots de passe. Sans cette clé, les contenus ne sont pas récupérables. Ne jamais transmettre cette clé à un assistant ni par un lien URL.
Tester sur les deux appareils avec des messages, météos, souvenirs et aménagements fictifs. Tester un compte Google tiers : accès Firestore refusé. Tester le verrouillage, la fermeture, une clé incorrecte et la resynchronisation du jardin.
L'authentification Google est active et Firestore est créé en production, mais le déploiement Hosting/règles et les essais sur appareils physiques restent à faire.
AES-GCM 256 bits, IV aléatoire 96 bits et données authentifiées liées au chemin/à l'auteur. La clé reste en mémoire ; ni texte clair ni clé ne sont envoyés à Firestore. Les métadonnées (UID, horaires, taille) restent visibles au service. Cela ne constitue pas un audit indépendant ; ne pas utiliser de données sensibles avant validation. Pas de sauvegarde/récupération de clé, de rotation, d'historique illimité (150 derniers événements), ni notifications distantes/IA active/match secret dans cette bêta.
Règles prototypes à revoir et durcir avant toute utilisation réelle.
Les idées du Jardinier sont locales, prédéfinies.

## Tests réalisés
35 scénarios d'autorisation Firestore (émulateur, projet fictif) : comptes autorisés, tiers, non vérifié, autre fournisseur, spoofing auteur, accès public, surdimensionnement, type/validation, champs supplémentaires, suppression et modification illicites. Tous passés.
AES-GCM : aller-retour et détection de substitution de contexte, passés.

## Travail avec GitHub
Ce dépôt public contient uniquement le code source générique et les illustrations, pas les conversations, les identités des utilisateurs, la configuration Firebase réelle ni les clés privées.
Les adresses réelles des comptes autorisés ne sont pas dans Git : les règles versionnées utilisent des adresses fictives non utilisables en production. Le workflow manuel de publication injecte les deux adresses à partir de secrets GitHub (`JARDIN_OWNER_EMAIL`, `JARDIN_PARTNER_EMAIL`). La publication échoue si elles manquent. Ne jamais déployer le modèle de règles fictif sur la base de production.

La CI compile et teste dans un émulateur Firestore isolé (projet demo-notre-jardin). Le workflow de publication est manuel, uniquement depuis main, et reteste le code. Définir les secrets GitHub `FIREBASE_WEB_CONFIG` (JSON de configuration du SDK Web) et `FIREBASE_PROJECT_ID` en plus des deux adresses. Configurer d'abord la fédération d'identité Google Cloud pour ce dépôt et cette branche uniquement, ainsi qu'un compte de service dédié à Firebase Hosting et aux règles Firestore ; renseigner les variables GitHub `FIREBASE_WIF_PROVIDER` et `FIREBASE_DEPLOY_SERVICE_ACCOUNT`. Ne pas donner de rôle Owner ou Editor au compte de service. Aucun identifiant permanent ne doit être commité.
Pour un déploiement local exceptionnel, préparer les règles dans une copie jetable avec `node tools/production-rules.mjs` en utilisant les deux variables d'environnement prévues, puis déployer depuis cette copie et jamais commiter ses règles.

## Petites attentions
Depuis l’accueil, le jardin ou l’onglet Cœurs, envoyer Amour, Reconnaissance, Désir, Admiration, Tendresse ou Complicité avec un mot facultatif (280 caractères). Les attentions sont des événements chiffrés et synchronisés ; l’historique utilise les 150 derniers événements partagés. Une nouvelle attention reçue affiche un message discret lorsque le jardin est ouvert et synchronisé. Aucun score n’est associé. Suppression par l’auteur uniquement. Aucun push à distance dans cette bêta.

## Version 1.1–1.2
- Échanges : historique accessible par lots supplémentaires de 150, dates, brouillons par canal et souvenirs conservés pendant les mises à jour, isolation des documents illisibles.
- Météo : affichage de la météo intérieure et amoureuse avec la date. La récompense quotidienne se base sur deux grands soleils amoureux confirmés par le serveur, sans pénalité. Les récompenses historiques restent inchangées.
- Jardin : cinq paliers et plantes variées, galerie des étapes, collection réutilisable. Les données existantes sont compatibles, aucune migration destructrice.
- Cœurs : réponse rapide par une nouvelle attention.
- Notifications locales : opt-in, horaires silencieux en Belgique, texte générique, application ouverte en arrière-plan uniquement. Pas de notification lorsque l'application est fermée ; cela exige un service d'envoi fiable côté serveur et une configuration supplémentaire. Aucun contenu intime n'est transmis par notification.
- La clé partagée reste en mémoire et ne peut pas être récupérée par le serveur. Conservez une copie sécurisée. Il n'y a pas de rotation automatique.
- Tests supplémentaires dans tests/experience.mjs et tests/flows.mjs (modules et parcours avec Firebase simulé). Les règles Firestore et le workflow de déploiement restent identiques. Les tests de téléphone, Google réel et notifications système nécessitent vos appareils.

## Version 1.3 — Le Refuge
- Trois sous-espaces : Dialogue, Invitations, Exercices. Amorces de dialogue modifiables, huit questions, cadre facultatif.
- Quatre types de proposition (parler, écouter, pause, se retrouver), texte et créneau facultatifs, réponse libre, retrait ou clôture. Une pause n'exige jamais l'accord du partenaire. Aucun score ni récompense ne dépend de la réponse.
- Quatre exercices guidés (besoins, écoute, réconciliation sans pression, rendez-vous hebdomadaire). Les brouillons ne sont jamais envoyés automatiquement.
- Les invitations et réponses restent des messages chiffrés compatibles avec les anciennes versions ; les données supplémentaires sont à l'intérieur de l'enveloppe AES-GCM. Pas de nouveau droit Firestore ni de migration destructive. Les réponses concurrentes sont traitées dans l'ordre des dates serveur, avec un départage stable. Les créneaux sont des propositions, pas des événements de calendrier ni des alarmes.
- Tests de validation, consentement, chiffrement et flux simulés ajoutés. Les tests avec les deux comptes réels et sur les téléphones restent à réaliser. Le Refuge est un outil de communication, pas une prise en charge thérapeutique.
