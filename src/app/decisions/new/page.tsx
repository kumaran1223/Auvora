"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createDecisionAction } from "@/app/decisions/actions";
import { GuestBanner } from "@/components/auth/guest-banner";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { DecisionTitleInfo } from "@/components/decisions/decision-title-info";

export default function NewDecisionPage() {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [descLength, setDescLength] = useState(0);
  const [successLength, setSuccessLength] = useState(0);
  const [intendedToServe, setIntendedToServe] = useState("");
  const [affectedBy, setAffectedBy] = useState("");
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const formData = new FormData(e.currentTarget);

    try {
      const res = await createDecisionAction(formData);
      if (res.success && res.decisionId) {
        router.push(`/decisions/${res.decisionId}?autoAnalyze=true`);
      } else {
        if (res.error?.includes("limit reached")) {
          setError("You have reached your limit of 1 free guest analysis. Please sign up or log in to continue.");
        } else {
          setError(res.error || "Failed to create decision.");
        }
        setLoading(false);
      }
    } catch {
      setError("An unexpected error occurred. Please try again.");
      setLoading(false);
    }
  };

  return (
    <>
      <GuestBanner />
      <main className="min-h-screen bg-background text-foreground p-6 md:p-12">
      <div className="mx-auto max-w-3xl space-y-8">
        <div className="flex items-center justify-between border-b border-border pb-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Put a decision under test</h1>
            <p className="text-sm text-muted-foreground">Expose blind spots and stress-test assumptions before committing resources.</p>
          </div>
        </div>

        {error && (
          <div className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <Label htmlFor="title">
                Decision title <span className="text-destructive">*</span>
              </Label>
              <DecisionTitleInfo />
            </div>
            <Input
              id="title"
              name="title"
              type="text"
              required
              placeholder="e.g. Expand sales team into European market in Q3"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between items-baseline">
              <Label htmlFor="description">
                What decision are you trying to make? <span className="text-destructive">*</span>
              </Label>
              <span className={"text-xs " + (descLength > 4800 ? "text-destructive" : "text-muted-foreground")}>
                {descLength} / 5000
              </span>
            </div>
            <Textarea
              id="description"
              name="description"
              required
              rows={4}
              maxLength={5000}
              onChange={(e) => setDescLength(e.target.value.length)}
              placeholder="Describe the core decision, key choices available, primary objectives, and assumptions..."
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="why_now">
              What changed or created the need to decide now? <span className="text-muted-foreground font-normal">(Optional)</span>
            </Label>
            <Textarea
              id="why_now"
              name="why_now"
              rows={3}
              placeholder="What triggered this opportunity or deadline? e.g. Competitor launch, runway limit, customer request..."
            />
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="intended_to_serve">
                Who is this decision intended to serve? <span className="text-muted-foreground font-normal">(Optional)</span>
              </Label>
              <select
                id="intended_to_serve"
                name="intended_to_serve"
                value={intendedToServe}
                onChange={(e) => setIntendedToServe(e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <option value="">Select primary beneficiary</option>
                <option value="Customers / Clients">Customers / Clients</option>
                <option value="Internal Team / Employees">Internal Team / Employees</option>
                <option value="Leadership / Founders">Leadership / Founders</option>
                <option value="Investors / Shareholders">Investors / Shareholders</option>
                <option value="Partners / Vendors">Partners / Vendors</option>
                <option value="Other">Other</option>
              </select>
              {intendedToServe === "Other" && (
                <div className="pt-1.5 animate-in fade-in duration-150">
                  <Input
                    id="intended_to_serve_custom"
                    name="intended_to_serve_custom"
                    type="text"
                    required
                    placeholder="Specify who this decision serves..."
                    className="text-sm"
                  />
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="affected_by">
                Who will be affected by this decision? <span className="text-muted-foreground font-normal">(Optional)</span>
              </Label>
              <select
                id="affected_by"
                name="affected_by"
                value={affectedBy}
                onChange={(e) => setAffectedBy(e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <option value="">Select affected stakeholders</option>
                <option value="Existing Customers">Existing Customers</option>
                <option value="Frontline & Support Staff">Frontline & Support Staff</option>
                <option value="Product & Engineering Team">Product & Engineering Team</option>
                <option value="Sales & Operations">Sales & Operations</option>
                <option value="Broader Market & Competitors">Broader Market & Competitors</option>
                <option value="Multiple Cross-Functional Teams">Multiple Cross-Functional Teams</option>
                <option value="Other">Other</option>
              </select>
              {affectedBy === "Other" && (
                <div className="pt-1.5 animate-in fade-in duration-150">
                  <Input
                    id="affected_by_custom"
                    name="affected_by_custom"
                    type="text"
                    required
                    placeholder="Specify who will be affected..."
                    className="text-sm"
                  />
                </div>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between items-baseline">
              <Label htmlFor="success_definition">
                What would a successful outcome look like? <span className="text-muted-foreground font-normal">(Optional)</span>
              </Label>
              <span className={"text-xs " + (successLength > 4800 ? "text-destructive" : "text-muted-foreground")}>
                {successLength} / 5000
              </span>
            </div>
            <Textarea
              id="success_definition"
              name="success_definition"
              rows={3}
              maxLength={5000}
              onChange={(e) => setSuccessLength(e.target.value.length)}
              placeholder="e.g. Achieving $1M ARR within 6 months while keeping CAC under $300..."
            />
          </div>

          <div className="pt-4 flex items-center justify-end space-x-3">
            <Link href="/dashboard" className="inline-flex items-center justify-center rounded-md text-sm font-semibold ring-offset-background transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 border border-border bg-transparent hover:bg-accent hover:text-accent-foreground h-10 px-4 py-2 hover:scale-[1.02] active:scale-95 motion-reduce:transition-none motion-reduce:transform-none">
              Cancel
            </Link>
            <Button type="submit" disabled={loading}>
              {loading ? "Creating decision..." : "Stress-test with Auvora"}
            </Button>
          </div>
        </form>
      </div>
    </main>
    </>
  );
}
