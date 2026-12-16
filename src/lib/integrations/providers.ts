/**
 * Provider abstractions for future payments, messaging, voice, and gate hardware.
 * No paid integrations are active in Phase 05; unconfigured providers return explicit
 * unconfigured status and never fabricate delivery or payment success.
 */

export type ProviderDispatchResult<T = Record<string, unknown>> =
  { configured: true; ok: true; data: T } | { configured: false; ok: false; reason: string };

export interface UpiPaymentIntentInput {
  communityId: string;
  billId: string;
  amountDecimal: string;
  currency: string;
  payeeVpa?: string;
}

export interface UpiPaymentProvider {
  readonly name: string;
  createPaymentIntent(
    input: UpiPaymentIntentInput
  ): Promise<ProviderDispatchResult<{ intentRef: string; upiUri: string }>>;
  verifyPaymentStatus(intentRef: string): Promise<ProviderDispatchResult<{ settled: boolean }>>;
}

export interface PaymentGatewayProvider {
  readonly name: string;
  createCheckoutSession(params: {
    communityId: string;
    billId: string;
    amountDecimal: string;
    currency: string;
  }): Promise<ProviderDispatchResult<{ sessionId: string; checkoutUrl: string }>>;
  verifyWebhookSignature(rawBody: string, signatureHeader: string): Promise<boolean>;
}

export type NotificationChannel = "email" | "whatsapp" | "sms" | "voice_call";

export interface NotificationDispatchInput {
  channel: NotificationChannel;
  recipient: string;
  subject?: string;
  message: string;
  communityId: string;
}

export interface NotificationChannelProvider {
  readonly channel: NotificationChannel;
  send(input: NotificationDispatchInput): Promise<ProviderDispatchResult<{ messageId: string }>>;
}

export interface QrScannerAdapter {
  extractToken(rawScanValue: string): string | null;
}

export interface MaskedCallingProvider {
  readonly name: string;
  initiateMaskedCall(params: {
    communityId: string;
    callerMembershipId: string;
    recipientMembershipId: string;
  }): Promise<ProviderDispatchResult<{ callSessionId: string }>>;
}

export const defaultQrScannerAdapter: QrScannerAdapter = {
  extractToken(rawScanValue: string): string | null {
    const trimmed = rawScanValue.trim();
    if (!trimmed) {
      return null;
    }
    if (trimmed.startsWith("kp_gp_")) {
      return trimmed;
    }
    try {
      const parsed = new URL(trimmed);
      const token = parsed.searchParams.get("pass");
      return token && token.startsWith("kp_gp_") ? token : null;
    } catch {
      return null;
    }
  },
};

export function createUnconfiguredNotificationProvider(
  channel: NotificationChannel
): NotificationChannelProvider {
  return {
    channel,
    async send() {
      return {
        configured: false,
        ok: false,
        reason: `${channel} provider is not configured for external delivery yet.`,
      };
    },
  };
}

export const unconfiguredUpiProvider: UpiPaymentProvider = {
  name: "upi-placeholder",
  async createPaymentIntent() {
    return {
      configured: false,
      ok: false,
      reason: "Live UPI gateway integration is not enabled; record manual UPI payments instead.",
    };
  },
  async verifyPaymentStatus() {
    return {
      configured: false,
      ok: false,
      reason: "Live UPI verification is not configured.",
    };
  },
};

export const unconfiguredPaymentGateway: PaymentGatewayProvider = {
  name: "gateway-placeholder",
  async createCheckoutSession() {
    return {
      configured: false,
      ok: false,
      reason: "Online payment gateway is not enabled yet; use manual payment recording.",
    };
  },
  async verifyWebhookSignature() {
    return false;
  },
};

export const unconfiguredMaskedCallingProvider: MaskedCallingProvider = {
  name: "masked-calling-placeholder",
  async initiateMaskedCall() {
    return {
      configured: false,
      ok: false,
      reason:
        "Masked neighbor calling relay is not configured; use private in-app contact requests.",
    };
  },
};

export interface CctvCameraAdapter {
  readonly name: string;
  fetchGateSnapshot(params: {
    communityId: string;
    gateName: string;
  }): Promise<ProviderDispatchResult<{ snapshotUrl: string; capturedAt: string }>>;
}

export interface AnprGateAdapter {
  readonly name: string;
  recognizePlate(params: {
    communityId: string;
    gateName: string;
    frameRef: string;
  }): Promise<ProviderDispatchResult<{ plateNumber: string; confidence: number }>>;
}

export const unconfiguredCctvAdapter: CctvCameraAdapter = {
  name: "cctv-rtsp-placeholder",
  async fetchGateSnapshot() {
    return {
      configured: false,
      ok: false,
      reason: "CCTV RTSP/ONVIF stream bridge is not configured on this instance.",
    };
  },
};

export const unconfiguredAnprAdapter: AnprGateAdapter = {
  name: "anpr-lpr-placeholder",
  async recognizePlate() {
    return {
      configured: false,
      ok: false,
      reason: "Automatic Number Plate Recognition (ANPR) hardware camera is not connected.",
    };
  },
};

export interface IntegrationStatusItem {
  key: string;
  label: string;
  configured: boolean;
  mode: "local" | "unconfigured" | "configured";
  note: string;
}

export function getIntegrationStatusRegistry(): IntegrationStatusItem[] {
  const ollamaUrl = process.env.OLLAMA_BASE_URL?.trim();
  const smtpHost = process.env.SMTP_HOST?.trim();

  return [
    {
      key: "email_smtp",
      label: "SMTP / Transactional Email",
      configured: Boolean(smtpHost),
      mode: smtpHost ? "configured" : "local",
      note: smtpHost
        ? "External SMTP env configured."
        : "Using local Supabase Auth / Mailpit in dev; external SMTP awaits production env.",
    },
    {
      key: "ai_ollama",
      label: "AI Assistant (Ollama Local / Rule Engine)",
      configured: true,
      mode: ollamaUrl ? "configured" : "local",
      note: ollamaUrl
        ? `Ollama configured at ${ollamaUrl}`
        : "Zero-dependency local deterministic triage & drafting active (Ollama ready via OLLAMA_BASE_URL).",
    },
    {
      key: "whatsapp_sms",
      label: "WhatsApp / SMS Alerts",
      configured: false,
      mode: "unconfigured",
      note: "Provider interface ready; no paid SMS/WhatsApp gateway configured.",
    },
    {
      key: "cctv_anpr",
      label: "Gate CCTV & ANPR Cameras",
      configured: false,
      mode: "unconfigured",
      note: "Hardware RTSP/ANPR adapter prepared; using manual & QR verification.",
    },
    {
      key: "emergency_dispatch",
      label: "External Emergency Services (112/Ambulance)",
      configured: false,
      mode: "unconfigured",
      note: "Community security desk & in-app logs active; always call local emergency numbers directly.",
    },
    {
      key: "upi_gateway",
      label: "UPI & Payment Gateway",
      configured: false,
      mode: "unconfigured",
      note: "Manual verified payment recording active; online settlement deferred.",
    },
  ];
}
