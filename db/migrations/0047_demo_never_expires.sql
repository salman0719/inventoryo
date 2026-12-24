-- Demo accounts: one link may be set to never expire (decision 0027, DR2
-- amended again).
--
-- A null `token_expires_at` together with a stored hash now means "this link
-- does not expire". It stays live until the admin replaces it with a new link
-- or deletes the account. A non-null expiry keeps the rule from 0046: in the
-- future and no more than 30 days from now. The functions keep their signatures
-- and guards; only the expiry check, the links' active test and the session
-- read change.

-- 1. A link may have no expiry. No link still means all three columns are null.
ALTER TABLE "demo_accounts" DROP CONSTRAINT "demo_accounts_token_fields_check";--> statement-breakpoint
ALTER TABLE "demo_accounts" ADD CONSTRAINT "demo_accounts_token_fields_check" CHECK (
  ("token_hash" IS NULL AND "token_created_at" IS NULL AND "token_expires_at" IS NULL)
  OR (
    "token_hash" IS NOT NULL
    AND "token_created_at" IS NOT NULL
    AND ("token_expires_at" IS NULL OR "token_expires_at" > "token_created_at")
  )
);--> statement-breakpoint

-- 2. Create a demo account. A null expiry means the link never expires.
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

  IF p_token_expires_at IS NOT NULL
     AND (p_token_expires_at <= now()
          OR p_token_expires_at > now() + interval '30 days') THEN
    RAISE EXCEPTION 'A demo link must expire within 30 days.'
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
$$;
COMMENT ON FUNCTION "private"."create_demo_account"(text, text, jsonb, text, timestamp with time zone)
  IS 'Admin-only: creates an inert demo auth user, its business, the owner membership, a link hash with a chosen expiry (at most 30 days) or no expiry, and the seeded baseline.';--> statement-breakpoint
REVOKE ALL ON FUNCTION "private"."create_demo_account"(text, text, jsonb, text, timestamp with time zone) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "private"."create_demo_account"(text, text, jsonb, text, timestamp with time zone) TO "authenticated";--> statement-breakpoint

-- 3. Replace the link. A null expiry means the new link never expires.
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

  IF p_token_expires_at IS NOT NULL
     AND (p_token_expires_at <= now()
          OR p_token_expires_at > now() + interval '30 days') THEN
    RAISE EXCEPTION 'A demo link must expire within 30 days.'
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
$$;
COMMENT ON FUNCTION "private"."create_demo_token"(uuid, text, timestamp with time zone)
  IS 'Admin-only: replaces a demo account link with a new hash and chosen expiry (at most 30 days) or no expiry, invalidating the old link.';--> statement-breakpoint
REVOKE ALL ON FUNCTION "private"."create_demo_token"(uuid, text, timestamp with time zone) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "private"."create_demo_token"(uuid, text, timestamp with time zone) TO "authenticated";--> statement-breakpoint

-- 4. The admin list: a link with no expiry is active.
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
           (d.token_hash IS NOT NULL
             AND (d.token_expires_at IS NULL OR d.token_expires_at > now())) AS link_active,
           (SELECT count(*)::int FROM products p
             WHERE p.business_id = d.business_id AND p.is_archived = false)
      FROM demo_accounts d
      JOIN auth.users u ON u.id = d.user_id
      JOIN businesses b ON b.id = d.business_id
     ORDER BY d.created_at DESC
     LIMIT 200;
END;
$$;
COMMENT ON FUNCTION "private"."list_demo_accounts"()
  IS 'Admin-only list of demo accounts with link state and product count; never a token or hash.';--> statement-breakpoint
REVOKE ALL ON FUNCTION "private"."list_demo_accounts"() FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "private"."list_demo_accounts"() TO "authenticated";--> statement-breakpoint

-- 5. The proxy's anonymous session check. A link with no expiry stays active
--    and reports no expiry time.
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

  IF v_row.token_expires_at IS NOT NULL
     AND v_row.token_expires_at <= now() THEN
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
$$;
COMMENT ON FUNCTION "private"."demo_access_session"(text)
  IS 'Anonymous read for a demo token hash: active identity or expired/invalid; never returns a token.';--> statement-breakpoint
REVOKE ALL ON FUNCTION "private"."demo_access_session"(text) FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON FUNCTION "private"."demo_access_session"(text) FROM "authenticated";
