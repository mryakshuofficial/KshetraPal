import { z } from "zod";
import { generateNoticeDraft, triageComplaintText } from "@/lib/ai/local-adapter";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { jsonFromServiceResult, parseValidatedPostBody } from "@/lib/utils/http";
import { resolveVerifiedMemberContext } from "@/services/resident-context.helper";

const aiRequestSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("triage_complaint"),
    payload: z.object({ text: z.string().trim().min(4).max(1200) }),
  }),
  z.object({
    action: z.literal("draft_notice"),
    payload: z.object({
      topic: z.string().trim().min(3).max(150),
      category: z.string().trim().min(2).max(50).default("Notice"),
      dateHint: z.string().trim().max(80).optional(),
    }),
  }),
  z.object({
    action: z.literal("ask_faq"),
    payload: z.object({ query: z.string().trim().min(2).max(300) }),
  }),
]);

interface RouteProps {
  params: Promise<{ communitySlug: string }>;
}

export async function POST(request: Request, { params }: RouteProps) {
  const validated = await parseValidatedPostBody(request, "ai-assistant", aiRequestSchema, 40);
  if (!validated.ok) return validated.response;

  const { communitySlug } = await params;
  const ctxRes = await resolveVerifiedMemberContext(communitySlug);
  if (!ctxRes.ok) return jsonFromServiceResult(ctxRes, 403);

  const admin = createSupabaseAdminClient();
  const req = validated.data;

  if (req.action === "triage_complaint") {
    const { data: openComplaints } = await admin
      .from("complaints")
      .select("title")
      .eq("community_id", ctxRes.data.communityId)
      .in("status", ["submitted", "under_review", "assigned", "in_progress"])
      .limit(20);

    const suggestion = triageComplaintText({
      text: req.payload.text,
      existingOpenTitles: (openComplaints ?? []).map((c) => c.title),
    });
    return jsonFromServiceResult({ ok: true, data: suggestion }, 200);
  }

  if (req.action === "draft_notice") {
    return jsonFromServiceResult({ ok: true, data: generateNoticeDraft(req.payload) }, 200);
  }

  const q = req.payload.query.toLowerCase();
  const [noticesRes, docsRes] = await Promise.all([
    admin
      .from("community_notices")
      .select("title, category, body")
      .eq("community_id", ctxRes.data.communityId)
      .eq("status", "published")
      .order("created_at", { ascending: false })
      .limit(15),
    admin
      .from("community_documents")
      .select("title, category, visibility")
      .eq("community_id", ctxRes.data.communityId)
      .eq("visibility", "community_all")
      .limit(15),
  ]);

  const matchedNotices = (noticesRes.data ?? []).filter(
    (n) => n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q)
  );
  const matchedDocs = (docsRes.data ?? []).filter(
    (d) => d.title.toLowerCase().includes(q) || d.category.toLowerCase().includes(q)
  );

  return jsonFromServiceResult(
    {
      ok: true,
      data: {
        adapterMode: process.env.OLLAMA_BASE_URL?.trim() ? "ollama_local" : "deterministic_local",
        answer:
          matchedNotices.length > 0 || matchedDocs.length > 0
            ? `Found ${matchedNotices.length} notice(s) and ${matchedDocs.length} shared community document(s) matching "${req.payload.query}".`
            : `No direct community notice or public document matched "${req.payload.query}". Check Marketplace, Notices, or raise a complaint for committee help.`,
        matches: [
          ...matchedNotices.slice(0, 3).map((n) => `Notice: ${n.title}`),
          ...matchedDocs.slice(0, 3).map((d) => `Document: ${d.title}`),
        ],
      },
    },
    200
  );
}
