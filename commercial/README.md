# LoveGarden 2.2 · Le Ludificateur

Bêta web installable destinée à Android. Interface en français, inscription déclarative Belgique et France, à partir de 18 ans. Le choix du pays ne remplace pas la configuration des pays de diffusion sur Google Play. Gratuit pendant les tests. Les montants Premium de 3,99 € par mois et 39,99 € par an pour deux sont indicatifs. Paiements désactivés par défaut. Voir [le protocole Google Play](PLAY.md) avant activation.

## Vérification depuis la racine

- Installer les dépendances avec `npm ci` et `npm ci --prefix functions`.
- Exécuter `node commercial/test.mjs`, puis `TEST_LOVEGARDEN=1 node tests/flows.mjs`.
- Avec Java 21, exécuter `npx --yes firebase-tools@14.27.0 emulators:exec --project demo-notre-jardin --only firestore "node tests/rules.mjs"`. Ce test utilise une base éphémère, vérifie les règles des deux versions et confronte deux acceptations simultanées.
- Compiler via `node commercial/build.mjs`. Sans LOVEGARDEN_WEB_CONFIG, le résultat ne contient que des paramètres fictifs.

## Bêta connectée à préparer

Utiliser un projet dédié dont l’identifiant commence par `lovegarden-`. Configurer Auth Google, domaines autorisés, Firestore européen, facturation et accès minimal de la fonction coupleAccess. Fournir sa configuration web JSON par LOVEGARDEN_WEB_CONFIG. Les fichiers de déploiement sont dans commercial/dist. Ne jamais utiliser le projet privé ou ses identifiants. Activer la suppression TTL sur deletions.expireAt. Surveiller les suppressions interrompues et relancer la purge des sous-collections orphelines en cas d’erreur. Les notifications distantes et le modèle IA privé sont désactivés dans cette édition.

Le premier membre crée sa clé, puis un lien dans Mon couple. Chaque nouveau lien annule le précédent. Transmettre la phrase par un autre canal. Le premier compte admissible qui utilise le lien peut occuper la seconde place. Une invitation envoyée à la mauvaise personne doit être révoquée avant utilisation.

La sortie retire immédiatement le profil du jardin, la météo et les invitations. Les contenus déjà partagés restent accessibles à l’autre personne, qui ne pourra pas réinviter dans cet ancien jardin. La dernière sortie déclenche la purge du jardin. Supprimer son compte nécessite une réauthentification Google. Prévoir une revue de sécurité, un parcours de suppression hors application et une politique de confidentialité avant ouverture publique. Tester sur deux téléphones Android réels avant distribution.
