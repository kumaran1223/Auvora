"use client";

import { useState, useEffect, useRef } from "react";

const NAV_ITEMS = [
  { id: "overview", label: "Overview" },
  { id: "assumptions", label: "Assumption Map" },
  { id: "evidence", label: "Evidence Gaps" },
  { id: "blind-spots", label: "Blind Spots" },
  { id: "stakeholders", label: "Stakeholders" },
  { id: "risks", label: "Risk Analysis" },
  { id: "consequences", label: "Consequences" },
  { id: "scenarios", label: "Scenarios" },
  { id: "alternatives", label: "Alternatives" },
  { id: "kill-questions", label: "Kill Questions" },
  { id: "conclusion", label: "Final Stress Test" },
];

interface ReportNavigationProps {
  lockedIds?: string[];
}

export function ReportNavigation({ lockedIds = [] }: ReportNavigationProps) {
  const [activeId, setActiveId] = useState("overview");
  const navContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleScroll = () => {
      const scrollPosition = window.scrollY + 140;
      for (const item of NAV_ITEMS) {
        const el = document.getElementById(item.id);
        if (el) {
          const top = el.offsetTop;
          const height = el.offsetHeight;
          if (scrollPosition >= top && scrollPosition < top + height) {
            setActiveId(item.id);
            break;
          }
        }
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Keep active tab visible in the horizontally scrollable container
  useEffect(() => {
    const container = navContainerRef.current;
    const tab = document.getElementById(`nav-tab-${activeId}`);
    if (!container || !tab) return;

    const containerRect = container.getBoundingClientRect();
    const tabRect = tab.getBoundingClientRect();

    let targetScroll = container.scrollLeft;

    if (tabRect.left < containerRect.left) {
      targetScroll -= (containerRect.left - tabRect.left) + 16;
    } else if (tabRect.right > containerRect.right) {
      targetScroll += (tabRect.right - containerRect.right) + 16;
    }

    if (targetScroll !== container.scrollLeft) {
      const isReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      container.scrollTo({
        left: targetScroll,
        behavior: isReducedMotion ? "auto" : "smooth",
      });
    }
  }, [activeId]);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      const yOffset = -90;
      const y = el.getBoundingClientRect().top + window.scrollY + yOffset;
      window.scrollTo({ top: y, behavior: "smooth" });
      setActiveId(id);
    }
  };

  return (
    <nav className="sticky top-0 z-30 w-full border-b border-border bg-background/90 backdrop-blur-md relative">
      <div 
        ref={navContainerRef}
        className="mx-auto flex max-w-7xl items-center overflow-x-auto px-4 py-2.5 text-sm font-medium no-scrollbar space-x-1 sm:space-x-2"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeId === item.id;
          const isLocked = lockedIds.includes(item.id);
          return (
            <button
              key={item.id}
              id={`nav-tab-${item.id}`}
              onClick={() => scrollToSection(item.id)}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 transition ${
                isActive
                  ? "bg-muted text-foreground font-semibold shadow-sm"
                  : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
              }`}
            >
              <span>{item.label}</span>
              {isLocked && (
                <svg
                  className="h-3 w-3 text-amber-400/80"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                  />
                </svg>
              )}
            </button>
          );
        })}
      </div>
      {/* Visual cue for horizontal scroll */}
      <div className="absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-background to-transparent pointer-events-none md:hidden" />
    </nav>
  );
}

