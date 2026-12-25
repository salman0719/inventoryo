-- Demo accounts: the inert demo email address uses the inventyo brand domain
-- (decision 0028). The function keeps its signature, guards and rules from 0045
-- to 0047; only the domain changes from `@demo.inventoryo.invalid` to
-- `@demo.inventyo.invalid`. Existing demo accounts keep their stored address;
-- it is an inert sign-in identity and the app never matches on it.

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
             || '@demo.inventyo.invalid';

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
GRANT EXECUTE ON FUNCTION "private"."create_demo_account"(text, text, jsonb, text, timestamp with time zone) TO "authenticated";
