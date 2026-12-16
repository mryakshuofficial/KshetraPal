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
