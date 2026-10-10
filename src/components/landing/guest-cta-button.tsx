"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

interface GuestCtaButtonProps {
  className?: string;
  children: React.ReactNode;
}

export function GuestCtaButton({ className, children }: GuestCtaButtonProps) {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const router = useRouter();

  const handleGuestEntry = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const supabase = createClient();
      const { data: { session } } = await supabase.auth.getSession();

      if (!session) {
        const { error } = await supabase.auth.signInAnonymously();
        if (error) {
          console.error("Guest access failed:", error);
          setErrorMsg("Failed to start guest session. Please ensure Anonymous Sign-ins are enabled.");
          setLoading(false);
          return;
        }
      }

      router.push("/onboarding?next=/decisions/new");
      router.refresh();
    } catch (err) {
      console.error(err);
      setErrorMsg("An unexpected error occurred.");
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center">
      <button
        onClick={handleGuestEntry}
        disabled={loading}
        className={className}
      >
        {loading ? "Starting..." : children}
      </button>
      {errorMsg && (
        <p className="mt-2 text-sm text-red-500 font-medium bg-red-500/10 px-3 py-1 rounded border border-red-500/20">{errorMsg}</p>
      )}
    </div>
  );
}
