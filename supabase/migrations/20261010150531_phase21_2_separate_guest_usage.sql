-- Add guest analysis count to profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS guest_analysis_count INT NOT NULL DEFAULT 0;

-- Update the RPC to branch for anonymous users and limit them to 3 analyses
CREATE OR REPLACE FUNCTION public.reserve_decision_analysis(p_user_id UUID)
  RETURNS JSONB
  LANGUAGE plpgsql
  SECURITY DEFINER SET search_path = public
  AS $$
  DECLARE
    v_plan TEXT;
    v_limit INT;
    v_period_start DATE;
    v_usage RECORD;
    v_profile RECORD;
  BEGIN
    -- Check if user is anonymous (no email in profile)
    SELECT * INTO v_profile FROM public.profiles WHERE id = p_user_id;

    IF v_profile.email IS NULL THEN
      -- Handle anonymous guest quota
      v_limit := 3;

      -- Lock row
      SELECT * INTO v_profile FROM public.profiles WHERE id = p_user_id FOR UPDATE;

      IF v_profile.guest_analysis_count >= v_limit THEN
        RETURN jsonb_build_object(
          'allowed', false,
          'current_count', v_profile.guest_analysis_count,
          'limit', v_limit,
          'plan', 'guest',
          'error', 'Guest trial limit reached. Please create a free account to continue.'
        );
      END IF;

      -- Increment
      UPDATE public.profiles
      SET guest_analysis_count = guest_analysis_count + 1,
          updated_at = NOW()
      WHERE id = p_user_id;

      RETURN jsonb_build_object(
        'allowed', true,
        'current_count', v_profile.guest_analysis_count + 1,
        'limit', v_limit,
        'plan', 'guest'
      );
    END IF;

    -- 1. Determine effective user plan dynamically from active unexpired subscription
    SELECT plan INTO v_plan
    FROM public.subscriptions
    WHERE user_id = p_user_id
      AND (
        status = 'active'
        OR (status = 'cancelled' AND cancel_at_period_end = TRUE AND (current_period_end IS NULL OR current_period_end > NOW()))
      )
    ORDER BY created_at DESC
    LIMIT 1;

    IF v_plan IS NULL THEN
      -- Fall back to profiles table (for manual overrides) or default to 'free'
      SELECT COALESCE(plan, 'free') INTO v_plan
      FROM public.profiles
      WHERE id = p_user_id;

      IF v_plan IS NULL THEN
        v_plan := 'free';
      END IF;
    END IF;

    -- 2. Determine plan limit
    IF v_plan = 'business' THEN
      v_limit := 100;
    ELSIF v_plan = 'pro' THEN
      v_limit := 30;
    ELSE
      v_limit := 3;
    END IF;

    -- 3. Determine current UTC period start date (1st day of current UTC month)
    v_period_start := date_trunc('month', NOW() AT TIME ZONE 'UTC')::date;

    -- 4. Ensure usage record exists for current period
    INSERT INTO public.decision_usage (user_id, period_start, analysis_count)
    VALUES (p_user_id, v_period_start, 0)
    ON CONFLICT (user_id, period_start) DO NOTHING;

    -- 5. Lock and check usage count
    SELECT * INTO v_usage
    FROM public.decision_usage
    WHERE user_id = p_user_id AND period_start = v_period_start
    FOR UPDATE;

    IF v_usage.analysis_count >= v_limit THEN
      RETURN jsonb_build_object(
        'allowed', false,
        'current_count', v_usage.analysis_count,
        'limit', v_limit,
        'plan', v_plan,
        'error', 'Monthly analysis limit reached. Please upgrade your plan.'
      );
    END IF;

    -- 6. Increment count
    UPDATE public.decision_usage
    SET analysis_count = analysis_count + 1,
        updated_at = NOW()
    WHERE id = v_usage.id;

    RETURN jsonb_build_object(
      'allowed', true,
      'current_count', v_usage.analysis_count + 1,
      'limit', v_limit,
      'plan', v_plan
    );
  END;
  $$;

-- Create an RPC to release guest usage (similar to release_decision_analysis but branches for guest)
CREATE OR REPLACE FUNCTION public.release_decision_analysis(p_user_id UUID)
  RETURNS JSONB
  LANGUAGE plpgsql
  SECURITY DEFINER SET search_path = public
  AS $$
  DECLARE
    v_period_start DATE;
    v_usage RECORD;
    v_profile RECORD;
  BEGIN
    SELECT * INTO v_profile FROM public.profiles WHERE id = p_user_id FOR UPDATE;

    IF v_profile.email IS NULL THEN
      IF v_profile.guest_analysis_count > 0 THEN
        UPDATE public.profiles
        SET guest_analysis_count = guest_analysis_count - 1,
            updated_at = NOW()
        WHERE id = p_user_id;
      END IF;
      RETURN jsonb_build_object('success', true, 'is_guest', true);
    END IF;

    v_period_start := date_trunc('month', NOW() AT TIME ZONE 'UTC')::date;

    SELECT * INTO v_usage
    FROM public.decision_usage
    WHERE user_id = p_user_id AND period_start = v_period_start
    FOR UPDATE;

    IF v_usage.id IS NOT NULL AND v_usage.analysis_count > 0 THEN
      UPDATE public.decision_usage
      SET analysis_count = analysis_count - 1,
          updated_at = NOW()
      WHERE id = v_usage.id;
    END IF;

    RETURN jsonb_build_object('success', true, 'is_guest', false);
  END;
  $$;

-- Note: Ensure RPCs remain locked down
REVOKE EXECUTE ON FUNCTION public.reserve_decision_analysis(UUID) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.release_decision_analysis(UUID) FROM PUBLIC, anon, authenticated;
