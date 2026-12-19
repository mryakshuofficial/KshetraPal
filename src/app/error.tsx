"use client";

import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { AuthCardShell } from "@/features/auth/AuthCardShell";

interface ErrorBoundaryProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function AppErrorPage({ error, reset }: ErrorBoundaryProps) {
  return (
    <AuthCardShell
      title="Something Went Wrong"
      subtitle="We encountered an unexpected error while loading this page. Your saved data is safe."
    >
      <div className="space-y-4">
        <div
          role="alert"
          className="flex gap-3 rounded-xl border border-danger/30 bg-danger-soft p-4 text-sm text-foreground"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-medium">Error 500 — Unable to complete request</p>
            <p className="text-xs text-muted">
              {error.digest
                ? `Reference ID: ${error.digest}`
                : "Please try again or return to your dashboard."}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row">
          <Button variant="primary" size="md" className="flex-1" onClick={reset}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Try Again
          </Button>
          <Link
            href="/account"
            className={buttonClasses({ variant: "secondary", size: "md", className: "flex-1" })}
          >
            Go to Dashboard
          </Link>
        </div>
      </div>
    </AuthCardShell>
  );
}
