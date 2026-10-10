"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export function GuestBanner() {
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [remainingCount, setRemainingCount] = useState<number | null>(null);

  useEffect(() => {
    async function checkGuest() {
      try {
        const supabase = createClient();
        const { data: { user } } = await supabase.auth.getUser();

        if (user?.is_anonymous) {
          setIsAnonymous(true);
          // Fetch usage
          const res = await fetch("/api/usage");
          if (res.ok) {
            const data = await res.json();
            setRemainingCount(data.usage_remaining);
          }
        }
      } catch {
        // ignore
      }
    }
    checkGuest();
  }, []);

  if (!isAnonymous || remainingCount === null) return null;

  return (
    <div className="bg-amber-900/30 border-b border-amber-500/20 px-4 py-3 sm:px-6">
      <div className="mx-auto max-w-4xl flex flex-col sm:flex-row items-center justify-between gap-4 text-sm">
        <div className="text-amber-200">
          <strong className="font-semibold text-amber-400">
            {remainingCount > 0 ? "Your Guest Trial" : "Guest Trial Completed"}
          </strong>{" "}
          <span className="ml-1">
            {remainingCount > 0
              ? `You have ${remainingCount} free stress test${remainingCount === 1 ? '' : 's'} available. Try Auvora before creating an account.`
              : "You've used your free guest stress tests. Create your free account to access your decision history and get 3 additional analyses per month."}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {remainingCount === 0 && (
            <Link
              href="/login"
              className="text-amber-400 hover:text-amber-300 font-medium transition"
            >
              Sign In
            </Link>
          )}
          <Link
            href="/onboarding"
            className="rounded bg-amber-500 px-3 py-1.5 text-xs font-bold text-amber-950 transition hover:bg-amber-400"
          >
            Create Free Account
          </Link>
        </div>
      </div>
    </div>
  );
}
