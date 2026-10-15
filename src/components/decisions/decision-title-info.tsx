"use client";

import { useState, useRef, useEffect } from "react";

export function DecisionTitleInfo() {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Close on outside click
  useEffect(() => {
    function handlePointerDown(e: MouseEvent | TouchEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener("mousedown", handlePointerDown);
      document.addEventListener("touchstart", handlePointerDown);
    }
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
    };
  }, [isOpen]);

  // Close on Escape key
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  return (
    <div ref={containerRef} className="relative inline-flex items-center">
      <button
        type="button"
        id="decision-title-info-btn"
        aria-label="What makes a good decision title?"
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        onClick={() => setIsOpen((prev) => !prev)}
        className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-muted-foreground/40 text-[10px] font-bold text-muted-foreground hover:border-foreground hover:text-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-1 transition"
      >
        i
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-labelledby="decision-title-tooltip-title"
          className="absolute left-0 top-6 z-50 w-72 sm:w-80 rounded-lg border border-border bg-popover p-3.5 shadow-xl text-left animate-in fade-in zoom-in-95 duration-150"
        >
          <div className="flex items-start justify-between gap-2">
            <h4 id="decision-title-tooltip-title" className="text-xs font-bold text-foreground">
              What makes a good title?
            </h4>
            <button
              type="button"
              aria-label="Close explanation"
              onClick={() => setIsOpen(false)}
              className="text-muted-foreground hover:text-foreground text-xs leading-none p-0.5"
            >
              ✕
            </button>
          </div>
          <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
            Name the concrete choice you are weighing, including scope or timeframe, rather than a generic topic.
          </p>
          <div className="mt-2.5 rounded bg-muted/60 p-2 text-[11px] space-y-1">
            <div className="text-muted-foreground">
              <span className="font-semibold text-emerald-400">✓ Strong:</span> &ldquo;Expand sales team into European market in Q3&rdquo;
            </div>
            <div className="text-muted-foreground">
              <span className="font-semibold text-red-400">✕ Weak:</span> &ldquo;European sales&rdquo;
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
