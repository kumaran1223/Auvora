"use client";

import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { LimitModal } from "@/components/decisions/limit-modal";
import { WaitingGameRunner } from "@/components/decisions/waiting-game-runner";

interface ClarificationQuestion {
  id: string;
  question: string;
  why_it_matters: string;
  target_uncertainty: string;
}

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

  // Clarification state
  const [clarificationData, setClarificationData] = useState<{
    reason: string;
    questions: ClarificationQuestion[];
  } | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});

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

  const runAnalysis = async (options?: {
    skipClarification?: boolean;
    clarificationAnswers?: Record<string, string>;
  }) => {
    setLoading(true);
    setError(null);

    try {
      const res = await fetch(`/api/decisions/${decisionId}/analyze`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          skip_clarification: options?.skipClarification ?? false,
          clarification_answers: options?.clarificationAnswers,
        }),
      });

      const data = await res.json();

      if (res.status === 429 || data.limitReached) {
        setLoading(false);
        setIsOpen(false);
        setClarificationData(null);
        setLimitInfo({
          planName: data.plan ? data.plan.toUpperCase() : "Free",
          limit: data.limit || 3,
        });
        setShowLimitModal(true);
        return;
      }

      // Check if clarification is required before full analysis
      if (data.clarification_required && data.questions && data.questions.length > 0) {
        setLoading(false);
        setIsOpen(false);
        setClarificationData({
          reason: data.reason || "Material uncertainties require clarification.",
          questions: data.questions,
        });
        return;
      }

      if (!res.ok || !data.success) {
        setError(data.error || "Failed to analyze decision.");
        setLoading(false);
        setIsOpen(false);
        setClarificationData(null);
        router.refresh();
        return;
      }

      setLoading(false);
      setIsOpen(false);
      setClarificationData(null);
      if (onAnalysisSuccess) {
        onAnalysisSuccess();
      }
      router.refresh();
    } catch {
      setError("An unexpected error occurred during analysis.");
      setLoading(false);
      setIsOpen(false);
      setClarificationData(null);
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

  const handleAnswerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runAnalysis({
      clarificationAnswers: answers,
    });
  };

  const handleProceedWithoutAnswers = () => {
    runAnalysis({
      skipClarification: true,
    });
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
              onClick={() => runAnalysis()}
              disabled={loading}
              className="mt-1 inline-flex items-center text-xs font-semibold text-white underline hover:no-underline disabled:opacity-50"
            >
              Retry stress-test
            </button>
          </div>
        )}
      </div>

      {/* Confirmation Modal for Re-analysis */}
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
                onClick={() => runAnalysis()}
                disabled={loading}
                className="rounded-md bg-white px-3.5 py-1.5 text-sm font-semibold text-zinc-950 hover:bg-zinc-200 disabled:opacity-50"
              >
                {loading ? "Analyzing..." : "Confirm & re-analyze"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clarification Gate Modal */}
      {clarificationData && (
        <div
          data-testid="clarification-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto space-y-6 rounded-2xl border border-zinc-800 bg-zinc-900 p-6 sm:p-8 shadow-2xl text-left">
            <div className="space-y-2 border-b border-zinc-800 pb-4">
              <div className="flex items-center space-x-2">
                <span className="rounded border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-xs font-semibold text-amber-400 uppercase tracking-wider">
                  Clarification Gate
                </span>
                <span className="text-xs text-zinc-400">Pre-Analysis Readiness</span>
              </div>
              <h3 className="text-xl font-bold text-white">
                Before we stress-test, a few key questions
              </h3>
              <p className="text-sm text-zinc-300 leading-relaxed">
                {clarificationData.reason}
              </p>
            </div>

            <form onSubmit={handleAnswerSubmit} className="space-y-5">
              {clarificationData.questions.map((q, idx) => (
                <div key={q.id || idx} className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-950/60 p-4">
                  <div className="space-y-1">
                    <span className="text-xs font-bold text-zinc-500 uppercase tracking-wider">
                      Question {idx + 1}
                    </span>
                    <h4 className="text-sm font-semibold text-white leading-snug">
                      {q.question}
                    </h4>
                    <p className="text-xs text-zinc-400">
                      <strong className="text-zinc-300">Why it matters:</strong> {q.why_it_matters}
                    </p>
                  </div>
                  <textarea
                    rows={2}
                    placeholder="Your answer or relevant context (optional)..."
                    value={answers[q.question] || ""}
                    onChange={(e) =>
                      setAnswers((prev) => ({
                        ...prev,
                        [q.question]: e.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-zinc-500 focus:outline-none"
                  />
                </div>
              ))}

              <div className="rounded-lg border border-blue-500/20 bg-blue-500/5 p-3 text-xs text-zinc-400 leading-relaxed">
                Proceeding without answers means the analysis will proceed with standard assumptions and identify unresolved evidence gaps.
              </div>

              <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleProceedWithoutAnswers}
                  disabled={loading}
                  className="w-full sm:w-auto rounded-md border border-zinc-700 bg-transparent px-4 py-2 text-sm font-medium text-zinc-300 hover:bg-zinc-800 hover:text-white transition disabled:opacity-50"
                >
                  Analyze with current information
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full sm:w-auto rounded-md bg-white px-5 py-2 text-sm font-semibold text-zinc-950 hover:bg-zinc-200 transition disabled:opacity-50"
                >
                  {loading ? "Submitting answers..." : "Submit answers & analyze"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <LimitModal
        isOpen={showLimitModal}
        onClose={() => setShowLimitModal(false)}
        planName={limitInfo.planName}
        limit={limitInfo.limit}
      />

      {/* When analysis is actively in flight and no report exists, mount WaitingGameRunner into empty-state-container if available, or render directly */}
      {loading && !clarificationData && !hasExistingReport && typeof document !== "undefined" && (
        (() => {
          const emptySlot = document.getElementById("empty-state-container");
          if (emptySlot) {
            return createPortal(<WaitingGameRunner decisionId={decisionId} />, emptySlot);
          }
          return null;
        })()
      )}
    </>
  );
}
