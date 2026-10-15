"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";

interface WaitingGameRunnerProps {
  decisionId: string;
}

const ANALYSIS_PHASES = [
  "Auditing core strategic assumptions...",
  "Searching for critical evidence gaps...",
  "Evaluating hidden blind spots and cognitive biases...",
  "Simulating second and third-order consequence chains...",
  "Constructing Best, Likely, and Worst case scenarios...",
  "Synthesizing final executive stress-test report...",
];

export function WaitingGameRunner({ decisionId }: WaitingGameRunnerProps) {
  const router = useRouter();

  // Polling & progress state
  const [phaseIndex, setPhaseIndex] = useState(0);
  const [secondsElapsed, setSecondsElapsed] = useState(0);
  const [pollError, setPollError] = useState<string | null>(null);

  // Reduced motion preference
  const [reducedMotion, setReducedMotion] = useState(false);

  // Game state
  const [isPlaying, setIsPlaying] = useState(false);
  const [isGameOver, setIsGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);

  // Runner physics refs
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animFrameId = useRef<number | null>(null);
  const runnerState = useRef({
    y: 0, // 0 is ground
    vy: 0,
    isJumping: false,
    obstacles: [] as { x: number; width: number; height: number; type: "bias" | "risk" | "blindspot" }[],
    speed: 3.5,
    frameCount: 0,
  });

  // Check reduced motion
  useEffect(() => {
    if (typeof window !== "undefined") {
      const media = window.matchMedia("(prefers-reduced-motion: reduce)");
      setReducedMotion(media.matches);
      const listener = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
      media.addEventListener("change", listener);
      return () => media.removeEventListener("change", listener);
    }
    return undefined;
  }, []);

  // Cycle phase messages without inventing percentages
  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsElapsed((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const phaseTimer = setInterval(() => {
      setPhaseIndex((prev) => (prev + 1) % ANALYSIS_PHASES.length);
    }, 4500);
    return () => clearInterval(phaseTimer);
  }, []);

  // Poll for completion
  useEffect(() => {
    let isCancelled = false;

    const checkStatus = async () => {
      try {
        // router.refresh triggers RSC re-fetch on Next.js App Router
        router.refresh();
      } catch {
        if (!isCancelled) {
          setPollError("Connection interrupted. Still attempting to retrieve your report...");
        }
      }
    };

    const interval = setInterval(checkStatus, 3000);
    return () => {
      isCancelled = true;
      clearInterval(interval);
    };
  }, [router]);

  // Jump control
  const jump = useCallback(() => {
    const state = runnerState.current;
    if (!state.isJumping) {
      state.vy = 8.5;
      state.isJumping = true;
    }
  }, []);

  // Keyboard controls
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.code === "Space" || e.code === "ArrowUp") {
        e.preventDefault();
        if (!isPlaying || isGameOver) {
          startGame();
        } else {
          jump();
        }
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isPlaying, isGameOver, jump]);

  const startGame = () => {
    runnerState.current = {
      y: 0,
      vy: 0,
      isJumping: false,
      obstacles: [
        { x: 380, width: 22, height: 26, type: "bias" },
        { x: 620, width: 26, height: 32, type: "risk" },
      ],
      speed: 3.5,
      frameCount: 0,
    };
    setScore(0);
    setIsGameOver(false);
    setIsPlaying(true);
  };

  // Canvas loop
  useEffect(() => {
    if (!isPlaying || isGameOver || reducedMotion) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const groundY = 110;
    const runnerX = 40;
    const runnerSize = 18;

    const render = () => {
      const state = runnerState.current;
      state.frameCount++;

      // Update runner physics
      state.y += state.vy;
      state.vy -= 0.5; // gravity
      if (state.y <= 0) {
        state.y = 0;
        state.vy = 0;
        state.isJumping = false;
      }

      // Slowly increase speed
      if (state.frameCount % 200 === 0 && state.speed < 7) {
        state.speed += 0.3;
      }

      // Update & spawn obstacles
      for (const obs of state.obstacles) {
        obs.x -= state.speed;
      }

      // Remove off-screen obstacles and add score
      const firstObs = state.obstacles[0];
      if (firstObs && firstObs.x + firstObs.width < 0) {
        state.obstacles.shift();
        setScore((prev) => {
          const next = prev + 1;
          setHighScore((h) => Math.max(h, next));
          return next;
        });
      }

      // Spawn new obstacles
      const lastObs = state.obstacles[state.obstacles.length - 1];
      if (!lastObs || lastObs.x < 240) {
        const gap = 140 + Math.random() * 120;
        const types: ("bias" | "risk" | "blindspot")[] = ["bias", "risk", "blindspot"];
        const chosenType: "bias" | "risk" | "blindspot" = types[Math.floor(Math.random() * types.length)] ?? "bias";
        const height = chosenType === "risk" ? 30 : chosenType === "blindspot" ? 24 : 20;
        state.obstacles.push({
          x: (lastObs ? lastObs.x : 350) + gap,
          width: 22,
          height,
          type: chosenType,
        });
      }

      // Collision detection (AABB)
      const runnerBox = {
        left: runnerX + 2,
        right: runnerX + runnerSize - 2,
        bottom: groundY - state.y,
        top: groundY - state.y - runnerSize + 2,
      };

      for (const obs of state.obstacles) {
        const obsBox = {
          left: obs.x + 3,
          right: obs.x + obs.width - 3,
          bottom: groundY,
          top: groundY - obs.height,
        };

        if (
          runnerBox.right > obsBox.left &&
          runnerBox.left < obsBox.right &&
          runnerBox.bottom > obsBox.top &&
          runnerBox.top < obsBox.bottom
        ) {
          // Collision
          setIsGameOver(true);
          return;
        }
      }

      // Draw frame
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Ground line
      ctx.strokeStyle = "#27272a"; // zinc-800
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, groundY);
      ctx.lineTo(canvas.width, groundY);
      ctx.stroke();

      // Runner (a sleek, modern minimalist chevron/block)
      const currentRunnerY = groundY - state.y - runnerSize;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(runnerX, currentRunnerY, runnerSize, runnerSize);
      // Small visor inside runner
      ctx.fillStyle = "#18181b"; // zinc-900
      ctx.fillRect(runnerX + 10, currentRunnerY + 4, 6, 4);

      // Obstacles
      for (const obs of state.obstacles) {
        if (obs.type === "bias") {
          ctx.fillStyle = "#f59e0b"; // amber-500
        } else if (obs.type === "risk") {
          ctx.fillStyle = "#ef4444"; // red-500
        } else {
          ctx.fillStyle = "#a855f7"; // purple-500
        }
        ctx.fillRect(obs.x, groundY - obs.height, obs.width, obs.height);

        // Label on obstacle
        ctx.fillStyle = "#ffffff";
        ctx.font = "8px sans-serif";
        ctx.fillText(
          obs.type === "bias" ? "BIAS" : obs.type === "risk" ? "RISK" : "GAP",
          obs.x + 2,
          groundY - obs.height - 4
        );
      }

      animFrameId.current = requestAnimationFrame(render);
    };

    animFrameId.current = requestAnimationFrame(render);

    return () => {
      if (animFrameId.current) {
        cancelAnimationFrame(animFrameId.current);
      }
    };
  }, [isPlaying, isGameOver, reducedMotion]);

  return (
    <div
      id="waiting-game-container"
      className="rounded-xl border border-zinc-800 bg-zinc-950/80 p-6 md:p-8 space-y-6 text-center shadow-xl animate-fade-in-up"
    >
      {/* Real Progress Header */}
      <div className="space-y-2 max-w-xl mx-auto">
        <div className="inline-flex items-center gap-2 rounded-full border border-blue-500/30 bg-blue-500/10 px-3 py-1 text-xs font-semibold text-blue-400">
          <svg className="animate-spin h-3.5 w-3.5" viewBox="0 0 24 24" fill="none">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
          </svg>
          <span>Stress-testing in progress • {secondsElapsed}s</span>
        </div>
        <h3 className="text-xl font-bold text-white tracking-tight">
          {ANALYSIS_PHASES[phaseIndex]}
        </h3>
        <p className="text-sm text-zinc-400 leading-relaxed">
          Auvora is examining your decision across 11 strategic dimensions. The complete stress-test report will automatically render the moment analysis completes.
        </p>
      </div>

      {pollError && (
        <div className="rounded-md border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs text-amber-300 max-w-md mx-auto">
          {pollError}
        </div>
      )}

      {/* Mini-Game Box */}
      <div className="relative mx-auto max-w-lg rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 overflow-hidden">
        <div className="flex items-center justify-between text-xs text-zinc-400 mb-2 px-1">
          <div className="flex items-center gap-2 font-mono">
            <span>Score: <strong className="text-white">{score}</strong></span>
            <span>High: <strong className="text-zinc-300">{highScore}</strong></span>
          </div>
          <span className="text-[11px] text-zinc-500">
            {reducedMotion ? "Motion disabled" : "Tap or Press Space to Jump"}
          </span>
        </div>

        {reducedMotion ? (
          <div className="py-10 text-xs text-zinc-400 space-y-2">
            <p className="font-semibold text-zinc-200">Awaiting AI synthesis...</p>
            <p>Reduced motion preference is detected. Mini-game animations are paused.</p>
          </div>
        ) : (
          <div
            className="relative cursor-pointer select-none"
            onClick={isPlaying && !isGameOver ? jump : startGame}
          >
            <canvas
              ref={canvasRef}
              width={460}
              height={130}
              className="w-full h-auto rounded bg-zinc-950/80 border border-zinc-900"
            />

            {!isPlaying && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-zinc-950/70 backdrop-blur-[1px] space-y-2 rounded">
                <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
                  Stress-Test Runner
                </span>
                <p className="text-xs text-zinc-300">Dodge cognitive biases &amp; evidence gaps while Auvora analyzes.</p>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    startGame();
                  }}
                  className="mt-1 rounded bg-white px-3.5 py-1 text-xs font-bold text-zinc-950 hover:bg-zinc-200 transition"
                >
                  Start Game (Space / Tap)
                </button>
              </div>
            )}

            {isGameOver && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-zinc-950/80 backdrop-blur-[1px] space-y-2 rounded animate-in fade-in">
                <span className="text-xs font-bold uppercase tracking-wider text-red-400">
                  Caught by an Unchecked Risk!
                </span>
                <p className="text-xs text-zinc-300">Final score: {score}</p>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    startGame();
                  }}
                  className="mt-1 rounded bg-white px-3.5 py-1 text-xs font-bold text-zinc-950 hover:bg-zinc-200 transition"
                >
                  Play Again
                </button>
              </div>
            )}
          </div>
        )}

        <div className="mt-3 flex items-center justify-between text-[11px] text-zinc-500 px-1 border-t border-zinc-800/60 pt-2">
          <span>Decision ID: {decisionId.slice(0, 8)}...</span>
          <span>Auvora AI Engine</span>
        </div>
      </div>
    </div>
  );
}
