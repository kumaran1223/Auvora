"use client";

import { useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("idle");
    setMessage(null);

    if (!email) {
      setStatus("error");
      setMessage("Please fill in your email address.");
      return;
    }

    if (!email.includes("@") || !email.includes(".")) {
      setStatus("error");
      setMessage("Please enter a valid email address.");
      return;
    }

    setStatus("loading");

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });

      if (error) {
        // Prevent account enumeration by showing success regardless of true failure,
        // unless it's a rate limit or other critical error that needs user action, 
        // but instructions say: "If an account exists for that email, we've sent a password reset link."
      }

      setStatus("success");
      setMessage("If an account exists for that email, we've sent a password reset link.");
    } catch {
      setStatus("success");
      setMessage("If an account exists for that email, we've sent a password reset link.");
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center p-6 bg-background text-foreground animate-in fade-in duration-500 motion-reduce:transition-none motion-reduce:animate-none">
      <div className="w-full max-w-md space-y-6 rounded-2xl border border-border bg-card p-8 shadow-xl">
        <div className="space-y-2 text-center">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Reset your password</h1>
          <p className="text-sm text-muted-foreground">Enter your email and we&apos;ll send you a secure password reset link.</p>
        </div>

        {status === "error" && message && (
          <div className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive animate-in fade-in slide-in-from-top-2 duration-300">
            {message}
          </div>
        )}

        {status === "success" && message && (
          <div className="rounded-md border border-emerald-900/50 bg-emerald-950/40 p-3 text-sm text-emerald-400 animate-in fade-in slide-in-from-top-2 duration-300">
            {message}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">Email address</Label>
            <Input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </div>

          <div className="pt-2">
            <Button
              type="submit"
              className="w-full"
              size="lg"
              disabled={status === "success"}
              isLoading={status === "loading"}
            >
              Send reset link
            </Button>
          </div>
        </form>

        <div className="text-center text-sm text-muted-foreground">
          <Link href="/login" className="font-medium text-foreground hover:underline">
            Back to sign in
          </Link>
        </div>
      </div>
    </main>
  );
}
