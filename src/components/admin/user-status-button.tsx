"use client";

import { useTransition } from "react";
import { toggleUserStatus } from "@/app/actions/moderation";

export function UserStatusButton({ userId, currentStatus }: { userId: string, currentStatus: string }) {
  const [isPending, startTransition] = useTransition();

  const handleToggle = () => {
    startTransition(async () => {
      try {
        await toggleUserStatus(userId, currentStatus);
      } catch (error) {
        console.error("Failed to toggle status", error);
        alert("Failed to update user status.");
      }
    });
  };

  const isBlocked = currentStatus === 'blocked';

  return (
    <button
      onClick={handleToggle}
      disabled={isPending}
      className={`rounded px-3 py-1 text-xs font-semibold shadow-sm transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50 ${
        isBlocked
          ? "bg-emerald-950 text-emerald-400 hover:bg-emerald-900 border border-emerald-800"
          : "bg-red-950 text-red-400 hover:bg-red-900 border border-red-800"
      }`}
    >
      {isPending ? "Updating..." : isBlocked ? "Unblock" : "Block"}
    </button>
  );
}

