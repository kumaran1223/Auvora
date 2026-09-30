export function HowToUse() {
  const steps = [
    {
      number: "01",
      title: "Create Your Decision",
      desc: "Start with an important decision you are currently considering.\n\nExample: Hiring someone, launching a product, expanding into a market, making an investment, changing strategy, or another meaningful business decision.",
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>
        </svg>
      )
    },
    {
      number: "02",
      title: "Describe the Decision",
      desc: "Give Auvora a clear description of the decision you are trying to make.\n\nExplain what you are considering and what you are trying to decide.",
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>
        </svg>
      )
    },
    {
      number: "03",
      title: "Add the Context",
      desc: "Provide the relevant information Auvora asks for, such as your business situation, budget, timeline, goals, and what success looks like.",
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>
        </svg>
      )
    },
    {
      number: "04",
      title: "Run the Stress Test",
      desc: "Submit the decision and let Auvora analyze it.\n\nAuvora examines the decision for assumptions, evidence gaps, blind spots, risks, consequences, scenarios, and alternatives.",
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>
        </svg>
      )
    },
    {
      number: "05",
      title: "Review the Report",
      desc: "Read the generated stress-test report.\n\nPay attention to what is known, what is assumed, what is uncertain, what could go wrong, and what should be verified before committing.",
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/>
        </svg>
      )
    },
    {
      number: "06",
      title: "Make the Decision",
      desc: "Use the analysis as decision-support and make your own judgment.\n\nAuvora does not make the final decision for you.",
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><path d="m9 11 3 3L22 4"/>
        </svg>
      )
    },
    {
      number: "07",
      title: "Record Reality",
      desc: "After the decision plays out, record what actually happened.\n\nUse the existing Outcome and Decision Replay functionality to compare the original analysis with reality and learn from the result.",
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>
        </svg>
      )
    }
  ];

  return (
    <section className="border-t border-zinc-800/80 bg-zinc-950 py-16 md:py-24">
      <div className="mx-auto max-w-[1400px] px-4 md:px-8 space-y-12">
        <div className="max-w-2xl space-y-3">
          <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
            How To Use Auvora
          </span>
          <h2 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
            From Decision to Stress Test
          </h2>
          <p className="text-lg text-zinc-400 leading-relaxed">
            Follow these simple steps to challenge an important business decision with Auvora.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4 relative">
          {steps.map((s, idx) => (
            <div
              key={idx}
              className="group rounded-xl border border-zinc-800 bg-zinc-900/40 p-8 space-y-4 transition-all duration-300 hover:bg-zinc-900/80 hover:border-zinc-700 relative overflow-hidden flex flex-col"
            >
              <div className="flex items-center space-x-3 relative z-10 mb-2">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-400/10 text-amber-400 transition-colors group-hover:bg-amber-400/20">
                  {s.icon}
                </div>
                <span className="text-sm font-bold tracking-widest text-zinc-500 group-hover:text-amber-400/80 transition-colors">
                  {s.number}
                </span>
              </div>
              <div className="space-y-3 relative z-10 flex-1">
                <h3 className="text-xl font-bold text-white">{s.title}</h3>
                <div className="text-base text-zinc-400 leading-relaxed space-y-2">
                  {s.desc.split("\n\n").map((paragraph, i) => (
                    <p key={i}>{paragraph}</p>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
