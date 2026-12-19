import Link from "next/link";
import { Compass, Home } from "lucide-react";
import { buttonClasses } from "@/components/ui/Button";
import { AuthCardShell } from "@/features/auth/AuthCardShell";

export default function NotFoundPage() {
  return (
    <AuthCardShell
      title="Page Not Found"
      subtitle="The page you are looking for may have moved, been removed, or does not exist."
    >
      <div className="space-y-4">
        <div className="flex items-center gap-3 rounded-xl border border-border bg-surface-subtle/60 p-4">
          <Compass className="h-5 w-5 shrink-0 text-brand" aria-hidden="true" />
          <p className="text-sm text-foreground">
            Error <span className="font-mono font-semibold">404</span> — Check the web address or
            return to a safe starting page.
          </p>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row">
          <Link
            href="/account"
            className={buttonClasses({ variant: "primary", size: "md", className: "flex-1" })}
          >
            Go to Dashboard
          </Link>
          <Link
            href="/"
            className={buttonClasses({ variant: "secondary", size: "md", className: "flex-1" })}
          >
            <Home className="h-4 w-4" aria-hidden="true" />
            Home Page
          </Link>
        </div>
      </div>
    </AuthCardShell>
  );
}
