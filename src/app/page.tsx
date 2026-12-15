import { AppShell } from "@/components/layout/AppShell";
import { HeroSection } from "@/features/marketing/HeroSection";
import { PlatformOverviewSections } from "@/features/marketing/PlatformOverviewSections";
import { SecurityAndCtaSections } from "@/features/marketing/SecurityAndCtaSections";

export default function HomePage() {
  return (
    <AppShell fullBleed>
      <HeroSection />
      <PlatformOverviewSections />
      <SecurityAndCtaSections />
    </AppShell>
  );
}
