import { Metadata } from "next";

export const metadata: Metadata = {
  title: "About Auvora | Think it through. Before reality does.",
  description: "Learn about Auvora, an AI-powered decision stress-testing platform designed to help people think through important decisions before committing to them.",
};

export default function AboutPage() {
  return (
    <>
      <h1 className="text-3xl font-extrabold tracking-tight text-white mb-8">About Auvora</h1>

      <section className="space-y-4 mb-8">
        <h2 className="text-xl font-bold text-white">Think it through. Before reality does.</h2>
        <p>
          Auvora is an AI-powered decision stress-testing platform designed to help people think through important decisions before committing to them.
        </p>
        <p>
          Auvora helps users examine assumptions, identify risks and blind spots, explore possible consequences, compare alternatives, and reflect on outcomes after a decision has been made.
        </p>
      </section>

      <section className="space-y-4 mb-8">
        <h2 className="text-xl font-bold text-white">The Goal</h2>
        <p>
          The goal is simple: Make important decisions more deliberate, more informed, and easier to learn from.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-bold text-white">Founder / Creator</h2>
        <p>
          Created and developed by Krish.
        </p>
      </section>
    </>
  );
}

