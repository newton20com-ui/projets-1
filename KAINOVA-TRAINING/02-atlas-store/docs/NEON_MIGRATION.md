# Atlas Store — Migration Supabase vers Neon

**État vérifié le 9 décembre 2026 : migration partielle et sécurisée, pas encore de bascule commerciale.**

## Infrastructure

- Projet Neon isolé : `falling-glade-11831380`, organisation `Isaac` (forfait Free), région Europe (Francfort), base `atlas_store`, branche `production`.
- Authentification : Managed Better Auth activée, nouveau compte libre désactivé, vérification email activée ; domaine Vercel Atlas autorisé pour les redirections.
- Neon Data API activée pour le catalogue ; règles RLS et GRANT de moindre privilège appliquées. Le rôle anonyme ne dispose que de la lecture des catégories actives, produits publiés, images et variantes associées, et d'une vue des paramètres publics. Pas de lecture publique des commandes.
- Neon Object Storage : bucket public-lecture `atlas-products` créé, aucun fichier de produit transféré pour l'instant. Les images du catalogue utilisent encore leurs URLs illustratives et les SVG de secours.
- Schema PostgreSQL : 13 tables RLS, 16 références fictives, 4 catégories, 31 variantes, 32 images ; **0 commande importée depuis le seed**. Les 16 références portent la mention `[TEST]` et restent `is_demo=true`.
- Scripts : `neon/migrations/20261209_initial_neon.sql`, `neon/seed.sql`, `neon/migrations/20261209_access.sql`, `neon/migrations/20261209_test_catalog.sql`.

## GitHub et Vercel

La configuration publique Supabase a été **retirée** de `js/config.js`. Tant que la nouvelle API de commandes et la connexion Neon Auth ne sont pas implémentées et vérifiées, la boutique Vercel fonctionne dans le **laboratoire local**, avec des données enregistrées dans le navigateur. L’ancienne API Supabase du code n’est plus appelée par défaut.

## Ce qui reste à faire AVANT la bascule

1. Implémenter et tester l’API sécurisée pour les données Neon : catalogue, gestion de produits, commandes transactionnelles, stock, suivi et administration.
2. Connecter réellement l’interface HTML/JavaScript à Neon Managed Better Auth et aux endpoints validés, sans secret dans le navigateur.
3. Tester les commandes concurrentes, l’idempotence, les droits admin et visiteurs, les photos, le responsive et les erreurs réseau.
4. Retirer les anciens modules/migrations Supabase devenus inutiles puis basculer la production ; ne pas supprimer les données sources avant preuve de continuité.
5. Le projet Supabase Atlas `bdcayckhcoejmmphivhp` a été constaté **INACTIVE** ; **aucune suppression définitive n'a été exécutée**. Le connecteur Supabase disponible ne propose pas l’action `delete_project`. La suppression définitive devra se faire depuis le tableau de bord Supabase après validation de la migration et vérification de l’absence d’autres données à conserver.

**Ne pas toucher aux projets `entra` (Neon), `Alibaba-` (Supabase) ou `01-nova-studio` (GitHub/Vercel).**
