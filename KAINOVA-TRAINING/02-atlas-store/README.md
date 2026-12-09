# Atlas Store — Kainova Training · Projet 02

> **État au 9 décembre 2026 : migration du backend de Supabase vers Neon en cours. La boutique sur Vercel fonctionne provisoirement en mode laboratoire local.** Ne pas la présenter comme une boutique commerciale avec commandes serveur opérationnelles.

## Accès aux interfaces

- Boutique : https://projets-1-02-atlas-store.vercel.app/
- Administration locale : https://projets-1-02-atlas-store.vercel.app/admin.html
- Laboratoire explicite : https://projets-1-02-atlas-store.vercel.app/admin.html?lab=1

Le laboratoire n'exige aucun mot de passe car **il ne s'agit pas d'une administration privée** : ses données (produits, catégories, panier, commandes d'essai, stocks) sont enregistrées uniquement dans ce navigateur par `localStorage`. Utiliser seulement des coordonnées fictives. Pas de paiement ni de livraison réelle. Les essais ne sont pas partagés entre appareils.

## Migration Neon — progression vérifiée

**Neon créé et configuré** dans une organisation existante du plugin Neon, sur un projet **distinct de `entra`** :

- Projet : `falling-glade-11831380` ; base `atlas_store` ; branche `production`.
- PostgreSQL : 13 tables et RLS activé. Le rôle visiteur a uniquement les droits de lecture filtrée sur le catalogue et les paramètres publics, pas sur les commandes.
- Données initiales importées depuis les scripts de ce dépôt : **16 produits fictifs [TEST], 4 catégories, 31 variantes et 32 images référencées**. Aucun historique de commande importé par le seed.
- Neon Managed Better Auth, Data API et un bucket d'images `atlas-products` activés. Inscription publique désactivée, vérification d'adresse email exigée.
- Les scripts sont dans `neon/migrations/` et `neon/seed.sql`.

**Non encore réalisé / non validé :** API Neon sécurisée de création/suivi de commande, auth du premier administrateur, CRUD complet connecté, téléversement d'images, tests d'intégration dans le navigateur et bascule du site Vercel vers Neon. Le catalogue Neon existe mais **n'est pas encore la source de données du site en production**.

L'ancienne URL et clé publique Supabase ont été retirées de `js/config.js` sur `main`, afin de ne pas laisser la boutique dépendre du projet Supabase qui est inactif. Les fichiers techniques `supabase/` restent dans l'historique/code source pendant la migration mais ne sont plus exécutés par défaut. **Le projet Supabase Atlas n'a pas été supprimé définitivement** ; l'intégration Supabase disponible ne propose pas l'opération de suppression d'un projet.

Voir [le journal détaillé](docs/NEON_MIGRATION.md).

## Objectif pédagogique

Apprendre progressivement à construire une application e-commerce interactive : manipulation du DOM, événements, tableaux et objets, recherche, filtres combinés, tri, variantes, panier, calculs en FCFA, sauvegarde locale, états vides, gestion d'erreurs et, dans cette évolution, notions de base de données, autorisations et API.

## Structure

| Fichiers | Responsabilité |
| --- | --- |
| `index.html`, `css/style.css`, `js/app.js` | Interfaces publiques, navigation, catalogue, panier et formulaires |
| `admin.html`, `css/admin.css`, `js/admin.js` | Administration locale actuelle, future authentification |
| `js/products.js`, `js/catalog.js` | Jeu de démonstration et moteur de filtrage |
| `js/lab-store.js`, `js/cart.js`, `js/storage.js` | Opérations du laboratoire, panier et persistance locale |
| `js/api.js`, `js/live-catalog.js`, `js/config.js` | Interface de communication, actuellement en attente de bascule Neon |
| `neon/migrations/`, `neon/seed.sql` | Schéma, politiques SQL et jeu de données Neon versionnés |
| `supabase/` | Ancienne implémentation, conservée provisoirement pour référence de migration |
| `tests/` | Tests métier et d'interfaces simulées |
| `docs/` | Cahier technique, modèles de données, sécurité, apprentissage, historique de migration |

## Déploiement et limites

Vercel déploie `KAINOVA-TRAINING/02-atlas-store` sur la branche `main` du dépôt `newton20com-ui/projets-1`. Le Projet 01 `01-nova-studio` doit rester intact.

**Ne pas activer de véritables ventes** avant la validation du backend Neon, de l'authentification, des commandes concurrentes, des calculs et des droits d'accès. Aucune information client réelle ne doit être entrée pendant ces essais.

Le [cahier des charges de l'évolution](PROJECT_02_ATLAS_STORE_UPGRADE.md) reste l'objectif cible ; la documentation des anciens services doit être lue comme historique tant que la migration n'est pas finalisée.
