# LoveGarden 2.2 · Abonnement Google Play pour deux

Version de développement. Le lanceur ouvre le jardin dans le navigateur. Le bouton Mon couple crée une réservation de dix minutes, puis ouvre l’activité Android via un lien explicite ciblant le paquet. Le bouton Google Play affiche la confirmation du store. Aucun jeton Firebase ni contenu du jardin ne transite dans ce lien.

## Configuration de test interne

1. Confirmer le nom de paquet provisoire `be.leludificateur.lovegarden` avant tout premier envoi à Play. Utiliser un projet commercial Firebase `lovegarden-…` distinct. Le site et l’APK doivent partager le même projet.
2. Dans Play Console, créer l’abonnement `lovegarden_premium` et deux forfaits de base renouvelables en Belgique et en France. Définir `monthly` à 3,99 € pour P1M et `annual` à 39,99 € pour P1Y. Pas d’offre promotionnelle dans cette version. Activer les forfaits sur la piste de test et inscrire les comptes comme testeurs de licence.
3. Activer Google Play Android Developer API. Accorder à l’identité d’exécution des fonctions commerciales uniquement les permissions nécessaires aux achats et abonnements de cette application. Configurer les notifications Google Play en temps réel sur le sujet Pub/Sub `lovegarden-play` et autoriser la publication par Google Play. Ne jamais déposer de compte de service dans le dépôt. Activer les règles TTL sur le champ expireAt des collections checkouts, checkoutLocks et deletions.
4. À la racine, installer les dépendances avec `npm ci`. Fournir LOVEGARDEN_WEB_CONFIG et PLAY_ENABLED=true au moment de lancer `node commercial/build.mjs`. Définir aussi PLAY_ENABLED=true dans l’environnement des fonctions du projet de test. Utiliser uniquement commercial/dist pour le déploiement commercial. Prévoir des limites de trafic et alertes de coût avant accès public.
5. Avec Java 17, SDK 36 et Gradle 8.13, lancer `gradle -p commercial/android -PloveGardenProject=lovegarden-ID assembleDebug testDebugUnitTest` en remplaçant lovegarden-ID par le véritable identifiant. Le projet par défaut est fictif. Préparer un bundle signé pour la piste interne, avec signature gérée en dehors du dépôt.

## Droits et vérifications

Le serveur interroge subscriptionsv2, vérifie le produit, le pays, la formule et le compte opaque, actualise Firestore en transaction puis confirme l’achat à Google. Les reçus sont indexés par empreinte. Les notifications relisent l’état Google et les anciens jetons remplacés sont neutralisés. Le statut est recalculé pour le jardin actuel à chaque lecture. Seul le payeur conserve son abonnement après séparation. Quitter ou supprimer son compte ne résilie pas le prélèvement Google. Une suppression définitive retire le lien de restauration avec l’ancien compte. Prévoir un parcours d’assistance avant lancement.

Aucun service existant n’est bloqué par cette bêta. Définir les avantages Premium et vérifier le droit côté serveur avant de vendre. Les réservations réduisent le risque de double paiement sans garantir l’exclusion de deux achats différés sur des comptes Play différents.

## Recette sur Android restant à faire

- Avec deux testeurs, acheter avec le moyen de paiement test approuvé. Vérifier la confirmation dans Play, le statut des deux membres et l’absence de droit dans un second jardin.
- Vérifier le refus de carte, le paiement différé, le retour après fermeture de l’application et la restauration après réinstallation. Vérifier qu’aucun nouveau paiement n’est demandé au partenaire.
- Simuler un renouvellement, une résiliation avant échéance, une suspension, une reprise et un remboursement. Contrôler les notifications de bout en bout et la fin du droit à échéance.
- Vérifier les deux périodes, les prix localisés, les liens de gestion, le comportement après séparation et la récupération après indisponibilité de l’API. Ne jamais publier les reçus de test.

Documentation Google consultée le 23 décembre 2026 · [Billing Android](https://developer.android.com/google/play/billing/integrate) · [Cycle de vie](https://developer.android.com/google/play/billing/lifecycle/subscriptions) · [Tests](https://developer.android.com/google/play/billing/test)
