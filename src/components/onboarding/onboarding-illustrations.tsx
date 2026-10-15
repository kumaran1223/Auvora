import React from "react";

interface IllustrationProps {
  className?: string;
}

/**
 * Slide 1: Welcome / Strategic Decision Prism
 * Clean geometric prism refracting light into strategic risk & assumption beams.
 */
export function WelcomePrismIllustration({ className = "w-20 h-20" }: IllustrationProps) {
  return (
    <div className={`relative flex items-center justify-center ${className} select-none`}>
      <div className="absolute inset-0 rounded-2xl bg-gradient-to-tr from-amber-500/10 via-primary/5 to-transparent blur-md" />
      <svg
        viewBox="0 0 80 80"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="relative w-full h-full text-foreground/80 drop-shadow-sm"
      >
        <circle cx="40" cy="40" r="36" className="stroke-border/70" strokeWidth="1" strokeDasharray="3 3" />
        {/* Central Faceted Hex Prism */}
        <polygon
          points="40,16 61,28 61,52 40,64 19,52 19,28"
          className="stroke-primary/80 fill-primary/[0.03]"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <line x1="40" y1="16" x2="40" y2="64" className="stroke-primary/40" strokeWidth="1" />
        <line x1="19" y1="28" x2="61" y2="52" className="stroke-primary/30" strokeWidth="1" />
        <line x1="19" y1="52" x2="61" y2="28" className="stroke-primary/30" strokeWidth="1" />
        {/* Core Focal Center */}
        <circle cx="40" cy="40" r="5" className="fill-amber-400/90" />
        <circle cx="40" cy="40" r="10" className="stroke-amber-400/30" strokeWidth="1" />
        {/* Accent Light Nodes */}
        <circle cx="40" cy="16" r="2.5" className="fill-primary" />
        <circle cx="61" cy="52" r="2.5" className="fill-primary/80" />
        <circle cx="19" cy="52" r="2.5" className="fill-primary/80" />
      </svg>
    </div>
  );
}

/**
 * Slide 2: Goals / Radar & Microscope
 * Concentric targeting rings focusing on blind spots and opportunities.
 */
export function GoalsTargetIllustration({ className = "w-12 h-12" }: IllustrationProps) {
  return (
    <div className={`relative flex items-center justify-center ${className} select-none`}>
      <svg
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full"
      >
        <circle cx="24" cy="24" r="21" className="stroke-border" strokeWidth="1" />
        <circle cx="24" cy="24" r="15" className="stroke-primary/20" strokeWidth="1" strokeDasharray="2 2" />
        <circle cx="24" cy="24" r="9" className="stroke-primary/60 fill-primary/[0.04]" strokeWidth="1.2" />
        <line x1="24" y1="3" x2="24" y2="45" className="stroke-border/70" strokeWidth="1" />
        <line x1="3" y1="24" x2="45" y2="24" className="stroke-border/70" strokeWidth="1" />
        <circle cx="24" cy="24" r="3" className="fill-amber-400" />
        <circle cx="33" cy="15" r="2" className="fill-primary/70" />
        <circle cx="15" cy="33" r="2" className="fill-primary/40" />
      </svg>
    </div>
  );
}

/**
 * Slide 3: Priorities / Strategic Balance Scales & Compass
 * Balanced precision calipers weighing critical assumptions and risks.
 */
export function PrioritiesCompassIllustration({ className = "w-12 h-12" }: IllustrationProps) {
  return (
    <div className={`relative flex items-center justify-center ${className} select-none`}>
      <svg
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full"
      >
        <rect x="5" y="5" width="38" height="38" rx="10" className="stroke-border/80 fill-muted/10" strokeWidth="1" />
        <path d="M24 10V38" className="stroke-primary/30" strokeWidth="1" strokeDasharray="2 2" />
        <path d="M12 20L24 13L36 20" className="stroke-primary/80" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M14 26L24 33L34 26" className="stroke-amber-400/80" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="24" cy="23" r="3" className="fill-primary" />
        <circle cx="12" cy="20" r="1.5" className="fill-primary/60" />
        <circle cx="36" cy="20" r="1.5" className="fill-primary/60" />
      </svg>
    </div>
  );
}

/**
 * Slide 4: Profile / Architecture & Organization Nodes
 * Modular entity building blocks representing business parameters and leadership profile.
 */
export function ProfileOrganizationIllustration({ className = "w-12 h-12" }: IllustrationProps) {
  return (
    <div className={`relative flex items-center justify-center ${className} select-none`}>
      <svg
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full"
      >
        <circle cx="24" cy="14" r="6" className="stroke-primary/80 fill-primary/10" strokeWidth="1.4" />
        <path d="M14 36C14 30.4772 18.4772 26 24 26C29.5228 26 34 30.4772 34 36" className="stroke-primary/70" strokeWidth="1.4" strokeLinecap="round" />
        {/* Industry node badges */}
        <circle cx="37" cy="18" r="4" className="stroke-border fill-card" strokeWidth="1" />
        <circle cx="37" cy="18" r="1.5" className="fill-amber-400" />
        <circle cx="11" cy="20" r="4" className="stroke-border fill-card" strokeWidth="1" />
        <circle cx="11" cy="20" r="1.5" className="fill-primary/60" />
        <line x1="33" y1="20" x2="28" y2="24" className="stroke-border/70" strokeWidth="1" strokeDasharray="1.5 1.5" />
        <line x1="15" y1="22" x2="20" y2="25" className="stroke-border/70" strokeWidth="1" strokeDasharray="1.5 1.5" />
      </svg>
    </div>
  );
}

/**
 * Slide 5: Discovery / Global Signal Beacons
 * Interconnected signal pulses converging into the decision engine.
 */
export function DiscoverySignalsIllustration({ className = "w-12 h-12" }: IllustrationProps) {
  return (
    <div className={`relative flex items-center justify-center ${className} select-none`}>
      <svg
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full"
      >
        <circle cx="24" cy="24" r="20" className="stroke-border/60" strokeWidth="1" />
        {/* Radar wave arc */}
        <path d="M12 24C12 17.3726 17.3726 12 24 12" className="stroke-primary/40" strokeWidth="1.2" strokeLinecap="round" strokeDasharray="2 2" />
        <path d="M7 24C7 14.6112 14.6112 7 24 7" className="stroke-primary/20" strokeWidth="1" strokeLinecap="round" />
        {/* Converging nodes */}
        <circle cx="24" cy="24" r="4" className="fill-amber-400/90" />
        <circle cx="15" cy="15" r="2.5" className="fill-primary/80" />
        <line x1="17" y1="17" x2="21" y2="21" className="stroke-primary/50" strokeWidth="1" />
        <circle cx="33" cy="17" r="2" className="fill-primary/50" />
        <line x1="31" y1="19" x2="27" y2="22" className="stroke-primary/40" strokeWidth="1" />
        <circle cx="24" cy="35" r="2" className="fill-primary/50" />
        <line x1="24" y1="33" x2="24" y2="28" className="stroke-primary/40" strokeWidth="1" />
      </svg>
    </div>
  );
}

/**
 * Slide 6: Journey / Future Velocity Arrow & Horizon
 * Dynamic path tracing up and to the right toward high-conviction execution.
 */
export function JourneyVelocityIllustration({ className = "w-12 h-12" }: IllustrationProps) {
  return (
    <div className={`relative flex items-center justify-center ${className} select-none`}>
      <svg
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full"
      >
        <rect x="6" y="6" width="36" height="36" rx="8" className="stroke-border/70 fill-muted/10" strokeWidth="1" />
        {/* Stepped elevation curve */}
        <path
          d="M12 34C18 34 20 26 28 22C32 20 34 16 36 12"
          className="stroke-primary/80"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        {/* Trajectory dots */}
        <circle cx="12" cy="34" r="2" className="fill-primary/40" />
        <circle cx="23" cy="25" r="2" className="fill-primary/60" />
        <circle cx="36" cy="12" r="3" className="fill-amber-400" />
        <circle cx="36" cy="12" r="6" className="stroke-amber-400/40" strokeWidth="1" strokeDasharray="2 2" />
        <line x1="12" y1="38" x2="36" y2="38" className="stroke-border" strokeWidth="1" />
      </svg>
    </div>
  );
}
