import type { Metadata } from "next";
import { Mail, ShieldCheck } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { siteConfig } from "@/config/site";
import { ContactForm } from "@/features/marketing/ContactForm";

export const metadata: Metadata = {
  title: "Contact",
  description: "Contact the KshetraPal OS team for community onboarding and platform questions.",
};

export default function ContactPage() {
  return (
    <AppShell>
      <div className="grid gap-10 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-5">
          <Badge tone="brand">Contact</Badge>
          <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Speak with the KshetraPal team
          </h1>
          <p className="text-sm leading-6 text-muted sm:text-base">
            Have questions about onboarding a society, township, or commercial property, or need
            assistance with verification? Send us a message below.
          </p>

          <Card className="space-y-4">
            <div className="flex items-start gap-3">
              <Mail className="mt-0.5 h-4 w-4 text-brand" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-foreground">Support Email</p>
                <p className="text-xs text-muted">{siteConfig.supportEmail}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-4 w-4 text-accent" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-foreground">Controlled Onboarding</p>
                <p className="text-xs text-muted">
                  Ready to register a community directly? Use the Create Community application form.
                </p>
              </div>
            </div>
          </Card>
        </div>

        <Card className="lg:col-span-7">
          <ContactForm />
        </Card>
      </div>
    </AppShell>
  );
}
