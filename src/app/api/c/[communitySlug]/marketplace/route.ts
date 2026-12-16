import { parseValidatedPostBody, jsonFromServiceResult } from "@/lib/utils/http";
import { marketplaceActionRequestSchema } from "@/schemas/marketplace";
import {
  submitMarketplaceInteraction,
  updateMarketplaceInteractionStatus,
} from "@/services/marketplace-interactions.service";
import {
  createRentalAgreement,
  resolveMarketplaceReport,
  submitMarketplaceReport,
  submitProviderReview,
} from "@/services/marketplace-rentals.service";
import {
  createMarketplaceListing,
  getMarketplaceHubData,
  updateMarketplaceListingStatus,
} from "@/services/marketplace.service";
import type { ServiceResult } from "@/types/result";

interface MarketplaceRouteProps {
  params: Promise<{ communitySlug: string }>;
}

export async function GET(_request: Request, { params }: MarketplaceRouteProps) {
  const { communitySlug } = await params;
  const result = await getMarketplaceHubData(communitySlug);
  return jsonFromServiceResult(result, 200);
}

export async function POST(request: Request, { params }: MarketplaceRouteProps) {
  const validated = await parseValidatedPostBody(
    request,
    "marketplace",
    marketplaceActionRequestSchema,
    40
  );
  if (!validated.ok) {
    return validated.response;
  }

  const { communitySlug } = await params;
  const req = validated.data;
  let result: ServiceResult<unknown>;

  switch (req.action) {
    case "create_listing":
      result = await createMarketplaceListing({ communitySlug, payload: req.payload });
      break;
    case "update_listing_status":
      result = await updateMarketplaceListingStatus({ communitySlug, payload: req.payload });
      break;
    case "submit_interaction":
      result = await submitMarketplaceInteraction({ communitySlug, payload: req.payload });
      break;
    case "update_interaction":
      result = await updateMarketplaceInteractionStatus({ communitySlug, payload: req.payload });
      break;
    case "create_rental_agreement":
      result = await createRentalAgreement({ communitySlug, payload: req.payload });
      break;
    case "submit_review":
      result = await submitProviderReview({ communitySlug, payload: req.payload });
      break;
    case "submit_report":
      result = await submitMarketplaceReport({ communitySlug, payload: req.payload });
      break;
    case "resolve_report":
      result = await resolveMarketplaceReport({ communitySlug, payload: req.payload });
      break;
  }

  return jsonFromServiceResult(result, req.action === "create_listing" ? 201 : 200);
}
