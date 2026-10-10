"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { saveOnboardingAction } from "./actions";
import { getSafeRedirectUrl } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const CheckIcon = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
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
    setStep((prev) => (prev + 1) as Step);
  };

  const handleBack = () => {
    setError("");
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
    <div className="space-y-8 rounded-2xl border border-border bg-card p-6 sm:p-10 shadow-2xl transition-all duration-300">
      <div className="space-y-3 border-b border-border pb-6 transition-opacity duration-300">
        <div className="flex items-center justify-between text-sm font-semibold uppercase tracking-wider text-primary">
          <span>Step {step} of 6</span>
          <span className="text-muted-foreground">{Math.round((step / 6) * 100)}%</span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-secondary" role="progressbar" aria-valuenow={(step / 6) * 100} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full bg-primary transition-all duration-500 ease-in-out" style={{ width: `${(step / 6) * 100}%` }} />
        </div>
      </div>

      <div className="animate-in fade-in slide-in-from-bottom-2 duration-500 fill-mode-backwards motion-reduce:transition-none motion-reduce:animate-none" key={step}>
        {step === 1 && (
          <div className="space-y-8 text-center py-4">
            <div className="space-y-4">
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
                Welcome to Auvora
              </h1>
              <p className="text-xl text-muted-foreground font-medium">
                AI that challenges the decision — not just answers the question.
              </p>
            </div>
            <p className="text-base text-muted-foreground max-w-lg mx-auto leading-relaxed">
              Auvora helps you stress-test important business decisions by exposing assumptions, evidence gaps, risks, blind spots, and consequences before you commit.
            </p>
            <div className="pt-4 flex flex-col sm:flex-row gap-4 items-center justify-center">
              <Button size="lg" onClick={handleNext} className="w-full sm:w-auto">Let&apos;s get started</Button>
              <Button size="lg" variant="outline" className="w-full sm:w-auto" onClick={() => {
                  const nextParam = new URLSearchParams(window.location.search).get("next");
                  if (nextParam) {
                    const safeNext = getSafeRedirectUrl(nextParam, "");
                    if (safeNext) {
                      router.push("/signup?next=" + encodeURIComponent(safeNext));
                      return;
                    }
                  }
                  router.push("/signup");
                }}>
                Skip
              </Button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6">
            <div className="space-y-2">
              <h2 className="text-2xl font-bold tracking-tight text-foreground">What do you want Auvora to help you with?</h2>
              <p className="text-sm text-muted-foreground">Select all that apply.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {GOALS_OPTIONS.map((option) => (
                <button
                  key={option}
                  onClick={() => toggleSelection(goals, option, setGoals)}
                  className={"flex items-center justify-between rounded-xl border p-4 text-left transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-ring active:scale-[0.98] motion-reduce:transition-none motion-reduce:transform-none " + (goals.includes(option) ? "border-primary bg-primary/10 text-foreground" : "border-border bg-transparent hover:bg-accent text-muted-foreground")}
                >
                  <span className="text-base font-medium">{option}</span>
                  {goals.includes(option) && <CheckIcon className="h-5 w-5 text-primary" />}
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-6">
            <div className="space-y-2">
              <h2 className="text-2xl font-bold tracking-tight text-foreground">What matters most when you&apos;re making an important decision?</h2>
              <p className="text-sm text-muted-foreground">Select all that apply.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {PRIORITIES_OPTIONS.map((option) => (
                <button
                  key={option}
                  onClick={() => toggleSelection(priorities, option, setPriorities)}
                  className={"flex items-center justify-between rounded-xl border p-4 text-left transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-ring active:scale-[0.98] motion-reduce:transition-none motion-reduce:transform-none " + (priorities.includes(option) ? "border-primary bg-primary/10 text-foreground" : "border-border bg-transparent hover:bg-accent text-muted-foreground")}
                >
                  <span className="text-base font-medium">{option}</span>
                  {priorities.includes(option) && <CheckIcon className="h-5 w-5 text-primary" />}
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-6">
            <div className="space-y-2">
              <h2 className="text-2xl font-bold tracking-tight text-foreground">Tell us a bit about you</h2>
              <p className="text-sm text-muted-foreground">We use this to tailor risk scenarios to your industry.</p>
            </div>
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="fullName">Full name <span className="text-destructive">*</span></Label>
                <Input id="fullName" type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Jane Doe" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="companyName">Company name <span className="text-muted-foreground font-normal">(Optional)</span></Label>
                <Input id="companyName" type="text" value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="Acme Corp" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="industry">Industry <span className="text-destructive">*</span></Label>
                  <Input id="industry" type="text" value={industry} onChange={(e) => setIndustry(e.target.value)} placeholder="e.g. Technology" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="companySize">Company size <span className="text-destructive">*</span></Label>
                  <select
                    id="companySize"
                    value={companySize}
                    onChange={(e) => setCompanySize(e.target.value)}
                    className="flex h-10 w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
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

        {step === 5 && (
          <div className="space-y-6">
            <div className="space-y-2">
              <h2 className="text-2xl font-bold tracking-tight text-foreground">How did you discover Auvora?</h2>
            </div>
            <div className="grid grid-cols-1 gap-3">
              {DISCOVERY_OPTIONS.map((option) => (
                <button
                  key={option}
                  onClick={() => setDiscoverySource(option)}
                  className={"flex items-center justify-between rounded-xl border p-4 text-left transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-ring active:scale-[0.98] motion-reduce:transition-none motion-reduce:transform-none " + (discoverySource === option ? "border-primary bg-primary/10 text-foreground" : "border-border bg-transparent hover:bg-accent text-muted-foreground")}
                >
                  <span className="text-base font-medium">{option}</span>
                  {discoverySource === option && <CheckIcon className="h-5 w-5 text-primary" />}
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 6 && (
          <div className="space-y-6">
            <div className="space-y-2">
              <h2 className="text-2xl font-bold tracking-tight text-foreground">If Auvora becomes useful to your workflow, which sounds most like you?</h2>
            </div>
            <div className="grid grid-cols-1 gap-3">
              {UPGRADE_OPTIONS.map((option) => (
                <button
                  key={option}
                  onClick={() => setUpgradeInterest(option)}
                  className={"flex items-center justify-between rounded-xl border p-4 text-left transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-ring active:scale-[0.98] motion-reduce:transition-none motion-reduce:transform-none " + (upgradeInterest === option ? "border-primary bg-primary/10 text-foreground" : "border-border bg-transparent hover:bg-accent text-muted-foreground")}
                >
                  <span className="text-base font-medium">{option}</span>
                  {upgradeInterest === option && <CheckIcon className="h-5 w-5 text-primary" />}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive animate-in fade-in slide-in-from-top-2 duration-300">
          {error}
        </div>
      )}

      {step > 1 && (
        <div className="flex items-center justify-between pt-6 border-t border-border">
          <Button variant="outline" onClick={handleBack} disabled={loading}>
            Back
          </Button>
          
          {step < 6 ? (
            <Button onClick={handleNext}>
              Continue
            </Button>
          ) : (
            <Button onClick={handleSubmit} isLoading={loading}>
              Enter Auvora
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
