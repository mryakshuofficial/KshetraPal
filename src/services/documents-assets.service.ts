import type { z } from "zod";
import { parseCsvImportPreview } from "@/lib/ai/local-adapter";
import { getCommunityRoleCapabilities } from "@/lib/security/community-permissions";
import { canViewCommunityDocument } from "@/lib/security/phase08-10-guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { documentsAssetsActionSchema } from "@/schemas/phase08-10";
import { resolveVerifiedMemberContext } from "@/services/resident-context.helper";
import { recordSecurityAuditLog } from "@/services/tenant.service";
import type { CommunityAssetItem, CommunityDocumentItem } from "@/types/phase08-10";
import type { ServiceResult } from "@/types/result";

export async function getDocumentsAndAssetsOverview(communitySlug: string): Promise<
  ServiceResult<{
    canManageDocuments: boolean;
    documents: CommunityDocumentItem[];
    assets: CommunityAssetItem[];
    importBatches: Array<{
      id: string;
      importTarget: string;
      status: string;
      validCount: number;
      errorCount: number;
      createdAt: string;
    }>;
  }>
> {
  const ctxRes = await resolveVerifiedMemberContext(communitySlug);
  if (!ctxRes.ok) return ctxRes;

  const { communityId, membershipId, role } = ctxRes.data;
  const caps = getCommunityRoleCapabilities(role);
  const canManageDocuments = caps.canManageDocuments;
  const admin = createSupabaseAdminClient();

  const [docsRes, assetsRes, batchesRes] = await Promise.all([
    admin
      .from("community_documents")
      .select(
        "id, category, title, description, visibility, owner_membership_id, storage_path, mime_type, file_size_bytes, current_version, expires_on, created_at"
      )
      .eq("community_id", communityId)
      .order("created_at", { ascending: false })
      .limit(80),
    admin
      .from("community_assets")
      .select(
        "id, asset_tag, name, category, location_text, purchase_date, purchase_cost, vendor_name, warranty_until, amc_provider, amc_until, status"
      )
      .eq("community_id", communityId)
      .order("created_at", { ascending: false })
      .limit(80),
    canManageDocuments
      ? admin
          .from("import_batches")
          .select("id, import_target, status, preview_rows, error_rows, created_at")
          .eq("community_id", communityId)
          .order("created_at", { ascending: false })
          .limit(20)
      : Promise.resolve({ data: [] }),
  ]);

  const documents: CommunityDocumentItem[] = (docsRes.data ?? [])
    .filter((d) =>
      canViewCommunityDocument({
        visibility: d.visibility as CommunityDocumentItem["visibility"],
        isOwner: d.owner_membership_id === membershipId,
        isOperationsAdmin: canManageDocuments,
        isSuperAdmin: role === "super_admin",
        isActiveMember: true,
      })
    )
    .map((d) => ({
      id: d.id,
      category: d.category,
      title: d.title,
      description: d.description,
      visibility: d.visibility as CommunityDocumentItem["visibility"],
      storagePath: d.storage_path,
      mimeType: d.mime_type,
      fileSizeBytes: d.file_size_bytes,
      currentVersion: d.current_version,
      expiresOn: d.expires_on,
      createdAt: d.created_at,
    }));

  const canSeeAssets = canManageDocuments || role === "staff" || role === "security_guard";
  const assets: CommunityAssetItem[] = canSeeAssets
    ? (assetsRes.data ?? []).map((a) => ({
        id: a.id,
        assetTag: a.asset_tag,
        name: a.name,
        category: a.category,
        locationText: a.location_text,
        purchaseDate: a.purchase_date,
        purchaseCost: a.purchase_cost === null ? null : Number(a.purchase_cost),
        vendorName: a.vendor_name,
        warrantyUntil: a.warranty_until,
        amcProvider: a.amc_provider,
        amcUntil: a.amc_until,
        status: a.status as CommunityAssetItem["status"],
      }))
    : [];

  return {
    ok: true,
    data: {
      canManageDocuments,
      documents,
      assets,
      importBatches: (batchesRes.data ?? []).map((b) => ({
        id: b.id,
        importTarget: b.import_target,
        status: b.status,
        validCount: Array.isArray(b.preview_rows) ? b.preview_rows.length : 0,
        errorCount: Array.isArray(b.error_rows) ? b.error_rows.length : 0,
        createdAt: b.created_at,
      })),
    },
  };
}

export async function performDocumentsAssetsAction(params: {
  communitySlug: string;
  input: z.output<typeof documentsAssetsActionSchema>;
}): Promise<ServiceResult<Record<string, unknown>>> {
  const ctxRes = await resolveVerifiedMemberContext(params.communitySlug);
  if (!ctxRes.ok) return ctxRes;

  const { communityId, membershipId, userId, role } = ctxRes.data;
  const caps = getCommunityRoleCapabilities(role);
  const admin = createSupabaseAdminClient();
  const req = params.input;

  switch (req.action) {
    case "create_document": {
      const isPrivateOwn =
        req.payload.visibility === "owner_only" || req.payload.visibility === "restricted_private";
      if (!caps.canManageDocuments && !isPrivateOwn) {
        return {
          ok: false,
          error: {
            code: "FORBIDDEN",
            message: "Only community admins publish shared vault documents.",
          },
        };
      }
      const { data: doc, error } = await admin
        .from("community_documents")
        .insert({
          community_id: communityId,
          category: req.payload.category,
          title: req.payload.title,
          description: req.payload.description || null,
          visibility: req.payload.visibility,
          owner_membership_id: membershipId,
          storage_path: `documents/${communityId}/${req.payload.storagePath.replace(/^\/+/, "")}`,
          mime_type: req.payload.mimeType,
          file_size_bytes: req.payload.fileSizeBytes,
          expires_on: req.payload.expiresOn || null,
          created_by_membership_id: membershipId,
        })
        .select("id")
        .single();
      if (error || !doc) {
        return {
          ok: false,
          error: { code: "INTERNAL_ERROR", message: "Could not save document." },
        };
      }
      await admin.from("document_versions").insert({
        document_id: doc.id,
        community_id: communityId,
        version_number: 1,
        storage_path: `documents/${communityId}/${req.payload.storagePath.replace(/^\/+/, "")}`,
        change_note: "Initial upload",
        uploaded_by_membership_id: membershipId,
      });
      await recordSecurityAuditLog({
        communityId,
        actorId: userId,
        action: "documents.uploaded",
        targetType: "community_document",
        targetId: doc.id,
      });
      return { ok: true, data: { id: doc.id } };
    }

    case "add_document_version": {
      const { data: doc } = await admin
        .from("community_documents")
        .select("id, current_version, owner_membership_id")
        .eq("id", req.payload.documentId)
        .eq("community_id", communityId)
        .maybeSingle();
      if (!doc) return { ok: false, error: { code: "NOT_FOUND", message: "Document not found." } };
      if (!caps.canManageDocuments && doc.owner_membership_id !== membershipId) {
        return {
          ok: false,
          error: { code: "FORBIDDEN", message: "Not authorized to update versions." },
        };
      }
      const nextVer = (doc.current_version ?? 1) + 1;
      const scopedPath = `documents/${communityId}/${req.payload.storagePath.replace(/^\/+/, "")}`;
      await admin.from("document_versions").insert({
        document_id: doc.id,
        community_id: communityId,
        version_number: nextVer,
        storage_path: scopedPath,
        change_note: req.payload.changeNote || null,
        uploaded_by_membership_id: membershipId,
      });
      await admin
        .from("community_documents")
        .update({ current_version: nextVer, storage_path: scopedPath })
        .eq("id", doc.id);
      return { ok: true, data: { version: nextVer } };
    }

    case "create_asset": {
      if (!caps.canManageDocuments) {
        return {
          ok: false,
          error: { code: "FORBIDDEN", message: "Admin role required for assets." },
        };
      }
      const { data: created, error } = await admin
        .from("community_assets")
        .insert({
          community_id: communityId,
          asset_tag: req.payload.assetTag,
          name: req.payload.name,
          category: req.payload.category,
          location_text: req.payload.locationText,
          purchase_date: req.payload.purchaseDate || null,
          purchase_cost: req.payload.purchaseCost ?? null,
          vendor_name: req.payload.vendorName || null,
          warranty_until: req.payload.warrantyUntil || null,
          amc_provider: req.payload.amcProvider || null,
          amc_until: req.payload.amcUntil || null,
        })
        .select("id")
        .single();
      if (error || !created) {
        return { ok: false, error: { code: "CONFLICT", message: "Asset tag may already exist." } };
      }
      return { ok: true, data: { id: created.id } };
    }

    case "log_asset_maintenance": {
      if (!caps.canManageDocuments) {
        return { ok: false, error: { code: "FORBIDDEN", message: "Admin role required." } };
      }
      const { error } = await admin.from("asset_maintenance_logs").insert({
        asset_id: req.payload.assetId,
        community_id: communityId,
        log_type: req.payload.logType,
        summary: req.payload.summary,
        cost: req.payload.cost,
        logged_by_membership_id: membershipId,
      });
      if (error) {
        return { ok: false, error: { code: "INTERNAL_ERROR", message: "Could not log repair." } };
      }
      if (req.payload.nextStatus) {
        await admin
          .from("community_assets")
          .update({
            status: req.payload.nextStatus,
            disposed_at:
              req.payload.nextStatus === "disposed" ? new Date().toISOString() : undefined,
          })
          .eq("id", req.payload.assetId)
          .eq("community_id", communityId);
      }
      return { ok: true, data: { ok: true } };
    }

    case "preview_import": {
      if (!caps.canManageDocuments) {
        return {
          ok: false,
          error: { code: "FORBIDDEN", message: "Admin role required for imports." },
        };
      }
      const preview = parseCsvImportPreview({
        rawCsv: req.payload.rawCsv,
        target: req.payload.importTarget,
      });
      const { data: batch, error } = await admin
        .from("import_batches")
        .insert({
          community_id: communityId,
          uploaded_by_membership_id: membershipId,
          import_target: req.payload.importTarget,
          source_format: req.payload.sourceFormat,
          status: "previewed",
          column_mapping: { headers: preview.headers },
          preview_rows: preview.validRows,
          error_rows: preview.errorRows,
        })
        .select("id")
        .single();
      if (error || !batch) {
        return {
          ok: false,
          error: { code: "INTERNAL_ERROR", message: "Could not stage import preview." },
        };
      }
      return {
        ok: true,
        data: {
          batchId: batch.id,
          validCount: preview.validRows.length,
          errorCount: preview.errorRows.length,
          duplicateCount: preview.duplicateCount,
          errorRows: preview.errorRows,
        },
      };
    }

    case "commit_import": {
      if (!caps.canManageDocuments) {
        return {
          ok: false,
          error: { code: "FORBIDDEN", message: "Admin role required to commit import." },
        };
      }
      const { data: batch } = await admin
        .from("import_batches")
        .select("id, import_target, status, preview_rows")
        .eq("id", req.payload.batchId)
        .eq("community_id", communityId)
        .maybeSingle();
      if (!batch || batch.status !== "previewed") {
        return {
          ok: false,
          error: { code: "CONFLICT", message: "Import batch not found or already processed." },
        };
      }
      const rows = (batch.preview_rows as Array<Record<string, string>> | null) ?? [];
      const committedIds: string[] = [];

      if (batch.import_target === "assets" && rows.length > 0) {
        const inserts = rows.map((r) => ({
          community_id: communityId,
          asset_tag: r.asset_tag || `IMP-${Date.now()}`,
          name: r.name || "Imported Asset",
          category: r.category || "equipment",
          location_text: r.location_text || "Common Area",
        }));
        const { data: inserted } = await admin
          .from("community_assets")
          .insert(inserts)
          .select("id");
        committedIds.push(...(inserted ?? []).map((x) => x.id));
      } else if (batch.import_target === "properties" && rows.length > 0) {
        const inserts = rows.map((r) => ({
          community_id: communityId,
          property_number: r.property_number || "UNIT-01",
          property_type: "apartment",
          occupancy_status: "vacant",
          ownership_status: "owner_occupied",
        }));
        const { data: inserted } = await admin.from("properties").insert(inserts).select("id");
        committedIds.push(...(inserted ?? []).map((x) => x.id));
      }

      await admin
        .from("import_batches")
        .update({ status: "committed", committed_ids: committedIds })
        .eq("id", batch.id);
      await recordSecurityAuditLog({
        communityId,
        actorId: userId,
        action: "import.batch.committed",
        targetType: "import_batch",
        targetId: batch.id,
        metadata: { count: committedIds.length },
      });
      return { ok: true, data: { committedCount: committedIds.length } };
    }

    case "rollback_import": {
      if (!caps.canManageDocuments) {
        return {
          ok: false,
          error: { code: "FORBIDDEN", message: "Admin role required to roll back." },
        };
      }
      const { data: batch } = await admin
        .from("import_batches")
        .select("id, import_target, status, committed_ids")
        .eq("id", req.payload.batchId)
        .eq("community_id", communityId)
        .maybeSingle();
      if (!batch || batch.status !== "committed") {
        return {
          ok: false,
          error: { code: "CONFLICT", message: "Only committed batches can roll back." },
        };
      }
      const ids = Array.isArray(batch.committed_ids)
        ? batch.committed_ids.filter((x): x is string => typeof x === "string")
        : [];
      if (ids.length > 0) {
        const table = batch.import_target === "assets" ? "community_assets" : "properties";
        await admin.from(table).delete().eq("community_id", communityId).in("id", ids);
      }
      await admin.from("import_batches").update({ status: "rolled_back" }).eq("id", batch.id);
      return { ok: true, data: { rolledBackCount: ids.length } };
    }
  }
}
