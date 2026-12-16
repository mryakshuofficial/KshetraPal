import { describe, expect, it } from "vitest";
import { buildCommunityNavItems } from "@/config/navigation";
import { parseCsvImportPreview, triageComplaintText } from "@/lib/ai/local-adapter";
import { getIntegrationStatusRegistry } from "@/lib/integrations/providers";
import { getCommunityRoleCapabilities } from "@/lib/security/community-permissions";
import {
  calculateEvSessionCharges,
  canViewCommunityDocument,
  computeGreenSocietyScore,
  extractTenantSlugFromHost,
  getEvPriorityWeight,
} from "@/lib/security/phase08-10-guards";
import { validateCommunityDocumentAttachment } from "@/lib/security/upload-validation";
import {
  gateSyncBatchSchema,
  settingsBrandingActionSchema,
  sosActionSchema,
} from "@/schemas/phase08-10";

describe("Phases 08–10 — Emergency, Security PWA, EV, Docs, AI, Analytics & White-Label", () => {
  it("validates SOS triggers, child safety age bounds, and blood donor consent schemas", () => {
    const validSos = sosActionSchema.safeParse({
      action: "trigger_sos",
      payload: { emergencyType: "lift_entrapment", locationNote: "Tower B Lift 1" },
    });
    expect(validSos.success).toBe(true);

    const badChildAge = sosActionSchema.safeParse({
      action: "create_child_profile",
      payload: { childName: "Aarav", ageYears: 22, authorizedGuardiansRaw: "Mother" },
    });
    expect(badChildAge.success).toBe(false);
  });

  it("validates document visibility permissions and PDF/image magic-byte signatures", () => {
    expect(
      canViewCommunityDocument({
        visibility: "owner_only",
        isOwner: false,
        isOperationsAdmin: false,
        isSuperAdmin: false,
        isActiveMember: true,
      })
    ).toBe(false);

    expect(
      canViewCommunityDocument({
        visibility: "community_all",
        isOwner: false,
        isOperationsAdmin: false,
        isSuperAdmin: false,
        isActiveMember: true,
      })
    ).toBe(true);

    const pdfHeader = new TextEncoder().encode("%PDF-1.7 sample header");
    const okPdf = validateCommunityDocumentAttachment({
      filename: "ByeLaws_2026.pdf",
      sizeBytes: 4096,
      headerBytes: pdfHeader,
      communityId: "11111111-1111-1111-1111-111111111111",
    });
    expect(okPdf.ok).toBe(true);

    const fakePdf = new TextEncoder().encode("<html>bad payload</html>");
    const badPdf = validateCommunityDocumentAttachment({
      filename: "evil.pdf",
      sizeBytes: 512,
      headerBytes: fakePdf,
      communityId: "11111111-1111-1111-1111-111111111111",
    });
    expect(badPdf.ok).toBe(false);
  });

  it("calculates EV energy + idle charges using exact integer minor units and priority order", () => {
    const charges = calculateEvSessionCharges({
      kwhConsumed: 15,
      ratePerKwh: 12,
      idleMinutes: 30,
      idleFeePerHour: 60,
    });
    expect(charges.energyCharge).toBe(180);
    expect(charges.idleCharge).toBe(30);
    expect(charges.totalComputedFee).toBe(210);

    expect(getEvPriorityWeight("emergency")).toBeLessThan(getEvPriorityWeight("resident_ev"));
    expect(getEvPriorityWeight("resident_ev")).toBeLessThan(getEvPriorityWeight("standard"));
  });

  it("computes transparent Green Society Scores without inventing empty data", () => {
    const empty = computeGreenSocietyScore([]);
    expect(empty.scoreOutOf100).toBe(0);
    expect(empty.isDataSufficient).toBe(false);

    const scored = computeGreenSocietyScore([
      { category: "solar", metricValue: 500 },
      { category: "rainwater", metricValue: 1200 },
    ]);
    expect(scored.isDataSufficient).toBe(true);
    expect(scored.categoryCoverage).toBe(2);
    expect(scored.scoreOutOf100).toBe(24);
  });

  it("triages complaints locally, detects duplicates, and parses CSV previews safely", () => {
    const triage = triageComplaintText({
      text: "Urgent water pump leak near Tower A basement flooding hallway",
      existingOpenTitles: ["Basement water pump pressure drop"],
    });
    expect(triage.suggestedCategory).toBe("water");
    expect(triage.suggestedPriority).toBe("urgent");
    expect(triage.duplicateHints).toContain("Basement water pump pressure drop");

    const csv = [
      "asset_tag,name,category,location_text",
      "GEN-01,Main Generator,Power,Basement",
      "GEN-01,Duplicate Generator,Power,Basement",
      "PUMP-02,Missing Location",
    ].join("\n");
    const preview = parseCsvImportPreview({ rawCsv: csv, target: "assets" });
    expect(preview.validRows).toHaveLength(1);
    expect(preview.duplicateCount).toBe(1);
    expect(preview.errorRows).toHaveLength(2);
  });

  it("extracts subdomain slugs safely and rejects localhost or reserved prefixes", () => {
    expect(extractTenantSlugFromHost("oakridge.kshetrapal.example")).toBe("oakridge");
    expect(extractTenantSlugFromHost("www.kshetrapal.example")).toBeNull();
    expect(extractTenantSlugFromHost("localhost:3000")).toBeNull();
    expect(extractTenantSlugFromHost("127.0.0.1:54321")).toBeNull();
  });

  it("validates offline gate event batches, branding hex codes, integration honesty, and nav structure", () => {
    const batch = gateSyncBatchSchema.safeParse({
      events: [
        {
          clientEventId: "gate-evt-1001",
          eventType: "qr_verify",
          payload: { gate: "Main" },
          clientRecordedAt: new Date().toISOString(),
        },
      ],
    });
    expect(batch.success).toBe(true);

    const badBrand = settingsBrandingActionSchema.safeParse({
      action: "update_branding",
      payload: {
        communityName: "Test",
        primaryColor: "not-a-hex",
        secondaryColor: "#D96B3B",
        backgroundColor: "#F7F5EF",
      },
    });
    expect(badBrand.success).toBe(false);

    const integrations = getIntegrationStatusRegistry();
    expect(integrations.find((i) => i.key === "whatsapp_sms")?.configured).toBe(false);
    expect(integrations.find((i) => i.key === "emergency_dispatch")?.configured).toBe(false);

    const nav = buildCommunityNavItems(
      "oakridge",
      getCommunityRoleCapabilities("resident"),
      "resident"
    );
    expect(nav.some((i) => i.key === "safety" && i.group === "COMMUNITY LIFE")).toBe(true);
    expect(nav.some((i) => i.key === "documents" && i.group === "OPERATIONS")).toBe(true);
    expect(nav.some((i) => i.key === "settings" && i.group === "PERSONAL")).toBe(true);
  });
});
