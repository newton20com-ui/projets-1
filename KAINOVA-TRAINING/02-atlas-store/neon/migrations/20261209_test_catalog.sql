-- Reproducible test catalog activation; demo flag remains true.
UPDATE public.atlas_products SET status='published', badge='TEST', name=CASE WHEN name LIKE '[TEST] %' THEN name ELSE '[TEST] '||name END, updated_at=now() WHERE is_demo=true AND status='draft';

UPDATE public.atlas_settings SET store_name='Atlas Store — Démonstration Neon', pickup_enabled=true, delivery_enabled=true, delivery_fee=1500, pickup_description='Retrait fictif, sans remise réelle', terms='Commandes de test uniquement. Aucun paiement ou livraison réelle.', privacy_notice='Utiliser des coordonnées fictives pour les essais.', updated_at=now() WHERE id=1;
