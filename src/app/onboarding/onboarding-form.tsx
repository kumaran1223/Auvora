"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { saveOnboardingAction } from "./actions";
import { getSafeRedirectUrl } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  WelcomePrismIllustration,
  GoalsTargetIllustration,
  PrioritiesCompassIllustration,
  ProfileOrganizationIllustration,
  DiscoverySignalsIllustration,
  JourneyVelocityIllustration,
} from "@/components/onboarding/onboarding-illustrations";

const CheckIcon = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <polyline points="20 6 9 17 4 12"></polyline>
  </svg>
);

type Step = 1 | 2 | 3 | 4 | 5 | 6;

const GOALS_OPTIONS = [
  "Make better business decisions",
  "Identify hidden risks",
  "Challenge my assumptions",
  "Evaluate new opportunities",
  "Plan growth",
  "Compare alternatives",
];

const PRIORITIES_OPTIONS = [
  "Reduce risk",
  "Find missing information",
  "Understand consequences",
  "Challenge assumptions",
  "Compare alternatives",
  "Make decisions faster",
];

const DISCOVERY_OPTIONS = [
  "Search",
  "Social media",
  "Friend or colleague",
  "Product recommendation",
  "Other",
];

const UPGRADE_OPTIONS = [
  "I may upgrade when I need more usage",
  "I'll explore the Free plan first",
  "I'm just evaluating Auvora for now",
];

export function OnboardingForm() {
  const router = useRouter();
  const [step, setStep] = useState<Step>(1);
  const [direction, setDirection] = useState<"forward" | "backward">("forward");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [goals, setGoals] = useState<string[]>([]);
  const [priorities, setPriorities] = useState<string[]>([]);
  
  const [fullName, setFullName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [industry, setIndustry] = useState("");
  const [companySize, setCompanySize] = useState("");

  const [discoverySource, setDiscoverySource] = useState<string>("");
  const [upgradeInterest, setUpgradeInterest] = useState<string>("");

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem("onboarding_state");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.step) setStep(parsed.step);
        if (parsed.goals) setGoals(parsed.goals);
        if (parsed.priorities) setPriorities(parsed.priorities);
        if (parsed.fullName) setFullName(parsed.fullName);
        if (parsed.companyName) setCompanyName(parsed.companyName);
        if (parsed.industry) setIndustry(parsed.industry);
        if (parsed.companySize) setCompanySize(parsed.companySize);
        if (parsed.discoverySource) setDiscoverySource(parsed.discoverySource);
        if (parsed.upgradeInterest) setUpgradeInterest(parsed.upgradeInterest);
      }
    } catch {}
  }, []);

  useEffect(() => {
    try {
      sessionStorage.setItem("onboarding_state", JSON.stringify({
        step, goals, priorities, fullName, companyName, industry, companySize, discoverySource, upgradeInterest
      }));
    } catch {}
  }, [step, goals, priorities, fullName, companyName, industry, companySize, discoverySource, upgradeInterest]);

  const toggleSelection = (current: string[], value: string, setFn: (v: string[]) => void) => {
    if (current.includes(value)) setFn(current.filter((item) => item !== value));
    else setFn([...current, value]);
  };

  const handleNext = () => {
    if (step === 2 && goals.length === 0) return setError("Please select at least one goal.");
    if (step === 3 && priorities.length === 0) return setError("Please select at least one priority.");
    if (step === 4) {
      if (!fullName.trim()) return setError("Please enter your name.");
      if (!industry.trim()) return setError("Please enter your industry.");
      if (!companySize.trim()) return setError("Please specify your company size.");
    }
    if (step === 5 && !discoverySource) return setError("Please select how you discovered Auvora.");
    setError("");
    setDirection("forward");
    setStep((prev) => (prev + 1) as Step);
  };

  const handleBack = () => {
    setError("");
    setDirection("backward");
    setStep((prev) => (prev - 1) as Step);
  };

  const handleSubmit = async () => {
    if (!upgradeInterest) return setError("Please select an option.");
    setLoading(true);
    setError("");

    try {
      const formData = new FormData();
      formData.append("goals", JSON.stringify(goals));
      formData.append("priorities", JSON.stringify(priorities));
      formData.append("full_name", fullName);
      formData.append("company_name", companyName);
      formData.append("industry", industry);
      formData.append("company_size", companySize);
      formData.append("discovery_source", discoverySource);
      formData.append("upgrade_interest", upgradeInterest);

      const result = await saveOnboardingAction(formData);

      if (result.error) {
        if (result.error === "Authentication required.") {
          const nextParam = new URLSearchParams(window.location.search).get("next");
          if (nextParam) {
            const safeNext = getSafeRedirectUrl(nextParam, "");
            if (safeNext) {
              router.push("/signup?next=" + encodeURIComponent(safeNext));
              return;
            }
          }
          router.push("/signup");
          return;
        }
        setError(result.error);
        setLoading(false);
        return;
      }

      try { sessionStorage.removeItem("onboarding_state"); } catch {}
      const nextParam = new URLSearchParams(window.location.search).get("next");
      const nextUrl = getSafeRedirectUrl(nextParam, "/dashboard");
      router.push(nextUrl);
      router.refresh();
    } catch {
      setError("An unexpected error occurred. Please try again.");
      setLoading(false);
    }
  };

  return (
    <div className="relative overflow-hidden space-y-8 rounded-2xl border border-border bg-card p-6 sm:p-10 shadow-2xl transition-all duration-300">
      {/* Subtle ambient gradient backdrop */}
      <div className="pointer-events-none absolute -top-24 -right-24 h-56 w-56 rounded-full bg-primary/5 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -left-24 h-56 w-56 rounded-full bg-amber-500/5 blur-3xl" />

      {/* Header & Animated Progress Bar */}
      <div className="relative space-y-3 border-b border-border pb-6 transition-opacity duration-300">
        <div className="flex items-center justify-between text-xs sm:text-sm font-semibold uppercase tracking-wider text-primary">
          <span className="flex items-center gap-2">
            <span className="inline-block h-2 w-2 rounded-full bg-amber-400" />
            Step {step} of 6
          </span>
          <span className="font-mono text-xs text-muted-foreground">{Math.round((step / 6) * 100)}%</span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary" role="progressbar" aria-valuenow={(step / 6) * 100} aria-valuemin={0} aria-valuemax={100}>
          <div
            className="h-full bg-gradient-to-r from-primary/80 to-primary transition-all duration-500 ease-out"
            style={{ width: `${(step / 6) * 100}%` }}
          />
        </div>
      </div>

      {/* Main Slide Content with Directional Transitions */}
      <div
        className={direction === "forward" ? "animate-slide-forward" : "animate-slide-backward"}
        key={step}
      >
        {/* SLIDE 1: WELCOME */}
        {step === 1 && (
          <div className="space-y-8 text-center py-2 sm:py-4">
            <div className="flex justify-center">
              <WelcomePrismIllustration className="w-20 h-20 sm:w-24 sm:h-24" />
            </div>

            <div className="space-y-3">
              <span className="inline-flex items-center rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-amber-400">
                Decision Intelligence
              </span>
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
                Welcome to Auvora
              </h1>
              <p className="text-lg sm:text-xl text-muted-foreground font-medium max-w-lg mx-auto">
                AI that challenges the decision — not just answers the question.
              </p>
            </div>

            <p className="text-sm sm:text-base text-muted-foreground max-w-lg mx-auto leading-relaxed">
              Auvora helps you stress-test important business decisions by exposing assumptions, evidence gaps, risks, blind spots, and consequences before you commit.
            </p>

            <div className="pt-2 flex flex-col sm:flex-row gap-3 sm:gap-4 items-center justify-center">
              <Button size="lg" onClick={handleNext} className="w-full sm:w-auto font-semibold shadow-sm hover:shadow">
                Let&apos;s get started →
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="w-full sm:w-auto"
                onClick={() => {
                  const nextParam = new URLSearchParams(window.location.search).get("next");
                  if (nextParam) {
                    const safeNext = getSafeRedirectUrl(nextParam, "");
                    if (safeNext) {
                      router.push("/signup?next=" + encodeURIComponent(safeNext));
                      return;
                    }
                  }
                  router.push("/signup");
                }}
              >
                Skip
              </Button>
            </div>
          </div>
        )}

        {/* SLIDE 2: GOALS */}
        {step === 2 && (
          <div className="space-y-6">
            <div className="flex items-start gap-4">
              <div className="hidden sm:flex shrink-0">
                <GoalsTargetIllustration className="w-12 h-12" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-amber-400">Goals</span>
                </div>
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                  What do you want Auvora to help you with?
                </h2>
                <p className="text-sm text-muted-foreground">Select all that apply.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              {GOALS_OPTIONS.map((option) => {
                const isSelected = goals.includes(option);
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => toggleSelection(goals, option, setGoals)}
                    className={
                      "group flex items-center justify-between rounded-xl border p-4 text-left transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-ring active:scale-[0.99] " +
                      (isSelected
                        ? "border-primary bg-primary/10 text-foreground shadow-sm ring-1 ring-primary/30"
                        : "border-border bg-card/60 hover:border-zinc-700 hover:bg-muted/40 text-muted-foreground hover:text-foreground")
                    }
                  >
                    <span className="text-sm sm:text-base font-medium">{option}</span>
                    <span
                      className={
                        "flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors " +
                        (isSelected
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-muted-foreground/30 group-hover:border-muted-foreground/60")
                      }
                    >
                      {isSelected && <CheckIcon className="h-3.5 w-3.5 stroke-[3]" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* SLIDE 3: PRIORITIES */}
        {step === 3 && (
          <div className="space-y-6">
            <div className="flex items-start gap-4">
              <div className="hidden sm:flex shrink-0">
                <PrioritiesCompassIllustration className="w-12 h-12" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-amber-400">Priorities</span>
                </div>
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                  What matters most when you&apos;re making an important decision?
                </h2>
                <p className="text-sm text-muted-foreground">Select all that apply.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              {PRIORITIES_OPTIONS.map((option) => {
                const isSelected = priorities.includes(option);
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => toggleSelection(priorities, option, setPriorities)}
                    className={
                      "group flex items-center justify-between rounded-xl border p-4 text-left transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-ring active:scale-[0.99] " +
                      (isSelected
                        ? "border-primary bg-primary/10 text-foreground shadow-sm ring-1 ring-primary/30"
                        : "border-border bg-card/60 hover:border-zinc-700 hover:bg-muted/40 text-muted-foreground hover:text-foreground")
                    }
                  >
                    <span className="text-sm sm:text-base font-medium">{option}</span>
                    <span
                      className={
                        "flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors " +
                        (isSelected
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-muted-foreground/30 group-hover:border-muted-foreground/60")
                      }
                    >
                      {isSelected && <CheckIcon className="h-3.5 w-3.5 stroke-[3]" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* SLIDE 4: PROFILE */}
        {step === 4 && (
          <div className="space-y-6">
            <div className="flex items-start gap-4">
              <div className="hidden sm:flex shrink-0">
                <ProfileOrganizationIllustration className="w-12 h-12" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-amber-400">Context</span>
                </div>
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                  Tell us a bit about you
                </h2>
                <p className="text-sm text-muted-foreground">
                  We use this to tailor risk scenarios to your industry.
                </p>
              </div>
            </div>

            <div className="space-y-4 pt-1">
              <div className="space-y-1.5">
                <Label htmlFor="fullName" className="text-xs font-semibold text-foreground">
                  Full name <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="fullName"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Jane Doe"
                  className="bg-card/60 focus:bg-card"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="companyName" className="text-xs font-semibold text-foreground">
                  Company name <span className="text-muted-foreground font-normal">(Optional)</span>
                </Label>
                <Input
                  id="companyName"
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Acme Corp"
                  className="bg-card/60 focus:bg-card"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="industry" className="text-xs font-semibold text-foreground">
                    Industry <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="industry"
                    type="text"
                    value={industry}
                    onChange={(e) => setIndustry(e.target.value)}
                    placeholder="e.g. Technology"
                    className="bg-card/60 focus:bg-card"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="companySize" className="text-xs font-semibold text-foreground">
                    Company size <span className="text-destructive">*</span>
                  </Label>
                  <select
                    id="companySize"
                    value={companySize}
                    onChange={(e) => setCompanySize(e.target.value)}
                    className="flex h-10 w-full rounded-md border border-input bg-card/60 px-3 py-2 text-sm text-foreground ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  >
                    <option value="" disabled>Select size...</option>
                    <option value="1-10">1-10 employees</option>
                    <option value="11-50">11-50 employees</option>
                    <option value="51-200">51-200 employees</option>
                    <option value="201-500">201-500 employees</option>
                    <option value="501+">501+ employees</option>
                  </select>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SLIDE 5: DISCOVERY */}
        {step === 5 && (
          <div className="space-y-6">
            <div className="flex items-start gap-4">
              <div className="hidden sm:flex shrink-0">
                <DiscoverySignalsIllustration className="w-12 h-12" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-amber-400">Discovery</span>
                </div>
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                  How did you discover Auvora?
                </h2>
                <p className="text-sm text-muted-foreground">Select one option.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 pt-1">
              {DISCOVERY_OPTIONS.map((option) => {
                const isSelected = discoverySource === option;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setDiscoverySource(option)}
                    className={
                      "group flex items-center justify-between rounded-xl border p-4 text-left transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-ring active:scale-[0.99] " +
                      (isSelected
                        ? "border-primary bg-primary/10 text-foreground shadow-sm ring-1 ring-primary/30"
                        : "border-border bg-card/60 hover:border-zinc-700 hover:bg-muted/40 text-muted-foreground hover:text-foreground")
                    }
                  >
                    <span className="text-sm sm:text-base font-medium">{option}</span>
                    <span
                      className={
                        "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors " +
                        (isSelected
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-muted-foreground/30 group-hover:border-muted-foreground/60")
                      }
                    >
                      {isSelected && <span className="h-2 w-2 rounded-full bg-primary-foreground" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* SLIDE 6: INTENT / FUTURE JOURNEY */}
        {step === 6 && (
          <div className="space-y-6">
            <div className="flex items-start gap-4">
              <div className="hidden sm:flex shrink-0">
                <JourneyVelocityIllustration className="w-12 h-12" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-amber-400">Next Steps</span>
                </div>
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                  If Auvora becomes useful to your workflow, which sounds most like you?
                </h2>
                <p className="text-sm text-muted-foreground">Select one option.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 pt-1">
              {UPGRADE_OPTIONS.map((option) => {
                const isSelected = upgradeInterest === option;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setUpgradeInterest(option)}
                    className={
                      "group flex items-center justify-between rounded-xl border p-4 text-left transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-ring active:scale-[0.99] " +
                      (isSelected
                        ? "border-primary bg-primary/10 text-foreground shadow-sm ring-1 ring-primary/30"
                        : "border-border bg-card/60 hover:border-zinc-700 hover:bg-muted/40 text-muted-foreground hover:text-foreground")
                    }
                  >
                    <span className="text-sm sm:text-base font-medium">{option}</span>
                    <span
                      className={
                        "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors " +
                        (isSelected
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-muted-foreground/30 group-hover:border-muted-foreground/60")
                      }
                    >
                      {isSelected && <span className="h-2 w-2 rounded-full bg-primary-foreground" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Error Alert */}
      {error && (
        <div className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive animate-in fade-in slide-in-from-top-2 duration-300">
          {error}
        </div>
      )}

      {/* Navigation Footer */}
      {step > 1 && (
        <div className="flex items-center justify-between pt-6 border-t border-border">
          <Button variant="outline" onClick={handleBack} disabled={loading} className="px-4">
            ← Back
          </Button>
          
          {step < 6 ? (
            <Button onClick={handleNext} className="px-6 font-semibold shadow-sm">
              Continue →
            </Button>
          ) : (
            <Button onClick={handleSubmit} isLoading={loading} className="px-6 font-semibold shadow-sm">
              Enter Auvora →
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
