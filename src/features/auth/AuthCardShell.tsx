import type { ReactNode } from "react";
import { BrandMark } from "@/components/shared/BrandMark";
import { Card } from "@/components/ui/Card";

interface AuthCardShellProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function AuthCardShell({ title, subtitle, children, footer }: AuthCardShellProps) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-12 sm:px-6">
      <div className="w-full max-w-md space-y-6">
        <div className="flex justify-center">
          <BrandMark href="/" />
        </div>
        <Card className="space-y-6 p-7 sm:p-8">
          <div className="space-y-1.5">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">{title}</h1>
            <p className="text-sm leading-6 text-muted">{subtitle}</p>
          </div>
          {children}
        </Card>
        {footer ? <div className="text-center text-xs text-muted">{footer}</div> : null}
      </div>
    </div>
  );
}
