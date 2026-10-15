"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { LimitModal } from "@/components/decisions/limit-modal";

interface ReanalyzeDialogProps {
  decisionId: string;
  hasExistingReport: boolean;
  autoStart?: boolean;
  onAnalysisSuccess?: () => void;
}

export function ReanalyzeDialog({
  decisionId,
  hasExistingReport,
  autoStart = false,
  onAnalysisSuccess,
}: ReanalyzeDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showLimitModal, setShowLimitModal] = useState(false);
  const [limitInfo, setLimitInfo] = useState<{ planName: string; limit: number }>({
    planName: "Free",
    limit: 3,
  });
  const router = useRouter();
  const hasAutoStarted = useRef(false);

  useEffect(() => {
    if (autoStart && !hasAutoStarted.current && !hasExistingReport) {
      hasAutoStarted.current = true;
      // Clean query parameter from URL without full reload
      if (typeof window !== "undefined") {
        const url = new URL(window.location.href);
        url.searchParams.delete("autoAnalyze");
        window.history.replaceState({}, "", url.toString());
      }
      runAnalysis();
    }
  }, [autoStart, hasExistingReport]);

  const runAnalysis = async () => {
    setLoading(true);
    setError(null);

    try {
      // Trigger an immediate page refresh shortly after POST begins so the page
      // reads the persisted status: "analyzing" and renders WaitingGameRunner
      setTimeout(() => {
        router.refresh();
      }, 150);

      const res = await fetch(`/api/decisions/${decisionId}/analyze`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
      });

      const data = await res.json();

      if (res.status === 429 || data.limitReached) {
        setLoading(false);
        setIsOpen(false);
        setLimitInfo({
          planName: data.plan ? data.plan.toUpperCase() : "Free",
          limit: data.limit || 3,
        });
        setShowLimitModal(true);
        return;
      }

      if (!res.ok || !data.success) {
        setError(data.error || "Failed to analyze decision.");
        setLoading(false);
        setIsOpen(false);
        router.refresh();
        return;
      }

      setLoading(false);
      setIsOpen(false);
      if (onAnalysisSuccess) {
        onAnalysisSuccess();
      }
      router.refresh();
    } catch {
      setError("An unexpected error occurred during analysis.");
      setLoading(false);
      setIsOpen(false);
      router.refresh();
    }
  };

  const handleButtonClick = () => {
    if (hasExistingReport) {
      setIsOpen(true);
    } else {
      runAnalysis();
    }
  };

  return (
    <>
      <div className="flex flex-col items-start sm:items-end gap-2">
        <button
          onClick={handleButtonClick}
          disabled={loading}
          className="rounded-md bg-white px-4 py-2 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-200 focus:outline-none focus:ring-2 focus:ring-zinc-400 disabled:opacity-50"
        >
          {loading
            ? "Stress-testing your decision..."
            : hasExistingReport
            ? "Stress-test again"
            : "Stress-test with Auvora"}
        </button>
        {error && (
          <div
            data-testid="reanalysis-error-banner"
            className="rounded border border-red-900/50 bg-red-950/40 p-3 text-sm text-red-300 max-w-md text-left animate-in fade-in slide-in-from-top-1 space-y-1.5"
          >
            <div className="font-semibold text-red-200">
              {hasExistingReport ? "Re-analysis could not be completed" : "Analysis failed"}
            </div>
            <div className="text-xs text-red-300/90 leading-relaxed">
              {error}
              {hasExistingReport && " Your previous stress-test report has been preserved below."}
            </div>
            <button
              type="button"
              onClick={runAnalysis}
              disabled={loading}
              className="mt-1 inline-flex items-center text-xs font-semibold text-white underline hover:no-underline disabled:opacity-50"
            >
              Retry stress-test
            </button>
          </div>
        )}
      </div>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md space-y-4 rounded-xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl text-left">
            <div className="space-y-2">
              <h3 className="text-lg font-bold text-white">Re-run Auvora Stress-Test?</h3>
              <p className="text-sm text-zinc-300">
                Running the AI stress-test again will update your existing report with a new analysis based on your current decision parameters.
              </p>
            </div>

            <div className="flex justify-end space-x-3 pt-2">
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                disabled={loading}
                className="rounded-md border border-zinc-700 bg-zinc-800 px-3.5 py-1.5 text-sm font-medium text-zinc-300 hover:bg-zinc-700 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={runAnalysis}
                disabled={loading}
                className="rounded-md bg-white px-3.5 py-1.5 text-sm font-semibold text-zinc-950 hover:bg-zinc-200 disabled:opacity-50"
              >
                {loading ? "Analyzing..." : "Confirm & re-analyze"}
              </button>
            </div>
          </div>
        </div>
      )}

      <LimitModal
        isOpen={showLimitModal}
        onClose={() => setShowLimitModal(false)}
        planName={limitInfo.planName}
        limit={limitInfo.limit}
      />
    </>
  );
}
