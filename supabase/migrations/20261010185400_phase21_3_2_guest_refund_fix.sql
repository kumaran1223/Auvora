-- Phase 21.3.2: Guest Refund Consistency Fix
-- This updates the release_decision_analysis RPC to accept the reservation plan
-- and reliably refund the correct quota (guest vs permanent) regardless of
-- interim profile state changes like email verification.

DROP FUNCTION IF EXISTS public.release_decision_analysis(UUID);

CREATE OR REPLACE FUNCTION public.release_decision_analysis(p_user_id UUID, p_plan TEXT DEFAULT NULL)
  RETURNS JSONB
  LANGUAGE plpgsql
  SECURITY DEFINER SET search_path = public
  AS $$
  DECLARE
    v_period_start DATE;
    v_usage RECORD;
    v_profile RECORD;
    v_is_guest BOOLEAN := FALSE;
  BEGIN
    -- Determine if guest based on passed plan OR fallback to email for backward compatibility
    IF p_plan = 'guest' THEN
      v_is_guest := TRUE;
    ELSEIF p_plan IS NULL THEN
      SELECT * INTO v_profile FROM public.profiles WHERE id = p_user_id;
      IF v_profile.email IS NULL THEN
        v_is_guest := TRUE;
      END IF;
    END IF;

    IF v_is_guest THEN
      SELECT * INTO v_profile FROM public.profiles WHERE id = p_user_id FOR UPDATE;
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

REVOKE EXECUTE ON FUNCTION public.release_decision_analysis(UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.release_decision_analysis(UUID, TEXT) TO service_role;

-- Restore missing service_role permission for the reservation RPC
GRANT EXECUTE ON FUNCTION public.reserve_decision_analysis(UUID) TO service_role;
