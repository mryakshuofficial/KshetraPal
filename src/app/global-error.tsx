"use client";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="flex min-h-screen items-center justify-center bg-[#f7f5ef] p-6 text-[#202522] antialiased">
        <div className="w-full max-w-md space-y-4 rounded-xl border border-[#ddd8cc] bg-white p-6 text-center">
          <h1 className="text-xl font-bold">Application Error</h1>
          <p className="text-sm text-[#5c625c]">
            KshetraPal OS ran into a problem. Please refresh or try again.
          </p>
          <button
            type="button"
            onClick={reset}
            className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg bg-[#173f35] px-5 text-sm font-medium text-white hover:bg-[#102e26]"
          >
            Try Again
          </button>
        </div>
      </body>
    </html>
  );
}
