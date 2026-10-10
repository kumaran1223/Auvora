"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { saveOnboardingAction } from "@/app/onboarding/actions";
import { getSafeRedirectUrl } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const IconChallenge = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
);
const IconSearch = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
);
const IconAlert = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>
);
const IconActivity = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>
);
const IconCompare = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><line x1="18" x2="18" y1="20" y2="10"/><line x1="12" x2="12" y1="20" y2="4"/><line x1="6" x2="6" y1="20" y2="14"/></svg>
);

const IconEye = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
);
const IconEyeOff = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/></svg>
);

export default function SignupPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Validation
    if (!email || !password || !confirmPassword) {
      setError("Please fill in all fields.");
      return;
    }

    if (!email.includes("@") || !email.includes(".")) {
      setError("Please enter a valid email address.");
      return;
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();

      // Extract onboarding metadata if present
      let onboardingMeta = undefined;
      try {
        const saved = sessionStorage.getItem("onboarding_state");
        if (saved) {
          const parsed = JSON.parse(saved);
          onboardingMeta = {
            goals: parsed.goals || [],
            priorities: parsed.priorities || [],
            full_name: parsed.fullName || "",
            company_name: parsed.companyName || "",
            industry: parsed.industry || "",
            company_size: parsed.companySize || "",
            discovery_source: parsed.discoverySource || "",
            upgrade_interest: parsed.upgradeInterest || "",
          };
        }
      } catch {
        // Ignore parse errors
      }

      let sessionActive = true;

      if (user?.is_anonymous) {
        // 1. Link the email identity to the current anonymous user
        const { error: emailError } = await supabase.auth.updateUser(
          { email, data: onboardingMeta ? { onboarding: onboardingMeta } : undefined },
          { emailRedirectTo: `${window.location.origin}/auth/confirm?next=/set-password` }
        );

        if (emailError) {
          const errorMessage = emailError.message?.toLowerCase() || "";
          if (emailError.status === 429 || errorMessage.includes("rate limit")) {
            setError("Too many attempts. Please wait a few minutes and try again.");
          } else if (
            errorMessage.includes("already registered") ||
            errorMessage.includes("already exists") ||
            emailError.status === 409
          ) {
            setError("An account may already exist with this email. Try signing in instead.");
          } else {
            setError(emailError.message || "We couldn't link your email right now. Please try again later.");
          }
          setLoading(false);
          return;
        }

        // 2. Set the password only when permitted
        const { error: passwordError } = await supabase.auth.updateUser({ password });

        if (passwordError) {
          const errorMessage = passwordError.message?.toLowerCase() || "";
          if (errorMessage.includes("confirm") || errorMessage.includes("verify") || passwordError.status === 403) {
            setError("Account claimed! Please check your email for a confirmation link. You can set your password after verifying.");
          } else {
            setError("Email linked, but we couldn't set your password. Please use the 'Forgot Password' flow after confirming your email.");
          }
          setLoading(false);
          return;
        }
      } else {
        const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: onboardingMeta ? { onboarding: onboardingMeta } : undefined
          }
        });

        if (signUpError) {
          const errorMessage = signUpError.message?.toLowerCase() || "";

          if (signUpError.status === 429 || errorMessage.includes("rate limit")) {
            setError("Too many signup attempts. Please wait a few minutes and try again.");
          } else if (
            errorMessage.includes("already registered") ||
            errorMessage.includes("already exists") ||
            signUpError.status === 409
          ) {
            setError("An account may already exist with this email. Try signing in instead.");
          } else if (errorMessage.includes("invalid email") || errorMessage.includes("email address")) {
            setError("Please enter a valid email address.");
          } else {
            setError("We couldn't create your account right now. Please try again later.");
          }

          setLoading(false);
          return;
        }
        
        if (!signUpData.session) {
          sessionActive = false;
        }
      }

      // 3. Persist onboarding data if present
      try {
        const saved = sessionStorage.getItem("onboarding_state");
        if (saved && sessionActive) {
          const parsed = JSON.parse(saved);
          const formData = new FormData();
          formData.append("goals", JSON.stringify(parsed.goals || []));
          formData.append("priorities", JSON.stringify(parsed.priorities || []));
          formData.append("full_name", parsed.fullName || "");
          formData.append("company_name", parsed.companyName || "");
          formData.append("industry", parsed.industry || "");
          formData.append("company_size", parsed.companySize || "");
          formData.append("discovery_source", parsed.discoverySource || "");
          formData.append("upgrade_interest", parsed.upgradeInterest || "");
          
          const result = await saveOnboardingAction(formData);
          if (result && !result.error) {
            sessionStorage.removeItem("onboarding_state");
            // Safely remove the temporary recovery data without affecting other metadata
            await supabase.auth.updateUser({ data: { onboarding: null } });
          } else {
            setError(result?.error || "We couldn't save your onboarding progress. Please try again.");
            setLoading(false);
            return;
          }
        }
      } catch (e) {
        console.error("Failed to persist onboarding state after signup", e);
        setError("An unexpected error occurred while saving your onboarding progress. Please try again.");
        setLoading(false);
        return;
      }

      if (!sessionActive) {
        setError("Account created! Please check your email for a confirmation link.");
        setLoading(false);
        return;
      }

      // 4. Normal redirect if no errors occurred
      const nextUrl = getSafeRedirectUrl(new URLSearchParams(window.location.search).get("next"), "/dashboard");
      router.push(nextUrl);
      router.refresh();
    } catch {
      setError("We couldn't create your account right now. Please try again later.");
      setLoading(false);
    }
  };

  const valueProps = [
    { icon: <IconChallenge className="h-5 w-5 text-warning" />, label: "Challenge assumptions" },
    { icon: <IconSearch className="h-5 w-5 text-info" />, label: "Find missing information" },
    { icon: <IconAlert className="h-5 w-5 text-destructive" />, label: "Expose hidden risks" },
    { icon: <IconActivity className="h-5 w-5 text-purple-400" />, label: "Understand consequences" },
    { icon: <IconCompare className="h-5 w-5 text-success" />, label: "Compare alternatives" },
  ];

  return (
    <main className="flex min-h-screen bg-background text-foreground">
      <div className="flex w-full flex-col lg:flex-row">

        {/* Left Side - Value Proposition */}
        <div className="relative hidden w-full flex-col justify-center border-r border-border bg-secondary/40 p-12 lg:flex lg:w-1/2 xl:p-24 animate-in fade-in duration-700 motion-reduce:transition-none motion-reduce:animate-none">
          <div className="mx-auto max-w-lg space-y-10">
            <div className="space-y-4">
              <h1 className="text-4xl font-extrabold tracking-tight xl:text-5xl">
                Welcome to Auvora
              </h1>
              <p className="text-xl font-medium text-muted-foreground">
                AI that challenges the decision — not just answers the question.
              </p>
              <p className="text-base leading-relaxed text-muted-foreground">
                Auvora helps you stress-test important business decisions before you commit.
              </p>
            </div>

            <div className="space-y-4">
              {valueProps.map((prop, idx) => (
                <div
                  key={idx}
                  className="flex items-center space-x-4 rounded-xl border border-border bg-card p-4 transition-all duration-300 hover:border-muted hover:bg-secondary motion-reduce:transition-none delay-100 animate-in slide-in-from-left-4 fade-in fill-mode-backwards"
                  style={{ animationDelay: `${(idx + 1) * 100}ms` }}
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-secondary">
                    {prop.icon}
                  </div>
                  <span className="text-base font-semibold text-foreground">{prop.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Side - Signup Form */}
        <div className="flex w-full items-center justify-center p-6 lg:w-1/2 xl:p-12 animate-in fade-in slide-in-from-bottom-4 duration-500 motion-reduce:transition-none motion-reduce:animate-none">
          <div className="w-full max-w-md space-y-8 rounded-2xl border border-border bg-card p-8 sm:p-10 shadow-2xl transition-all duration-300">

            <div className="space-y-2 text-center lg:text-left">
              <h2 className="text-3xl font-bold tracking-tight">Create account</h2>
              <p className="text-sm text-muted-foreground">Get started with Auvora AI decision intelligence</p>
            </div>

            {error && (
              <div className="rounded-md border border-destructive/50 bg-destructive/10 p-4 text-sm text-destructive animate-in fade-in slide-in-from-top-2 duration-300">
                {error}
              </div>
            )}

            <form onSubmit={handleSignup} className="space-y-5">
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

              <div className="space-y-1.5">
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="********"
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 flex items-center pr-3 text-muted-foreground hover:text-foreground"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <IconEyeOff className="h-4 w-4" /> : <IconEye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="confirmPassword">Confirm Password</Label>
                <div className="relative">
                  <Input
                    id="confirmPassword"
                    type={showConfirmPassword ? "text" : "password"}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="********"
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute inset-y-0 right-0 flex items-center pr-3 text-muted-foreground hover:text-foreground"
                    aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                  >
                    {showConfirmPassword ? <IconEyeOff className="h-4 w-4" /> : <IconEye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-start space-x-2 pt-1">
                <input
                  id="terms"
                  name="terms"
                  type="checkbox"
                  required
                  className="mt-1 h-4 w-4 rounded border-border bg-background text-primary focus:ring-1 focus:ring-primary focus:ring-offset-1 focus:ring-offset-background"
                />
                <label htmlFor="terms" className="text-sm text-muted-foreground">
                  I agree to the <Link href="/terms" className="text-foreground hover:underline transition">Terms of Service</Link> and <Link href="/privacy" className="text-foreground hover:underline transition">Privacy Policy</Link>.
                </label>
              </div>

              <div className="pt-2">
                <Button type="submit" className="w-full" size="lg" disabled={loading}>
                  {loading ? "Creating account..." : "Create account"}
                </Button>
              </div>
            </form>

            <div className="text-center text-sm text-muted-foreground">
              Already have an account?{" "}
              <Link href="/login" className="font-semibold text-foreground hover:underline">
                Sign in
              </Link>
            </div>
          </div>
        </div>

      </div>
    </main>
  );
}
