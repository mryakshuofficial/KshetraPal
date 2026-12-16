"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2, MailCheck, RefreshCw } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

interface VerifyEmailPanelProps {
  initialEmail?: string;
  status?: string;
  initialMessage?: string;
}

export function VerifyEmailPanel({
  initialEmail = "",
  status = "pending",
  initialMessage,
}: VerifyEmailPanelProps) {
  const [email, setEmail] = useState(initialEmail);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; message: string } | null>(
    null
  );

  async function handleResend(event: React.FormEvent) {
    event.preventDefault();
    setFeedback(null);
    setLoading(true);
    try {
      const response = await fetch("/api/auth/resend-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ email }),
      });

      const payload = (await response.json()) as {
        ok: boolean;
        error?: { message: string };
      };

      if (!response.ok || !payload.ok) {
        setFeedback({
          tone: "error",
          message: payload.error?.message ?? "Unable to resend confirmation email.",
        });
        return;
      }

      setFeedback({
        tone: "success",
        message:
          "Verification email resent. Check your inbox (local dev Mailpit: http://127.0.0.1:54324).",
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      {status === "expired" || status === "error" ? (
        <Alert tone="warning" title="Verification Link Expired or Invalid">
          {initialMessage ??
            "This confirmation link has expired or was already used. Request a fresh verification link below."}
        </Alert>
      ) : (
        <Alert tone="info" title="Confirm Your Email Address">
          <div className="space-y-1">
            <p>
              We sent a verification link
              {initialEmail ? (
                <>
                  {" "}
                  to <span className="font-mono font-semibold">{initialEmail}</span>
                </>
              ) : null}
              . Verify your email before accessing community dashboards or submitting a community
              application.
            </p>
            <p className="text-[11px] text-muted">
              Local development email inbox (Mailpit):{" "}
              <span className="font-mono">http://127.0.0.1:54324</span>
            </p>
          </div>
        </Alert>
      )}

      {feedback ? (
        <Alert tone={feedback.tone} title={feedback.tone === "success" ? "Sent" : "Resend Failed"}>
          {feedback.message}
        </Alert>
      ) : null}

      <form onSubmit={handleResend} className="space-y-3">
        <Input
          label="Email Address"
          type="email"
          placeholder="you@community.org"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Button type="submit" variant="primary" size="md" loading={loading} className="w-full">
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Sending Verification Link...
            </>
          ) : (
            <>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Resend Verification Email
            </>
          )}
        </Button>
      </form>

      <div className="flex items-center justify-between border-t border-border pt-3 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5">
          <MailCheck className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
          Already confirmed?
        </span>
        <Link href="/login" className={buttonClasses({ variant: "secondary", size: "sm" })}>
          Sign In
        </Link>
      </div>
    </div>
  );
}
