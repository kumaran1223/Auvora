import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Account Blocked | Auvora",
};

export default function BlockedPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-zinc-950 p-6">
      <div className="w-full max-w-md rounded-2xl border border-red-900/50 bg-zinc-900/40 p-8 shadow-2xl space-y-6 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-900/30">
          <svg className="h-6 w-6 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
        </div>
        <h1 className="text-2xl font-bold text-white">Account Blocked</h1>
        <p className="text-zinc-400">
          Your account has been suspended due to a violation of our terms of service or suspicious activity.
        </p>
        <p className="text-sm text-zinc-500">
          If you believe this is an error, please contact support.
        </p>
      </div>
    </div>
  );
}

