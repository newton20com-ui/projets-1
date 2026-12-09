-- Neon Data API / minimum privilege. RLS enabled in initial schema.
-- Anonymous may read only published catalog and a projection of public store settings.
-- Admin operations require a verified Neon Auth identity listed in atlas_admins.
GRANT USAGE ON SCHEMA public TO anonymous, authenticated;

GRANT SELECT ON public.atlas_categories, public.atlas_products, public.atlas_variants, public.atlas_product_images TO anonymous;

CREATE POLICY atlas_public_categories ON public.atlas_categories FOR SELECT TO anonymous USING (active = true);

CREATE POLICY atlas_public_products ON public.atlas_products FOR SELECT TO anonymous USING (status = 'published' AND EXISTS (SELECT 1 FROM public.atlas_categories c WHERE c.id=category_id AND c.active));

CREATE POLICY atlas_public_variants ON public.atlas_variants FOR SELECT TO anonymous USING (active AND EXISTS (SELECT 1 FROM public.atlas_products p WHERE p.id=product_id AND p.status='published'));

CREATE POLICY atlas_public_images ON public.atlas_product_images FOR SELECT TO anonymous USING (EXISTS (SELECT 1 FROM public.atlas_products p WHERE p.id=product_id AND p.status='published'));

CREATE OR REPLACE VIEW public.atlas_public_settings AS SELECT store_name, phone, whatsapp, email, city, pickup_description, pickup_enabled, delivery_enabled, delivery_fee, legal_notice, privacy_notice, terms FROM public.atlas_settings WHERE id=1;

GRANT SELECT ON public.atlas_public_settings TO anonymous;

GRANT SELECT ON public.atlas_admins TO authenticated;

CREATE POLICY atlas_admins_own ON public.atlas_admins FOR SELECT TO authenticated USING (user_id=(SELECT auth.user_id()));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.atlas_categories, public.atlas_products, public.atlas_variants, public.atlas_product_images TO authenticated;

GRANT SELECT, UPDATE ON public.atlas_settings TO authenticated;

GRANT SELECT ON public.atlas_orders, public.atlas_order_items, public.atlas_order_events, public.atlas_notifications, public.atlas_audit TO authenticated;

CREATE POLICY atlas_admin_manage_atlas_categories ON public.atlas_categories FOR ALL TO authenticated USING (EXISTS (SELECT 1 FROM public.atlas_admins a WHERE a.user_id=(SELECT auth.user_id()))) WITH CHECK (EXISTS (SELECT 1 FROM public.atlas_admins a WHERE a.user_id=(SELECT auth.user_id())));

CREATE POLICY atlas_admin_manage_atlas_products ON public.atlas_products FOR ALL TO authenticated USING (EXISTS (SELECT 1 FROM public.atlas_admins a WHERE a.user_id=(SELECT auth.user_id()))) WITH CHECK (EXISTS (SELECT 1 FROM public.atlas_admins a WHERE a.user_id=(SELECT auth.user_id())));

CREATE POLICY atlas_admin_manage_atlas_variants ON public.atlas_variants FOR ALL TO authenticated USING (EXISTS (SELECT 1 FROM public.atlas_admins a WHERE a.user_id=(SELECT auth.user_id()))) WITH CHECK (EXISTS (SELECT 1 FROM public.atlas_admins a WHERE a.user_id=(SELECT auth.user_id())));

CREATE POLICY atlas_admin_manage_atlas_product_images ON public.atlas_product_images FOR ALL TO authenticated USING (EXISTS (SELECT 1 FROM public.atlas_admins a WHERE a.user_id=(SELECT auth.user_id()))) WITH CHECK (EXISTS (SELECT 1 FROM public.atlas_admins a WHERE a.user_id=(SELECT auth.user_id())));

CREATE POLICY atlas_admin_manage_atlas_settings ON public.atlas_settings FOR ALL TO authenticated USING (EXISTS (SELECT 1 FROM public.atlas_admins a WHERE a.user_id=(SELECT auth.user_id()))) WITH CHECK (EXISTS (SELECT 1 FROM public.atlas_admins a WHERE a.user_id=(SELECT auth.user_id())));

CREATE POLICY atlas_admin_read_atlas_orders ON public.atlas_orders FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.atlas_admins a WHERE a.user_id=(SELECT auth.user_id())));

CREATE POLICY atlas_admin_read_atlas_order_items ON public.atlas_order_items FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.atlas_admins a WHERE a.user_id=(SELECT auth.user_id())));

CREATE POLICY atlas_admin_read_atlas_order_events ON public.atlas_order_events FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.atlas_admins a WHERE a.user_id=(SELECT auth.user_id())));

CREATE POLICY atlas_admin_read_atlas_notifications ON public.atlas_notifications FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.atlas_admins a WHERE a.user_id=(SELECT auth.user_id())));

CREATE POLICY atlas_admin_read_atlas_audit ON public.atlas_audit FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.atlas_admins a WHERE a.user_id=(SELECT auth.user_id())));
