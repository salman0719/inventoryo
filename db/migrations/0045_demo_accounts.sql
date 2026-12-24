-- Demo accounts: an admin-created business with demo data, opened by a one-day
-- token link instead of a password sign-in (decision 0027).
--
-- A demo account is an inert auth.users row with no password and no identity, so
-- Supabase Auth cannot sign it in; the owner membership and the RLS policies work
-- exactly as for any other account. The link is a bearer credential: only its
-- SHA-256 is stored, one link is live at a time, it expires after one day, and
-- making a new link replaces the old hash, which invalidates the old link at once.
-- Deleting a demo account removes its business data, the business and the account.
--
-- The demo baseline is seeded through the same payload as `reset_demo_business`
-- (decision 0017 DR6), extracted into `seed_demo_payload` so both paths share one
-- implementation. `private.demo_access_session` is the only anonymous read; it is
-- granted to `app_user`, like the invite visitor read.

-- 1. The platform-wide registry of demo accounts and their current link.
CREATE TABLE "demo_accounts" (
  "user_id" uuid PRIMARY KEY NOT NULL,
  "business_id" uuid NOT NULL,
  "dataset" text NOT NULL,
  "created_by" uuid,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "token_hash" text,
  "token_created_at" timestamp with time zone,
  "token_expires_at" timestamp with time zone,
  "token_created_by" uuid,
  CONSTRAINT "demo_accounts_dataset_check" CHECK ("dataset" in ('cafe', 'retail')),
  CONSTRAINT "demo_accounts_token_hash_check" CHECK (
    "token_hash" IS NULL OR "token_hash" ~ '^[0-9a-f]{64}$'
  ),
  CONSTRAINT "demo_accounts_token_fields_check" CHECK (
    ("token_hash" IS NULL AND "token_created_at" IS NULL AND "token_expires_at" IS NULL)
    OR (
      "token_hash" IS NOT NULL
      AND "token_created_at" IS NOT NULL
      AND "token_expires_at" IS NOT NULL
      AND "token_expires_at" > "token_created_at"
    )
  )
);--> statement-breakpoint
ALTER TABLE "demo_accounts"
  ADD CONSTRAINT "demo_accounts_user_fk"
  FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "demo_accounts"
  ADD CONSTRAINT "demo_accounts_business_fk"
  FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "demo_accounts"
  ADD CONSTRAINT "demo_accounts_created_by_fk"
  FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "demo_accounts"
  ADD CONSTRAINT "demo_accounts_token_created_by_fk"
  FOREIGN KEY ("token_created_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "demo_accounts_business_key"
  ON "demo_accounts" USING btree ("business_id");--> statement-breakpoint
CREATE UNIQUE INDEX "demo_accounts_token_hash_key"
  ON "demo_accounts" USING btree ("token_hash")
  WHERE "token_hash" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "demo_accounts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
REVOKE ALL ON "demo_accounts" FROM "authenticated";--> statement-breakpoint
REVOKE ALL ON "demo_accounts" FROM PUBLIC;--> statement-breakpoint

-- 2. One seeding implementation for the demo baseline. Called only by the two
--    checked functions below; it writes the payload with the given actor so an
--    opening movement names the demo account, not the admin who created it.
CREATE OR REPLACE FUNCTION "private"."seed_demo_payload"(
  p_business_id uuid,
  p_payload jsonb,
  p_created_by uuid
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_categories int := 0;
  v_suppliers int := 0;
  v_products int := 0;
  v_links int := 0;
  v_movements int := 0;
  v_orders int := 0;
  v_lines int := 0;
  v_inserted int := 0;
  v_expected int := 0;
  v_order jsonb;
  v_order_id uuid;
  v_supplier uuid;
BEGIN
  IF p_business_id IS NULL OR p_created_by IS NULL THEN
    RAISE EXCEPTION 'A business and an actor are required.' USING ERRCODE = '22023';
  END IF;

  IF p_payload IS NULL OR jsonb_typeof(p_payload) <> 'object' THEN
    RAISE EXCEPTION 'The reset data is missing.' USING ERRCODE = '22023';
  END IF;

  IF jsonb_array_length(coalesce(p_payload->'categories', '[]'::jsonb)) > 50
     OR jsonb_array_length(coalesce(p_payload->'suppliers', '[]'::jsonb)) > 50
     OR jsonb_array_length(coalesce(p_payload->'products', '[]'::jsonb)) > 500
     OR jsonb_array_length(coalesce(p_payload->'orders', '[]'::jsonb)) > 20 THEN
    RAISE EXCEPTION 'The demo data is larger than a demo reset should be.'
      USING ERRCODE = '22023';
  END IF;

  INSERT INTO categories (business_id, name)
  SELECT p_business_id, t.name
    FROM jsonb_array_elements_text(p_payload->'categories') AS t(name);
  GET DIAGNOSTICS v_categories = ROW_COUNT;

  INSERT INTO suppliers
    (business_id, name, contact_name, email, phone, address, notes)
  SELECT p_business_id, x.name, x.contact_name, x.email, x.phone,
         x.address, x.notes
    FROM jsonb_to_recordset(p_payload->'suppliers') AS x(
      name text, contact_name text, email text, phone text, address text,
      notes text
    );
  GET DIAGNOSTICS v_suppliers = ROW_COUNT;

  INSERT INTO products
    (business_id, category_id, name, sku, unit_of_measure,
     cost_price, selling_price, reorder_level)
  SELECT p_business_id, c.id, x.name, x.sku, x.unit,
         x.cost::numeric, x.selling::numeric, x.reorder::numeric
    FROM jsonb_to_recordset(p_payload->'products') AS x(
      name text, sku text, category text, supplier text, unit text, cost text,
      selling text, reorder text, opening text
    )
    JOIN categories c
      ON c.business_id = p_business_id AND c.name = x.category;
  GET DIAGNOSTICS v_products = ROW_COUNT;

  IF v_products <> jsonb_array_length(p_payload->'products') THEN
    RAISE EXCEPTION 'A demo product is missing its category.'
      USING ERRCODE = '22023';
  END IF;

  INSERT INTO product_suppliers
    (business_id, product_id, supplier_id, is_default)
  SELECT p_business_id, p.id, s.id, true
    FROM jsonb_to_recordset(p_payload->'products') AS x(
      sku text, supplier text
    )
    JOIN products p
      ON p.business_id = p_business_id AND p.sku = x.sku
    JOIN suppliers s
      ON s.business_id = p_business_id AND s.name = x.supplier;
  GET DIAGNOSTICS v_links = ROW_COUNT;

  IF v_links <> v_products THEN
    RAISE EXCEPTION 'A demo product is missing its supplier.'
      USING ERRCODE = '22023';
  END IF;

  INSERT INTO stock_movements
    (business_id, product_id, movement_type, quantity_delta, reason, created_by)
  SELECT p_business_id, p.id, 'opening', x.opening::numeric,
         'Opening balance', p_created_by
    FROM jsonb_to_recordset(p_payload->'products') AS x(sku text, opening text)
    JOIN products p ON p.business_id = p_business_id AND p.sku = x.sku
   WHERE x.opening::numeric > 0;
  GET DIAGNOSTICS v_movements = ROW_COUNT;

  FOR v_order IN
    SELECT * FROM jsonb_array_elements(
      coalesce(p_payload->'orders', '[]'::jsonb)
    )
  LOOP
    IF v_order->>'status' NOT IN ('draft', 'ordered') THEN
      RAISE EXCEPTION 'A demo order has an unsupported status.'
        USING ERRCODE = '22023';
    END IF;

    SELECT s.id INTO v_supplier
      FROM suppliers s
     WHERE s.business_id = p_business_id
       AND s.name = v_order->>'supplier';

    IF v_supplier IS NULL THEN
      RAISE EXCEPTION 'A demo order names a supplier outside the payload.'
        USING ERRCODE = '22023';
    END IF;

    INSERT INTO purchase_orders
      (business_id, supplier_id, order_number, status, ordered_at,
       expected_delivery_at, notes)
    VALUES (
      p_business_id,
      v_supplier,
      v_order->>'orderNumber',
      v_order->>'status',
      CASE
        WHEN v_order->>'orderedDaysAgo' IS NULL THEN NULL
        ELSE now() - ((v_order->>'orderedDaysAgo')::int || ' days')::interval
      END,
      CASE
        WHEN v_order->>'expectedInDays' IS NULL THEN NULL
        ELSE current_date + (v_order->>'expectedInDays')::int
      END,
      v_order->>'notes'
    )
    RETURNING id INTO v_order_id;

    v_expected := jsonb_array_length(coalesce(v_order->'lines', '[]'::jsonb));

    INSERT INTO purchase_order_lines
      (business_id, purchase_order_id, product_id, quantity_ordered, unit_cost)
    SELECT p_business_id, v_order_id, p.id, l.quantity, p.cost_price
      FROM jsonb_to_recordset(coalesce(v_order->'lines', '[]'::jsonb)) AS l(
        sku text, quantity numeric
      )
      JOIN products p ON p.business_id = p_business_id AND p.sku = l.sku;
    GET DIAGNOSTICS v_inserted = ROW_COUNT;

    IF v_inserted <> v_expected OR v_expected = 0 THEN
      RAISE EXCEPTION 'A demo order line names a product outside the payload.'
        USING ERRCODE = '22023';
    END IF;

    v_orders := v_orders + 1;
    v_lines := v_lines + v_inserted;
  END LOOP;

  RETURN jsonb_build_object(
    'categories', v_categories,
    'suppliers', v_suppliers,
    'products', v_products,
    'movements', v_movements,
    'orders', v_orders,
    'lines', v_lines
  );
END;
$$;--> statement-breakpoint
COMMENT ON FUNCTION "private"."seed_demo_payload"(uuid, jsonb, uuid)
  IS 'Inserts the demo baseline into one business; internal to the reset and demo-create functions.';--> statement-breakpoint
REVOKE ALL ON FUNCTION "private"."seed_demo_payload"(uuid, jsonb, uuid) FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON FUNCTION "private"."seed_demo_payload"(uuid, jsonb, uuid) FROM "authenticated";--> statement-breakpoint

-- 3. The reset keeps its guard and deletes and delegates the inserts.
CREATE OR REPLACE FUNCTION "private"."reset_demo_business"(
  p_business_id uuid,
  p_payload jsonb
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in to reset demo data.' USING ERRCODE = '42501';
  END IF;

  IF NOT private.is_member(p_business_id)
     OR NOT private.has_role(p_business_id, ARRAY['owner']) THEN
    RAISE EXCEPTION 'Only an owner can reset this business''s data.'
      USING ERRCODE = '42501';
  END IF;

  DELETE FROM purchase_receipt_line_evidence WHERE business_id = p_business_id;
  DELETE FROM purchase_receipt_photos WHERE business_id = p_business_id;
  DELETE FROM purchase_receipt_lines WHERE business_id = p_business_id;
  DELETE FROM purchase_receipts      WHERE business_id = p_business_id;
  DELETE FROM purchase_order_attachments WHERE business_id = p_business_id;
  DELETE FROM purchase_order_lines   WHERE business_id = p_business_id;
  DELETE FROM purchase_orders        WHERE business_id = p_business_id;
  DELETE FROM stock_movements        WHERE business_id = p_business_id;
  DELETE FROM stocktake_lines        WHERE business_id = p_business_id;
  DELETE FROM stocktake_sessions     WHERE business_id = p_business_id;
  DELETE FROM product_suppliers      WHERE business_id = p_business_id;
  DELETE FROM products               WHERE business_id = p_business_id;
  DELETE FROM suppliers              WHERE business_id = p_business_id;
  DELETE FROM activity_log           WHERE business_id = p_business_id;
  DELETE FROM csv_imports            WHERE business_id = p_business_id;
  DELETE FROM categories             WHERE business_id = p_business_id;
  DELETE FROM business_receipt_counters WHERE business_id = p_business_id;
  DELETE FROM business_document_settings WHERE business_id = p_business_id;

  RETURN private.seed_demo_payload(p_business_id, p_payload, auth.uid());
END;
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION "private"."reset_demo_business"(uuid, jsonb) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "private"."reset_demo_business"(uuid, jsonb) TO "authenticated";--> statement-breakpoint

-- 4. Create a demo account: inert auth user, business, owner membership, link
--    hash and the seeded baseline in one transaction. Admin-only.
CREATE OR REPLACE FUNCTION "private"."create_demo_account"(
  p_name text,
  p_dataset text,
  p_payload jsonb,
  p_token_hash text,
  p_token_expires_at timestamp with time zone
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_name text := regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g');
  v_user_id uuid := gen_random_uuid();
  v_business_id uuid;
  v_email text;
BEGIN
  IF coalesce(current_setting('role', true), 'none') = 'authenticated'
     AND NOT private.is_platform_admin() THEN
    RAISE EXCEPTION 'Only a platform admin can create a demo account.'
      USING ERRCODE = '42501';
  END IF;

  IF char_length(v_name) < 2 OR char_length(v_name) > 80 THEN
    RAISE EXCEPTION 'Enter a business name of 2 to 80 characters.'
      USING ERRCODE = '22023';
  END IF;

  IF p_dataset IS NULL OR p_dataset NOT IN ('cafe', 'retail') THEN
    RAISE EXCEPTION 'Choose the cafe or retail demo data.'
      USING ERRCODE = '22023';
  END IF;

  IF p_token_hash IS NULL OR p_token_hash !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'That demo link is not valid.' USING ERRCODE = '22023';
  END IF;

  IF p_token_expires_at IS NULL
     OR p_token_expires_at <= now()
     OR p_token_expires_at > now() + interval '1 day' THEN
    RAISE EXCEPTION 'A demo link must expire within one day.'
      USING ERRCODE = '22023';
  END IF;

  v_email := 'demo-' || substr(replace(v_user_id::text, '-', ''), 1, 12)
             || '@demo.inventoryo.invalid';

  -- No password, no identity: Supabase Auth cannot sign this account in. Token
  -- links are the only way in, and deleting it leaves no way back by email.
  INSERT INTO auth.users
    (id, aud, role, email, email_confirmed_at, raw_app_meta_data,
     raw_user_meta_data)
  VALUES (
    v_user_id,
    'authenticated',
    'authenticated',
    v_email,
    now(),
    jsonb_build_object('provider', 'demo', 'providers', jsonb_build_array('demo')),
    jsonb_build_object('full_name', 'Demo guest')
  );

  INSERT INTO businesses (name, business_type)
  VALUES (v_name, p_dataset)
  RETURNING id INTO v_business_id;

  INSERT INTO business_members (business_id, user_id, role)
  VALUES (v_business_id, v_user_id, 'owner');

  INSERT INTO demo_accounts
    (user_id, business_id, dataset, created_by, token_hash,
     token_created_at, token_expires_at, token_created_by)
  VALUES
    (v_user_id, v_business_id, p_dataset, v_actor, p_token_hash,
     now(), p_token_expires_at, v_actor);

  PERFORM private.seed_demo_payload(v_business_id, p_payload, v_user_id);

  RETURN jsonb_build_object(
    'userId', v_user_id,
    'businessId', v_business_id,
    'businessName', v_name,
    'email', v_email,
    'dataset', p_dataset,
    'expiresAt', p_token_expires_at
  );
END;
$$;--> statement-breakpoint
COMMENT ON FUNCTION "private"."create_demo_account"(text, text, jsonb, text, timestamp with time zone)
  IS 'Admin-only: creates an inert demo auth user, its business, the owner membership, the one-day link hash and the seeded baseline.';--> statement-breakpoint
REVOKE ALL ON FUNCTION "private"."create_demo_account"(text, text, jsonb, text, timestamp with time zone) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "private"."create_demo_account"(text, text, jsonb, text, timestamp with time zone) TO "authenticated";--> statement-breakpoint

-- 5. Replace the link: one hash per account, so overwriting it invalidates the
--    previous link at once. Expired accounts can still get a new link.
CREATE OR REPLACE FUNCTION "private"."create_demo_token"(
  p_user_id uuid,
  p_token_hash text,
  p_token_expires_at timestamp with time zone
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor uuid := auth.uid();
BEGIN
  IF coalesce(current_setting('role', true), 'none') = 'authenticated'
     AND NOT private.is_platform_admin() THEN
    RAISE EXCEPTION 'Only a platform admin can make a demo link.'
      USING ERRCODE = '42501';
  END IF;

  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'Choose a demo account.' USING ERRCODE = '22023';
  END IF;

  IF p_token_hash IS NULL OR p_token_hash !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'That demo link is not valid.' USING ERRCODE = '22023';
  END IF;

  IF p_token_expires_at IS NULL
     OR p_token_expires_at <= now()
     OR p_token_expires_at > now() + interval '1 day' THEN
    RAISE EXCEPTION 'A demo link must expire within one day.'
      USING ERRCODE = '22023';
  END IF;

  UPDATE demo_accounts
     SET token_hash = p_token_hash,
         token_created_at = now(),
         token_expires_at = p_token_expires_at,
         token_created_by = v_actor
   WHERE user_id = p_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'That demo account no longer exists.' USING ERRCODE = 'P0002';
  END IF;

  RETURN jsonb_build_object(
    'userId', p_user_id,
    'expiresAt', p_token_expires_at
  );
END;
$$;--> statement-breakpoint
COMMENT ON FUNCTION "private"."create_demo_token"(uuid, text, timestamp with time zone)
  IS 'Admin-only: replaces a demo account link with a new one-day hash, invalidating the old link.';--> statement-breakpoint
REVOKE ALL ON FUNCTION "private"."create_demo_token"(uuid, text, timestamp with time zone) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "private"."create_demo_token"(uuid, text, timestamp with time zone) TO "authenticated";--> statement-breakpoint

-- 6. The admin list. Never returns the token or its hash.
CREATE OR REPLACE FUNCTION "private"."list_demo_accounts"()
RETURNS TABLE (
  user_id uuid,
  email text,
  business_id uuid,
  business_name text,
  dataset text,
  created_at timestamp with time zone,
  link_created_at timestamp with time zone,
  link_expires_at timestamp with time zone,
  link_active boolean,
  products integer
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF coalesce(current_setting('role', true), 'none') = 'authenticated'
     AND NOT private.is_platform_admin() THEN
    RAISE EXCEPTION 'Only a platform admin can read demo accounts.'
      USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
    SELECT d.user_id,
           coalesce(u.email, '')::text,
           d.business_id,
           b.name,
           d.dataset,
           d.created_at,
           d.token_created_at,
           d.token_expires_at,
           (d.token_hash IS NOT NULL AND d.token_expires_at > now()) AS link_active,
           (SELECT count(*)::int FROM products p
             WHERE p.business_id = d.business_id AND p.is_archived = false)
      FROM demo_accounts d
      JOIN auth.users u ON u.id = d.user_id
      JOIN businesses b ON b.id = d.business_id
     ORDER BY d.created_at DESC
     LIMIT 200;
END;
$$;--> statement-breakpoint
COMMENT ON FUNCTION "private"."list_demo_accounts"()
  IS 'Admin-only list of demo accounts with link state and product count; never a token or hash.';--> statement-breakpoint
REVOKE ALL ON FUNCTION "private"."list_demo_accounts"() FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "private"."list_demo_accounts"() TO "authenticated";--> statement-breakpoint

-- 7. What the proxy may learn from a cookie holding a demo token. Granted to
--    app_user alone, like the invite visitor read (0031, 0034).
CREATE OR REPLACE FUNCTION "private"."demo_access_session"(p_token_hash text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_row record;
BEGIN
  IF p_token_hash IS NULL OR p_token_hash !~ '^[0-9a-f]{64}$' THEN
    RETURN jsonb_build_object('status', 'invalid');
  END IF;

  SELECT d.user_id, d.token_expires_at, u.email
    INTO v_row
    FROM demo_accounts d
    JOIN auth.users u ON u.id = d.user_id
   WHERE d.token_hash = p_token_hash;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'invalid');
  END IF;

  IF v_row.token_expires_at <= now() THEN
    RETURN jsonb_build_object(
      'status', 'expired',
      'expiresAt', v_row.token_expires_at
    );
  END IF;

  RETURN jsonb_build_object(
    'status', 'active',
    'userId', v_row.user_id,
    'email', v_row.email,
    'expiresAt', v_row.token_expires_at
  );
END;
$$;--> statement-breakpoint
COMMENT ON FUNCTION "private"."demo_access_session"(text)
  IS 'Anonymous read for a demo token hash: active identity or expired/invalid; never returns a token.';--> statement-breakpoint
REVOKE ALL ON FUNCTION "private"."demo_access_session"(text) FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON FUNCTION "private"."demo_access_session"(text) FROM "authenticated";--> statement-breakpoint

-- 8. Delete a demo account completely: business data, business, account. Refuses
--    an account that is not on the demo list, so this cannot delete a real user.
CREATE OR REPLACE FUNCTION "private"."delete_demo_account"(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_business_id uuid;
BEGIN
  IF coalesce(current_setting('role', true), 'none') = 'authenticated'
     AND NOT private.is_platform_admin() THEN
    RAISE EXCEPTION 'Only a platform admin can delete a demo account.'
      USING ERRCODE = '42501';
  END IF;

  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'Choose a demo account.' USING ERRCODE = '22023';
  END IF;

  SELECT d.business_id INTO v_business_id
    FROM demo_accounts d
   WHERE d.user_id = p_user_id
   FOR UPDATE;

  IF v_business_id IS NULL THEN
    RAISE EXCEPTION 'That demo account no longer exists.'
      USING ERRCODE = 'P0002';
  END IF;

  DELETE FROM purchase_receipt_line_evidence WHERE business_id = v_business_id;
  DELETE FROM purchase_receipt_photos WHERE business_id = v_business_id;
  DELETE FROM purchase_receipt_lines WHERE business_id = v_business_id;
  DELETE FROM purchase_receipts      WHERE business_id = v_business_id;
  DELETE FROM purchase_order_attachments WHERE business_id = v_business_id;
  DELETE FROM purchase_order_lines   WHERE business_id = v_business_id;
  DELETE FROM purchase_orders        WHERE business_id = v_business_id;
  DELETE FROM stock_movements        WHERE business_id = v_business_id;
  DELETE FROM stocktake_lines        WHERE business_id = v_business_id;
  DELETE FROM stocktake_sessions     WHERE business_id = v_business_id;
  DELETE FROM product_suppliers      WHERE business_id = v_business_id;
  DELETE FROM products               WHERE business_id = v_business_id;
  DELETE FROM suppliers              WHERE business_id = v_business_id;
  DELETE FROM activity_log           WHERE business_id = v_business_id;
  DELETE FROM csv_imports            WHERE business_id = v_business_id;
  DELETE FROM categories             WHERE business_id = v_business_id;
  DELETE FROM business_receipt_counters WHERE business_id = v_business_id;
  DELETE FROM business_document_settings WHERE business_id = v_business_id;
  DELETE FROM business_invites       WHERE business_id = v_business_id;
  DELETE FROM business_members       WHERE business_id = v_business_id;
  DELETE FROM signup_requests
   WHERE business_id = v_business_id OR user_id = p_user_id;
  DELETE FROM demo_accounts          WHERE user_id = p_user_id;
  DELETE FROM businesses             WHERE id = v_business_id;
  DELETE FROM auth.users             WHERE id = p_user_id;

  RETURN jsonb_build_object(
    'userId', p_user_id,
    'businessId', v_business_id
  );
END;
$$;--> statement-breakpoint
COMMENT ON FUNCTION "private"."delete_demo_account"(uuid)
  IS 'Admin-only: deletes a demo business, all of its data and its inert auth account in one transaction.';--> statement-breakpoint
REVOKE ALL ON FUNCTION "private"."delete_demo_account"(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "private"."delete_demo_account"(uuid) TO "authenticated";--> statement-breakpoint

-- 9. The anonymous session check works for app_user. CI creates that role after
--    the migrations, so the grant is repeated in db/app-role.ts for that order.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
    GRANT USAGE ON SCHEMA "private" TO app_user;
    GRANT EXECUTE ON FUNCTION "private"."demo_access_session"(text) TO app_user;
  END IF;
END
$$;
