import { Metadata } from "next";


export const metadata: Metadata = {
  title: "Contact Auvora | Support",
  description: "Contact Auvora support for account, billing, technical, or product questions.",
};

export default function ContactPage() {
  return (
    <>
      <h1 className="text-3xl font-extrabold tracking-tight text-white mb-8">Contact Auvora</h1>

      <p className="text-zinc-400 mb-8">
        Need help with Auvora, your account, billing, or a technical issue?
      </p>

      <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-8 space-y-6">
        <div>
          <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-500 mb-2">Email Support</h2>
          <p className="text-zinc-300">
            Email us at: <a href="mailto:kscreativelab@gmail.com" className="text-amber-400 hover:underline">kscreativelab@gmail.com</a>
          </p>
        </div>

        <div className="pt-4 border-t border-zinc-800">
          <p className="text-sm text-zinc-400">
            When contacting support, please include enough information for us to understand the issue. 
            <strong> Do not send passwords, authentication codes, API keys, payment card numbers, or other sensitive credentials.</strong>
          </p>
        </div>
      </div>
    </>
  );
}
